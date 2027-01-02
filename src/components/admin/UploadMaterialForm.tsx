// Admin: lecture notes and pyq document uploader with Cloudflare R2 target
/** Enterprise study material submission form with progressive step disclosure */
// Upload: study material ingest pipeline with zero-egress R2 target mapping
import { useState, useRef, useMemo, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Upload, FileText, ArrowLeft, CheckCircle2, Loader2, X, AlertTriangle,
  GraduationCap, BookOpen, Briefcase, Database, Code, Globe,
  Sparkles, ChevronRight, ChevronDown, ChevronUp, Plus, Pencil, Trash2, Star, RotateCcw, ListChecks, Play, Link2, Clock
} from 'lucide-react';
import { uploadFileWithProgress } from '@/lib/storageUpload';
import { deleteFileFromR2 } from '@/lib/r2Sync';
import {
  CATEGORIES, BTECH_YEARS, BBA_YEARS, BSMS_YEARS, BPHARMA_YEARS, MBA_YEARS, BTECH_BRANCHES, BTECH_FIRST_YEAR_SUBJECTS,
  getSubjects, getSemesters, getAllCatalogSubjectEntries, SubjectInfo,
  OPEN_ELECTIVE_I_ENGG_SUBJECTS, OPEN_ELECTIVE_I_TECH_SUBJECTS, ALL_OPEN_ELECTIVE_I_SUBJECTS, OPEN_ELECTIVE_II_SUBJECTS, OPEN_ELECTIVE_III_SUBJECTS,
  isTechnologyBranch
} from '@/data/courseStructure';
import {
  saveCustomSubject,
  saveRenamedSubject,
  deleteSubject,
  getDbSemester,
  isSubjectDeleted,
  isOpenElectiveEntry,
  isSubjectCrossCategoryMismatch,
  findSimilarSubjectsAcrossCatalog,
  findSharedCommonSubject,
  buildMergedRenamedMap,
  resolveRenamedSubject,
  normalizeSubjectText,
  SimilarSubjectMatch,
  parseSubjectNameAndCode,
  formatSubjectWithCode
} from '@/lib/customSubjects';
import { matchesSubject } from '@/utils/subjectMatcher';
import {
  InstructionsEditorFields,
  InstructionPoint,
  serializeInstructionsPayload
} from '@/components/admin/InstructionsEditorFields';
import { clearCachePrefix } from '@/lib/cacheUtils';
import { syncContributorCount } from '@/lib/contributorSync';
import { MilestoneCelebrationModal } from '@/components/MilestoneCelebrationModal';
import { isLeagueMilestone, getLeagueUpgradeInfo } from '@/lib/contributorBadgeUtils';
import { useRecommendations } from '@/hooks/useRecommendations';
import { getShortSubjectTitle } from '@/utils/firstYearTitleUtils';
import { parseAdminDetails } from '@/lib/contributorSync';

const ICON_MAP: Record<string, React.ReactNode> = {
  GraduationCap: <GraduationCap className="h-5 w-5" />,
  Briefcase: <Briefcase className="h-5 w-5" />,
  Database: <Database className="h-5 w-5" />,
  Code: <Code className="h-5 w-5" />,
  Globe: <Globe className="h-5 w-5" />,
  Sparkles: <Sparkles className="h-5 w-5" />,
};

interface UploadMaterialFormProps {
  onUploadSuccess?: () => void;
}

interface UploadQueueItem {
  id: string;
  title: string;
  fileName: string;
  fileSizeMb: string;
  status: 'queued' | 'uploading' | 'saving' | 'done' | 'error';
  progress: number;
  errorMessage?: string;
  payload: {
    file: File;
    category: string;
    branch: string;
    semester: string;
    year: string;
    subject: string;
    oeSubject: string;
    isFirstYear: boolean;
    isOeSelected: boolean;
    isOeISelected: boolean;
    isSyllabusMode: boolean;
    finalMaterialType: string;
    finalTitle: string;
    finalDescription: string | null;
    markAsBest: boolean;
    uploaderOverride?: {
      name: string;
      email: string;
      uploadedBy?: string | null;
    } | null;
  };
}

const UploadMaterialForm = ({ onUploadSuccess }: UploadMaterialFormProps) => {
  const { user, isOwner } = useAuth();
  const { toast } = useToast();
  const { isRecommended, toggleRecommendation } = useRecommendations();
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Refs for auto-scrolling
  const yearRef = useRef<HTMLDivElement>(null);
  const semesterRef = useRef<HTMLDivElement>(null);
  const branchRef = useRef<HTMLDivElement>(null);
  const subjectRef = useRef<HTMLDivElement>(null);
  const detailsRef = useRef<HTMLDivElement>(null);

  const scrollToRef = (ref: React.RefObject<HTMLDivElement>) => {
    setTimeout(() => {
      if (ref.current) {
        ref.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 100);
  };

  // Form state - cascading
  const [category, setCategory] = useState('');
  const [branch, setBranch] = useState('');
  const [branchType, setBranchType] = useState<'engineering' | 'technology' | ''>(''); // 1st year only
  const [year, setYear] = useState('');
  const [semester, setSemester] = useState('');
  const [subject, setSubject] = useState('');
  const [oeSubject, setOeSubject] = useState('');
  const [materialType, setMaterialType] = useState<'notes' | 'pyqs' | 'assignments' | 'book' | 'practical_file' | 'syllabus' | 'instructions' | 'playlist'>('notes');
  const [playlistType, setPlaylistType] = useState<'detailed' | 'oneshot'>('detailed');
  const [playlistUrl, setPlaylistUrl] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [markAsBest, setMarkAsBest] = useState(false);
  const [uploadQueue, setUploadQueue] = useState<UploadQueueItem[]>([]);
  const [queueCollapsed, setQueueCollapsed] = useState(false);
  const processingJobRef = useRef<string | null>(null);

  // Owner-only "Uploaded by" admin attribution selector (alphabetically sorted)
  const [adminUploaders, setAdminUploaders] = useState<Array<{ key: string; name: string; email: string; display: string }>>([]);
  const [selectedUploaderEmail, setSelectedUploaderEmail] = useState<string>('__self__');

  useEffect(() => {
    if (!isOwner) return;
    let cancelled = false;
    const loadAdmins = async () => {
      try {
        const { data, error } = await supabase
          .from('admin_roles')
          .select('user_email, user_name, role')
          .neq('role', 'removed');
        if (error || cancelled || !data) return;

        const map = new Map<string, { key: string; name: string; email: string; display: string }>();
        data.forEach((row: any) => {
          const email = (row.user_email || '').trim().toLowerCase();
          if (!email) return;
          const parsed = parseAdminDetails(row.user_name);
          const cleanName = (parsed.name || row.user_name || email.split('@')[0]).trim();
          map.set(email, {
            key: email,
            name: cleanName,
            email,
            display: `${cleanName} (${email})`,
          });
        });

        const sorted = Array.from(map.values()).sort((a, b) =>
          a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }) ||
          a.email.localeCompare(b.email, undefined, { sensitivity: 'base' })
        );
        if (!cancelled) setAdminUploaders(sorted);
      } catch (err) {
        console.warn('[UploadMaterialForm] Could not load admin_roles for uploader dropdown:', err);
      }
    };
    loadAdmins();
    return () => {
      cancelled = true;
    };
  }, [isOwner]);

  // Instructions builder state
  const [instrTitle, setInstrTitle] = useState('');
  const [instrIntro, setInstrIntro] = useState('');
  const [instrPoints, setInstrPoints] = useState<InstructionPoint[]>([{ heading: '', text: '' }]);

  // Active expanded step state (1 to 6)
  const [activeStep, setActiveStep] = useState<number>(1);

  // Open Elective detection
  const isOeIIISelected = useMemo(() => {
    if (!subject) return false;
    const s = subject.trim().toLowerCase();
    if (
      s === 'oe-iii' ||
      s === 'oe3' ||
      s === 'oe iii' ||
      s === 'oe-3' ||
      s === 'open elective-iii' ||
      s === 'open elective iii' ||
      s.includes('oe-iii') ||
      s.includes('oe3') ||
      s.includes('elective-iii') ||
      s.includes('elective iii')
    ) {
      return true;
    }
    if (
      semester === '8th Semester' &&
      (s.includes('open elective') || s.includes('oe')) &&
      !s.includes('oe-ii') &&
      !s.includes('oe2') &&
      !s.includes('elective-ii') &&
      !s.includes('elective ii')
    ) {
      return true;
    }
    return false;
  }, [subject, semester]);

  const isOeIISelected = useMemo(() => {
    if (!subject || isOeIIISelected) return false;
    const s = subject.trim().toLowerCase();
    if (
      s === 'oe-ii' ||
      s === 'oe2' ||
      s === 'oe ii' ||
      s === 'oe-2' ||
      s === 'open elective-ii' ||
      s === 'open elective ii' ||
      s.includes('oe-ii') ||
      s.includes('oe2') ||
      s.includes('elective-ii') ||
      s.includes('elective ii')
    ) {
      return true;
    }
    if ((semester === '7th Semester' || semester === '8th Semester') && (s.includes('open elective') || s.includes('oe'))) {
      return true;
    }
    return false;
  }, [subject, semester, isOeIIISelected]);

  const isOeISelected = useMemo(() => {
    if (!subject || isOeIISelected || isOeIIISelected) return false;
    const s = subject.trim().toLowerCase();
    return (
      s === 'open elective-i' ||
      s === 'open elective i' ||
      s === 'open elective' ||
      s === 'oe-i' ||
      s === 'oe1' ||
      s === 'oe i' ||
      s === 'oe-1' ||
      s.includes('oe-i') ||
      s.includes('oe1') ||
      s.includes('elective-i') ||
      s.includes('elective i') ||
      ((semester === '5th Semester' || semester === '6th Semester') && (s.includes('open elective') || s.includes('oe')))
    );
  }, [subject, isOeIISelected, isOeIIISelected, semester]);

  const isOeSelected = isOeISelected || isOeIISelected || isOeIIISelected;

  const availableOeSubjects = useMemo(() => {
    if (isOeIIISelected) {
      return OPEN_ELECTIVE_III_SUBJECTS;
    }
    if (isOeIISelected) {
      return OPEN_ELECTIVE_II_SUBJECTS;
    }
    if (isOeISelected) {
      if (isTechnologyBranch(branch) || semester === '6th Semester') {
        return OPEN_ELECTIVE_I_TECH_SUBJECTS;
      }
      return OPEN_ELECTIVE_I_ENGG_SUBJECTS;
    }
    return [];
  }, [isOeISelected, isOeIISelected, isOeIIISelected, branch, semester]);

  // PYQ Smart Title Builder state
  const PYQ_EXAM_TYPES = [
    "Mid Sem-1 PYQ'S",
    "Mid Sem-2 PYQ'S",
    "End Sem PYQ'S",
    "Complete PYQ's",
    'Other',
  ];
  const ACADEMIC_YEARS = [
    '2021-22',
    '2022-23',
    '2023-24',
    '2024-25',
    '2025-26',
    '2026-27',
    '2027-28',
    '2028-29',
    '2029-30',
    '2030-31',
    '2031-32',
    '2032-33',
    '2033-34',
    '2034-35',
    '2035-36',
  ];
  const [pyqExamType, setPyqExamType] = useState('');
  const [pyqAcademicYear, setPyqAcademicYear] = useState('2024-25');
  const [pyqCustomTitle, setPyqCustomTitle] = useState('');

  // Derived: is current upload a PYQ?
  const isPyqMode =
    materialType === 'pyqs' || subject === 'Previous Year Questions' || subject === 'Previous Year Questions (PYQs)';

  // Auto-build title for PYQs with Short Subject + Exam Type + Academic Year
  const autoPyqTitle = useMemo(() => {
    if (!isPyqMode) return title;
    if (pyqExamType === 'Other') return pyqCustomTitle;
    const yearPart = pyqAcademicYear ? `(${pyqAcademicYear})` : '';
    const examPart = pyqExamType || "PYQ's";
    const rawDisplaySubject = isOeSelected && oeSubject ? oeSubject : subject;
    const displaySubject = getShortSubjectTitle(rawDisplaySubject);
    if (displaySubject && rawDisplaySubject !== 'Previous Year Questions' && rawDisplaySubject !== 'Previous Year Questions (PYQs)') {
      return `${displaySubject} ${examPart} ${yearPart}`.trim();
    }
    return `${examPart} ${yearPart}`.trim();
  }, [isPyqMode, pyqExamType, pyqAcademicYear, pyqCustomTitle, subject, isOeSelected, oeSubject, title]);

  // Effective title used for submission
  const effectiveTitle = isPyqMode ? autoPyqTitle : title;

  // For 1st year: map the actual semester to the correct subject list
  const selectedCategory = CATEGORIES.find(c => c.id === category);
  const isFirstYear = (category === 'btech' || category === 'bsms') && year === '1st';
  const mappedSemester = isFirstYear && branchType === 'technology' && semester
    ? (semester === '1st Semester' ? '2nd Semester' : '1st Semester')
    : semester;

  const [customRefresh, setCustomRefresh] = useState(0);
  const [remoteCustomSubjects, setRemoteCustomSubjects] = useState<SubjectInfo[]>([]);
  const [remoteDeletedSubjects, setRemoteDeletedSubjects] = useState<any[]>([]);
  const [remoteRenamedSubjects, setRemoteRenamedSubjects] = useState<any[]>([]);
  const [remoteApprovedRows, setRemoteApprovedRows] = useState<any[]>([]);

  // Fetch custom subjects & deleted/renamed markers from Supabase for the currently selected context so all devices stay synced
  useEffect(() => {
    if (!category || (!semester && selectedCategory?.hasSemesters)) {
      setRemoteCustomSubjects([]);
      setRemoteDeletedSubjects([]);
      setRemoteRenamedSubjects([]);
      setRemoteApprovedRows([]);
      return;
    }
    if (category === 'btech' && !isFirstYear && !branch) {
      setRemoteCustomSubjects([]);
      setRemoteDeletedSubjects([]);
      setRemoteRenamedSubjects([]);
      setRemoteApprovedRows([]);
      return;
    }

    let cancelled = false;
    const fetchRemoteSubjects = async () => {
      try {
        const semList: string[] = [];
        if (isFirstYear) {
          semList.push(
            'ALL-First Year (All Subjects)',
            'ALL-1st Semester',
            'ALL-2nd Semester',
            'ALL-1st Year',
            '1st Year',
            'btech-first-year'
          );
        } else {
          const primarySem = getDbSemester(category, semester, branch);
          semList.push(primarySem);
          if (category === 'btech' && (branch === 'CSE' || branch === 'IT' || branch === 'CSE-AIML')) {
            semList.push(`CSE-${semester}`, `IT-${semester}`, `CSE-AIML-${semester}`);
          } else if (category !== 'btech' && category !== 'bba' && category !== 'mba' && category !== 'bpharma' && semester && !semList.includes(semester)) {
            semList.push(semester);
          }
        }

        const { data, error } = await supabase
          .from('notes')
          .select('subject, description, material_type, file_url, uploaded_at')
          .in('semester', semList)
          .eq('status', 'approved')
          .limit(500);

        if (error || cancelled || !data) return;

        const reserved = new Set([
          'syllabus',
          'instructions',
          'branch instructions',
          'previous year questions',
          'previous year questions (pyqs)',
          'all mid & ese pyqs',
          'pyqs',
          'assignments',
          'assignments - all subjects',
        ]);

        const deletedRows = data.filter((row: any) => row?.material_type === 'subject_deleted' && row?.subject);
        const renamedRows = data.filter((row: any) => row?.material_type === 'subject_renamed' && row?.subject && row?.description);
        const contentRows = data.filter(
          (row: any) =>
            row &&
            row.material_type !== 'subject_placeholder' &&
            row.material_type !== 'subject_deleted' &&
            row.material_type !== 'subject_renamed' &&
            row.material_type !== 'static_syllabus_deleted' &&
            row.material_type !== 'static_note_deleted' &&
            row.material_type !== 'syllabus' &&
            row.material_type !== 'instructions' &&
            row.material_type !== 'playlist' &&
            row.file_url &&
            row.file_url !== '#'
        );

        const seen = new Map<string, SubjectInfo>();
        data.forEach((row: any) => {
          const rawSub = normalizeSubjectText(row.subject || '');
          if (!rawSub) return;
          if (
            row.material_type === 'syllabus' ||
            row.material_type === 'instructions' ||
            row.material_type === 'playlist' ||
            row.material_type === 'subject_deleted' ||
            row.material_type === 'subject_renamed' ||
            row.material_type === 'static_syllabus_deleted' ||
            row.material_type === 'static_note_deleted'
          ) {
            return;
          }
          if (isOpenElectiveEntry(row)) return;
          if (isSubjectCrossCategoryMismatch(rawSub, category)) return;
          if (reserved.has(rawSub.toLowerCase())) return;
          if (!seen.has(rawSub.toLowerCase())) {
            seen.set(rawSub.toLowerCase(), {
              name: rawSub,
              fullName: row.description && !String(row.description).startsWith('[') ? row.description : rawSub,
            });
          }
        });

        if (!cancelled) {
          setRemoteCustomSubjects(Array.from(seen.values()));
          setRemoteDeletedSubjects(deletedRows);
          setRemoteRenamedSubjects(renamedRows);
          setRemoteApprovedRows(contentRows);
        }
      } catch (err) {
        console.warn('Could not load remote custom subjects:', err);
      }
    };

    fetchRemoteSubjects();
    return () => {
      cancelled = true;
    };
  }, [category, semester, branch, isFirstYear, customRefresh, selectedCategory?.hasSemesters]);

  // Owner custom subject management states
  const [isAddingSubject, setIsAddingSubject] = useState(false);
  const [newSubjectName, setNewSubjectName] = useState('');
  const [newSubjectCode, setNewSubjectCode] = useState('');
  const [selectedExtraBranches, setSelectedExtraBranches] = useState<string[]>([]);
  const [includeBsmsForNewSubject, setIncludeBsmsForNewSubject] = useState(false);
  const [duplicateAlertMatches, setDuplicateAlertMatches] = useState<SimilarSubjectMatch[]>([]);
  const [checkingDuplicates, setCheckingDuplicates] = useState(false);
  const [ignoredDuplicateCheckKey, setIgnoredDuplicateCheckKey] = useState('');
  const [isSavingNewSubject, setIsSavingNewSubject] = useState(false);

  const [isRenamingSubject, setIsRenamingSubject] = useState(false);
  const [renameValue, setRenameValue] = useState('');
  const [renameCodeValue, setRenameCodeValue] = useState('');

  const [isConfirmingDeleteSubject, setIsConfirmingDeleteSubject] = useState(false);
  const [isDeletingSubject, setIsDeletingSubject] = useState(false);

  // Sync primary branch into multi-branch checkboxes when opening Add Subject
  useEffect(() => {
    if (isAddingSubject) {
      if (category === 'btech' && branch && !isFirstYear) {
        setSelectedExtraBranches([branch]);
      } else {
        setSelectedExtraBranches([]);
      }
      setIncludeBsmsForNewSubject(category === 'bsms');
      setDuplicateAlertMatches([]);
      setIgnoredDuplicateCheckKey('');
    }
  }, [isAddingSubject, category, branch, isFirstYear]);

  const activeDbSemester = useMemo(() => {
    if (!category) return '';
    return getDbSemester(category, semester, isFirstYear ? 'ALL' : branch);
  }, [category, semester, branch, isFirstYear]);

  // Pre-detect shared common subject hint while typing in Add Subject
  const detectedCommonSubject = useMemo(() => {
    const q = newSubjectName.trim() || newSubjectCode.trim();
    if (q.length < 3) return null;
    return findSharedCommonSubject(q, activeDbSemester || undefined) || null;
  }, [newSubjectName, newSubjectCode, activeDbSemester]);

  // Detect if the currently SELECTED subject in the dropdown is shared across multiple branches
  const activeSharedSubject = useMemo(() => {
    const effectiveName = isOeSelected && oeSubject ? oeSubject : subject;
    if (!effectiveName || isOeSelected) return null;
    return findSharedCommonSubject(effectiveName, activeDbSemester || undefined) || null;
  }, [subject, oeSubject, isOeSelected, activeDbSemester]);

  // Celebration modal state for 1st contribution / league upgrades
  const [celebrationData, setCelebrationData] = useState<{
    isOpen: boolean;
    contributorName: string;
    coins: number;
    isFirst: boolean;
    isPending: boolean;
    tierName?: string;
  } | null>(null);

  // Derived data
  const categoryYears = useMemo(() => {
    if (category === 'bba') return BBA_YEARS;
    if (category === 'bsms') return BSMS_YEARS;
    if (category === 'bpharma') return BPHARMA_YEARS;
    if (category === 'mba') return MBA_YEARS;
    return BTECH_YEARS;
  }, [category]);

  const availableSemesters = category ? getSemesters(category, year) : [];
  const availableSubjects = useMemo(() => {
    const targetBranch = isFirstYear ? 'ALL' : branch;
    const renamedMap = buildMergedRenamedMap(remoteRenamedSubjects);
    const rawBase = (
      isFirstYear
        ? getSubjects(category || 'btech', semester || 'ALL-First Year (All Subjects)', 'ALL')
        : (category && semester
            ? getSubjects(category, semester, branch)
            : [])
    )
      .map(s => {
        const resolved = resolveRenamedSubject(s.name, renamedMap);
        return resolved !== s.name ? { ...s, name: resolved, fullName: resolved } : s;
      })
      .filter(s =>
        !isSubjectDeleted(s.name, category, semester, targetBranch, remoteDeletedSubjects) &&
        !isSubjectCrossCategoryMismatch(s.name, category)
      );

    // Deduplicate base subjects strictly (preferring entries with a course code)
    const merged: SubjectInfo[] = [];
    rawBase.forEach(item => {
      const existingIdx = merged.findIndex(
        m => m.name.toLowerCase() === item.name.toLowerCase() || (item.type !== 'pyqs' && item.type !== 'assignments' && m.type !== 'pyqs' && m.type !== 'assignments' && matchesSubject(item.name, m.name))
      );
      if (existingIdx === -1) {
        merged.push(item);
      } else {
        const existingCode = parseSubjectNameAndCode(merged[existingIdx].name).code;
        const nextCode = parseSubjectNameAndCode(item.name).code;
        if (!existingCode && nextCode) {
          merged[existingIdx] = item;
        }
      }
    });

    if (merged.length === 0 && remoteCustomSubjects.length === 0) return [];

    // Merge remote custom subjects (deduplicating via matchesSubject; prefer coded canonical name)
    const specialIdx = merged.findIndex(s => s.type === 'pyqs' || s.type === 'assignments');
    const toAdd: SubjectInfo[] = [];

    remoteCustomSubjects.forEach(rs => {
      const resolved = resolveRenamedSubject(rs.name, renamedMap);
      if (
        isSubjectDeleted(resolved, category, semester, targetBranch, remoteDeletedSubjects) ||
        isSubjectDeleted(rs.name, category, semester, targetBranch, remoteDeletedSubjects)
      ) {
        return;
      }
      if (isSubjectCrossCategoryMismatch(resolved, category)) return;
      const mergedIdx = merged.findIndex(m => matchesSubject(resolved, m.name) || m.name.toLowerCase() === resolved.toLowerCase());
      if (mergedIdx !== -1) {
        const existingCode = parseSubjectNameAndCode(merged[mergedIdx].name).code;
        const nextCode = parseSubjectNameAndCode(resolved).code;
        if (!existingCode && nextCode && merged[mergedIdx].type !== 'pyqs' && merged[mergedIdx].type !== 'assignments') {
          merged[mergedIdx] = { ...merged[mergedIdx], name: resolved, fullName: rs.fullName || resolved };
        }
        return;
      }
      const addIdx = toAdd.findIndex(t => matchesSubject(resolved, t.name) || t.name.toLowerCase() === resolved.toLowerCase());
      if (addIdx === -1) {
        toAdd.push({ name: resolved, fullName: rs.fullName || resolved });
      } else {
        const existingCode = parseSubjectNameAndCode(toAdd[addIdx].name).code;
        const nextCode = parseSubjectNameAndCode(resolved).code;
        if (!existingCode && nextCode) {
          toAdd[addIdx] = { name: resolved, fullName: rs.fullName || resolved };
        }
      }
    });

    if (toAdd.length > 0) {
      const insertAt = specialIdx >= 0 ? specialIdx : merged.length;
      merged.splice(insertAt, 0, ...toAdd);
    }
    return merged;
  }, [isFirstYear, category, semester, branch, remoteCustomSubjects, remoteDeletedSubjects, remoteRenamedSubjects, customRefresh]);

  const handleCategoryChange = (val: string) => {
    setCategory(val);
    setBranch('');
    setBranchType('');
    setYear('');
    setSemester('');
    setSubject('');
    setOeSubject('');
    const targetCat = CATEGORIES.find(c => c.id === val);
    setActiveStep(targetCat?.hasYears ? 2 : (targetCat?.hasSemesters ? 4 : 7));
  };

  const handleYearChange = (val: string) => {
    setYear(val);
    setOeSubject('');
    if ((category === 'btech' || category === 'bsms') && val === '1st') {
      setBranchType('all');
      setSemester('ALL-First Year (All Subjects)');
      setSubject('');
      setBranch('');
      setActiveStep(6);
    } else {
      setBranchType('');
      setSemester('');
      setSubject('');
      setBranch('');
      setActiveStep(4);
    }
  };

  const handleBranchTypeChange = (val: 'engineering' | 'technology') => {
    setBranchType(val);
    setSemester('');
    setSubject('');
    setOeSubject('');
    setActiveStep(4);
  };

  const handleSemesterChange = (val: string) => {
    setSemester(val);
    setSubject('');
    setOeSubject('');
    if (category === 'btech' && !isFirstYear) {
      setActiveStep(5);
    } else {
      setActiveStep(6);
    }
  };

  const handleBranchChange = (val: string) => {
    setBranch(val);
    setSubject('');
    setOeSubject('');
    setActiveStep(6);
  };

  const isOeSubjectValue = (val: string) => {
    if (!val) return false;
    const s = val.trim().toLowerCase();
    return (
      s === 'oe-iii' ||
      s === 'oe3' ||
      s === 'oe iii' ||
      s === 'oe-3' ||
      s === 'open elective-iii' ||
      s === 'open elective iii' ||
      s.includes('oe-iii') ||
      s.includes('oe3') ||
      s.includes('elective-iii') ||
      s.includes('elective iii') ||
      s === 'oe-ii' ||
      s === 'oe2' ||
      s === 'oe ii' ||
      s === 'oe-2' ||
      s === 'open elective-ii' ||
      s === 'open elective ii' ||
      s.includes('oe-ii') ||
      s.includes('oe2') ||
      s.includes('elective-ii') ||
      s.includes('elective ii') ||
      s === 'open elective-i' ||
      s === 'open elective i' ||
      s === 'open elective' ||
      s === 'oe-i' ||
      s === 'oe1' ||
      s === 'oe i' ||
      s === 'oe-1' ||
      s.includes('oe-i') ||
      s.includes('oe1') ||
      s.includes('elective-i') ||
      s.includes('elective i') ||
      ((semester === '7th Semester' || semester === '8th Semester' || semester === '5th Semester' || semester === '6th Semester') &&
        (s.includes('open elective') || s.includes('oe')))
    );
  };

  const handleSubjectChange = (val: string) => {
    setSubject(val);
    setOeSubject('');
    if (materialType === 'syllabus' || materialType === 'instructions') {
      setMaterialType('notes');
    }
    if (isOeSubjectValue(val)) {
      // Keep on Step 6 so user can pick their specific Open Elective subject from the secondary dropdown
      setActiveStep(6);
    } else {
      // Normal subject selected: proceed to Step 7 (Upload details) and scroll down
      setActiveStep(7);
      scrollToRef(detailsRef);
    }
  };

  const handleOeSubjectChange = (val: string) => {
    setOeSubject(val);
    setActiveStep(7);
    scrollToRef(detailsRef);
  };

  const toggleExtraBranch = (code: string) => {
    setSelectedExtraBranches((prev) =>
      prev.includes(code) ? prev.filter((b) => b !== code) : [...prev, code]
    );
  };

  const commitSaveNewSubject = async (finalSubjectName: string, commonCode?: string) => {
    setIsSavingNewSubject(true);
    try {
      const targetBranches =
        category === 'btech' && !isFirstYear
          ? (selectedExtraBranches.length > 0 ? selectedExtraBranches : (branch ? [branch] : []))
          : undefined;
      await saveCustomSubject(
        category,
        semester,
        isFirstYear ? undefined : branch,
        {
          name: finalSubjectName,
          fullName: finalSubjectName,
        },
        user,
        {
          targetBranches,
          includeBsms: includeBsmsForNewSubject && category !== 'bsms',
          commonCode: commonCode || parseSubjectNameAndCode(finalSubjectName).code || undefined,
        }
      );
      setSubject(finalSubjectName);
      setIsAddingSubject(false);
      setNewSubjectName('');
      setNewSubjectCode('');
      setDuplicateAlertMatches([]);
      setIgnoredDuplicateCheckKey('');
      setCustomRefresh(c => c + 1);
      const branchSummary =
        targetBranches && targetBranches.length > 0
          ? `${targetBranches.join(', ')}${includeBsmsForNewSubject ? ', BS-MS' : ''}`
          : (includeBsmsForNewSubject ? 'BS-MS' : (branch || category.toUpperCase()));
      toast({
        title: "Subject Created! 🎓",
        description: `"${finalSubjectName}" is now live in ${branchSummary}!`,
      });
    } finally {
      setIsSavingNewSubject(false);
    }
  };

  const handleSaveNewSubject = async (forceIgnoreDuplicates = false) => {
    if (!isOwner) return;
    const trimmedName = newSubjectName.trim();
    const trimmedCode = newSubjectCode.trim();
    if (!trimmedName) {
      toast({ title: "Name required", description: "Please enter a subject name.", variant: "destructive" });
      return;
    }
    if (!trimmedCode) {
      toast({
        title: "Subject Code required",
        description: "Please enter a unique subject code (e.g. NCT, DHS 301, DCS 102) so every subject stays uniquely identified.",
        variant: "destructive",
      });
      return;
    }

    const checkKey = `${trimmedName.toLowerCase()}::${trimmedCode.toLowerCase()}`;
    if (!forceIgnoreDuplicates && ignoredDuplicateCheckKey !== checkKey) {
      setCheckingDuplicates(true);
      try {
        const matches = await findSimilarSubjectsAcrossCatalog(
          trimmedName,
          trimmedCode,
          getAllCatalogSubjectEntries()
        );
        if (matches.length > 0) {
          setDuplicateAlertMatches(matches);
          setCheckingDuplicates(false);
          return;
        }
      } finally {
        setCheckingDuplicates(false);
      }
    }

    const finalSubjectName = formatSubjectWithCode(trimmedName, trimmedCode);
    await commitSaveNewSubject(finalSubjectName, trimmedCode);
  };

  const handleAcceptExistingSubject = async (match: SimilarSubjectMatch) => {
    const canonicalName = match.code
      ? formatSubjectWithCode(match.baseName, match.code)
      : match.subject;
    await commitSaveNewSubject(canonicalName, match.code || undefined);
  };

  const handleSaveRenameSubject = async () => {
    if (!isOwner) return;
    const trimmedName = renameValue.trim();
    if (!trimmedName) {
      toast({ title: "Name required", description: "Please enter a subject name.", variant: "destructive" });
      return;
    }
    const finalSubjectName = formatSubjectWithCode(trimmedName, renameCodeValue);
    if (finalSubjectName === subject) {
      setIsRenamingSubject(false);
      return;
    }
    const old = subject;
    await saveRenamedSubject(old, finalSubjectName, {
      category,
      semester,
      branch: isFirstYear ? undefined : branch,
      user,
    });
    setSubject(finalSubjectName);
    setIsRenamingSubject(false);
    setCustomRefresh(c => c + 1);
    toast({ title: "Subject Updated! ✏️", description: `Updated "${old}" to "${finalSubjectName}".` });
  };

  const canDeleteSelectedSubject = useMemo(() => {
    if (!subject) return false;
    const lower = subject.trim().toLowerCase();
    if (
      lower === 'previous year questions' ||
      lower === 'previous year questions (pyqs)' ||
      lower === 'all mid & ese pyqs' ||
      lower === 'assignments' ||
      lower === 'assignments - all subjects' ||
      lower === 'syllabus' ||
      lower === 'instructions' ||
      isOeSelected
    ) {
      return false;
    }
    return true;
  }, [subject, isOeSelected]);

  const [staticSubjectNotesCount, setStaticSubjectNotesCount] = useState(0);
  const [staticSubjectUrls, setStaticSubjectUrls] = useState<string[]>([]);

  useEffect(() => {
    if (!subject || !semester) {
      setStaticSubjectNotesCount(0);
      setStaticSubjectUrls([]);
      return;
    }
    let cancelled = false;
    const semNumMatch = String(semester).match(/(\d+)/);
    const semNum = semNumMatch ? semNumMatch[1] : '';
    if (!semNum || category !== 'btech') {
      setStaticSubjectNotesCount(0);
      setStaticSubjectUrls([]);
      return;
    }
    import('@/data/semesterSubjectsCatalog')
      .then((mod) => {
        if (cancelled) return;
        const catalog = mod.SEMESTER_SUBJECTS_CATALOG?.[semNum] || [];
        const branchUpper = (branch || '').trim().toUpperCase();
        const branchMatches = (branches: string[]) => {
          if (!Array.isArray(branches) || branches.length === 0) return false;
          if (!branchUpper) return true;
          return branches.some((b) => {
            const bu = b.toUpperCase();
            if (bu === branchUpper) return true;
            if (bu === 'CSE/IT' && (branchUpper === 'CSE' || branchUpper === 'IT' || branchUpper === 'CSE-AIML')) return true;
            return false;
          });
        };

        // Argument order MUST be matchesSubject(selectedSubject, entry.name, entry.id)
        // so entry.id acronym is only compared against the selected subject, never entry.name itself!
        const matchedEntries = catalog.filter(
          (entry) =>
            branchMatches(entry.branches) &&
            matchesSubject(subject, entry.name, entry.id)
        );

        const urlSet = new Set<string>();
        matchedEntries.forEach((entry) => {
          (entry.notes || []).forEach((n) => {
            const url = (n?.url || '').trim();
            if (url && url !== '#') urlSet.add(url);
          });
        });

        const urls = Array.from(urlSet);
        setStaticSubjectUrls(urls);
        setStaticSubjectNotesCount(urls.length);
      })
      .catch(() => {
        if (!cancelled) {
          setStaticSubjectNotesCount(0);
          setStaticSubjectUrls([]);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [category, semester, branch, subject]);

  const uploadedSubjectNotesCount = useMemo(() => {
    if (!subject) return 0;
    return remoteApprovedRows.filter(row => matchesSubject(row.subject, subject)).length;
  }, [subject, remoteApprovedRows]);

  const selectedSubjectNotesCount = useMemo(() => {
    if (!subject) return 0;
    const uploadedRows = remoteApprovedRows.filter(row => matchesSubject(row.subject, subject));
    const uploadedUrls = new Set(uploadedRows.map(r => (r.file_url || '').trim()).filter(Boolean));
    const uniqueStaticCount = staticSubjectUrls.filter(u => !uploadedUrls.has(u)).length;
    return uploadedRows.length + uniqueStaticCount;
  }, [subject, remoteApprovedRows, staticSubjectUrls]);

  const handleRequestDeleteSubject = () => {
    if (!isOwner || !subject || !canDeleteSelectedSubject) return;
    setIsAddingSubject(false);
    setIsRenamingSubject(false);
    setIsConfirmingDeleteSubject(true);
  };

  const handleConfirmDeleteSubject = async () => {
    if (!isOwner || !subject) return;
    setIsDeletingSubject(true);
    try {
      const targetSub = subject;
      const hadNotes = selectedSubjectNotesCount > 0;
      const scopeLabel = [category?.toUpperCase(), isFirstYear ? '1st Year' : branch, isFirstYear ? '' : semester]
        .filter(Boolean)
        .join(' • ');
      await deleteSubject(targetSub, category, semester, isFirstYear ? 'ALL' : branch, user);
      setSubject('');
      setIsConfirmingDeleteSubject(false);
      setCustomRefresh(c => c + 1);
      toast({
        title: hadNotes ? "Subject Removed from This Section" : "Subject Deleted! 🗑️",
        description: hadNotes
          ? `"${targetSub}" was removed from ${scopeLabel} page & dropdown only. Its notes were NOT deleted and other branches/semesters remain untouched.`
          : `"${targetSub}" has been removed from ${scopeLabel} page & dropdown.`,
      });
    } catch (err: any) {
      toast({ title: "Delete Failed", description: err?.message || "Could not delete subject.", variant: "destructive" });
    } finally {
      setIsDeletingSubject(false);
    }
  };

  const MAX_ADMIN_UPLOAD_BYTES = 30 * 1024 * 1024;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (selected) {
      if (selected.type !== 'application/pdf') {
        toast({ title: 'Invalid file', description: 'Only PDF files are accepted.', variant: 'destructive' });
        return;
      }
      if (!isOwner && selected.size > MAX_ADMIN_UPLOAD_BYTES) {
        toast({ title: 'File too large', description: 'Maximum file size is 30MB.', variant: 'destructive' });
        return;
      }
      setFile(selected);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const droppedFile = e.dataTransfer.files[0];
    if (droppedFile?.type === 'application/pdf') {
      if (!isOwner && droppedFile.size > MAX_ADMIN_UPLOAD_BYTES) {
        toast({ title: 'File too large', description: 'Maximum file size is 30MB.', variant: 'destructive' });
        return;
      }
      setFile(droppedFile);
    } else {
      toast({ title: 'Invalid file', description: 'Only PDF files are accepted.', variant: 'destructive' });
    }
  };

  const derivedMaterialType = 
    subject === 'Syllabus' ? 'syllabus' :
    subject === 'Instructions' ? 'instructions' :
    subject === 'Previous Year Questions' || subject === 'Previous Year Questions (PYQs)' ? 'pyqs' :
    subject === 'Assignments' || subject === 'Assignments - All Subjects' ? 'assignments' :
    ['dsa', 'coding', 'webdev', 'placement'].includes(category) ? 'notes' :
    null;

  const finalMaterialType = derivedMaterialType || materialType;
  const isInstructionsMode = finalMaterialType === 'instructions';
  const isSyllabusMode = finalMaterialType === 'syllabus';
  const isPlaylistMode = finalMaterialType === 'playlist';

  // Returns null if valid, or a friendly reason string if not
  const getValidationError = (): string | null => {
    if (!user) return 'You are not logged in. Please re-login and try again.';
    if (!category) return 'Please select a category.';
    if (selectedCategory?.hasYears && !year) return 'Please select a year.';
    if (selectedCategory?.hasSemesters && !isFirstYear && !semester) return 'Please select a semester.';
    if (selectedCategory?.hasBranches && !isFirstYear && !branch) return 'Please select a branch.';
    if (availableSubjects.length > 0 && !subject && !isInstructionsMode && !isSyllabusMode) {
      return 'Please select a subject.';
    }
    if (isOeSelected && !oeSubject && !isInstructionsMode) {
      return `Please choose your ${isOeISelected ? 'O.E-I' : 'O.E-II'} subject.`;
    }

    if (isInstructionsMode) {
      if (!instrTitle.trim()) return 'Please enter an instructions title.';
      const hasAnyPoint = instrPoints.some(p => p.text.trim().length > 0 || p.heading.trim().length > 0);
      if (!hasAnyPoint) return 'Please add at least one instruction point.';
      return null;
    }

    if (isPlaylistMode) {
      if (!title.trim()) return 'Please enter a playlist or video name.';
      const urlVal = playlistUrl.trim();
      if (!urlVal || !/^https?:\/\/.+/i.test(urlVal)) {
        return 'Please enter a valid YouTube playlist or video URL (starting with https://).';
      }
      return null;
    }

    if (isPyqMode) {
      if (!pyqAcademicYear) return 'Please select PYQ academic year.';
      if (pyqExamType === 'Other' && !pyqCustomTitle.trim()) return 'Please enter a custom PYQ title.';
    } else {
      if (!title.trim()) return 'Please enter a title.';
    }
    if (!file) return 'Please choose a PDF file to upload.';
    return null;
  };

  const updateQueueItem = (id: string, patch: Partial<UploadQueueItem>) => {
    setUploadQueue(prev => prev.map(item => (item.id === id ? { ...item, ...patch } : item)));
  };

  const removeQueueItem = (id: string) => {
    if (processingJobRef.current === id) return;
    setUploadQueue(prev => prev.filter(q => !(q.id === id && (q.status === 'queued' || q.status === 'error'))));
  };

  const processQueueItem = async (job: UploadQueueItem) => {
    const { payload } = job;
    updateQueueItem(job.id, { status: 'uploading', progress: 3, errorMessage: undefined });

    try {
      let currentUser = user;
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        if (sessionData?.session?.user) {
          currentUser = sessionData.session.user;
        }
      } catch {}

      if (!currentUser) {
        const { data: authData } = await supabase.auth.getUser();
        currentUser = authData?.user ?? null;
      }

      const dbSemester = getDbSemester(payload.category, payload.semester, payload.isFirstYear ? 'ALL' : payload.branch);
      const fileExt = (payload.file.name.split('.').pop() || 'pdf').toLowerCase();
      const safeCat = payload.category || 'misc';
      const safeBranch = payload.branch || 'general';
      const safeSem = payload.semester || 'misc';
      const rand = Math.random().toString(36).slice(2, 10);
      const filePath = `${safeCat}/${safeBranch}/${safeSem}/${Date.now()}-${rand}.${fileExt}`;

      const { filePath: uploadedPath, publicUrl: uploadedPublicUrl, storage: uploadedStorage } = await uploadFileWithProgress({
        bucket: 'study-materials',
        filePath,
        file: payload.file,
        onProgress: (pct) => {
          updateQueueItem(job.id, { progress: pct, status: 'uploading' });
        },
      });

      updateQueueItem(job.id, { status: 'saving', progress: 97 });

      const resolvedFileUrl =
        uploadedPublicUrl ||
        supabase.storage.from('study-materials').getPublicUrl(uploadedPath).data.publicUrl;

      let previousCount = 0;
      let alreadyInContributorList = false;
      try {
        const uId = currentUser?.id;
        const uEmail = currentUser?.email?.toLowerCase();
        const uName = (currentUser?.user_metadata?.first_name || currentUser?.email?.split('@')[0] || '').toLowerCase().trim();

        const { data: contribList } = await (supabase as any)
          .from('contributors')
          .select('id, name, coins');

        if (contribList && Array.isArray(contribList)) {
          const matched = contribList.find((c: any) => {
            const cName = (c.name || '').toLowerCase().trim();
            return cName === uName || (uName && cName.includes(uName)) || (uName && uName.includes(cName));
          });
          if (matched) {
            alreadyInContributorList = true;
            previousCount = Number(matched.coins) || 0;
          }
        }

        if (!alreadyInContributorList && (uId || uEmail)) {
          const { count } = await supabase
            .from('notes')
            .select('id', { count: 'exact', head: true })
            .or(`uploaded_by.eq.${uId},user_email.eq.${uEmail}`);
          previousCount = count || 0;
        }
      } catch (cErr) {
        console.warn('Could not check contribution count:', cErr);
      }

      const targetSubject =
        payload.isOeSelected && payload.oeSubject
          ? payload.oeSubject
          : payload.isSyllabusMode
            ? (payload.subject && payload.subject !== 'Syllabus' && payload.subject !== 'Instructions'
                ? payload.subject
                : 'Syllabus')
            : (payload.subject || payload.category);

      // Resolve target uploader identity (Owner can attribute uploads to another admin)
      const selfName = currentUser?.user_metadata?.first_name || currentUser?.email?.split('@')[0] || 'Admin';
      const selfEmail = currentUser?.email || 'admin@studyhub.com';
      const selfId = currentUser?.id || 'admin';
      let finalUploadedBy = selfId;
      let finalUserEmail = selfEmail;
      let finalUserName = selfName;

      if (isOwner && payload.uploaderOverride?.email) {
        finalUserEmail = payload.uploaderOverride.email;
        finalUserName = payload.uploaderOverride.name || payload.uploaderOverride.email.split('@')[0];
        if (payload.uploaderOverride.uploadedBy) {
          finalUploadedBy = payload.uploaderOverride.uploadedBy;
        } else {
          try {
            const { data: matchedProfile } = await (supabase as any)
              .from('profiles')
              .select('id')
              .ilike('email', finalUserEmail)
              .maybeSingle();
            if (matchedProfile?.id) {
              finalUploadedBy = matchedProfile.id;
            }
          } catch {
            // fallback keeps owner id while user_email matches admin's MySubmissions query
          }
        }
      }

      const { data: insertedNote, error: insertError } = await supabase
        .from('notes')
        .insert({
          title: payload.finalTitle,
          subject: targetSubject,
          semester: dbSemester,
          material_type: payload.finalMaterialType,
          year: payload.year || null,
          description: payload.finalDescription,
          file_url: resolvedFileUrl,
          file_name: payload.file.name,
          uploaded_by: finalUploadedBy,
          user_email: finalUserEmail,
          user_name: finalUserName,
          status: isOwner ? 'approved' : 'pending',
          approved: isOwner ? true : false,
          approved_at: isOwner ? new Date().toISOString() : null,
          approved_by: isOwner ? currentUser?.id : null,
        })
        .select('id')
        .maybeSingle();

      if (insertError) {
        if (uploadedStorage === 'r2') {
          await deleteFileFromR2(resolvedFileUrl).catch(() => {});
        } else {
          await supabase.storage.from('study-materials').remove([uploadedPath]).catch(() => {});
        }
        throw insertError;
      }

      if (isOwner && payload.markAsBest) {
        const recNote = { id: insertedNote?.id, url: resolvedFileUrl, title: payload.finalTitle };
        if (!isRecommended(recNote)) {
          await toggleRecommendation(recNote);
        }
      }

      clearCachePrefix('notes');
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('studyhub_notes_updated'));
      }

      const newTotalCount = previousCount + 1;
      const prevTier = previousCount > 0 ? getLeagueUpgradeInfo(previousCount).tierName : null;
      const nextLeague = getLeagueUpgradeInfo(newTotalCount);
      const isFirstPending = !alreadyInContributorList && previousCount === 0;
      const tierChanged = !isFirstPending && prevTier !== null && prevTier !== nextLeague.tierName;

      if (isFirstPending || tierChanged) {
        setCelebrationData({
          isOpen: true,
          contributorName: currentUser?.user_metadata?.first_name || currentUser?.email?.split('@')[0] || 'Contributor',
          coins: newTotalCount,
          isFirst: isFirstPending,
          isPending: !isOwner,
          tierName: nextLeague.badgeLabel,
        });
      }

      updateQueueItem(job.id, { status: 'done', progress: 100 });
      onUploadSuccess?.();

      setTimeout(() => {
        setUploadQueue(prev => prev.filter(item => item.id !== job.id));
      }, 2000);
    } catch (error: any) {
      console.error('[UploadQueue] Failed:', error);
      let errMsg = error?.message || 'Failed to upload file';
      if (errMsg === 'Failed to fetch' || errMsg.includes('fetch')) {
        errMsg = 'Connection glitch or upload timed out. Retry when online.';
      }
      updateQueueItem(job.id, { status: 'error', errorMessage: errMsg });
      toast({ title: `Upload failed: ${payload.finalTitle}`, description: errMsg, variant: 'destructive' });
    } finally {
      processingJobRef.current = null;
    }
  };

  useEffect(() => {
    if (processingJobRef.current) return;
    const isRunning = uploadQueue.some(item => item.status === 'uploading' || item.status === 'saving');
    if (isRunning) return;
    const nextQueued = uploadQueue.find(item => item.status === 'queued');
    if (!nextQueued) return;
    processingJobRef.current = nextQueued.id;
    processQueueItem(nextQueued);
  }, [uploadQueue]);

  const handleSubmit = async () => {
    const validationError = getValidationError();
    if (validationError) {
      toast({ title: 'Missing info', description: validationError, variant: 'destructive' });
      return;
    }

    // Fast path for non-PDF modes (Instructions & Playlists)
    if (isInstructionsMode || isPlaylistMode) {
      setUploading(true);
      try {
        let currentUser = user;
        try {
          const { data: sessionData } = await supabase.auth.getSession();
          if (sessionData?.session?.user) {
            currentUser = sessionData.session.user;
          }
        } catch {}

        if (!currentUser) {
          const { data: authData } = await supabase.auth.getUser();
          currentUser = authData?.user ?? null;
        }

        const dbSemester = getDbSemester(category, semester, isFirstYear ? 'ALL' : branch);

        // Resolve owner-selected uploader attribution if any
        const selfName = currentUser?.user_metadata?.first_name || currentUser?.email?.split('@')[0] || 'Admin';
        const selfEmail = currentUser?.email || 'admin@studyhub.com';
        let finalUploadedBy = currentUser?.id || 'admin';
        let finalUserEmail = selfEmail;
        let finalUserName = selfName;
        const chosenAdmin =
          isOwner && selectedUploaderEmail !== '__self__'
            ? adminUploaders.find(a => a.email === selectedUploaderEmail)
            : null;
        if (chosenAdmin) {
          finalUserEmail = chosenAdmin.email;
          finalUserName = chosenAdmin.name;
          try {
            const { data: matchedProfile } = await (supabase as any)
              .from('profiles')
              .select('id')
              .ilike('email', chosenAdmin.email)
              .maybeSingle();
            if (matchedProfile?.id) {
              finalUploadedBy = matchedProfile.id;
            }
          } catch {
            // fallback keeps owner id while user_email matches admin's MySubmissions query
          }
        }

        if (isInstructionsMode) {
          const finalInstrTitle = instrTitle.trim();
          const serializedInstr = serializeInstructionsPayload(instrIntro, instrPoints);

          const { error: instrInsertError } = await supabase.from('notes').insert({
            title: finalInstrTitle,
            subject: 'Instructions',
            semester: dbSemester,
            material_type: 'instructions',
            year: year || null,
            description: serializedInstr,
            file_url: 'instruction://point-wise',
            file_name: 'instructions.json',
            uploaded_by: finalUploadedBy,
            user_email: finalUserEmail,
            user_name: finalUserName,
            status: isOwner ? 'approved' : 'pending',
            approved: isOwner ? true : false,
            approved_at: isOwner ? new Date().toISOString() : null,
            approved_by: isOwner ? currentUser?.id : null,
          });

          if (instrInsertError) throw instrInsertError;

          clearCachePrefix('notes');
          if (typeof window !== 'undefined') {
            window.dispatchEvent(new Event('studyhub_notes_updated'));
          }

          toast({
            title: isOwner ? '📋 Instructions Published!' : '📤 Instructions Submitted!',
            description: isOwner
              ? 'Point-wise instructions are now live under the Instructions button on the branch page.'
              : 'Your instructions have been submitted for owner approval.',
          });

          setInstrTitle('');
          setInstrIntro('');
          setInstrPoints([{ heading: '', text: '' }]);
          setActiveStep(7);
          onUploadSuccess?.();
          return;
        }

        if (isPlaylistMode) {
          const cleanUrl = playlistUrl.trim();
          const finalPlaylistTitle = title.trim();
          const targetSubject = isOeSelected && oeSubject ? oeSubject : (subject || category);
          const oeDesc = isOeSelected ? `Open Elective: ${oeSubject} (${isOeIIISelected ? 'OE-III' : isOeIISelected ? 'OE-II' : 'OE-I'})` : null;
          const playlistDesc = [
            `playlist_type:${playlistType}`,
            description.trim(),
            oeDesc,
          ]
            .filter(Boolean)
            .join(' | ');

          const { data: insertedPlaylist, error: plError } = await supabase
            .from('notes')
            .insert({
              title: finalPlaylistTitle,
              subject: targetSubject,
              semester: dbSemester,
              material_type: 'playlist',
              year: year || null,
              description: playlistDesc || null,
              file_url: cleanUrl,
              file_name: playlistType === 'oneshot' ? 'playlist_oneshot' : 'playlist_detailed',
              uploaded_by: finalUploadedBy,
              user_email: finalUserEmail,
              user_name: finalUserName,
              status: isOwner ? 'approved' : 'pending',
              approved: isOwner ? true : false,
              approved_at: isOwner ? new Date().toISOString() : null,
              approved_by: isOwner ? currentUser?.id : null,
            })
            .select('id')
            .maybeSingle();

          if (plError) throw plError;

          if (isOwner && markAsBest) {
            const recNote = { id: insertedPlaylist?.id, url: cleanUrl, title: finalPlaylistTitle };
            if (!isRecommended(recNote)) {
              await toggleRecommendation(recNote);
            }
          }

          clearCachePrefix('notes');
          if (typeof window !== 'undefined') {
            window.dispatchEvent(new Event('studyhub_notes_updated'));
          }

          toast({
            title: isOwner ? '🎬 Playlist Published!' : '📤 Playlist Submitted!',
            description: isOwner
              ? `"${finalPlaylistTitle}" (${playlistType === 'oneshot' ? 'One Shot' : 'Detailed'}) is now live on the subject card.`
              : 'Your playlist link has been submitted for owner approval.',
          });

          setTitle('');
          setPlaylistUrl('');
          setDescription('');
          setMarkAsBest(false);
          setActiveStep(7);
          onUploadSuccess?.();
          return;
        }
      } catch (error: any) {
        console.error('[UploadMaterial] Failed:', error);
        toast({ title: 'Upload failed', description: error?.message || 'Failed to publish.', variant: 'destructive' });
      } finally {
        setUploading(false);
      }
      return;
    }

    // Non-blocking sequential PDF upload queue: enqueue immediately and clear per-file fields!
    const selectedFile = file!;
    const finalTitle = effectiveTitle.trim();
    const oeDescription = isOeSelected ? `Open Elective: ${oeSubject} (${isOeIIISelected ? 'OE-III' : isOeIISelected ? 'OE-II' : 'OE-I'})` : null;
    const finalDescription = description.trim()
      ? (oeDescription ? `${description.trim()} | ${oeDescription}` : description.trim())
      : oeDescription;

    const chosenAdmin =
      isOwner && selectedUploaderEmail !== '__self__'
        ? adminUploaders.find(a => a.email === selectedUploaderEmail)
        : null;

    const jobId = `job_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const newJob: UploadQueueItem = {
      id: jobId,
      title: finalTitle,
      fileName: selectedFile.name,
      fileSizeMb: (selectedFile.size / (1024 * 1024)).toFixed(1),
      status: 'queued',
      progress: 0,
      payload: {
        file: selectedFile,
        category,
        branch,
        semester,
        year,
        subject,
        oeSubject,
        isFirstYear,
        isOeSelected,
        isOeISelected,
        isSyllabusMode,
        finalMaterialType,
        finalTitle,
        finalDescription,
        markAsBest,
        uploaderOverride: chosenAdmin
          ? { name: chosenAdmin.name, email: chosenAdmin.email }
          : null,
      },
    };

    setUploadQueue(prev => [...prev, newJob]);
    setQueueCollapsed(false);

    // Reset only per-file fields so admin can immediately queue the next PDF
    setTitle('');
    setDescription('');
    setFile(null);
    setPyqExamType('');
    setPyqCustomTitle('');
    setMarkAsBest(false);
    if (!pyqAcademicYear) setPyqAcademicYear('2024-25');
    setActiveStep(7);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const activeQueueJob = uploadQueue.find(item => item.status === 'uploading' || item.status === 'saving');
  const pendingQueueCount = uploadQueue.filter(item => item.status === 'queued' || item.status === 'uploading' || item.status === 'saving').length;

  // ── Interactive Navigation Path Trail ─────────────────────────────────
  const pathSteps = useMemo(() => {
    const steps: { label: string; step: number; sub: string }[] = [];
    if (selectedCategory) {
      steps.push({ label: selectedCategory.label, step: 1, sub: 'Course' });
    }
    if (selectedCategory?.hasYears && year) {
      steps.push({
        label: categoryYears.find(y => y.id === year)?.label || `${year} Year`,
        step: 2,
        sub: 'Year',
      });
    }
    if (isFirstYear && branchType) {
      steps.push({
        label: branchType === 'all' ? 'All Branches' : branchType === 'engineering' ? 'Engineering Cycle' : 'Technology Cycle',
        step: 3,
        sub: 'Cycle',
      });
    }
    if (semester && (!selectedCategory?.hasYears || (selectedCategory?.hasYears && !isFirstYear))) {
      steps.push({ label: semester, step: 4, sub: 'Semester' });
    }
    if (!isFirstYear && branch) {
      steps.push({
        label: BTECH_BRANCHES.find(b => b.code === branch)?.code || branch,
        step: 5,
        sub: 'Branch',
      });
    }
    if (subject) {
      steps.push({
        label: isOeSelected && oeSubject ? `${subject} (${oeSubject})` : subject,
        step: 6,
        sub: 'Subject',
      });
    }
    if (activeStep === 7) {
      steps.push({ label: 'Upload PDF & Details', step: 7, sub: 'Upload' });
    }
    return steps;
  }, [selectedCategory, year, categoryYears, isFirstYear, branchType, semester, branch, subject, isOeSelected, oeSubject, activeStep]);

  return (
    <div className="border border-border bg-card shadow-sm rounded-lg p-3 sm:p-5 md:p-6 space-y-4">
      {/* Form Envelope Header */}
      <div className="border-b border-border pb-3 flex items-center justify-between flex-wrap gap-2">
        <h2 className="text-base sm:text-lg font-extrabold text-foreground flex items-center gap-2">
          <Upload className="h-4 w-4 sm:h-5 sm:w-5 text-primary shrink-0" />
          Upload Study Material
        </h2>
        <Badge variant="outline" className="border-primary/40 text-primary font-bold text-[10px] sm:text-[11px] px-2.5 py-0.5 rounded-md">
          STEP-BY-STEP UPLOADER
        </Badge>
      </div>

      {/* Interactive Selection Path Trail */}
      {pathSteps.length > 0 && (
        <div className="bg-slate-900 text-slate-100 dark:bg-slate-950 p-2 sm:p-2.5 rounded-lg border border-slate-800 shadow-sm flex items-center gap-1.5 flex-wrap text-xs">
          <span className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-slate-400 mr-1 flex items-center gap-1 shrink-0">
            <BookOpen className="h-3.5 w-3.5 text-blue-400" />
            Path:
          </span>
          {pathSteps.map((item, i) => {
            const isCurrent = item.step === activeStep;
            return (
              <div key={item.step} className="flex items-center gap-1 sm:gap-1.5">
                {i > 0 && <ChevronRight className="h-3.5 w-3.5 text-slate-600 shrink-0" />}
                <button
                  type="button"
                  onClick={() => setActiveStep(item.step)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                    isCurrent
                      ? 'bg-blue-600 text-white shadow-xs ring-1 ring-blue-400/50 font-bold'
                      : 'bg-slate-800/90 hover:bg-slate-700 text-slate-300 hover:text-white'
                  }`}
                  title={`Click to edit ${item.sub}`}
                >
                  <span className="opacity-60 text-[10px] uppercase font-mono">{i + 1}.</span>
                  <span>{item.label}</span>
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Step 1: Category */}
      {activeStep === 1 && (
        <div className="border border-border/80 rounded-lg p-3 sm:p-4 bg-card space-y-3 shadow-xs">
          <Label className="text-sm sm:text-base font-bold flex items-center gap-2 text-foreground">
            <span className="w-6 h-6 bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 rounded-md flex items-center justify-center text-[11px] font-bold shadow-xs shrink-0">1</span>
            Select Category / Degree Program
          </Label>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 sm:gap-2.5">
            {CATEGORIES.map(cat => {
              const isSelected = category === cat.id;
              return (
                <div
                  key={cat.id}
                  onClick={() => handleCategoryChange(cat.id)}
                  className={`group cursor-pointer rounded-lg border px-2.5 py-2.5 sm:px-3.5 sm:py-3 transition-all duration-150 flex items-center gap-2 sm:gap-2.5 ${
                    isSelected
                      ? 'border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-slate-100 dark:text-slate-900 shadow-sm'
                      : 'border-border bg-card hover:border-slate-500/50 hover:bg-muted/40'
                  }`}
                >
                  <div
                    className={`w-8 h-8 rounded-md flex items-center justify-center shrink-0 transition-colors ${
                      isSelected
                        ? 'bg-white/20 text-white dark:bg-slate-900/10 dark:text-slate-900'
                        : 'bg-muted text-foreground group-hover:bg-slate-800 group-hover:text-white dark:group-hover:bg-slate-200 dark:group-hover:text-slate-900'
                    }`}
                  >
                    {ICON_MAP[cat.icon] || <BookOpen className="h-4 w-4" />}
                  </div>
                  <p className="text-xs sm:text-sm font-bold leading-snug">{cat.label}</p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Step 2: Year */}
      {selectedCategory?.hasYears && (
        <div className="space-y-3" ref={yearRef}>
          {year && activeStep !== 2 ? (
            <div
              onClick={() => setActiveStep(2)}
              className="flex items-center justify-between p-2.5 sm:p-3.5 rounded-lg sm:rounded-xl border border-emerald-500/30 bg-emerald-500/10 cursor-pointer hover:bg-emerald-500/15 transition-all shadow-xs"
            >
              <div className="flex items-center gap-3">
                <div className="w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-emerald-600 text-white flex items-center justify-center text-[10px] sm:text-xs font-bold shrink-0">✓</div>
                <div>
                  <p className="text-[10px] sm:text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold uppercase tracking-wider">Step 2: Academic Year Selected</p>
                  <p className="text-xs sm:text-sm font-bold text-foreground">{categoryYears.find(y => y.id === year)?.label}</p>
                </div>
              </div>
              <span className="text-[11px] sm:text-xs text-emerald-600 dark:text-emerald-400 font-semibold hover:underline">Change</span>
            </div>
          ) : (
            <div className="border border-border/80 rounded-lg p-3.5 sm:p-5 bg-muted/20 space-y-3 sm:space-y-4">
              <Label className="text-sm sm:text-base font-bold flex items-center gap-2 text-foreground">
                <span className="w-6 h-6 sm:w-7 sm:h-7 bg-primary text-primary-foreground rounded-md flex items-center justify-center text-[11px] sm:text-xs font-bold shadow-sm shrink-0">2</span>
                Select Year
              </Label>
              <div className={`grid grid-cols-2 ${categoryYears.length >= 5 ? 'sm:grid-cols-5' : categoryYears.length === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-4'} gap-3`}>
                {categoryYears.map(y => (
                  <Card
                    key={y.id}
                    className={`cursor-pointer transition-all duration-200 text-center border-border bg-card ${
                      year === y.id
                        ? 'ring-2 ring-primary bg-primary/10 border-primary'
                        : 'hover:border-primary/40 hover:bg-muted/50'
                    }`}
                    onClick={() => handleYearChange(y.id)}
                  >
                    <CardContent className="p-2.5 sm:p-3.5">
                      <div className="text-sm sm:text-base font-extrabold text-primary">{y.label}</div>
                      <div className="text-[10px] sm:text-xs text-muted-foreground mt-0.5 sm:mt-1">
                        {y.semesters.filter(s => !s.includes('(All Subjects)')).join(' & ')}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Step 3 (1st year): Branch Type */}
      {isFirstYear && category === 'btech' && activeStep === 3 && (
        <div className="space-y-3" ref={branchRef}>
          <div className="border border-border/80 rounded-lg p-3.5 sm:p-5 bg-card space-y-3 sm:space-y-4 shadow-xs">
            <div className="flex items-center justify-between">
              <Label className="text-sm sm:text-base font-bold flex items-center gap-2 text-foreground">
                <span className="w-6 h-6 sm:w-7 sm:h-7 bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 rounded-md flex items-center justify-center text-[11px] sm:text-xs font-bold shadow-sm shrink-0">3</span>
                Select 1st Year Branch Cycle
              </Label>
              <button
                type="button"
                onClick={() => setActiveStep(2)}
                className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1 font-semibold cursor-pointer"
              >
                <ArrowLeft className="h-3 w-3" /> Back
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Card
                className={`cursor-pointer transition-all duration-200 text-center border-border bg-card ${
                  branchType === 'all' || branchType === ''
                    ? 'ring-2 ring-primary bg-primary/10 border-primary'
                    : 'hover:border-primary/40 hover:bg-muted/50'
                }`}
                onClick={() => handleBranchTypeChange('all' as any)}
              >
                <CardContent className="p-2.5 sm:p-3.5">
                  <div className="text-xs sm:text-sm font-bold text-primary">All Branches (Unified) ⭐</div>
                  <div className="text-[11px] text-muted-foreground mt-0.5">Recommended (All Revised Subjects)</div>
                </CardContent>
              </Card>
              <Card
                className={`cursor-pointer transition-all duration-200 text-center border-border bg-card ${
                  branchType === 'engineering'
                    ? 'ring-2 ring-primary bg-primary/10 border-primary'
                    : 'hover:border-primary/40 hover:bg-muted/50'
                }`}
                onClick={() => handleBranchTypeChange('engineering')}
              >
                <CardContent className="p-2.5 sm:p-3.5">
                  <div className="text-xs sm:text-sm font-bold text-primary">Engineering Cycle</div>
                  <div className="text-[11px] text-muted-foreground mt-0.5">CSE, IT, ME, CE, ET, EE</div>
                </CardContent>
              </Card>
              <Card
                className={`cursor-pointer transition-all duration-200 text-center border-border bg-card ${
                  branchType === 'technology'
                    ? 'ring-2 ring-primary bg-primary/10 border-primary'
                    : 'hover:border-primary/40 hover:bg-muted/50'
                }`}
                onClick={() => handleBranchTypeChange('technology')}
              >
                <CardContent className="p-2.5 sm:p-3.5">
                  <div className="text-xs sm:text-sm font-bold text-primary">Technology Cycle</div>
                  <div className="text-[11px] text-muted-foreground mt-0.5">CHE, PT, PL, FT, OT, LFT, BE</div>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      )}

      {/* Step 3/4: Semester */}
      {((selectedCategory?.hasYears ? (year && !isFirstYear) : selectedCategory?.hasSemesters) && availableSemesters.length > 0) && activeStep === 4 && (
        <div className="space-y-3" ref={semesterRef}>
          <div className="border border-border/80 rounded-lg p-3.5 sm:p-5 bg-card space-y-3 sm:space-y-4 shadow-xs">
            <div className="flex items-center justify-between">
              <Label className="text-sm sm:text-base font-bold flex items-center gap-2 text-foreground">
                <span className="w-6 h-6 sm:w-7 sm:h-7 bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 rounded-md flex items-center justify-center text-[11px] sm:text-xs font-bold shadow-sm shrink-0">
                  {selectedCategory?.hasYears ? '3' : '2'}
                </span>
                Select Semester
              </Label>
              <button
                type="button"
                onClick={() => setActiveStep(selectedCategory?.hasYears ? 2 : 1)}
                className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1 font-semibold cursor-pointer"
              >
                <ArrowLeft className="h-3 w-3" /> Back
              </button>
            </div>
            <div className={`grid ${availableSemesters.length >= 3 ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-2'} gap-3`}>
              {availableSemesters.map(sem => (
                <Card
                  key={sem}
                  className={`cursor-pointer transition-all duration-200 text-center border-border bg-card ${
                    semester === sem
                      ? 'ring-2 ring-primary bg-primary/10 border-primary'
                      : 'hover:border-primary/40 hover:bg-muted/50'
                  }`}
                  onClick={() => handleSemesterChange(sem)}
                >
                  <CardContent className="p-2.5 sm:p-3.5">
                    <div className="text-xs sm:text-sm font-bold text-primary">{sem}</div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Step 4/5: Branch (BTech only, NOT 1st year) */}
      {category === 'btech' && !isFirstYear && activeStep === 5 && (
        <div className="space-y-3">
          <div className="border border-border/80 rounded-lg p-3.5 sm:p-5 bg-card space-y-3 sm:space-y-4 shadow-xs">
            <div className="flex items-center justify-between">
              <Label className="text-sm sm:text-base font-bold flex items-center gap-2 text-foreground">
                <span className="w-6 h-6 sm:w-7 sm:h-7 bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 rounded-md flex items-center justify-center text-[11px] sm:text-xs font-bold shadow-sm shrink-0">4</span>
                Select Engineering Branch
              </Label>
              <button
                type="button"
                onClick={() => setActiveStep(4)}
                className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1 font-semibold cursor-pointer"
              >
                <ArrowLeft className="h-3 w-3" /> Back
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-3 pb-24 sm:pb-0">
              {BTECH_BRANCHES.map(b => (
                <button
                  key={b.code}
                  type="button"
                  className={`w-full text-left rounded-lg border cursor-pointer touch-manipulation select-none transition-all duration-150 active:scale-[0.98] p-3 min-h-[56px] relative z-10 bg-card ${
                    branch === b.code
                      ? 'ring-2 ring-primary bg-primary/10 border-primary'
                      : 'border-border hover:border-primary/40 hover:bg-muted/50'
                  }`}
                  onClick={() => handleBranchChange(b.code)}
                >
                  <div className="text-xs sm:text-sm font-bold text-primary">{b.code}</div>
                  <div className="text-[10px] sm:text-xs text-muted-foreground line-clamp-1 mt-0.5">{b.fullName}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Step 5/6: Subject */}
      {activeStep === 6 && (
        <div className="space-y-3" ref={subjectRef}>
            <div className="border border-border/80 rounded-lg p-3.5 sm:p-5 bg-muted/20 space-y-3 sm:space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <Label className="text-sm sm:text-base font-bold flex items-center gap-2 text-foreground">
                  <span className="w-6 h-6 sm:w-7 sm:h-7 bg-primary text-primary-foreground rounded-md flex items-center justify-center text-[11px] sm:text-xs font-bold shadow-sm shrink-0">
                    {category === 'btech' ? '5' : '3'}
                  </span>
                  Select Subject
                </Label>
                {isOwner && (
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setIsAddingSubject(!isAddingSubject);
                        setIsRenamingSubject(false);
                      }}
                      className="text-xs h-8 px-2.5 bg-primary/10 hover:bg-primary/20 border-primary/40 text-primary font-semibold flex items-center gap-1.5 shadow-sm"
                    >
                      {isAddingSubject ? (
                        <>
                          <X className="h-3.5 w-3.5 mr-1" />
                          Cancel
                        </>
                      ) : (
                        <>
                          <Plus className="h-3.5 w-3.5 mr-1" />
                          Add Subject (Owner)
                        </>
                      )}
                    </Button>
                    {subject && (
                      <>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            const parsed = parseSubjectNameAndCode(subject);
                            setRenameValue(parsed.name);
                            setRenameCodeValue(parsed.code);
                            setIsRenamingSubject(!isRenamingSubject);
                            setIsAddingSubject(false);
                            setIsConfirmingDeleteSubject(false);
                          }}
                          className="text-xs h-8 px-2.5 border-amber-500/40 text-amber-600 dark:text-amber-400 hover:bg-amber-500/15 font-semibold flex items-center gap-1.5 shadow-sm"
                        >
                          <Pencil className="h-3.5 w-3.5 mr-1" />
                          Edit
                        </Button>
                        {canDeleteSelectedSubject && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={handleRequestDeleteSubject}
                            className="text-xs h-8 px-2.5 border-red-500/40 text-red-600 dark:text-red-400 hover:bg-red-500/15 font-semibold flex items-center gap-1.5 shadow-sm cursor-pointer"
                            title={
                              selectedSubjectNotesCount > 0
                                ? `Remove from this branch/semester only (${selectedSubjectNotesCount} file(s) kept safe)`
                                : 'Remove subject from this branch/semester (0 files)'
                            }
                          >
                            <Trash2 className="h-3.5 w-3.5 mr-1" />
                            {selectedSubjectNotesCount > 0 ? 'Remove' : 'Delete'}
                          </Button>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>

              {/* Owner: Confirm Delete / Remove Subject Box (Branch-Scoped Only) */}
              {isOwner && isConfirmingDeleteSubject && subject && (
                <div className={`p-4 rounded-xl border space-y-3 animate-in fade-in duration-200 ${
                  selectedSubjectNotesCount > 0
                    ? 'border-amber-500/50 bg-amber-500/10'
                    : 'border-red-500/40 bg-red-500/10'
                }`}>
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <p className={`text-xs font-bold flex items-center gap-1.5 ${
                      selectedSubjectNotesCount > 0
                        ? 'text-amber-700 dark:text-amber-300'
                        : 'text-red-600 dark:text-red-400'
                    }`}>
                      <Trash2 className="h-3.5 w-3.5" />
                      {selectedSubjectNotesCount > 0
                        ? 'Warning: Remove Subject from This Branch Only?'
                        : 'Confirm Subject Removal'}
                    </p>
                    <Badge
                      variant="outline"
                      className={`text-[10px] ${
                        selectedSubjectNotesCount > 0
                          ? 'border-amber-500/50 text-amber-700 dark:text-amber-300'
                          : 'border-red-500/40 text-red-600 dark:text-red-400'
                      }`}
                    >
                      {selectedSubjectNotesCount} {selectedSubjectNotesCount === 1 ? 'File' : 'Files'}
                    </Badge>
                  </div>
                  {selectedSubjectNotesCount > 0 ? (
                    <p className="text-xs text-foreground leading-relaxed">
                      <span className="font-bold underline">{subject}</span> currently has{' '}
                      <span className="font-bold">
                        {selectedSubjectNotesCount} {selectedSubjectNotesCount === 1 ? 'file' : 'files'}
                        {staticSubjectNotesCount > 0 && uploadedSubjectNotesCount > 0
                          ? ` (${staticSubjectNotesCount} curated + ${uploadedSubjectNotesCount} uploaded)`
                          : staticSubjectNotesCount > 0
                            ? ' (curated)'
                            : ' (uploaded)'}
                      </span>.
                      Are you sure you want to remove it from{' '}
                      <span className="font-bold">
                        {isFirstYear ? '1st Year' : `${branch || category?.toUpperCase()} • ${semester}`}
                      </span>
                      ? It will be hidden <span className="font-semibold">ONLY from this branch/semester page &amp; dropdown</span> — its notes will <span className="font-semibold">NOT</span> be deleted and other branches/semesters will remain untouched.
                    </p>
                  ) : (
                    <p className="text-xs text-foreground leading-relaxed">
                      Are you sure you want to remove <span className="font-bold underline">{subject}</span> from{' '}
                      <span className="font-bold">
                        {isFirstYear ? '1st Year' : `${branch || category?.toUpperCase()} • ${semester}`}
                      </span>
                      ? It will be hidden only from this branch/semester page and dropdown.
                    </p>
                  )}
                  <div className="flex justify-end gap-2 pt-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setIsConfirmingDeleteSubject(false)}
                      disabled={isDeletingSubject}
                      className="h-8 text-xs"
                    >
                      Cancel
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      onClick={handleConfirmDeleteSubject}
                      disabled={isDeletingSubject}
                      className={`h-8 text-xs text-white font-semibold px-4 ${
                        selectedSubjectNotesCount > 0
                          ? 'bg-amber-600 hover:bg-amber-700'
                          : 'bg-red-600 hover:bg-red-700'
                      }`}
                    >
                      {isDeletingSubject ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" /> : <Trash2 className="h-3.5 w-3.5 mr-1" />}
                      {selectedSubjectNotesCount > 0 ? 'Yes, Remove from This Branch' : 'Confirm Remove'}
                    </Button>
                  </div>
                </div>
              )}

              {/* Owner: Add Subject Form */}
              {isOwner && isAddingSubject && (
                <div className="p-3.5 sm:p-4 rounded-xl border border-primary/30 bg-primary/5 space-y-3.5 animate-in fade-in duration-200">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <p className="text-xs font-bold text-primary flex items-center gap-1.5 flex-wrap">
                      <Sparkles className="h-3.5 w-3.5 shrink-0" /> Add New Subject
                      <span className="text-muted-foreground font-normal">
                        ({category?.toUpperCase()} {branch ? `• ${branch}` : ''} • {semester})
                      </span>
                    </p>
                    <Badge variant="outline" className="text-[10px] border-primary/30 text-primary">
                      Owner Only
                    </Badge>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-[11px] font-semibold text-foreground/80 block mb-1">
                        Subject Name <span className="text-red-500">*</span>
                      </label>
                      <Input
                        placeholder={category === 'bba' ? "e.g. Principles of Management" : "e.g. Mass Transfer Operations"}
                        value={newSubjectName}
                        onChange={(e) => {
                          setNewSubjectName(e.target.value);
                          setDuplicateAlertMatches([]);
                        }}
                        className="h-10 sm:h-9 text-xs bg-background"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-foreground/80 block mb-1">
                        Subject Code <span className="text-red-500">*</span>
                      </label>
                      <Input
                        placeholder={category === 'bba' ? "e.g. BBA 101" : "e.g. NCT / DCS 102 / MTO"}
                        value={newSubjectCode}
                        onChange={(e) => {
                          setNewSubjectCode(e.target.value);
                          setDuplicateAlertMatches([]);
                        }}
                        className="h-10 sm:h-9 text-xs bg-background"
                      />
                    </div>
                  </div>

                  {/* Quick Common Subject Hint */}
                  {detectedCommonSubject && (
                    <div className="p-2.5 rounded-lg border border-sky-500/30 bg-sky-500/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px]">
                      <span className="text-sky-800 dark:text-sky-200">
                        💡 <strong>{detectedCommonSubject.canonicalName}</strong> is common across{' '}
                        <span className="font-mono font-bold">{detectedCommonSubject.branches.filter(b => !['CSE', 'IT', 'CSE-AIML'].includes(b)).join(', ')}</span>.
                      </span>
                      {category === 'btech' && !isFirstYear && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            const btechOnly = detectedCommonSubject.branches.filter(b => BTECH_BRANCHES.some(br => br.code === b) && !['CSE', 'IT', 'CSE-AIML'].includes(b));
                            setSelectedExtraBranches(Array.from(new Set([...(branch ? [branch] : []), ...btechOnly])));
                            if (detectedCommonSubject.branches.includes('BSMS')) setIncludeBsmsForNewSubject(true);
                          }}
                          className="h-7 px-2.5 text-[10px] font-bold border-sky-500/40 text-sky-700 dark:text-sky-300 shrink-0"
                        >
                          Tick All Common Branches
                        </Button>
                      )}
                    </div>
                  )}

                  {/* Multi-branch Creation Checkboxes */}
                  {category === 'btech' && !isFirstYear && (
                    <div className="p-3 rounded-lg border border-border/80 bg-background/80 space-y-2.5">
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <p className="text-[11px] font-bold text-foreground">
                          Create in multiple branches at once (tick to include):
                        </p>
                        <div className="flex items-center flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedExtraBranches(Array.from(new Set([...(branch ? [branch] : []), 'BE', 'FT', 'OT', 'PT', 'PL', 'LFT', 'BT'])))}
                            className="text-[10px] px-2 py-0.5 rounded border border-border hover:bg-muted font-semibold cursor-pointer"
                          >
                            MTO Group
                          </button>
                          <button
                            type="button"
                            onClick={() => setSelectedExtraBranches(Array.from(new Set([...(branch ? [branch] : []), 'BE', 'CHE', 'FT', 'OT', 'PT', 'PL', 'LFT'])))}
                            className="text-[10px] px-2 py-0.5 rounded border border-border hover:bg-muted font-semibold cursor-pointer"
                          >
                            Chemical Group
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedExtraBranches(branch ? [branch] : []);
                              setIncludeBsmsForNewSubject(false);
                            }}
                            className="text-[10px] px-2 py-0.5 rounded border border-border hover:bg-muted font-semibold text-muted-foreground cursor-pointer"
                          >
                            Reset
                          </button>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {BTECH_BRANCHES.map((b) => {
                          const checked = selectedExtraBranches.includes(b.code);
                          const isCurrent = b.code === branch;
                          return (
                            <label
                              key={b.code}
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-[11px] font-semibold cursor-pointer select-none transition-colors ${
                                checked
                                  ? 'bg-primary text-primary-foreground border-primary shadow-xs'
                                  : 'bg-card text-foreground border-border hover:bg-muted'
                              }`}
                            >
                              <input
                                type="checkbox"
                                className="sr-only"
                                checked={checked}
                                onChange={() => toggleExtraBranch(b.code)}
                              />
                              <span>{checked ? '✓' : '+'}</span>
                              <span>{b.code}</span>
                              {isCurrent && <span className="text-[9px] opacity-80">(current)</span>}
                            </label>
                          );
                        })}
                        <label
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-[11px] font-semibold cursor-pointer select-none transition-colors ${
                            includeBsmsForNewSubject
                              ? 'bg-purple-600 text-white border-purple-600 shadow-xs'
                              : 'bg-card text-foreground border-border hover:bg-muted'
                          }`}
                        >
                          <input
                            type="checkbox"
                            className="sr-only"
                            checked={includeBsmsForNewSubject}
                            onChange={() => setIncludeBsmsForNewSubject(v => !v)}
                          />
                          <span>{includeBsmsForNewSubject ? '✓' : '+'}</span>
                          <span>BS-MS</span>
                        </label>
                      </div>
                      <p className="text-[10px] text-muted-foreground">
                        Selected ({selectedExtraBranches.length + (includeBsmsForNewSubject ? 1 : 0)}):{' '}
                        <span className="font-semibold text-foreground">
                          {[...selectedExtraBranches, ...(includeBsmsForNewSubject ? ['BS-MS'] : [])].join(', ') || 'None'}
                        </span>
                      </p>
                    </div>
                  )}

                  {/* Professional Duplicate / Existing Subject Alert */}
                  {duplicateAlertMatches.length > 0 && (
                    <div className="p-3.5 rounded-xl border-2 border-amber-500/60 bg-amber-500/10 space-y-2.5 animate-in fade-in duration-200">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2">
                          <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                          <div>
                            <p className="text-xs font-extrabold text-amber-900 dark:text-amber-200">
                              Similar Subject Already Exists in Database!
                            </p>
                            <p className="text-[11px] text-amber-800/90 dark:text-amber-300/90 mt-0.5">
                              Do you think this subject is the same as an existing one? Accepting it links the same canonical name &amp; code so existing notes stay visible across branches.
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const checkKey = `${newSubjectName.trim().toLowerCase()}::${newSubjectCode.trim().toLowerCase()}`;
                            setIgnoredDuplicateCheckKey(checkKey);
                            setDuplicateAlertMatches([]);
                          }}
                          className="p-1 rounded hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 cursor-pointer shrink-0"
                          title="Dismiss alert"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                        {duplicateAlertMatches.map((m, idx) => (
                          <div
                            key={`${m.subject}-${idx}`}
                            className="p-2.5 rounded-lg border border-amber-500/30 bg-background/90 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <p className="text-xs">
                                <span className="font-bold text-foreground">{m.baseName}</span>
                                {m.code && (
                                  <span className="text-muted-foreground font-normal ml-1.5">-- {m.code}</span>
                                )}
                              </p>
                              <p className="text-[10px] text-muted-foreground mt-0.5 truncate">
                                Found in: {m.semesters.slice(0, 4).join(', ')}
                                {m.semesters.length > 4 ? ` +${m.semesters.length - 4} more` : ''}
                                {m.notesCount > 0 ? ` • ${m.notesCount} file(s)` : ' • catalog'}
                              </p>
                            </div>
                            <Button
                              type="button"
                              size="sm"
                              disabled={isSavingNewSubject}
                              onClick={() => handleAcceptExistingSubject(m)}
                              className="h-8 px-3 text-[11px] font-bold bg-emerald-600 hover:bg-emerald-700 text-white shrink-0"
                            >
                              Accept &amp; Link
                            </Button>
                          </div>
                        ))}
                      </div>

                      <div className="flex justify-end gap-2 pt-1 border-t border-amber-500/20">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={isSavingNewSubject}
                          onClick={() => {
                            const checkKey = `${newSubjectName.trim().toLowerCase()}::${newSubjectCode.trim().toLowerCase()}`;
                            setIgnoredDuplicateCheckKey(checkKey);
                            setDuplicateAlertMatches([]);
                            handleSaveNewSubject(true);
                          }}
                          className="h-8 text-[11px] font-semibold"
                        >
                          Ignore &amp; Add Separately
                        </Button>
                      </div>
                    </div>
                  )}

                  <div className="flex justify-end gap-2 pt-1 flex-wrap">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setIsAddingSubject(false);
                        setDuplicateAlertMatches([]);
                      }}
                      className="h-9 sm:h-8 text-xs"
                    >
                      Cancel
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      disabled={checkingDuplicates || isSavingNewSubject}
                      onClick={() => handleSaveNewSubject(false)}
                      className="h-9 sm:h-8 text-xs bg-primary hover:bg-primary/90 text-primary-foreground font-semibold px-4"
                    >
                      {checkingDuplicates || isSavingNewSubject ? (
                        <><Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" /> Checking...</>
                      ) : (
                        'Save & Select Subject'
                      )}
                    </Button>
                  </div>
                </div>
              )}

              {/* Owner: Edit / Rename Subject Form */}
              {isOwner && isRenamingSubject && subject && (
                <div className="p-4 rounded-xl border border-amber-500/30 bg-amber-500/5 space-y-3 animate-in fade-in duration-200">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-bold text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
                      <Pencil className="h-3.5 w-3.5" /> Edit Subject: <span className="font-extrabold underline">{subject}</span>
                    </p>
                    <Badge variant="outline" className="text-[10px] border-amber-500/40 text-amber-600 dark:text-amber-400">
                      Owner Only
                    </Badge>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-[11px] font-semibold text-foreground/80 block mb-1">
                        Subject Name <span className="text-red-500">*</span>
                      </label>
                      <Input
                        placeholder={category === 'bba' ? "e.g. Principles of Management" : "Enter subject name"}
                        value={renameValue}
                        onChange={(e) => setRenameValue(e.target.value)}
                        className="h-9 text-xs bg-background"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-foreground/80 block mb-1">
                        Subject Code (Optional)
                      </label>
                      <Input
                        placeholder={category === 'bba' ? "e.g. BBA 101" : "e.g. DCS 102"}
                        value={renameCodeValue}
                        onChange={(e) => setRenameCodeValue(e.target.value)}
                        className="h-9 text-xs bg-background"
                      />
                    </div>
                  </div>
                  <p className="text-[10px] text-muted-foreground">
                    ⚡ This updates both the subject name and code, and synchronizes existing notes in the database.
                  </p>
                  <div className="flex justify-end gap-2 pt-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setIsRenamingSubject(false)}
                      className="h-8 text-xs"
                    >
                      Cancel
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      onClick={handleSaveRenameSubject}
                      className="h-8 text-xs bg-amber-600 hover:bg-amber-700 text-white font-semibold px-4"
                    >
                      Save Changes
                    </Button>
                  </div>
                </div>
              )}

              <Select value={subject} onValueChange={handleSubjectChange}>
                <SelectTrigger className="h-11 sm:h-11 bg-background border-border text-foreground text-xs sm:text-sm">
                  <SelectValue placeholder={availableSubjects.length > 0 ? "Choose subject" : "No subjects yet — click + Add Subject"} />
                </SelectTrigger>
                <SelectContent className="bg-card border-border text-foreground max-h-64 z-[9999]">
                  {availableSubjects.map(s => {
                    const parsed = parseSubjectNameAndCode(s.name, s.fullName);
                    const displayCode = parsed.code;
                    const shared = findSharedCommonSubject(s.name, activeDbSemester || undefined);
                    return (
                      <SelectItem key={s.name} value={s.name} className="hover:bg-muted">
                        <span className="font-semibold text-foreground">{parsed.name || s.name}</span>
                        {displayCode ? (
                          <span className="text-muted-foreground/70 font-normal ml-1.5">-- {displayCode}</span>
                        ) : s.name !== s.fullName && s.fullName ? (
                          <span className="text-muted-foreground/60 font-normal ml-1.5">-- {s.fullName}</span>
                        ) : null}
                        {shared && (
                          <span className="ml-2 inline-flex items-center text-[9px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/30">
                            Common ({shared.branches.length})
                          </span>
                        )}
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>

              {/* Auto-Linked Shared Common Subject Indicator (Step 6) */}
              {activeSharedSubject && (
                <div className="p-3 rounded-xl border border-sky-500/40 bg-sky-500/10 flex items-start gap-2.5 text-xs animate-in fade-in duration-200">
                  <Link2 className="h-4 w-4 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" />
                  <div className="space-y-1 min-w-0">
                    <p className="font-bold text-sky-900 dark:text-sky-200">
                      Common Subject — Auto-Linked Across {activeSharedSubject.branches.length} Branches!
                    </p>
                    <p className="text-[11px] text-sky-800/90 dark:text-sky-300/90 leading-relaxed">
                      Anything you upload here (Notes, Book, PYQ, Assignment, Lab File, Subject Syllabus, or Playlist) will <span className="font-bold">automatically appear in all {activeSharedSubject.branches.length} branches</span> — no need to upload separately:
                    </p>
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {activeSharedSubject.branches.map((br) => (
                        <span
                          key={br}
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                            br === branch
                              ? 'bg-sky-600 text-white border-sky-600'
                              : 'bg-background text-sky-700 dark:text-sky-300 border-sky-500/40'
                          }`}
                        >
                          {br === 'BSMS' ? 'BS-MS' : br}
                          {br === branch ? ' (selected)' : ''}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Quick Branch-Level Actions: Syllabus & Point-wise Instructions */}
              {selectedCategory?.hasSemesters && (
                <div className="pt-2 border-t border-border/70">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground mb-2">
                    Or Upload Branch / Semester Page-Level Resources:
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setSubject('Syllabus');
                        setOeSubject('');
                        setMaterialType('syllabus');
                        setTitle(`${branch ? branch + ' ' : ''}${isFirstYear ? '1st Year' : semester} Syllabus`.trim());
                        setActiveStep(7);
                        scrollToRef(detailsRef);
                      }}
                      className="flex items-center gap-2.5 p-2.5 rounded-xl border border-teal-500/30 bg-teal-500/5 hover:bg-teal-500/15 text-left transition-all cursor-pointer"
                    >
                      <div className="w-8 h-8 rounded-lg bg-teal-600 text-white flex items-center justify-center shrink-0">
                        <FileText className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-foreground">Overall {isFirstYear ? 'Year' : 'Semester'} Syllabus</p>
                        <p className="text-[10px] text-muted-foreground truncate">Top card of page (select subject above for subject syllabus)</p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setSubject('Instructions');
                        setOeSubject('');
                        setMaterialType('instructions');
                        setInstrTitle(`${branch ? branch + ' ' : ''}${isFirstYear ? '1st Year' : semester} — Preparation Instructions`.trim());
                        setActiveStep(7);
                        scrollToRef(detailsRef);
                      }}
                      className="flex items-center gap-2.5 p-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/5 hover:bg-emerald-500/15 text-left transition-all cursor-pointer"
                    >
                      <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
                        <ListChecks className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-foreground">Add Point-wise Instructions</p>
                        <p className="text-[10px] text-muted-foreground truncate">Shows in header Instructions button</p>
                      </div>
                    </button>
                  </div>
                </div>
              )}

              {/* Secondary dropdown when Open Elective-I, II, or III is selected */}
              {isOeSelected && (
                <div className="mt-4 p-4 sm:p-5 rounded-lg border-2 border-primary/40 bg-primary/5 space-y-3 animate-in fade-in slide-in-from-top-2 duration-300">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <Label className="text-sm font-bold flex items-center gap-2 text-foreground">
                      <span className="w-6 h-6 bg-primary text-primary-foreground rounded-md flex items-center justify-center text-xs font-bold shadow-xs">
                        ★
                      </span>
                      {isOeIIISelected ? 'Choose your O.E-III Subject' : isOeIISelected ? 'Choose your O.E-II Subject' : 'Choose your O.E-I Subject'}
                    </Label>
                    <Badge variant="outline" className="text-[10px] font-bold uppercase tracking-wider bg-background border-primary/30 text-primary rounded-md">
                      {isOeIIISelected ? 'Open Elective-III' : isOeIISelected ? 'Open Elective-II' : 'Open Elective-I'}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Select which specific {isOeIIISelected ? 'O.E-III' : isOeIISelected ? 'O.E-II' : 'O.E-I'} elective subject you want to upload study notes or PYQs for:
                  </p>
                  <Select value={oeSubject} onValueChange={handleOeSubjectChange}>
                    <SelectTrigger className="h-10 sm:h-11 bg-background border-primary/50 text-foreground font-semibold shadow-xs text-xs sm:text-sm">
                      <SelectValue placeholder={isOeIIISelected ? "Choose your O.E-III Subject (16 Courses)" : isOeIISelected ? "Choose your O.E-II Subject (15 Courses)" : "Choose your O.E-I Subject"} />
                    </SelectTrigger>
                    <SelectContent className="bg-card border-border text-foreground max-h-64 z-[9999]">
                      {availableOeSubjects.map(oe => {
                        const parsed = parseSubjectNameAndCode(oe.name, oe.fullName);
                        return (
                          <SelectItem key={oe.id} value={oe.name} className="hover:bg-muted font-medium">
                            <span className="font-semibold text-foreground">{parsed.name || oe.name}</span>
                            {parsed.code && (
                              <span className="text-muted-foreground/70 font-normal ml-1.5">-- {parsed.code}</span>
                            )}
                          </SelectItem>
                        );
                      })}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {/* Allow proceeding directly when a subject (and OE subject if OE) is already selected */}
              {subject && (!isOeSelected || oeSubject) && (
                <div className="pt-2 flex justify-end">
                  <Button
                    type="button"
                    onClick={() => {
                      setActiveStep(7);
                      scrollToRef(detailsRef);
                    }}
                    className="h-9 px-4 text-xs font-bold gap-1.5 bg-primary text-primary-foreground hover:bg-primary/90 shadow-sm cursor-pointer"
                  >
                    <span>Continue to Upload PDF</span>
                    <ChevronRight className="h-3.5 w-3.5" />
                  </Button>
                </div>
              )}
            </div>
        </div>
      )}
      {/* Step 6 / Final Upload Details Section */}
      {activeStep === 7 && (
        <div className="border border-border/80 rounded-lg p-3.5 sm:p-5 bg-muted/20 space-y-4 text-foreground" ref={detailsRef}>
          <div className="flex items-center justify-between flex-wrap gap-2 border-b border-border pb-3">
            <Label className="text-sm sm:text-base font-extrabold flex items-center gap-2.5 text-foreground">
              <span className="w-7 h-7 bg-primary text-primary-foreground rounded-md flex items-center justify-center text-xs font-bold shadow-sm shrink-0">
                {category === 'btech' ? (availableSubjects.length > 0 ? '6' : '5') : 
                 selectedCategory?.hasSemesters ? (availableSubjects.length > 0 ? '4' : '3') : '2'}
              </span>
              Upload Material Details
            </Label>
            <div className="flex items-center gap-2">
              {availableSubjects.length > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setActiveStep(6)}
                  className="h-8 text-xs font-semibold rounded-md cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5 mr-1" /> Change Subject
                </Button>
              )}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setCategory(''); setBranch(''); setBranchType(''); setYear(''); setSemester(''); setSubject(''); setOeSubject('');
                  setMaterialType('notes'); setInstrTitle(''); setInstrIntro(''); setInstrPoints([{ heading: '', text: '' }]);
                  setTitle(''); setDescription(''); setFile(null); setPyqExamType(''); setPyqCustomTitle(''); setMarkAsBest(false);
                  if (fileInputRef.current) fileInputRef.current.value = '';
                  setActiveStep(1);
                }}
                className="h-8 text-xs font-semibold text-muted-foreground hover:text-foreground rounded-md cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5 mr-1" /> Start Over
              </Button>
            </div>
          </div>

          {/* Shared Common Subject Sync Notice (Step 7) */}
          {activeSharedSubject && !isInstructionsMode && (
            <div className="p-3 rounded-xl border border-sky-500/40 bg-sky-500/10 flex items-start gap-2.5 text-xs">
              <Link2 className="h-4 w-4 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" />
              <div className="space-y-1 min-w-0">
                <p className="font-bold text-sky-900 dark:text-sky-200">
                  Uploading Once → Syncs to All {activeSharedSubject.branches.length} Common Branches
                </p>
                <div className="flex flex-wrap gap-1">
                  {activeSharedSubject.branches.map((br) => (
                    <span
                      key={br}
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                        br === branch
                          ? 'bg-sky-600 text-white border-sky-600'
                          : 'bg-background text-sky-700 dark:text-sky-300 border-sky-500/40'
                      }`}
                    >
                      {br === 'BSMS' ? 'BS-MS' : br}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Material Type Selection */}
          {(!derivedMaterialType || derivedMaterialType === 'syllabus' || derivedMaterialType === 'instructions') && (
            <div className="space-y-1.5">
              <Label className="text-xs sm:text-sm font-semibold text-foreground">Select Resource / Material Type</Label>
              <div className="flex flex-wrap gap-2">
                <Badge
                  variant={finalMaterialType === 'notes' ? 'default' : 'outline'}
                  className={`cursor-pointer rounded-md px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-semibold transition-all ${
                    finalMaterialType === 'notes' 
                      ? 'bg-blue-600 text-white shadow-sm' 
                      : 'hover:bg-muted border-border text-foreground'
                  }`}
                  onClick={() => {
                    if (subject === 'Syllabus' || subject === 'Instructions') setSubject('');
                    setMaterialType('notes');
                  }}
                >
                  <FileText className="h-3.5 w-3.5 mr-1.5" />
                  Notes
                </Badge>
                <Badge
                  variant={finalMaterialType === 'assignments' ? 'default' : 'outline'}
                  className={`cursor-pointer rounded-md px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-semibold transition-all ${
                    finalMaterialType === 'assignments' 
                      ? 'bg-orange-600 text-white shadow-sm' 
                      : 'hover:bg-muted border-border text-foreground'
                  }`}
                  onClick={() => {
                    if (subject === 'Syllabus' || subject === 'Instructions') setSubject('');
                    setMaterialType('assignments');
                  }}
                >
                  <Briefcase className="h-3.5 w-3.5 mr-1.5" />
                  Assignments
                </Badge>
                <Badge
                  variant={finalMaterialType === 'book' ? 'default' : 'outline'}
                  className={`cursor-pointer rounded-md px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-semibold transition-all ${
                    finalMaterialType === 'book' 
                      ? 'bg-emerald-600 text-white shadow-sm' 
                      : 'hover:bg-muted border-border text-foreground'
                  }`}
                  onClick={() => {
                    if (subject === 'Syllabus' || subject === 'Instructions') setSubject('');
                    setMaterialType('book');
                  }}
                >
                  <BookOpen className="h-3.5 w-3.5 mr-1.5" />
                  Book / Reference
                </Badge>
                <Badge
                  variant={finalMaterialType === 'practical_file' ? 'default' : 'outline'}
                  className={`cursor-pointer rounded-md px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-semibold transition-all ${
                    finalMaterialType === 'practical_file' 
                      ? 'bg-purple-600 text-white shadow-sm' 
                      : 'hover:bg-muted border-border text-foreground'
                  }`}
                  onClick={() => {
                    if (subject === 'Syllabus' || subject === 'Instructions') setSubject('');
                    setMaterialType('practical_file');
                  }}
                >
                  <GraduationCap className="h-3.5 w-3.5 mr-1.5" />
                  Practical File / Lab
                </Badge>
                <Badge
                  variant={finalMaterialType === 'pyqs' ? 'default' : 'outline'}
                  className={`cursor-pointer rounded-md px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-semibold transition-all ${
                    finalMaterialType === 'pyqs' 
                      ? 'bg-red-600 text-white shadow-sm' 
                      : 'hover:bg-muted border-border text-foreground'
                  }`}
                  onClick={() => {
                    if (subject === 'Syllabus' || subject === 'Instructions') setSubject('');
                    setMaterialType('pyqs');
                  }}
                >
                  <Sparkles className="h-3.5 w-3.5 mr-1.5" />
                  Previous Year Questions (PYQs)
                </Badge>
                <Badge
                  variant={finalMaterialType === 'playlist' ? 'default' : 'outline'}
                  className={`cursor-pointer rounded-md px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-semibold transition-all ${
                    finalMaterialType === 'playlist' 
                      ? 'bg-indigo-600 text-white shadow-sm' 
                      : 'hover:bg-muted border-border text-foreground'
                  }`}
                  onClick={() => {
                    if (subject === 'Syllabus' || subject === 'Instructions') setSubject('');
                    setMaterialType('playlist');
                  }}
                >
                  <Play className="h-3.5 w-3.5 mr-1.5" />
                  Playlist / One Shot
                </Badge>
                <Badge
                  variant={finalMaterialType === 'syllabus' ? 'default' : 'outline'}
                  className={`cursor-pointer rounded-md px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-semibold transition-all ${
                    finalMaterialType === 'syllabus' 
                      ? 'bg-teal-600 text-white shadow-sm' 
                      : 'hover:bg-muted border-border text-foreground'
                  }`}
                  onClick={() => {
                    const hasRealSubject =
                      Boolean(subject) &&
                      subject !== 'Syllabus' &&
                      subject !== 'Instructions';
                    if (!hasRealSubject && !(isOeSelected && oeSubject)) {
                      setSubject('Syllabus');
                    }
                    setMaterialType('syllabus');
                    const titlePrefix =
                      isOeSelected && oeSubject
                        ? oeSubject
                        : hasRealSubject
                          ? subject
                          : `${branch ? branch + ' ' : ''}${isFirstYear ? '1st Year' : semester}`.trim();
                    const trimmed = title.trim();
                    const isGenericTitle =
                      !trimmed ||
                      /^(1st year|first year|.*semester)\s+syllabus$/i.test(trimmed);
                    if (isGenericTitle) {
                      setTitle(`${titlePrefix} Syllabus`.trim());
                    }
                  }}
                >
                  <FileText className="h-3.5 w-3.5 mr-1.5" />
                  Syllabus
                </Badge>
                <Badge
                  variant={finalMaterialType === 'instructions' ? 'default' : 'outline'}
                  className={`cursor-pointer rounded-md px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-semibold transition-all ${
                    finalMaterialType === 'instructions' 
                      ? 'bg-emerald-700 text-white shadow-sm' 
                      : 'hover:bg-muted border-border text-foreground'
                  }`}
                  onClick={() => {
                    setSubject('Instructions');
                    setMaterialType('instructions');
                    if (!instrTitle.trim()) {
                      setInstrTitle(`${branch ? branch + ' ' : ''}${isFirstYear ? '1st Year' : semester} — Preparation Instructions`.trim());
                    }
                  }}
                >
                  <ListChecks className="h-3.5 w-3.5 mr-1.5" />
                  Instructions
                </Badge>
              </div>
              {isSyllabusMode && (
                <div className="mt-2 px-3 py-2 rounded-lg border border-teal-500/30 bg-teal-500/10 text-[11px] text-teal-800 dark:text-teal-200 leading-snug">
                  {((isOeSelected && oeSubject) || (subject && subject !== 'Syllabus' && subject !== 'Instructions')) ? (
                    <>
                      <strong>Subject Syllabus:</strong> Will appear inside the{' '}
                      <strong>{isOeSelected && oeSubject ? oeSubject : subject}</strong> header (View / Download) — not in the overall page syllabus card.
                    </>
                  ) : (
                    <>
                      <strong>Overall Page Syllabus:</strong> Will appear in the top Syllabus card for this {isFirstYear ? 'year' : 'semester'} page. To upload a subject-specific syllabus, go back and pick the subject first.
                    </>
                  )}
                </div>
              )}
            </div>
          )}

          {isInstructionsMode ? (
            <InstructionsEditorFields
              title={instrTitle}
              onTitleChange={setInstrTitle}
              intro={instrIntro}
              onIntroChange={setInstrIntro}
              points={instrPoints}
              onPointsChange={setInstrPoints}
              titlePlaceholder={`e.g., ${branch ? branch + ' ' : ''}${semester} — Study Tips & Subject Guide`}
            />
          ) : isPlaylistMode ? (
            <div className="space-y-4 pb-24 md:pb-4">
              <div className="space-y-1.5">
                <Label className="text-xs sm:text-sm font-bold text-foreground">Select Video / Playlist Category *</Label>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setPlaylistType('detailed')}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      playlistType === 'detailed'
                        ? 'border-indigo-500 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 shadow-xs'
                        : 'border-border bg-background hover:bg-muted text-foreground'
                    }`}
                  >
                    <p className="text-xs font-bold">📚 Detailed Topics</p>
                    <p className="text-[11px] text-muted-foreground mt-0.5">Full unit-wise YouTube playlist</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPlaylistType('oneshot')}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      playlistType === 'oneshot'
                        ? 'border-indigo-500 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 shadow-xs'
                        : 'border-border bg-background hover:bg-muted text-foreground'
                    }`}
                  >
                    <p className="text-xs font-bold">⚡ One Shot</p>
                    <p className="text-[11px] text-muted-foreground mt-0.5">Single complete revision video</p>
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="playlist-title" className="text-xs sm:text-sm font-bold text-foreground">
                  {playlistType === 'oneshot' ? 'One Shot Video Name *' : 'Playlist Name *'}
                </Label>
                <Input
                  id="playlist-title"
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                  placeholder={playlistType === 'oneshot' ? 'e.g., Complete Unit 1-5 One Shot Revision' : 'e.g., Gate Smashers Complete Playlist'}
                  className="h-9 sm:h-10 bg-background border-border text-foreground text-xs sm:text-sm rounded-md"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="playlist-url" className="text-xs sm:text-sm font-bold text-foreground flex items-center gap-1.5">
                  <Link2 className="h-3.5 w-3.5 text-primary" />
                  YouTube Playlist / Video Link *
                </Label>
                <Input
                  id="playlist-url"
                  type="url"
                  value={playlistUrl}
                  onChange={e => setPlaylistUrl(e.target.value)}
                  placeholder="https://youtube.com/playlist?list=... or https://youtu.be/..."
                  className="h-9 sm:h-10 bg-background border-border text-foreground text-xs sm:text-sm rounded-md"
                />
              </div>

              {isOwner && (
                <div
                  onClick={() => setMarkAsBest(v => !v)}
                  className={`flex items-center justify-between gap-3 p-3 rounded-lg border cursor-pointer transition-all ${
                    markAsBest
                      ? 'border-amber-500/60 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                      : 'border-border bg-background hover:bg-muted/40 text-foreground'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <Star className={`h-4 w-4 ${markAsBest ? 'fill-amber-500 text-amber-500' : 'text-muted-foreground'}`} />
                    <div>
                      <p className="text-xs font-bold">Mark as Best (Recommended ⭐)</p>
                      <p className="text-[11px] text-muted-foreground">Shows the ★ Best badge on this video/playlist card</p>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={markAsBest}
                    onChange={() => {}}
                    className="h-4 w-4 accent-amber-500 cursor-pointer"
                    aria-label="Mark playlist as Best"
                  />
                </div>
              )}
            </div>
          ) : (
            <>
          {/* Title input / builder */}
          {isPyqMode ? (
            <div className="space-y-2.5">
              <Label className="text-xs sm:text-sm font-bold flex items-center gap-1.5 text-amber-600 dark:text-amber-400">
                <span>📋</span> PYQ Title Builder *
              </Label>
              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <Label htmlFor="pyq-exam-type" className="text-[11px] text-muted-foreground">Exam Type</Label>
                  <Select value={pyqExamType} onValueChange={val => { setPyqExamType(val); setPyqCustomTitle(''); }}>
                    <SelectTrigger id="pyq-exam-type" className="h-9 bg-background border-border text-foreground text-xs sm:text-sm rounded-md">
                      <SelectValue placeholder="Exam type..." />
                    </SelectTrigger>
                    <SelectContent className="bg-card border-border text-foreground rounded-md">
                      {PYQ_EXAM_TYPES.map(et => (
                        <SelectItem key={et} value={et}>{et}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="pyq-year" className="text-[11px] text-muted-foreground">Academic Year</Label>
                  <Select value={pyqAcademicYear} onValueChange={setPyqAcademicYear}>
                    <SelectTrigger id="pyq-year" className="h-9 bg-background border-border text-foreground text-xs sm:text-sm rounded-md">
                      <SelectValue placeholder="Year e.g. 2025-26" />
                    </SelectTrigger>
                    <SelectContent className="bg-card border-border text-foreground rounded-md">
                      {ACADEMIC_YEARS.map(yr => (
                        <SelectItem key={yr} value={yr}>{yr}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {pyqExamType === 'Other' && (
                <div className="space-y-1">
                  <Label htmlFor="pyq-custom" className="text-[11px] text-muted-foreground">Custom Title *</Label>
                  <Input
                    id="pyq-custom"
                    value={pyqCustomTitle}
                    onChange={e => setPyqCustomTitle(e.target.value)}
                    placeholder="e.g., Supplementary PYQ 2025-26"
                    className="h-9 bg-background border-border text-foreground text-xs sm:text-sm rounded-md"
                  />
                </div>
              )}

              {autoPyqTitle && (
                <div className="flex items-center justify-between gap-2 px-3 py-1.5 bg-primary/10 border border-primary/30 rounded-md text-xs">
                  <span className="text-[11px] text-muted-foreground shrink-0">Preview:</span>
                  <span className="text-xs sm:text-sm font-bold text-primary truncate">{autoPyqTitle}</span>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-1.5">
              <Label htmlFor="upload-title" className="text-xs sm:text-sm font-bold text-foreground">Title *</Label>
              <Input
                id="upload-title"
                value={title}
                onChange={e => setTitle(e.target.value)}
                placeholder={
                  isOeSelected && oeSubject
                    ? `e.g., ${oeSubject} Unit-1 Complete Notes`
                    : isFirstYear && subject
                      ? `e.g., ${getShortSubjectTitle(subject)} Unit-1 Complete Notes`
                      : "e.g., Unit-1 Complete Notes, Assignment 2024"
                }
                className="h-9 sm:h-10 bg-background border-border text-foreground text-xs sm:text-sm rounded-md"
              />
            </div>
          )}

          {/* Description */}
          <div className="space-y-1.5">
            <Label htmlFor="upload-desc" className="text-xs sm:text-sm font-bold text-foreground">Description (optional)</Label>
            <Textarea
              id="upload-desc"
              value={description}
              onChange={e => setDescription(e.target.value)}
              placeholder="Brief description of the content..."
              rows={2}
              className="bg-background border-border text-foreground rounded-md text-xs sm:text-sm"
            />
          </div>

          {/* File Upload Box */}
          <div className="space-y-1.5">
            <Label className="text-xs sm:text-sm font-bold text-foreground">PDF File * ({isOwner ? 'no size limit' : 'max 30MB'})</Label>
            <div
              className={`border-2 border-dashed rounded-lg p-4 sm:p-5 text-center transition-all duration-200 cursor-pointer ${
                dragOver
                  ? 'border-primary bg-primary/10 scale-[1.01]'
                  : file
                    ? 'border-emerald-500/60 bg-emerald-500/10'
                    : 'border-border bg-background hover:border-primary/50'
              }`}
              onDragOver={e => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
            >
              {file ? (
                <div className="flex items-center justify-center gap-3">
                  <CheckCircle2 className="h-7 w-7 text-emerald-500" />
                  <div className="text-left">
                    <p className="font-bold text-sm text-foreground">{file.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {(file.size / (1024 * 1024)).toFixed(2)} MB
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 ml-3 text-muted-foreground hover:text-foreground"
                    onClick={e => { e.stopPropagation(); setFile(null); }}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              ) : (
                <div className="space-y-3">
                  <Upload className="h-7 w-7 sm:h-8 sm:w-8 mx-auto text-primary" />
                  <p className="text-xs sm:text-sm text-foreground">
                    Drag & drop a PDF or <span className="text-primary font-bold underline">click to browse</span>
                  </p>
                </div>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf"
                onChange={handleFileChange}
                className="hidden"
                aria-label="Upload PDF file"
              />
            </div>
          </div>

          {isOwner && !isInstructionsMode && (
            <div
              onClick={() => setMarkAsBest(v => !v)}
              className={`flex items-center justify-between gap-3 p-3 rounded-lg border cursor-pointer transition-all ${
                markAsBest
                  ? 'border-amber-500/60 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                  : 'border-border bg-background hover:bg-muted/40 text-foreground'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Star className={`h-4 w-4 ${markAsBest ? 'fill-amber-500 text-amber-500' : 'text-muted-foreground'}`} />
                <div>
                  <p className="text-xs font-bold">Mark as Best (Recommended ⭐)</p>
                  <p className="text-[11px] text-muted-foreground">Highlight this PDF with the ★ Best badge for all students immediately</p>
                </div>
              </div>
              <input
                type="checkbox"
                checked={markAsBest}
                onChange={() => {}}
                className="h-4 w-4 accent-amber-500 cursor-pointer"
                aria-label="Mark as Best"
              />
            </div>
          )}
            </>
          )}

          {isOwner && (
            <div className="space-y-1.5">
              <Label htmlFor="owner-uploaded-by" className="text-xs sm:text-sm font-bold text-foreground flex items-center gap-1.5">
                Uploaded by <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-sky-500/10 text-sky-600 dark:text-sky-400 border border-sky-500/20">Owner Only</span>
              </Label>
              <Select value={selectedUploaderEmail} onValueChange={setSelectedUploaderEmail}>
                <SelectTrigger id="owner-uploaded-by" className="h-9 sm:h-10 bg-background border-border text-foreground text-xs sm:text-sm rounded-md">
                  <SelectValue placeholder="Select uploader..." />
                </SelectTrigger>
                <SelectContent className="bg-card border-border text-foreground rounded-md max-h-64">
                  <SelectItem value="__self__" className="text-xs sm:text-sm">
                    {user?.user_metadata?.first_name || user?.email?.split('@')[0] || 'Priyal'} ({user?.email || 'owner'}) — Myself
                  </SelectItem>
                  {adminUploaders
                    .filter(a => a.email !== (user?.email || '').toLowerCase())
                    .map(admin => (
                      <SelectItem key={admin.key} value={admin.email} className="text-xs sm:text-sm">
                        {admin.display}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
              <p className="text-[11px] text-muted-foreground">
                Selected admin&apos;s name will appear on the website and this upload will show in their <strong>My Submissions</strong>.
              </p>
            </div>
          )}

          {/* Submit Button */}
          <Button
            onClick={handleSubmit}
            disabled={uploading}
            className="w-full h-10 sm:h-11 bg-slate-900 text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200 border border-slate-800 dark:border-slate-200 text-sm font-bold shadow-sm transition-all rounded-lg mt-2 cursor-pointer"
          >
            {uploading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                {isOwner ? 'Publishing...' : 'Submitting...'}
              </>
            ) : (
              <>
                {isInstructionsMode ? <ListChecks className="mr-2 h-4 w-4" /> : isPlaylistMode ? <Play className="mr-2 h-4 w-4" /> : <Upload className="mr-2 h-4 w-4" />}
                {isOwner
                  ? (isInstructionsMode ? 'Publish Instructions Now' : isSyllabusMode ? 'Publish Syllabus Now' : isPlaylistMode ? 'Publish Playlist Now' : 'Publish Material Now')
                  : (isInstructionsMode ? 'Submit Instructions for Approval' : isSyllabusMode ? 'Submit Syllabus for Approval' : isPlaylistMode ? 'Submit Playlist for Approval' : 'Submit Material for Approval')}
              </>
            )}
          </Button>

          {!isOwner && (
            <div className="flex items-start gap-2 text-[11px] sm:text-xs text-amber-700 dark:text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-lg px-3 py-2.5">
              <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
              <span>Submitted materials undergo owner verification before appearing live on the notes page.</span>
            </div>
          )}
        </div>
      )}

      {/* Slim Floating Side Upload Queue Panel (1st uploaded on top, auto-disappears when done) */}
      {uploadQueue.length > 0 && (
        <div className="fixed bottom-24 right-4 z-50 w-[min(90vw,310px)] rounded-xl border border-border bg-card/95 backdrop-blur-md shadow-xl overflow-hidden text-foreground transition-all">
          <div className="px-3 py-1.5 bg-slate-900 text-white dark:bg-slate-950 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              {activeQueueJob ? (
                <Loader2 className="h-3 w-3 animate-spin text-emerald-400 shrink-0" />
              ) : (
                <CheckCircle2 className="h-3 w-3 text-emerald-400 shrink-0" />
              )}
              <span className="text-[11px] font-bold tracking-wide truncate">
                {pendingQueueCount > 0
                  ? `Uploading (${pendingQueueCount})`
                  : 'Done'}
              </span>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {uploadQueue.some(q => q.status === 'error') && (
                <button
                  type="button"
                  onClick={() => setUploadQueue(prev => prev.filter(q => q.status !== 'error'))}
                  className="text-[10px] font-semibold px-1.5 py-0.5 rounded hover:bg-white/10 text-slate-300 hover:text-white cursor-pointer"
                >
                  Clear
                </button>
              )}
              <button
                type="button"
                onClick={() => setQueueCollapsed(c => !c)}
                className="p-0.5 rounded hover:bg-white/10 text-slate-300 hover:text-white cursor-pointer"
                title={queueCollapsed ? 'Expand queue' : 'Minimize queue'}
              >
                {queueCollapsed ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>

          {!queueCollapsed && (
            <div className="max-h-56 overflow-y-auto divide-y divide-border">
              {uploadQueue.map((item, idx) => (
                <div
                  key={item.id}
                  className={`px-3 py-2 space-y-1 transition-colors duration-300 ${
                    item.status === 'done'
                      ? 'bg-emerald-500/15 dark:bg-emerald-500/20'
                      : item.status === 'error'
                        ? 'bg-red-500/10'
                        : 'bg-card'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0 flex-1">
                      <span className="text-[10px] font-mono text-muted-foreground shrink-0">
                        {idx + 1}.
                      </span>
                      <p className="text-xs font-semibold truncate text-foreground" title={`${item.title} (${item.fileName})`}>
                        {item.fileName}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {item.status === 'uploading' || item.status === 'saving' ? (
                        <span className="text-[10px] font-bold font-mono text-emerald-600 dark:text-emerald-400">
                          {item.progress}%
                        </span>
                      ) : item.status === 'queued' ? (
                        <div className="flex items-center gap-1">
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-muted-foreground">
                            <Clock className="h-2.5 w-2.5" /> Queued
                          </span>
                          <button
                            type="button"
                            onClick={() => removeQueueItem(item.id)}
                            className="p-0.5 rounded text-muted-foreground hover:text-red-500 hover:bg-red-500/10 transition-colors cursor-pointer"
                            title="Remove from queue"
                            aria-label={`Remove ${item.fileName} from queue`}
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      ) : item.status === 'done' ? (
                        <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                          <CheckCircle2 className="h-3 w-3" /> Done
                        </span>
                      ) : (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => updateQueueItem(item.id, { status: 'queued', progress: 0, errorMessage: undefined })}
                            className="text-[10px] font-bold text-amber-600 hover:underline cursor-pointer"
                          >
                            Retry
                          </button>
                          <button
                            type="button"
                            onClick={() => removeQueueItem(item.id)}
                            className="p-0.5 rounded text-muted-foreground hover:text-red-500 hover:bg-red-500/10 transition-colors cursor-pointer"
                            title="Dismiss"
                            aria-label={`Dismiss ${item.fileName}`}
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="w-full h-1 rounded-full bg-muted overflow-hidden">
                    <div
                      className={`h-full transition-all duration-200 ease-out ${
                        item.status === 'error'
                          ? 'bg-red-500'
                          : item.status === 'done'
                            ? 'bg-emerald-500'
                            : 'bg-slate-900 dark:bg-emerald-400'
                      }`}
                      style={{
                        width: `${item.status === 'queued' ? 0 : item.progress}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 1st Contribution & League Upgrade Celebration Modal */}
      {celebrationData && (
        <MilestoneCelebrationModal
          isOpen={celebrationData.isOpen}
          onClose={() => setCelebrationData(null)}
          contributorName={celebrationData.contributorName}
          coins={celebrationData.coins}
          tierName={celebrationData.tierName}
          isFirstContribution={celebrationData.isFirst}
          isPendingApproval={celebrationData.isPending}
        />
      )}
    </div>
  );
};

export default UploadMaterialForm;
// Reviewed: academic catalog & interface consistency check (v2.0.7)
// Reviewed: academic catalog & interface consistency check (v2.1.282)
