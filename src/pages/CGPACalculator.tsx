// Precision SGPA, YGPA & CGPA Calculator (Official HBTU Grading Scheme)
import { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Trash2,
  Plus,
  Calculator,
  Download,
  GraduationCap,
  ArrowRight,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  BookOpen,
  FileSpreadsheet,
  Loader2,
  History,
  Clock,
  ShieldCheck,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import { BTECH_BRANCHES, getSubjectsOnly } from '@/data/courseStructure';
import { normalizeBranchShortCode } from '@/utils/branchNormalizer';
import { generateCgpaReportPdf } from '@/lib/cgpaPdfGenerator';
import studentsIllustration from '@/assets/cgpa-students-illustration.jpg';

interface SubjectRow {
  id: string;
  name: string;
  credits: string; // string so empty vs 0 is crystal clear
  points: string;  // '' or '10' | '9' | '8' | '7' | '6' | '5' | '0'
  obtainedMarks?: string;
  totalMarks?: string;
}

interface PreviousSemester {
  semester: number;
  sgpa: string;
  totalCredits: string;
  percentage?: string;
}

const COURSES = [
  { id: 'BTech', label: 'B.Tech / B.E.', defaultDuration: '4 Years', hasBranch: true, catKey: 'btech' },
  { id: 'BSMS', label: 'BS-MS', defaultDuration: '5 Years', hasBranch: false, catKey: 'bsms' },
  { id: 'BPharma', label: 'B.Pharma', defaultDuration: '4 Years', hasBranch: false, catKey: 'bpharma' },
  { id: 'BBA', label: 'BBA', defaultDuration: '3 Years', hasBranch: false, catKey: 'bba' },
  { id: 'MBA', label: 'MBA', defaultDuration: '2 Years', hasBranch: false, catKey: 'mba' },
  { id: 'BCA', label: 'BCA', defaultDuration: '3 Years', hasBranch: false, catKey: '' },
  { id: 'MCA', label: 'MCA', defaultDuration: '2 Years', hasBranch: false, catKey: '' },
  { id: 'MTech', label: 'M.Tech', defaultDuration: '2 Years', hasBranch: false, catKey: '' },
  { id: 'MSc', label: 'M.Sc', defaultDuration: '2 Years', hasBranch: false, catKey: '' },
  { id: 'Other', label: 'Other Program', defaultDuration: '4 Years', hasBranch: false, catKey: '' },
];

const DURATIONS = ['2 Years', '3 Years', '4 Years', '5 Years'];
const SCORE_SYSTEMS = ['GPA (0-10)', 'Percentage (0-100)'];

// Official HBTU Kanpur Table 2: Grading Scheme
const GRADE_OPTIONS = [
  { value: '10', label: 'A+ (10) — Outstanding', short: 'A+ (10)', range: '90–100' },
  { value: '9', label: 'A (9) — Excellent', short: 'A (9)', range: '80–89' },
  { value: '8', label: 'B+ (8) — Very Good', short: 'B+ (8)', range: '70–79' },
  { value: '7', label: 'B (7) — Good', short: 'B (7)', range: '60–69' },
  { value: '6', label: 'C (6) — Average', short: 'C (6)', range: '50–59' },
  { value: '5', label: 'P (5) — Pass', short: 'P (5)', range: '40–49' },
  { value: '0', label: 'F (0) — Fail', short: 'F (0)', range: '< 40' },
];

const ORDINAL_SEM = (n: number): string => {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] || s[v] || s[0]} Semester`;
};

const getDivisionLabel = (val: number, isPercentage: boolean): string => {
  const cg = isPercentage ? val / 10 : val;
  if (cg >= 7.5) return 'First Division with Honors';
  if (cg >= 6.5) return 'First Division';
  if (cg > 0) return 'Second Division';
  return '—';
};

const getScoreAccent = (val: number, isPercentage: boolean): string => {
  const pct = isPercentage ? val : val * 10;
  if (pct >= 85) return 'text-emerald-700 dark:text-emerald-400';
  if (pct >= 75) return 'text-blue-700 dark:text-blue-400';
  if (pct >= 65) return 'text-indigo-700 dark:text-indigo-400';
  if (pct >= 50) return 'text-amber-700 dark:text-amber-400';
  return 'text-rose-700 dark:text-rose-400';
};

function inferCurrentSemFromYear(yearVal?: string | null): number | null {
  if (!yearVal) return null;
  const clean = String(yearVal).trim();
  const match = clean.match(/\b(20\d{2})\b/);
  if (match) {
    const startYear = parseInt(match[1], 10);
    const now = new Date();
    const diffYears = now.getFullYear() - startYear;
    const isOddHalf = now.getMonth() >= 6; // July–Dec = odd sem
    const sem = diffYears * 2 + (isOddHalf ? 1 : 0);
    if (sem >= 1 && sem <= 10) return sem;
  }
  return null;
}

interface SavedCalculationEntry {
  id: string;
  savedAt: string; // ISO string
  courseId: string;
  courseLabel: string;
  customCourse: string;
  branch: string;
  duration: string;
  scoreSystem: string;
  currentSemester: number;
  studentName: string;
  previousSemesters: PreviousSemester[];
  currentSubjects: SubjectRow[];
  currentSGPA: number;
  overallCGPA: number;
  currentYGPA: number | null;
  totalCreditsCounted: number;
}

const NINETY_DAYS_MS = 90 * 24 * 60 * 60 * 1000;

function getStorageKeys(userId?: string | null) {
  const scope = userId || 'guest';
  return {
    historyKey: `csh_cgpa_history_v1_${scope}`,
    draftKey: `csh_cgpa_draft_v1_${scope}`,
  };
}

function loadPrunedHistory(storageKey: string): SavedCalculationEntry[] {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const cutoff = Date.now() - NINETY_DAYS_MS;
    const fresh = parsed.filter((item: SavedCalculationEntry) => {
      const ts = new Date(item?.savedAt || 0).getTime();
      return !isNaN(ts) && ts >= cutoff;
    });
    if (fresh.length !== parsed.length) {
      localStorage.setItem(storageKey, JSON.stringify(fresh));
    }
    return fresh;
  } catch {
    return [];
  }
}

const CGPACalculator = () => {
  const { toast } = useToast();
  const { user } = useAuth();
  const { historyKey, draftKey } = useMemo(() => getStorageKeys(user?.id), [user?.id]);

  // Horizontal Configuration State
  const [selectedCourse, setSelectedCourse] = useState<string>('BTech');
  const [customCourse, setCustomCourse] = useState<string>('');
  const [selectedBranch, setSelectedBranch] = useState<string>('');
  const [duration, setDuration] = useState<string>('4 Years');
  const [scoreSystem, setScoreSystem] = useState<string>('GPA (0-10)');
  const [currentSemester, setCurrentSemester] = useState<number>(1);
  const [studentName, setStudentName] = useState<string>('');
  const [profileAutoLoaded, setProfileAutoLoaded] = useState<boolean>(false);

  // Evaluation Workspace State
  const [hasProceeded, setHasProceeded] = useState<boolean>(false);
  const [previousSemesters, setPreviousSemesters] = useState<PreviousSemester[]>([]);
  const [currentSubjects, setCurrentSubjects] = useState<SubjectRow[]>([]);
  const [showResults, setShowResults] = useState<boolean>(false);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState<boolean>(false);

  // Result Metrics
  const [currentSGPA, setCurrentSGPA] = useState<number>(0);
  const [overallCGPA, setOverallCGPA] = useState<number>(0);
  const [currentYGPA, setCurrentYGPA] = useState<number | null>(null);
  const [totalCreditsCounted, setTotalCreditsCounted] = useState<number>(0);

  // Client-side 90-day private calculation history (never sent to server)
  const [recentHistory, setRecentHistory] = useState<SavedCalculationEntry[]>([]);
  const [draftHydrated, setDraftHydrated] = useState<boolean>(false);

  // Hydrate history & active draft whenever user account changes (persists across refresh & logout/login)
  useEffect(() => {
    setRecentHistory(loadPrunedHistory(historyKey));
    try {
      const rawDraft = localStorage.getItem(draftKey);
      if (rawDraft) {
        const d = JSON.parse(rawDraft);
        if (d && typeof d === 'object') {
          if (d.selectedCourse) setSelectedCourse(d.selectedCourse);
          if (typeof d.customCourse === 'string') setCustomCourse(d.customCourse);
          if (typeof d.selectedBranch === 'string') setSelectedBranch(d.selectedBranch);
          if (d.duration) setDuration(d.duration);
          if (d.scoreSystem) setScoreSystem(d.scoreSystem);
          if (d.currentSemester >= 1) setCurrentSemester(d.currentSemester);
          if (typeof d.studentName === 'string') setStudentName(d.studentName);
          if (typeof d.hasProceeded === 'boolean') setHasProceeded(d.hasProceeded);
          if (Array.isArray(d.previousSemesters)) setPreviousSemesters(d.previousSemesters);
          if (Array.isArray(d.currentSubjects)) setCurrentSubjects(d.currentSubjects);
          if (typeof d.showResults === 'boolean') setShowResults(d.showResults);
          if (typeof d.currentSGPA === 'number') setCurrentSGPA(d.currentSGPA);
          if (typeof d.overallCGPA === 'number') setOverallCGPA(d.overallCGPA);
          if (d.currentYGPA !== undefined) setCurrentYGPA(d.currentYGPA);
          if (typeof d.totalCreditsCounted === 'number') setTotalCreditsCounted(d.totalCreditsCounted);
          if (d.selectedCourse) setProfileAutoLoaded(true);
        }
      }
    } catch {
      // Ignore corrupt local draft
    } finally {
      setDraftHydrated(true);
    }
  }, [historyKey, draftKey]);

  // Persist active draft locally so refreshing never wipes filled entries
  useEffect(() => {
    if (!draftHydrated) return;
    try {
      const payload = {
        selectedCourse,
        customCourse,
        selectedBranch,
        duration,
        scoreSystem,
        currentSemester,
        studentName,
        hasProceeded,
        previousSemesters,
        currentSubjects,
        showResults,
        currentSGPA,
        overallCGPA,
        currentYGPA,
        totalCreditsCounted,
        updatedAt: Date.now(),
      };
      localStorage.setItem(draftKey, JSON.stringify(payload));
    } catch {
      // Storage quota fallback ignored
    }
  }, [
    draftHydrated,
    draftKey,
    selectedCourse,
    customCourse,
    selectedBranch,
    duration,
    scoreSystem,
    currentSemester,
    studentName,
    hasProceeded,
    previousSemesters,
    currentSubjects,
    showResults,
    currentSGPA,
    overallCGPA,
    currentYGPA,
    totalCreditsCounted,
  ]);

  const saveToHistory = (sgpaVal: number, cgpaVal: number, ygpaVal: number | null, totalCr: number) => {
    try {
      const courseDisplay =
        selectedCourse === 'Other' ? customCourse.trim() || 'Other Program' : courseMeta.label;
      const entry: SavedCalculationEntry = {
        id: `calc-${Date.now()}`,
        savedAt: new Date().toISOString(),
        courseId: selectedCourse,
        courseLabel: courseDisplay,
        customCourse,
        branch: selectedBranch,
        duration,
        scoreSystem,
        currentSemester,
        studentName,
        previousSemesters,
        currentSubjects,
        currentSGPA: sgpaVal,
        overallCGPA: cgpaVal,
        currentYGPA: ygpaVal,
        totalCreditsCounted: totalCr,
      };
      const existing = loadPrunedHistory(historyKey).filter(
        (h) =>
          !(
            h.courseId === entry.courseId &&
            h.branch === entry.branch &&
            h.currentSemester === entry.currentSemester &&
            h.scoreSystem === entry.scoreSystem
          )
      );
      const updated = [entry, ...existing].slice(0, 20);
      localStorage.setItem(historyKey, JSON.stringify(updated));
      setRecentHistory(updated);
    } catch {
      // Ignore storage errors
    }
  };

  const restoreHistoryEntry = (entry: SavedCalculationEntry) => {
    setSelectedCourse(entry.courseId);
    setCustomCourse(entry.customCourse || '');
    setSelectedBranch(entry.branch || '');
    setDuration(entry.duration || '4 Years');
    setScoreSystem(entry.scoreSystem || 'GPA (0-10)');
    setCurrentSemester(entry.currentSemester || 1);
    setStudentName(entry.studentName || '');
    setPreviousSemesters(entry.previousSemesters || []);
    setCurrentSubjects(entry.currentSubjects || []);
    setCurrentSGPA(entry.currentSGPA || 0);
    setOverallCGPA(entry.overallCGPA || 0);
    setCurrentYGPA(entry.currentYGPA ?? null);
    setTotalCreditsCounted(entry.totalCreditsCounted || 0);
    setHasProceeded(true);
    setShowResults(true);
    toast({
      title: 'Saved Calculation Restored',
      description: `${entry.courseLabel}${entry.branch ? ` (${entry.branch})` : ''} — Sem ${entry.currentSemester}`,
    });
    setTimeout(() => {
      const el = document.getElementById('cgpa-entry-workspace');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  };

  const deleteHistoryEntry = (id: string) => {
    const updated = recentHistory.filter((h) => h.id !== id);
    setRecentHistory(updated);
    try {
      localStorage.setItem(historyKey, JSON.stringify(updated));
    } catch {}
  };

  const clearAllHistory = () => {
    if (!window.confirm('Clear all saved CGPA calculation history stored on this device?')) return;
    setRecentHistory([]);
    try {
      localStorage.removeItem(historyKey);
      localStorage.removeItem(draftKey);
    } catch {}
    toast({
      title: 'History Cleared',
      description: 'All locally saved calculations have been removed from this device.',
    });
  };

  const courseMeta = useMemo(
    () => COURSES.find((c) => c.id === selectedCourse) || COURSES[0],
    [selectedCourse]
  );
  const isPercentageSystem = scoreSystem.includes('Percentage');
  const totalSemesters = useMemo(() => (parseInt(duration, 10) || 4) * 2, [duration]);

  // Auto-fill initial details from user's profile (only if no draft exists)
  useEffect(() => {
    if (!user || !draftHydrated || profileAutoLoaded) return;
    let cancelled = false;
    const loadProfileDefaults = async () => {
      try {
        const meta = user.user_metadata || {};
        const metaName = (meta.full_name || `${meta.first_name || ''} ${meta.last_name || ''}`).trim();
        let rawBranch = meta.branch || '';
        let rawYear = meta.year || meta.batch_year || '';
        let resolvedName = metaName;

        try {
          const { data: prof } = await supabase
            .from('profiles')
            .select('first_name, last_name, branch, year')
            .eq('user_id', user.id)
            .maybeSingle();
          if (prof && !cancelled) {
            const pName = `${prof.first_name || ''} ${prof.last_name || ''}`.trim();
            if (pName) resolvedName = pName;
            if (prof.branch) rawBranch = prof.branch;
            if (prof.year) rawYear = prof.year;
          }
        } catch {
          // Graceful metadata fallback
        }

        if (cancelled) return;
        if (resolvedName) setStudentName(resolvedName);

        const normBranch = normalizeBranchShortCode(rawBranch);
        if (normBranch && BTECH_BRANCHES.some((b) => b.code === normBranch)) {
          setSelectedCourse('BTech');
          setDuration('4 Years');
          setSelectedBranch(normBranch);
        } else if (/bsms|bs-ms/i.test(rawBranch)) {
          setSelectedCourse('BSMS');
          setDuration('5 Years');
        } else if (/b\.?pharma/i.test(rawBranch)) {
          setSelectedCourse('BPharma');
          setDuration('4 Years');
        } else if (/bba/i.test(rawBranch)) {
          setSelectedCourse('BBA');
          setDuration('3 Years');
        } else if (/mba/i.test(rawBranch)) {
          setSelectedCourse('MBA');
          setDuration('2 Years');
        }

        const suggestedSem = inferCurrentSemFromYear(rawYear);
        if (suggestedSem && suggestedSem >= 1 && suggestedSem <= 8) {
          setCurrentSemester(suggestedSem);
        }
        setProfileAutoLoaded(true);
      } catch {
        setProfileAutoLoaded(true);
      }
    };
    loadProfileDefaults();
    return () => {
      cancelled = true;
    };
  }, [user, draftHydrated, profileAutoLoaded]);

  // Adjust current semester when duration shrinks
  useEffect(() => {
    if (currentSemester > totalSemesters) {
      setCurrentSemester(totalSemesters);
    }
  }, [totalSemesters, currentSemester]);

  const handleCourseChange = (val: string) => {
    setSelectedCourse(val);
    const meta = COURSES.find((c) => c.id === val);
    if (meta) {
      setDuration(meta.defaultDuration);
      if (!meta.hasBranch) setSelectedBranch('');
    }
    setShowResults(false);
  };

  const buildPreFilledSubjects = (courseId: string, branchCode: string, semNum: number): SubjectRow[] => {
    const meta = COURSES.find((c) => c.id === courseId);
    const semLabel = ORDINAL_SEM(semNum);
    let catalogList: Array<{ name: string; fullName?: string }> = [];

    if (meta?.catKey) {
      const semArg =
        courseId === 'BTech' && (semNum === 1 || semNum === 2)
          ? 'First Year (All Subjects)'
          : semLabel;
      const list = getSubjectsOnly(meta.catKey, semArg, courseId === 'BTech' ? branchCode || 'ALL' : undefined);
      catalogList = list.filter(
        (s) =>
          s.name &&
          !s.name.toLowerCase().includes('previous year') &&
          !s.name.toLowerCase().includes('assignment') &&
          !s.name.toLowerCase().includes('pyq')
      );
    }

    if (catalogList.length > 0) {
      return catalogList.slice(0, 8).map((s, idx) => ({
        id: `sub-${Date.now()}-${idx}`,
        name: s.name,
        credits: '',
        points: '',
        obtainedMarks: '',
        totalMarks: '100',
      }));
    }

    // Default clean 5 blank subject rows so user can fill immediately
    return Array.from({ length: 5 }, (_, idx) => ({
      id: `sub-${Date.now()}-${idx}`,
      name: '',
      credits: '',
      points: '',
      obtainedMarks: '',
      totalMarks: '100',
    }));
  };

  const handleProceed = () => {
    if (!selectedCourse || !duration || !scoreSystem || currentSemester < 1) {
      toast({
        title: 'Incomplete Configuration',
        description: 'Please select Course, Duration, Scale, and Current Semester first.',
        variant: 'destructive',
      });
      return;
    }
    if (selectedCourse === 'Other' && !customCourse.trim()) {
      toast({
        title: 'Course Name Required',
        description: 'Please enter your custom course name.',
        variant: 'destructive',
      });
      return;
    }

    // Build previous semesters with default 22 credits pre-filled (editable!)
    const prevSems: PreviousSemester[] = [];
    for (let i = 1; i < currentSemester; i++) {
      const existing = previousSemesters.find((p) => p.semester === i);
      prevSems.push(
        existing || {
          semester: i,
          sgpa: '',
          totalCredits: '22',
          percentage: '',
        }
      );
    }
    setPreviousSemesters(prevSems);
    setCurrentSubjects(buildPreFilledSubjects(selectedCourse, selectedBranch, currentSemester));
    setShowResults(false);
    setHasProceeded(true);

    setTimeout(() => {
      const el = document.getElementById('cgpa-entry-workspace');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  };

  const handleResetAll = () => {
    setHasProceeded(false);
    setShowResults(false);
    setPreviousSemesters([]);
    setCurrentSubjects([]);
    setCurrentSGPA(0);
    setOverallCGPA(0);
    setCurrentYGPA(null);
    setTotalCreditsCounted(0);
  };

  const updatePrevSem = (idx: number, field: keyof PreviousSemester, value: string) => {
    setPreviousSemesters((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, [field]: value } : row))
    );
    setShowResults(false);
  };

  const addSubjectRow = () => {
    setCurrentSubjects((prev) => [
      ...prev,
      {
        id: `sub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: '',
        credits: '',
        points: '',
        obtainedMarks: '',
        totalMarks: '100',
      },
    ]);
  };

  const updateSubjectRow = (id: string, field: keyof SubjectRow, value: string) => {
    setCurrentSubjects((prev) =>
      prev.map((sub) => (sub.id === id ? { ...sub, [field]: value } : sub))
    );
    setShowResults(false);
  };

  const removeSubjectRow = (id: string) => {
    setCurrentSubjects((prev) => prev.filter((sub) => sub.id !== id));
    setShowResults(false);
  };

  const calculateResults = () => {
    if (isPercentageSystem) {
      let prevPctSum = 0;
      let prevCount = 0;
      previousSemesters.forEach((s) => {
        const val = parseFloat(s.percentage || '');
        if (!isNaN(val) && val > 0) {
          prevPctSum += val;
          prevCount += 1;
        }
      });

      let obtained = 0;
      let maxMarks = 0;
      currentSubjects.forEach((s) => {
        const ob = parseFloat(s.obtainedMarks || '');
        const tm = parseFloat(s.totalMarks || '');
        if (!isNaN(ob) && !isNaN(tm) && tm > 0) {
          obtained += ob;
          maxMarks += tm;
        }
      });

      if (maxMarks === 0) {
        toast({
          title: 'Enter Marks',
          description: 'Please enter valid obtained and total marks for at least one subject.',
          variant: 'destructive',
        });
        return;
      }

      const currPct = (obtained / maxMarks) * 100;
      const overall = (prevPctSum + currPct) / (prevCount + 1);
      const roundedPct = parseFloat(currPct.toFixed(2));
      const roundedOverall = parseFloat(overall.toFixed(2));
      setCurrentSGPA(roundedPct);
      setOverallCGPA(roundedOverall);
      setCurrentYGPA(null);
      setTotalCreditsCounted(0);
      setShowResults(true);
      saveToHistory(roundedPct, roundedOverall, null, 0);
      toast({
        title: 'Evaluation Complete',
        description: `Current Sem: ${currPct.toFixed(2)}% • Overall: ${overall.toFixed(2)}%`,
      });
      return;
    }

    // GPA (0-10) credit-weighted calculation (official HBTU formula)
    const missingCreditRows = currentSubjects.filter(
      (s) => s.points !== '' && (s.credits.trim() === '' || parseFloat(s.credits) <= 0)
    );
    if (missingCreditRows.length > 0) {
      toast({
        title: 'Credit Required (*)',
        description: 'Please fill Credit for every subject that has a grade pointer selected.',
        variant: 'destructive',
      });
      return;
    }

    let prevCredits = 0;
    let prevWeighted = 0;
    previousSemesters.forEach((s) => {
      const sg = parseFloat(s.sgpa);
      const cr = parseFloat(s.totalCredits);
      if (!isNaN(sg) && !isNaN(cr) && sg > 0 && cr > 0) {
        prevCredits += cr;
        prevWeighted += sg * cr;
      }
    });

    let currCredits = 0;
    let currWeighted = 0;
    currentSubjects.forEach((s) => {
      const cr = parseFloat(s.credits);
      const pt = parseFloat(s.points);
      if (!isNaN(cr) && !isNaN(pt) && cr > 0 && pt >= 0) {
        currCredits += cr;
        currWeighted += cr * pt;
      }
    });

    if (currCredits === 0 && prevCredits === 0) {
      toast({
        title: 'Missing Required Values',
        description: 'Please enter Credits (*) and Pointer for at least one subject.',
        variant: 'destructive',
      });
      return;
    }

    const currSgpaVal = currCredits > 0 ? currWeighted / currCredits : 0;
    const totalCr = prevCredits + currCredits;
    const totalWt = prevWeighted + currWeighted;
    const overallVal = totalCr > 0 ? totalWt / totalCr : 0;

    // Compute YGPA for current academic year if paired odd semester exists
    let ygpaVal: number | null = null;
    if (currentSemester % 2 === 0 && currCredits > 0) {
      const oddSem = previousSemesters.find((s) => s.semester === currentSemester - 1);
      const oddSg = oddSem ? parseFloat(oddSem.sgpa) : NaN;
      const oddCr = oddSem ? parseFloat(oddSem.totalCredits) : NaN;
      if (!isNaN(oddSg) && !isNaN(oddCr) && oddSg > 0 && oddCr > 0) {
        ygpaVal = (oddSg * oddCr + currSgpaVal * currCredits) / (oddCr + currCredits);
      }
    }

    const roundedCurr = parseFloat(currSgpaVal.toFixed(3));
    const roundedOverall = parseFloat(overallVal.toFixed(3));
    const roundedYgpa = ygpaVal !== null ? parseFloat(ygpaVal.toFixed(3)) : null;
    setCurrentSGPA(roundedCurr);
    setOverallCGPA(roundedOverall);
    setCurrentYGPA(roundedYgpa);
    setTotalCreditsCounted(totalCr);
    setShowResults(true);
    saveToHistory(roundedCurr, roundedOverall, roundedYgpa, totalCr);

    toast({
      title: 'Evaluation Complete',
      description: `Sem ${currentSemester} SGPA: ${currSgpaVal.toFixed(3)} • Overall CGPA: ${overallVal.toFixed(3)}`,
    });
  };

  const handleDownloadPdf = async () => {
    setIsDownloadingPdf(true);
    try {
      const courseDisplay =
        selectedCourse === 'Other' ? customCourse.trim() || 'Custom Program' : courseMeta.label;
      await generateCgpaReportPdf({
        studentName: studentName.trim() || undefined,
        courseName: courseDisplay,
        courseId: selectedCourse,
        branch: selectedBranch || undefined,
        duration,
        currentSemester,
        scoreSystem,
        isPercentageSystem,
        previousSemesters: previousSemesters.map((s) => ({
          semester: s.semester,
          sgpa: parseFloat(s.sgpa) || 0,
          totalCredits: parseFloat(s.totalCredits) || 0,
          percentage: parseFloat(s.percentage || '') || 0,
        })),
        currentSubjects: currentSubjects.map((s) => {
          const gradeObj = GRADE_OPTIONS.find((g) => g.value === s.points);
          return {
            name: s.name,
            credits: parseFloat(s.credits) || 0,
            points: parseFloat(s.points) || 0,
            gradeLabel: gradeObj ? gradeObj.short : (s.points || '—'),
            obtainedMarks: parseFloat(s.obtainedMarks || '') || 0,
            totalMarks: parseFloat(s.totalMarks || '') || 0,
          };
        }),
        currentSGPA,
        overallCGPA,
        currentYGPA,
        division: getDivisionLabel(overallCGPA, isPercentageSystem),
        percentageEquivalent: isPercentageSystem ? overallCGPA : overallCGPA * 10,
        totalCredits: totalCreditsCounted,
        logoUrl: '/lovable-uploads/f3b6ce00-a0ff-4b44-bbdb-ab5640339741.png',
      });
      toast({
        title: 'PDF Report Downloaded',
        description: 'Your 1-page academic evaluation report has been saved.',
      });
    } catch (err: any) {
      toast({
        title: 'PDF Generation Failed',
        description: err?.message || 'Could not generate PDF report.',
        variant: 'destructive',
      });
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col relative overflow-x-hidden bg-transparent text-slate-900 dark:text-slate-100">
      <Navbar />

      <div className="relative z-10 max-w-6xl mx-auto px-3 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-28 md:pb-20 flex-1 w-full">
        {/* Sharp Institutional Top Header */}
        <div className="bg-[#0F2744] text-white border-b-4 border-[#2563EB] px-5 sm:px-7 py-4 sm:py-5 mb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-sky-300 mb-1">
              <GraduationCap className="h-3.5 w-3.5" />
              <span>Academic Evaluation Suite</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight leading-snug">
              SGPA / YGPA / CGPA Calculator
            </h1>
            <p className="text-xs text-slate-300 mt-0.5">
              Official HBTU 10-point grading scale • Exact 3-decimal computation • 1-page PDF report
            </p>
          </div>
          {profileAutoLoaded && user && (
            <div className="border border-sky-400/40 bg-white/10 px-3 py-1.5 text-[11px] font-semibold text-sky-100 shrink-0">
              Auto-synced from your profile{selectedBranch ? ` (${selectedBranch})` : ''}
            </div>
          )}
        </div>

        {/* Horizontal Sharp Configuration Bar */}
        <div className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 shadow-sm mb-6">
          <div className="bg-slate-100 dark:bg-slate-800/80 border-b border-slate-300 dark:border-slate-700 px-4 py-2 flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
              <FileSpreadsheet className="h-3.5 w-3.5 text-[#2563EB]" />
              Step 1 — Program Configuration
            </span>
            {hasProceeded && (
              <button
                type="button"
                onClick={handleResetAll}
                className="text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" /> Reset
              </button>
            )}
          </div>

          <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
            {/* Course */}
            <div className="space-y-1">
              <Label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                Course <span className="text-red-600">*</span>
              </Label>
              <Select value={selectedCourse} onValueChange={handleCourseChange}>
                <SelectTrigger className="rounded-none h-10 bg-white dark:bg-slate-950 border-slate-300 dark:border-slate-700 text-xs font-semibold focus:ring-1 focus:ring-[#2563EB]">
                  <SelectValue placeholder="Select course" />
                </SelectTrigger>
                <SelectContent className="rounded-none border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900">
                  {COURSES.map((c) => (
                    <SelectItem key={c.id} value={c.id} className="rounded-none text-xs font-medium">
                      {c.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Branch (for B.Tech) or Custom Course */}
            {courseMeta.hasBranch ? (
              <div className="space-y-1">
                <Label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  Branch
                </Label>
                <Select value={selectedBranch} onValueChange={(v) => { setSelectedBranch(v); setShowResults(false); }}>
                  <SelectTrigger className="rounded-none h-10 bg-white dark:bg-slate-950 border-slate-300 dark:border-slate-700 text-xs font-semibold focus:ring-1 focus:ring-[#2563EB]">
                    <SelectValue placeholder="Select branch" />
                  </SelectTrigger>
                  <SelectContent className="rounded-none border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 max-h-64 max-w-[calc(100vw-24px)] z-[9999]">
                    {BTECH_BRANCHES.map((b) => (
                      <SelectItem key={b.code} value={b.code} className="rounded-none text-xs">
                        <span className="font-bold">{b.code}</span>
                        <span className="text-muted-foreground ml-1.5">— {b.fullName}</span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : selectedCourse === 'Other' ? (
              <div className="space-y-1">
                <Label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  Program Name <span className="text-red-600">*</span>
                </Label>
                <Input
                  value={customCourse}
                  onChange={(e) => setCustomCourse(e.target.value)}
                  placeholder="Enter program"
                  className="rounded-none h-10 bg-white dark:bg-slate-950 border-slate-300 dark:border-slate-700 text-xs font-semibold"
                />
              </div>
            ) : (
              <div className="space-y-1">
                <Label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  Student Name
                </Label>
                <Input
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  placeholder="Optional (for PDF)"
                  className="rounded-none h-10 bg-white dark:bg-slate-950 border-slate-300 dark:border-slate-700 text-xs font-medium"
                />
              </div>
            )}

            {/* Duration */}
            <div className="space-y-1">
              <Label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                Duration <span className="text-red-600">*</span>
              </Label>
              <Select value={duration} onValueChange={(v) => { setDuration(v); setShowResults(false); }}>
                <SelectTrigger className="rounded-none h-10 bg-white dark:bg-slate-950 border-slate-300 dark:border-slate-700 text-xs font-semibold focus:ring-1 focus:ring-[#2563EB]">
                  <SelectValue placeholder="Duration" />
                </SelectTrigger>
                <SelectContent className="rounded-none border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900">
                  {DURATIONS.map((d) => (
                    <SelectItem key={d} value={d} className="rounded-none text-xs font-medium">
                      {d}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Score System */}
            <div className="space-y-1">
              <Label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                Scale <span className="text-red-600">*</span>
              </Label>
              <Select value={scoreSystem} onValueChange={(v) => { setScoreSystem(v); setShowResults(false); }}>
                <SelectTrigger className="rounded-none h-10 bg-white dark:bg-slate-950 border-slate-300 dark:border-slate-700 text-xs font-semibold focus:ring-1 focus:ring-[#2563EB]">
                  <SelectValue placeholder="Scale" />
                </SelectTrigger>
                <SelectContent className="rounded-none border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900">
                  {SCORE_SYSTEMS.map((s) => (
                    <SelectItem key={s} value={s} className="rounded-none text-xs font-medium">
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Current Semester */}
            <div className="space-y-1">
              <Label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                Current Sem <span className="text-red-600">*</span>
              </Label>
              <Select
                value={String(currentSemester)}
                onValueChange={(v) => { setCurrentSemester(parseInt(v, 10)); setShowResults(false); }}
              >
                <SelectTrigger className="rounded-none h-10 bg-white dark:bg-slate-950 border-slate-300 dark:border-slate-700 text-xs font-semibold focus:ring-1 focus:ring-[#2563EB]">
                  <SelectValue placeholder="Semester" />
                </SelectTrigger>
                <SelectContent className="rounded-none border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 max-h-64 max-w-[calc(100vw-24px)] z-[9999]">
                  {Array.from({ length: totalSemesters }, (_, i) => i + 1).map((sem) => (
                    <SelectItem key={sem} value={String(sem)} className="rounded-none text-xs font-medium">
                      Semester {sem}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Proceed Button */}
            <div>
              <Button
                type="button"
                onClick={handleProceed}
                className="w-full h-10 rounded-none bg-[#0F2744] hover:bg-[#1a3a63] text-white font-bold text-xs uppercase tracking-wider shadow-none cursor-pointer"
              >
                <span>{hasProceeded ? 'Update' : 'Proceed'}</span>
                <ArrowRight className="ml-1.5 h-4 w-4" />
              </Button>
            </div>
          </div>

          {courseMeta.hasBranch && (
            <div className="px-4 pb-3 -mt-1 flex flex-col sm:flex-row sm:items-center gap-2 text-[11px] text-slate-600 dark:text-slate-400">
              <span className="font-semibold shrink-0">Optional Name for PDF Report:</span>
              <Input
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                placeholder="Enter your full name (optional)"
                className="rounded-none h-8 max-w-xs bg-white dark:bg-slate-950 border-slate-300 dark:border-slate-700 text-xs"
              />
              {selectedBranch && (
                <span className="sm:ml-auto text-[11px] text-[#2563EB] dark:text-sky-400 font-semibold">
                  Subjects for {selectedBranch} Sem {currentSemester} will auto-load on Proceed
                </span>
              )}
            </div>
          )}
        </div>

        {/* Recent Calculations History (100% Client-Side, 90-Day Retention) */}
        {recentHistory.length > 0 && (
          <div className="bg-white/95 dark:bg-slate-900/95 border border-slate-300 dark:border-slate-700 shadow-sm mb-5">
            <div className="bg-slate-100 dark:bg-slate-800/80 border-b border-slate-300 dark:border-slate-700 px-4 py-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[#0F2744] dark:text-slate-100">
                <History className="h-3.5 w-3.5 text-[#2563EB]" />
                <span>Recent Calculations ({recentHistory.length})</span>
                <span className="hidden sm:inline-flex items-center gap-1 text-[10px] font-semibold normal-case tracking-normal text-emerald-700 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 px-2 py-0.5">
                  <ShieldCheck className="h-3 w-3" /> Private • Stored on this device (90 days)
                </span>
              </div>
              <button
                type="button"
                onClick={clearAllHistory}
                className="text-[11px] font-bold text-rose-600 dark:text-rose-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="h-3 w-3" /> Clear History
              </button>
            </div>

            <div className="p-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {recentHistory.map((item) => {
                const isPct = (item.scoreSystem || '').includes('Percentage');
                return (
                  <div
                    key={item.id}
                    className="group border border-slate-300 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-950/70 hover:border-[#2563EB] transition-colors flex items-stretch"
                  >
                    <button
                      type="button"
                      onClick={() => restoreHistoryEntry(item)}
                      className="flex-1 text-left p-2.5 cursor-pointer min-w-0"
                      title="Click to restore all saved details"
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-[11px] font-extrabold text-[#0F2744] dark:text-white truncate">
                          {item.courseLabel}{item.branch ? ` • ${item.branch}` : ''} — Sem {item.currentSemester}
                        </span>
                        <span className="text-xs font-black font-mono text-[#2563EB] dark:text-sky-400 shrink-0">
                          {isPct ? `${item.overallCGPA.toFixed(2)}%` : item.overallCGPA.toFixed(3)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 text-[10px] text-slate-500 dark:text-slate-400">
                        <span className="inline-flex items-center gap-1 truncate">
                          <Clock className="h-3 w-3 shrink-0" />
                          {new Date(item.savedAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                        </span>
                        <span className="font-semibold text-[#0F2744] dark:text-sky-300 group-hover:underline shrink-0">
                          Restore →
                        </span>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteHistoryEntry(item.id)}
                      className="px-2 border-l border-slate-200 dark:border-slate-800 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors cursor-pointer shrink-0"
                      title="Remove from history"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Animated Pre-Proceed Empty State with Illustration */}
        <AnimatePresence mode="wait">
          {!hasProceeded ? (
            <motion.div
              key="pre-proceed"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.3 }}
              className="bg-white/95 dark:bg-slate-900/95 border border-slate-300 dark:border-slate-700 p-6 sm:p-10 text-center"
            >
              <motion.div
                animate={{ y: [0, -6, 0] }}
                transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
                className="max-w-sm mx-auto mb-5"
              >
                <div className="bg-white/95 dark:bg-slate-100 p-2 sm:p-3 inline-block border border-slate-200 dark:border-slate-700">
                  <img
                    src={studentsIllustration}
                    alt="Students evaluating grades with calculator"
                    className="w-full max-w-[300px] sm:max-w-[330px] mx-auto h-auto object-contain mix-blend-multiply dark:mix-blend-normal"
                  />
                </div>
              </motion.div>

              <h2 className="text-lg sm:text-xl font-extrabold text-[#0F2744] dark:text-white tracking-tight mb-1.5">
                Fill your details above to evaluate your result
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 max-w-xl mx-auto mb-6">
                Select your course, branch, duration, and current semester in the bar above, then click{' '}
                <strong className="text-[#0F2744] dark:text-sky-300">Proceed</strong> to enter credits and pointers.
              </p>

              {/* Official Grading Scheme Compact Strip */}
              <div className="max-w-3xl mx-auto border border-slate-300 dark:border-slate-700 overflow-x-auto">
                <div className="bg-[#0F2744] text-white text-[10px] font-bold uppercase tracking-widest py-1.5 px-3 text-left">
                  Official Grading Scheme Reference (Table 2)
                </div>
                <div className="grid grid-cols-4 sm:grid-cols-7 text-[11px] bg-slate-50 dark:bg-slate-950">
                  {GRADE_OPTIONS.map((g, idx) => (
                    <div
                      key={g.value}
                      className={`p-2 text-center border-t border-r border-slate-200 dark:border-slate-700 ${
                        idx === 3 || idx === GRADE_OPTIONS.length - 1 ? 'border-r-0 sm:border-r' : ''
                      } ${idx === GRADE_OPTIONS.length - 1 ? 'sm:border-r-0 col-span-2 sm:col-span-1' : ''}`}
                    >
                      <div className="font-extrabold text-[#0F2744] dark:text-sky-300">{g.short}</div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400">{g.range}</div>
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="workspace"
              id="cgpa-entry-workspace"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -14 }}
              transition={{ duration: 0.3 }}
              className="space-y-5"
            >
              {/* Previous Semesters Section (default 22 credits, SGPA placeholder 9.091) */}
              {previousSemesters.length > 0 && (
                <div className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 shadow-sm">
                  <div className="bg-slate-100 dark:bg-slate-800/80 border-b border-slate-300 dark:border-slate-700 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-[#0F2744] dark:text-slate-100">
                      Previous Semesters (Sem 1 to Sem {currentSemester - 1})
                    </span>
                    <span className="text-[11px] text-slate-600 dark:text-slate-400">
                      {isPercentageSystem
                        ? 'Enter percentage up to 2 decimal places'
                        : 'Default 22 credits pre-filled (editable) • Enter SGPA up to 3 decimals (e.g. 9.091)'}
                    </span>
                  </div>

                  <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                    {previousSemesters.map((sem, idx) => (
                      <div
                        key={sem.semester}
                        className="border border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/60 p-3"
                      >
                        <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#0F2744] dark:text-sky-300 border-b border-slate-200 dark:border-slate-800 pb-1.5 mb-2.5">
                          Semester {sem.semester}
                        </div>
                        {isPercentageSystem ? (
                          <div className="space-y-1">
                            <Label className="text-[10px] font-bold uppercase text-slate-500">
                              Percentage (%)
                            </Label>
                            <Input
                              type="number"
                              min="0"
                              max="100"
                              step="0.01"
                              placeholder="85.50"
                              value={sem.percentage || ''}
                              onChange={(e) => updatePrevSem(idx, 'percentage', e.target.value)}
                              className="rounded-none h-9 text-xs bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700"
                            />
                          </div>
                        ) : (
                          <div className="grid grid-cols-2 gap-2">
                            <div className="space-y-1">
                              <Label className="text-[10px] font-bold uppercase text-slate-500">
                                SGPA
                              </Label>
                              <Input
                                type="number"
                                inputMode="decimal"
                                min="0"
                                max="10"
                                step="0.001"
                                placeholder="9.091"
                                value={sem.sgpa}
                                onChange={(e) => updatePrevSem(idx, 'sgpa', e.target.value)}
                                className="rounded-none h-10 sm:h-9 text-xs font-mono bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700"
                              />
                            </div>
                            <div className="space-y-1">
                              <Label className="text-[10px] font-bold uppercase text-slate-500">
                                Credits <span className="text-red-600">*</span>
                              </Label>
                              <Input
                                type="number"
                                inputMode="decimal"
                                min="1"
                                max="60"
                                step="0.5"
                                placeholder="22"
                                value={sem.totalCredits}
                                onChange={(e) => updatePrevSem(idx, 'totalCredits', e.target.value)}
                                className="rounded-none h-10 sm:h-9 text-xs font-mono bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700"
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Current Semester Subject Table */}
              <div className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 shadow-sm">
                <div className="bg-slate-100 dark:bg-slate-800/80 border-b border-slate-300 dark:border-slate-700 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#0F2744] dark:text-slate-100 flex items-center gap-1.5">
                    <BookOpen className="h-3.5 w-3.5 text-[#2563EB]" />
                    Current Semester {currentSemester} — Subjects
                    {selectedBranch ? ` (${selectedBranch})` : ''}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] text-slate-500 dark:text-slate-400">
                      <span className="text-red-600 font-bold">*</span> Required field
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={addSubjectRow}
                      className="rounded-none h-8 px-3 text-[11px] font-bold border-slate-400 dark:border-slate-600 cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5 mr-1" /> Add Subject
                    </Button>
                  </div>
                </div>

                {/* Desktop Column Headers */}
                <div className="hidden md:grid grid-cols-12 gap-3 px-4 py-2 bg-[#0F2744] text-white text-[10px] font-bold uppercase tracking-wider">
                  <div className="col-span-5">Subject Name (Optional)</div>
                  {isPercentageSystem ? (
                    <>
                      <div className="col-span-2">Obtained <span className="text-red-400">*</span></div>
                      <div className="col-span-2">Total Marks <span className="text-red-400">*</span></div>
                      <div className="col-span-2 text-center">%</div>
                    </>
                  ) : (
                    <>
                      <div className="col-span-2">Credit <span className="text-red-400">*</span></div>
                      <div className="col-span-3">Pointer / Grade <span className="text-red-400">*</span></div>
                      <div className="col-span-1 text-center">C × P</div>
                    </>
                  )}
                  <div className="col-span-1 text-center">Action</div>
                </div>

                <div className="divide-y divide-slate-200 dark:divide-slate-800">
                  {currentSubjects.map((sub, idx) => {
                    const cr = parseFloat(sub.credits) || 0;
                    const pt = sub.points !== '' ? parseFloat(sub.points) : NaN;
                    const rowScore = !isNaN(pt) && cr > 0 ? cr * pt : null;
                    const ob = parseFloat(sub.obtainedMarks || '') || 0;
                    const tm = parseFloat(sub.totalMarks || '') || 0;
                    const rowPct = tm > 0 ? ((ob / tm) * 100).toFixed(1) : '—';

                    return (
                      <div
                        key={sub.id}
                        className="p-3 sm:px-4 sm:py-2.5 grid grid-cols-1 md:grid-cols-12 gap-2.5 md:gap-3 items-center hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <div className="md:col-span-5 space-y-1 md:space-y-0">
                          <Label className="md:hidden text-[10px] font-bold uppercase text-slate-500">
                            Subject {idx + 1} (Optional)
                          </Label>
                          <Input
                            placeholder={`Subject ${idx + 1} name (optional)`}
                            value={sub.name}
                            onChange={(e) => updateSubjectRow(sub.id, 'name', e.target.value)}
                            className="rounded-none h-9 text-xs bg-white dark:bg-slate-950 border-slate-300 dark:border-slate-700"
                          />
                        </div>

                        {isPercentageSystem ? (
                          <>
                            <div className="md:col-span-2 space-y-1 md:space-y-0">
                              <Label className="md:hidden text-[10px] font-bold uppercase text-slate-500">
                                Obtained <span className="text-red-600">*</span>
                              </Label>
                              <Input
                                type="number"
                                min="0"
                                placeholder="85"
                                value={sub.obtainedMarks || ''}
                                onChange={(e) => updateSubjectRow(sub.id, 'obtainedMarks', e.target.value)}
                                className="rounded-none h-9 text-xs font-mono bg-white dark:bg-slate-950 border-slate-300 dark:border-slate-700"
                              />
                            </div>
                            <div className="md:col-span-2 space-y-1 md:space-y-0">
                              <Label className="md:hidden text-[10px] font-bold uppercase text-slate-500">
                                Total <span className="text-red-600">*</span>
                              </Label>
                              <Input
                                type="number"
                                min="1"
                                placeholder="100"
                                value={sub.totalMarks || ''}
                                onChange={(e) => updateSubjectRow(sub.id, 'totalMarks', e.target.value)}
                                className="rounded-none h-9 text-xs font-mono bg-white dark:bg-slate-950 border-slate-300 dark:border-slate-700"
                              />
                            </div>
                            <div className="md:col-span-2 text-xs font-mono font-bold text-slate-700 dark:text-slate-200 md:text-center">
                              {rowPct === '—' ? '—' : `${rowPct}%`}
                            </div>
                          </>
                        ) : (
                          <>
                            <div className="md:col-span-2 space-y-1 md:space-y-0">
                              <Label className="md:hidden text-[10px] font-bold uppercase text-slate-500">
                                Credit <span className="text-red-600">*</span>
                              </Label>
                              <Input
                                type="number"
                                inputMode="decimal"
                                min="0.5"
                                max="10"
                                step="0.5"
                                placeholder="4"
                                value={sub.credits}
                                onChange={(e) => updateSubjectRow(sub.id, 'credits', e.target.value)}
                                className="rounded-none h-10 sm:h-9 text-xs font-mono bg-white dark:bg-slate-950 border-slate-300 dark:border-slate-700"
                              />
                            </div>
                            <div className="md:col-span-3 space-y-1 md:space-y-0">
                              <Label className="md:hidden text-[10px] font-bold uppercase text-slate-500">
                                Pointer / Grade <span className="text-red-600">*</span>
                              </Label>
                              <Select
                                value={sub.points}
                                onValueChange={(v) => updateSubjectRow(sub.id, 'points', v)}
                              >
                                <SelectTrigger className="rounded-none h-9 text-xs font-semibold bg-white dark:bg-slate-950 border-slate-300 dark:border-slate-700">
                                  <SelectValue placeholder="Select Grade (A+ to F)" />
                                </SelectTrigger>
                                <SelectContent className="rounded-none border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900">
                                  {GRADE_OPTIONS.map((g) => (
                                    <SelectItem key={g.value} value={g.value} className="rounded-none text-xs">
                                      {g.label}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>
                            <div className="hidden md:block md:col-span-1 text-center text-xs font-mono font-bold text-[#0F2744] dark:text-sky-300">
                              {rowScore !== null ? rowScore : '—'}
                            </div>
                          </>
                        )}

                        <div className="md:col-span-1 flex justify-end md:justify-center">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => removeSubjectRow(sub.id)}
                            className="rounded-none h-8 w-8 p-0 border-slate-300 dark:border-slate-700 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                            title="Remove subject"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="p-3 bg-slate-50 dark:bg-slate-950/60 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={addSubjectRow}
                    className="rounded-none h-9 px-4 text-xs font-bold border-slate-300 dark:border-slate-700 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5 mr-1.5" /> Add Another Subject
                  </Button>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      onClick={calculateResults}
                      className="rounded-none h-9 px-6 bg-[#2563EB] hover:bg-[#1d4ed8] text-white font-bold text-xs uppercase tracking-wider cursor-pointer"
                    >
                      <Calculator className="h-4 w-4 mr-1.5" />
                      Evaluate {isPercentageSystem ? 'Percentage' : 'Result'}
                    </Button>
                    {showResults && (
                      <Button
                        type="button"
                        onClick={handleDownloadPdf}
                        disabled={isDownloadingPdf}
                        className="rounded-none h-9 px-5 bg-[#0F2744] hover:bg-[#1a3a63] text-white font-bold text-xs uppercase tracking-wider cursor-pointer"
                      >
                        {isDownloadingPdf ? (
                          <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
                        ) : (
                          <Download className="h-4 w-4 mr-1.5" />
                        )}
                        Download 1-Page PDF
                      </Button>
                    )}
                  </div>
                </div>
              </div>

              {/* Evaluation Result Sheet */}
              <AnimatePresence>
                {showResults && (
                  <motion.div
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -12 }}
                    className="bg-white dark:bg-slate-900 border-2 border-[#0F2744] dark:border-sky-500/70 shadow-md"
                  >
                    <div className="bg-[#0F2744] text-white px-5 py-3 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-extrabold uppercase tracking-widest flex items-center gap-2">
                        <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                        Official Evaluation Summary — {courseMeta.label}
                        {selectedBranch ? ` (${selectedBranch})` : ''} • Sem {currentSemester}
                      </span>
                      <span className="text-[11px] font-mono text-sky-200">
                        {!isPercentageSystem && totalCreditsCounted > 0
                          ? `Total Credits: ${totalCreditsCounted}`
                          : scoreSystem}
                      </span>
                    </div>

                    <div className={`grid grid-cols-1 sm:grid-cols-2 ${currentYGPA !== null ? 'lg:grid-cols-4' : 'lg:grid-cols-3'} divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800`}>
                      <div className="p-5 text-center">
                        <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400 mb-1">
                          Sem {currentSemester} {isPercentageSystem ? 'Percentage' : 'SGPA'}
                        </p>
                        <p className={`text-3xl font-black font-mono ${getScoreAccent(currentSGPA, isPercentageSystem)}`}>
                          {isPercentageSystem ? `${currentSGPA.toFixed(2)}%` : currentSGPA.toFixed(3)}
                        </p>
                      </div>

                      {currentYGPA !== null && !isPercentageSystem && (
                        <div className="p-5 text-center">
                          <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400 mb-1">
                            Current Year YGPA
                          </p>
                          <p className={`text-3xl font-black font-mono ${getScoreAccent(currentYGPA, false)}`}>
                            {currentYGPA.toFixed(3)}
                          </p>
                        </div>
                      )}

                      <div className="p-5 text-center bg-blue-50/50 dark:bg-blue-950/20">
                        <p className="text-[10px] font-bold uppercase tracking-widest text-[#2563EB] dark:text-sky-400 mb-1">
                          Overall {isPercentageSystem ? 'Percentage' : 'CGPA'}
                        </p>
                        <p className="text-3xl sm:text-4xl font-black font-mono text-[#0F2744] dark:text-white break-words">
                          {isPercentageSystem ? `${overallCGPA.toFixed(2)}%` : overallCGPA.toFixed(3)}
                        </p>
                      </div>

                      <div className="p-5 text-center">
                        <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400 mb-1">
                          {isPercentageSystem ? 'Classification' : 'Percentage (CGPA × 10)'}
                        </p>
                        <p className="text-lg sm:text-2xl font-extrabold font-mono text-slate-800 dark:text-slate-100 break-words">
                          {isPercentageSystem
                            ? getDivisionLabel(overallCGPA, true)
                            : `${(overallCGPA * 10).toFixed(2)}%`}
                        </p>
                      </div>
                    </div>

                    <div className="px-5 py-3 bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-[#0F2744] dark:text-sky-300 uppercase text-[11px]">
                          Remark / Division:
                        </span>
                        <span className="font-extrabold text-slate-900 dark:text-white">
                          {getDivisionLabel(overallCGPA, isPercentageSystem)}
                        </span>
                        {currentYGPA !== null && !isPercentageSystem && (
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold border ${
                              currentYGPA >= 4.0
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                                : 'bg-rose-50 text-rose-700 border-rose-300 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800'
                            }`}
                          >
                            {currentYGPA >= 4.0 ? (
                              <CheckCircle2 className="h-3 w-3" />
                            ) : (
                              <AlertCircle className="h-3 w-3" />
                            )}
                            {currentYGPA >= 4.0
                              ? 'Promoted (YGPA ≥ 4.000)'
                              : 'Below Promotion Rule (YGPA < 4.000)'}
                          </span>
                        )}
                      </div>

                      <Button
                        type="button"
                        onClick={handleDownloadPdf}
                        disabled={isDownloadingPdf}
                        size="sm"
                        className="rounded-none bg-[#0F2744] hover:bg-[#1a3a63] text-white font-bold text-xs cursor-pointer"
                      >
                        {isDownloadingPdf ? (
                          <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                        ) : (
                          <Download className="h-3.5 w-3.5 mr-1.5" />
                        )}
                        Download Report PDF
                      </Button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Official Formula Footnote */}
              {!isPercentageSystem && (
                <div className="bg-white/90 dark:bg-slate-900/90 border border-slate-300 dark:border-slate-700 p-3 text-[11px] text-slate-600 dark:text-slate-400 flex flex-wrap items-center justify-between gap-2">
                  <span>
                    <strong className="text-slate-800 dark:text-slate-200">Official Scale:</strong>{' '}
                    A+(10) ≥90 • A(9) ≥80 • B+(8) ≥70 • B(7) ≥60 • C(6) ≥50 • P(5) ≥40 • F(0) &lt;40
                  </span>
                  <span>
                    <strong className="text-slate-800 dark:text-slate-200">Division:</strong>{' '}
                    ≥7.500 First w/ Honors • ≥6.500 First • &lt;6.500 Second
                  </span>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <Footer />
    </div>
  );
};

export default CGPACalculator;
