import { deleteNoteCompletely } from '@/lib/noteDeletion';
import { useSelectedSubjectParam } from '@/hooks/useSelectedSubjectParam';
import { RecommendationBadge } from '@/components/RecommendationBadge';
// Syllabus: computer science seventh semester core curriculum
// 7th semester CSE branch notes
import { useState } from 'react';
import { motion } from 'framer-motion';
import { useAuth } from '@/contexts/AuthContext';
import { useCommunityNotes } from '@/hooks/useCommunityNotes';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Download, ArrowLeft, FileText, Play, ChevronDown, ChevronRight, Share2, Trash2, ExternalLink, Sparkles, Search, BookOpen, Eye, Pencil, X, Loader2, AlertTriangle } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import Navbar from '@/components/Navbar';
import { SubjectShareButton } from '@/components/SubjectShareButton';
import { useSubjectAutoScroll } from '@/hooks/useSubjectAutoScroll';
import { SessionPyqAccordion } from '@/components/SessionPyqAccordion';
import Footer from '@/components/Footer';
import { PlaylistModal } from '@/components/PlaylistModal';
import { SubjectPlaylistSection } from '@/components/SubjectPlaylistSection';
import { BranchSyllabusCard } from '@/components/BranchSyllabusCard';
import { SubjectSyllabusHeaderActions } from '@/components/SubjectSyllabusHeaderActions';
import { BranchInstructionsButton } from '@/components/BranchInstructionsButton';
import { mergeSubjectsWithDynamic, isOpenElectiveEntry, isPyqMaterial, saveRenamedSubject, deleteSubject } from '@/lib/customSubjects';
import { matchesSubject } from '@/utils/subjectMatcher';
import { smartDownload, viewInBrowser } from '@/lib/downloadUtils';
import { SortableNotesSection } from '@/components/SortableNotesSection';

interface SubjectItem {
  id: string;
  name: string;
  icon: string;
  color: string;
  description?: string;
  playlists: {
    detailed: { title: string; url: string; recommended?: boolean }[];
    oneshot: { title: string; url: string; recommended?: boolean }[];
  };
  notes: any[];
}

const SeventhSemesterCSENotes = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isOwner } = useAuth();
  const { toast } = useToast();
  const [selectedSubject, setSelectedSubject] = useSelectedSubjectParam();
  const [showPlaylistModal, setShowPlaylistModal] = useState(false);
  const [selectedPlaylistType, setSelectedPlaylistType] = useState<'detailed' | 'oneshot' | 'workshop'>('detailed');
  const [selectedSubjectForPlaylist, setSelectedSubjectForPlaylist] = useState<string>('');
  const [expandedSubjects, setExpandedSubjects] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  // Owner subject rename/delete states
  const [editingSubject, setEditingSubject] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [isSubmittingRename, setIsSubmittingRename] = useState(false);
  const [confirmDeleteSubject, setConfirmDeleteSubject] = useState<{ id: string; name: string; notesCount: number } | null>(null);
  const [isDeletingSubject, setIsDeletingSubject] = useState(false);

  const toggleSubjectExpansion = (subjectId: string) => {
    setExpandedSubjects(prev =>
      prev.includes(subjectId)
        ? prev.filter(id => id !== subjectId)
        : [...prev, subjectId]
    );
  };

  const handlePlaylistClick = (subjectId: string, type: 'detailed' | 'oneshot' | 'workshop') => {
    setSelectedSubjectForPlaylist(subjectId);
    setSelectedPlaylistType(type);
    setShowPlaylistModal(true);
  };

  const getSubjectPlaylists = (subjectId: string) => {
    const subject = subjects.find(s => s.id === subjectId);
    return subject?.playlists || { detailed: [], oneshot: [] };
  };

  const staticSubjects: SubjectItem[] = [
    {
      id: 'seminar',
      name: 'SEMINAR',
      icon: '🎓',
      color: 'bg-blue-600',
      description: 'Technical Seminar, Presentation & Research Review',
      playlists: { detailed: [], oneshot: [] },
      notes: [],
    },
    {
      id: 'industrial_training',
      name: 'INDUSTRIAL TRAINING',
      icon: '🏭',
      color: 'bg-amber-600',
      description: 'Industrial Summer Training, Internship Report & Viva',
      playlists: { detailed: [], oneshot: [] },
      notes: [],
    },
    {
      id: 'minor_project',
      name: 'MINOR PROJECT',
      icon: '💻',
      color: 'bg-indigo-600',
      description: 'Pre-final Year Capstone Project, System Design & Implementation',
      playlists: { detailed: [], oneshot: [] },
      notes: [],
    },
    {
      id: 'ml_pe4',
      name: 'MACHINE LEARNING (PE-IV)',
      icon: '🤖',
      color: 'bg-emerald-600',
      description: 'Supervised & Unsupervised Learning, Neural Nets, Model Evaluation',
      playlists: { detailed: [], oneshot: [] },
      notes: [],
    },
    {
      id: 'spm_pe3',
      name: 'SOFTWARE PROJECT MANAGEMENT (PE-III)',
      icon: '📊',
      color: 'bg-purple-600',
      description: 'Agile & Waterfall Lifecycle, Effort Estimation, Quality Assurance',
      playlists: { detailed: [], oneshot: [] },
      notes: [],
    },
    {
      id: 'st_pe2',
      name: 'SOFTWARE TESTING (PE-II)',
      icon: '🧪',
      color: 'bg-rose-600',
      description: 'Black-box, White-box Testing, Automation & Test Case Design',
      playlists: { detailed: [], oneshot: [] },
      notes: [],
    },
    {
      id: 'oe2',
      name: 'OE-II',
      icon: '🌟',
      color: 'bg-teal-600',
      description: 'Open Elective-II across 15 Departments (OBE401, OCS401, OMA401...)',
      playlists: { detailed: [], oneshot: [] },
      notes: [],
    },
    {
      id: 'pyqs',
      name: 'ALL MID & ESE PYQs',
      icon: '📚',
      color: 'bg-red-500',
      description: 'Mid Sem-1, Mid Sem-2 and End Sem Previous Year Papers',
      playlists: { detailed: [], oneshot: [] },
      notes: [],
    },
    {
      id: 'assignments',
      name: 'Assignments - All Subjects',
      icon: '📝',
      color: 'bg-yellow-500',
      description: 'Lab assignments, tutorial problem sheets and tutorials',
      playlists: { detailed: [], oneshot: [] },
      notes: [],
    },
  ];

  const syllabus = {
    title: '7th Semester CSE Syllabus',
    url: '#',
  };

  const { data: communityNotes, customSubjects: remoteCustomSubjects, deletedSubjects: remoteDeletedSubjects, syllabi, instructions, refetch: refreshNotes } = useCommunityNotes('btech', [
    'CSE-7th Semester',
    'IT-7th Semester',
    'CSE-AIML-7th Semester',
    'ALL-7th Semester',
    'OE-II',
    'Open Elective-II',
  ]);

  const normalizeSub = (s: string) => (s || '').toLowerCase().replace(/[^a-z0-9]/g, '');

  const subjects = mergeSubjectsWithDynamic(staticSubjects, communityNotes, remoteCustomSubjects, {
    category: 'btech',
    semester: '7th Semester',
    branch: 'CSE',
    deletedSubjects: remoteDeletedSubjects,
    isSpecialSubject: (s) => s.id === 'oe2',
    customMatcher: (cn, sub) => {
      const cnSub = (cn.subject || '').trim();
      const cnDesc = (cn.description || '').trim();
      const cnSubNorm = normalizeSub(cnSub);
      const cnDescNorm = normalizeSub(cnDesc);

      if (sub.id === 'oe2') {
        return (
          isOpenElectiveEntry(cn) ||
          cnSubNorm.includes('oe2') ||
          cnSubNorm.includes('oeii') ||
          cnSubNorm.includes('openelective') ||
          cnDescNorm.includes('oe2') ||
          cnDescNorm.includes('oeii') ||
          cnDescNorm.includes('openelective')
        );
      }
      // Guard: Open Elective (OE-I, OE-II, OE-III) PYQs & notes must ONLY appear in their own OE section
      if (isOpenElectiveEntry(cn)) return false;

      if (sub.id === 'pyqs') return cn.material_type === 'pyqs' || cnSubNorm.includes('pyq') || cnSubNorm.includes('previousyear');
      if (sub.id === 'assignments') return cn.material_type === 'assignments' || cnSubNorm.includes('assignment');

      if (sub.id === 'seminar') return cnSubNorm.includes('seminar');
      if (sub.id === 'industrial_training') return cnSubNorm.includes('industrialtraining');
      if (sub.id === 'minor_project') return cnSubNorm.includes('minorproject');
      if (sub.id === 'ml_pe4') {
        return (
          cnSubNorm.includes('machinelearning') ||
          /\bml\b/i.test(cnSub) ||
          /\bpe[-\s]?(iv|4)\b/i.test(cnSub)
        );
      }
      if (sub.id === 'spm_pe3') {
        return (
          cnSubNorm.includes('softwareprojectmanagement') ||
          /\bspm\b/i.test(cnSub) ||
          /\bpe[-\s]?(iii|3)\b/i.test(cnSub)
        );
      }
      if (sub.id === 'st_pe2') {
        return (
          cnSubNorm.includes('softwaretesting') ||
          /\bst\b/i.test(cnSub) ||
          /\bpe[-\s]?(ii|2)\b/i.test(cnSub)
        );
      }
      return matchesSubject(cnSub, sub.name, sub.id);
    },
    mapNote: (cn) => ({
      id: cn.id,
      title: cn.title,
      url: cn.file_url,
      isCommunity: true,
      fileName: cn.file_name,
      uploadedBy: cn.uploaded_by,
      userName: cn.user_name,
      materialType: cn.material_type,
    }),
  });

  useSubjectAutoScroll(subjects, matched => {
    if (matched.id) {
      setExpandedSubjects(prev => (prev.includes(matched.id) ? prev : [...prev, matched.id]));
    }
  });

  const handleDeleteCommunityNote = async (id: string, fileName?: string) => {
    if (!user || !isOwner) return;
    if (!window.confirm('Delete this material?')) return;
    try {
      await deleteNoteCompletely({ id, fileName });
      const error: any = null; const dbError: any = null;
      if (error) throw error;
      toast({ title: 'Deleted', description: 'Material removed successfully.' });
      refreshNotes();
    } catch (error: any) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    }
  };

  const handleRenameSubject = async () => {
    if (!isOwner || !editingSubject) return;
    const trimmed = renameValue.trim();
    if (!trimmed || trimmed === editingSubject) {
      setEditingSubject(null);
      return;
    }

    setIsSubmittingRename(true);
    try {
      await saveRenamedSubject(editingSubject, trimmed);
      toast({
        title: 'Subject Renamed! ✏️',
        description: `Renamed "${editingSubject}" to "${trimmed}".`,
      });
      setEditingSubject(null);
      setRenameValue('');
      setRefreshKey(k => k + 1);
      refreshNotes();
    } catch (err: any) {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    } finally {
      setIsSubmittingRename(false);
    }
  };

  const handleRequestDeleteSubject = (subject: { id: string; name: string; notes: any[] }) => {
    if (!isOwner) return;
    const notesCount = subject.notes?.length || 0;
    if (subject.id === 'oe2' || subject.id === 'pyqs' || subject.id === 'assignments') {
      toast({ title: 'Cannot Delete', description: 'Core system sections cannot be deleted.', variant: 'destructive' });
      return;
    }
    if (notesCount > 0) {
      toast({
        title: 'Cannot Delete Subject ⚠️',
        description: `"${subject.name}" contains ${notesCount} file(s). Only subjects with 0 files can be deleted.`,
        variant: 'destructive',
      });
      return;
    }
    setConfirmDeleteSubject({ id: subject.id, name: subject.name, notesCount });
  };

  const handleConfirmDeleteSubject = async () => {
    if (!isOwner || !confirmDeleteSubject) return;
    setIsDeletingSubject(true);
    try {
      await deleteSubject(confirmDeleteSubject.name, 'btech', '7th Semester', 'CSE', user);
      toast({
        title: 'Subject Deleted! 🗑️',
        description: `"${confirmDeleteSubject.name}" has been removed from 7th Semester CSE & all dropdowns.`,
      });
      if (selectedSubject === confirmDeleteSubject.id) setSelectedSubject(null);
      setConfirmDeleteSubject(null);
      setRefreshKey(k => k + 1);
      refreshNotes();
    } catch (err: any) {
      toast({ title: 'Error', description: err?.message || 'Failed to delete subject.', variant: 'destructive' });
    } finally {
      setIsDeletingSubject(false);
    }
  };

  const handleDownload = (url: string, title: string) => smartDownload(url, title);

  if (selectedSubject) {
    const subject = subjects.find(s => s.id === selectedSubject);
    if (!subject) return null;
    const isMachineLearning = subject.id === 'ml_pe4' || subject.name.toLowerCase().includes('machine learning');

    return (
      <div className="min-h-screen bg-background flex flex-col font-sans">
        <Navbar />
        <div className="bg-foreground dark:bg-card text-background dark:text-foreground pt-16 pb-10 px-4 sm:px-8 border-b border-border/20">
          <div className="max-w-7xl mx-auto">
            <button
              onClick={() => {
                setSelectedSubject(null);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex items-center gap-2 text-xs font-semibold tracking-widest uppercase opacity-60 hover:opacity-100 transition-opacity mb-6 cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back to 7th Semester Subjects
            </button>

            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-3 mb-2 flex-wrap">
                  <span className="text-3xl">{subject.icon}</span>
                  <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight">{subject.name}</h1>
                </div>
                <p className="opacity-60 text-xs">
                  {subject.notes.length} file{subject.notes.length !== 1 ? 's' : ''} available · 7th Semester CSE (B.Tech)
                </p>
                  </div>
                  <SubjectSyllabusHeaderActions
                    subject={subject}
                    syllabi={syllabi}
                    category="btech"
                    isOwner={isOwner}
                    onRefresh={refreshNotes}
                    tone="adaptive"
                  />
                </div>
              </div>

              {isMachineLearning && (
                <a
                  href="https://youngresearcher.in/ml_qa/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group shrink-0 inline-flex items-center gap-3 px-4 py-3 rounded-2xl bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-500 hover:from-emerald-500 hover:to-teal-500 text-white shadow-lg hover:shadow-emerald-500/25 border border-emerald-300/30 transition-all duration-200 active:scale-[0.99]"
                >
                  <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                    <Sparkles className="h-5 w-5 text-amber-200" />
                  </div>
                  <div className="text-left min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-400 text-slate-950">
                        Best for ML Sem Exam
                      </span>
                    </div>
                    <p className="text-sm font-extrabold leading-tight mt-1">
                      Rashi Mam&apos;s Young Research Notes
                    </p>
                    <p className="text-[11px] text-emerald-50/90 flex items-center gap-1 mt-0.5">
                      <span>Open ML Q&amp;A Notes in New Tab</span>
                      <ExternalLink className="h-3 w-3 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                    </p>
                  </div>
                </a>
              )}
            </div>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-10 flex-1 w-full">
          {subject.id === 'pyqs' || subject.name.toLowerCase().includes('previous year') || subject.name.toLowerCase().includes('pyq') ? (
            <SessionPyqAccordion
              notes={subject.notes}
              title={`${subject.name} - Semester 7`}
              onDelete={handleDeleteCommunityNote}
              isOwner={isOwner}
            />
          ) : subject.notes.length === 0 ? (
            <div className="text-center py-16 text-muted-foreground border border-dashed border-border rounded-2xl bg-card/50">
              <FileText className="h-12 w-12 mx-auto mb-4 opacity-30 text-emerald-500" />
              <p className="text-lg font-bold text-foreground">0 Files Uploaded</p>
              <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
                No materials uploaded yet for {subject.name}. Admins can upload notes from the Admin Portal.
              </p>
            </div>
          ) : (
            <SortableNotesSection
            scopeKey={`btech::CSE-7th Semester::${subject.id}`}
            notes={subject.notes}
            separatePyqs={!(subject.id === 'pyqs' || subject.name?.toLowerCase().includes('previous year') || subject.name?.toLowerCase().includes('pyq'))}
            gridClassName="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4"
            renderCard={(note: any, index: number) => (
              <div className="group relative flex flex-col h-full rounded-2xl border border-border bg-card hover:border-emerald-500/40 transition-all duration-200 p-4 gap-3 shadow-xs hover:shadow-md">
                    <div className="flex items-start justify-between gap-2 min-h-[24px]">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {(note as any).isCommunity && (
                          <span className="inline-block text-[10px] font-bold tracking-widest uppercase bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 px-2 py-0.5 rounded-full">
                            Community
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 flex-wrap justify-end ml-auto shrink-0">
                        {isPyqMaterial(note as any) && (
                          <span className="inline-flex items-center text-[10px] font-extrabold tracking-wider uppercase px-2 py-0.5 rounded-full bg-purple-500/15 text-purple-600 dark:text-purple-400 border border-purple-500/30 whitespace-nowrap">
                            PYQs
                          </span>
                        )}
                        <RecommendationBadge note={note} isOwner={isOwner} inline />
                      </div>
                    </div>
                    <p className="text-sm font-semibold text-foreground leading-snug">{note.title}</p>
                    <div className="flex gap-2 pt-2 border-t border-border mt-auto">
                      <button
                        onClick={() => viewInBrowser(note.url)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 text-xs font-bold py-2 px-3 rounded-xl bg-foreground text-background hover:opacity-85 transition-opacity cursor-pointer"
                        disabled={(note as any).url === '#'}
                      >
                        <Eye className="h-3.5 w-3.5" /> View
                      </button>
                      <button
                        onClick={() => handleDownload(note.url, note.title)}
                        className="inline-flex items-center justify-center p-2 rounded-xl border border-border hover:bg-muted transition-colors cursor-pointer text-foreground"
                        title="Download PDF"
                        disabled={(note as any).url === '#'}
                      >
                        <Download className="h-3.5 w-3.5" />
                      </button>
                      {(note as any).isCommunity && isOwner && (
                        <button
                          onClick={() => handleDeleteCommunityNote((note as any).id, (note as any).fileName)}
                          className="inline-flex items-center justify-center py-2 px-3 rounded-xl border border-red-200 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/20 transition-colors text-xs cursor-pointer"
                          title="Delete Note"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
            )}
          />
          )}
        </div>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col font-sans">
      <Navbar />

      {/* Hero Header */}
      <div className="bg-foreground dark:bg-card text-background dark:text-foreground pt-14 pb-12 px-4 sm:px-8 border-b border-border">
        <div className="max-w-6xl mx-auto">
          <button
            onClick={() => navigate('/btech-notes/fourth-year/semester-7')}
            className="inline-flex items-center gap-2 text-xs font-semibold tracking-widest uppercase opacity-60 hover:opacity-100 transition-opacity mb-4 cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to 7th Semester Branches
          </button>
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight mb-2">
                Computer Science & Engineering
              </h1>
              <div className="flex flex-wrap gap-2 mt-4">
                <span className="text-xs font-semibold tracking-wider uppercase border border-background/30 px-3 py-1 rounded-md">
                  CSE & IT Department
                </span>
                <span className="text-xs font-semibold tracking-wider uppercase border border-background/30 px-3 py-1 rounded-md">
                  {subjects.filter(s => s.id !== 'pyqs' && s.id !== 'assignments').length} Core Subjects & Electives
                </span>
                <span className="text-xs font-semibold tracking-wider uppercase border border-background/30 px-3 py-1 rounded-md">
                  7th Semester
                </span>
              </div>
            </div>
            <div className="shrink-0 md:pt-2">
              <BranchInstructionsButton
                branchLabel="7th Semester CSE / IT"
                dbSemester="CSE-7th Semester"
                category="btech"
                year="4th"
                uploadedInstructions={instructions}
                onRefresh={refreshNotes}
              />
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-10 space-y-8 flex-1 w-full">
        {/* Syllabus Card */}
        <BranchSyllabusCard
          title={syllabus.title}
          subtitle="Official syllabus structure for 7th semester CSE (HBTU Kanpur)"
          staticUrl={syllabus.url}
          uploadedSyllabi={(syllabi || []).filter(s => !isOpenElectiveEntry(s))}
          dbSemester="CSE-7th Semester"
          category="btech"
          year="4th"
          onRefresh={refreshNotes}
        />

        {/* Subjects Grid */}
        <div>
          <div className="flex items-center justify-between mb-5">
            <p className="text-xs font-bold tracking-[0.15em] uppercase text-muted-foreground">
              7th Semester Subjects & Electives ({subjects.length})
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {subjects.map((subject, index) => {
              const isOe = subject.id === 'oe2';

              return (
                <motion.div
                  key={subject.id}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.04, duration: 0.3 }}
                >
                  <div
                    className={`group border rounded-2xl p-5 transition-all duration-200 hover:shadow-md h-full flex flex-col justify-between ${
                      isOe
                        ? 'border-teal-500/40 bg-teal-500/5 hover:border-teal-500 hover:bg-teal-500/10'
                        : 'border-border bg-card hover:border-emerald-500/60 hover:bg-muted/30'
                    }`}
                    id={`subject-${subject.id}`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2 mb-3">
                        <span className="text-2xl p-2 rounded-xl bg-muted/60">{subject.icon}</span>
                        <div className="flex items-center gap-1.5 flex-wrap justify-end">
                          <span
                            className={`text-[10px] font-extrabold px-2.5 py-0.5 rounded-full text-white ${
                              isOe ? 'bg-teal-600' : 'bg-emerald-600'
                            }`}
                          >
                            {isOe ? '15 subjects' : `${subject.notes.length} files`}
                          </span>
                          <SubjectShareButton subjectName={subject.name} subjectId={subject.id} />

                          {/* Owner Controls: Rename & Delete (for 0-file subjects) */}
                          {isOwner && !isOe && subject.id !== 'pyqs' && subject.id !== 'assignments' && (
                            <div className="flex items-center gap-1 ml-0.5">
                              <button
                                onClick={() => {
                                  setEditingSubject(subject.name);
                                  setRenameValue(subject.name);
                                }}
                                className="p-1 rounded text-muted-foreground hover:text-amber-500 hover:bg-amber-500/10 transition-colors cursor-pointer"
                                title="Rename subject"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>

                              {subject.notes.length === 0 && (
                                <button
                                  onClick={() => handleRequestDeleteSubject(subject)}
                                  className="p-1 rounded text-muted-foreground hover:text-red-500 hover:bg-red-500/10 transition-colors cursor-pointer"
                                  title="Delete subject (0 files)"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      </div>

                      <h3 className="font-bold text-foreground text-base leading-snug mb-1 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                        {subject.name}
                      </h3>
                      {subject.description && (
                        <p className="text-xs text-muted-foreground mb-3 leading-relaxed">
                          {subject.description}
                        </p>
                      )}
                    </div>

                    <div className="mt-auto">
                      {!isOe && subject.id !== 'pyqs' && subject.id !== 'assignments' && (
                        <SubjectPlaylistSection
                          subjectId={subject.id}
                          playlists={subject.playlists}
                          isExpanded={expandedSubjects.includes(subject.id)}
                          onToggleExpand={toggleSubjectExpansion}
                          onOpenPlaylist={handlePlaylistClick}
                        />
                      )}

                      <div className="pt-3 border-t border-border mt-3">
                        {isOe ? (
                          <button
                            onClick={() => navigate('/seventh-semester-open-electives?source=cse&sem=7')}
                            className="w-full text-xs font-bold tracking-wider uppercase py-2.5 px-4 rounded-xl bg-teal-600 group-hover:bg-teal-500 text-white transition-all duration-200 shadow-sm cursor-pointer flex items-center justify-center gap-1.5"
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>View Electives (15 Courses)</span>
                          </button>
                        ) : (
                          <button
                            onClick={() => {
                              setSelectedSubject(subject.id);
                              window.scrollTo({ top: 0, behavior: 'smooth' });
                            }}
                            className="w-full text-xs font-bold tracking-wider uppercase py-2.5 px-4 rounded-xl border border-foreground/20 group-hover:bg-foreground group-hover:text-background group-hover:border-foreground transition-all duration-200 cursor-pointer"
                          >
                            {subject.id === 'pyqs' || subject.name?.toLowerCase().includes('previous year') || subject.name?.toLowerCase().includes('pyq') ? 'View PYQs' : 'View Notes'}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Owner: Rename Subject Modal */}
      {isOwner && editingSubject && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-card border border-border rounded-2xl max-w-md w-full p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-border mb-4">
              <h3 className="font-bold text-foreground text-base">Rename Subject</h3>
              <button onClick={() => setEditingSubject(null)} className="text-muted-foreground hover:text-foreground cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-muted-foreground block mb-1">Current Name</label>
                <p className="text-sm font-bold text-foreground">{editingSubject}</p>
              </div>
              <div>
                <label className="text-xs font-bold text-foreground block mb-1">New Subject Name</label>
                <input
                  type="text"
                  value={renameValue}
                  onChange={e => setRenameValue(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
                <button
                  type="button"
                  onClick={() => setEditingSubject(null)}
                  className="px-4 py-2 rounded-lg border border-border text-xs font-semibold hover:bg-muted cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isSubmittingRename}
                  onClick={handleRenameSubject}
                  className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  {isSubmittingRename ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Pencil className="h-3.5 w-3.5" />}
                  Save New Name
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Owner: Confirm Delete Subject Modal */}
      {isOwner && confirmDeleteSubject && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-card border border-red-500/30 rounded-2xl max-w-md w-full p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-border mb-4">
              <h3 className="font-bold text-red-600 dark:text-red-400 text-base flex items-center gap-2">
                <AlertTriangle className="h-4 w-4" />
                Delete Subject
              </h3>
              <button
                onClick={() => !isDeletingSubject && setConfirmDeleteSubject(null)}
                className="text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-4">
              <p className="text-sm text-foreground leading-relaxed">
                Are you sure you want to delete <span className="font-bold">{confirmDeleteSubject.name}</span>?
              </p>
              <div className="p-3 rounded-xl bg-muted/60 border border-border text-xs text-muted-foreground space-y-1">
                <p>• Current files: <span className="font-bold text-foreground">0 files</span></p>
                <p>• This subject card will be removed from 7th Sem CSE and also from branch/upload dropdowns.</p>
              </div>
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
                <button
                  type="button"
                  disabled={isDeletingSubject}
                  onClick={() => setConfirmDeleteSubject(null)}
                  className="px-4 py-2 rounded-lg border border-border text-xs font-semibold hover:bg-muted cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isDeletingSubject}
                  onClick={handleConfirmDeleteSubject}
                  className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  {isDeletingSubject ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                  Confirm Delete
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <Footer />

      <PlaylistModal
        isOpen={showPlaylistModal}
        onClose={() => setShowPlaylistModal(false)}
        title={subjects.find(s => s.id === selectedSubjectForPlaylist)?.name || ''}
        playlists={selectedSubjectForPlaylist ? getSubjectPlaylists(selectedSubjectForPlaylist)[selectedPlaylistType as 'detailed' | 'oneshot'] : []}
        type={selectedPlaylistType}
        onRefresh={refreshNotes}
      />
    </div>
  );
};

export default SeventhSemesterCSENotes;
// Reviewed: academic catalog & interface consistency check (v2.0.225)
