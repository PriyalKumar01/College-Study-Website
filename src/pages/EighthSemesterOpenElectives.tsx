import { deleteNoteCompletely } from '@/lib/noteDeletion';
import { useSelectedSubjectParam } from '@/hooks/useSelectedSubjectParam';
// 8th semester open electives (OE-III) notes
import { useState } from 'react';
import { motion } from 'framer-motion';
import { Download, ArrowLeft, FileText, Trash2, Search, Eye, RefreshCw } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import Navbar from '@/components/Navbar';
import { SubjectShareButton } from '@/components/SubjectShareButton';
import { useSubjectAutoScroll } from '@/hooks/useSubjectAutoScroll';
import Footer from '@/components/Footer';
import { NoteResourceCard } from '@/components/NoteResourceCard';
import { PlaylistModal } from '@/components/PlaylistModal';
import { SubjectPlaylistSection } from '@/components/SubjectPlaylistSection';
import { BranchSyllabusCard } from '@/components/BranchSyllabusCard';
import { smartDownload, viewInBrowser } from '@/lib/downloadUtils';
import { useCommunityNotes } from '@/hooks/useCommunityNotes';
import { isOpenElectiveEntry, isPyqMaterial, sortNotesBeforePyqs, deleteStaticItem, isStaticItemDeleted } from '@/lib/customSubjects';
import { SortableNotesSection } from '@/components/SortableNotesSection';
import { matchesSubject } from '@/utils/subjectMatcher';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import {
  OE_III_DB_SEMESTERS,
  OE_CARD_CLASS,
  OE_NOTE_CARD_CLASS,
  OpenElectiveCardAccent,
  OpenElectiveCodeBadge,
  OpenElectiveHero,
  OpenElectivePageShell,
  OpenElectivePortalTag,
  attachCrossSyncedOePlaylists,
  dedupeOeItems,
  isCrossSharedOeCourse,
  matchOeCourseRecord,
} from '@/components/OpenElectiveTheme';

interface OeSubjectDefinition {
  id: string;
  code: string;
  name: string;
  offeredBy: string;
  playlists: {
    detailed: { title: string; url: string; recommended?: boolean }[];
    oneshot: { title: string; url: string; recommended?: boolean }[];
  };
  notes: { title: string; url: string; recommended?: boolean }[];
}

const OE_III_COURSES: OeSubjectDefinition[] = [
  {
    id: 'obe402',
    code: 'OBE402',
    name: 'Bioresource Technology',
    offeredBy: 'Biochemical Engineering',
    playlists: { detailed: [], oneshot: [] },
    notes: [],
  },
  {
    id: 'och402',
    code: 'OCH402',
    name: 'Process Utilities',
    offeredBy: 'Chemical Engineering',
    playlists: { detailed: [], oneshot: [] },
    notes: [],
  },
  {
    id: 'oce404',
    code: 'OCE404',
    name: 'Introduction to Infrastructure Engineering',
    offeredBy: 'Civil Engineering',
    playlists: { detailed: [], oneshot: [] },
    notes: [],
  },
  {
    id: 'ocs492',
    code: 'OCS492',
    name: 'Machine Learning',
    offeredBy: 'Computer Science & Engineering',
    playlists: { detailed: [], oneshot: [] },
    notes: [],
  },
  {
    id: 'oee402',
    code: 'OEE402',
    name: 'Industrial Measurements',
    offeredBy: 'Electrical Engineering',
    playlists: { detailed: [], oneshot: [] },
    notes: [],
  },
  {
    id: 'oet406',
    code: 'OET406',
    name: 'Network Science',
    offeredBy: 'Electronics Engineering',
    playlists: { detailed: [], oneshot: [] },
    notes: [],
  },
  {
    id: 'oft402',
    code: 'OFT402',
    name: 'Fundamentals of Quality & Packaging of Foods',
    offeredBy: 'Food Technology',
    playlists: { detailed: [], oneshot: [] },
    notes: [],
  },
  {
    id: 'olt402',
    code: 'OLT402',
    name: 'Leather Machinery',
    offeredBy: 'Leather Technology',
    playlists: { detailed: [], oneshot: [] },
    notes: [],
  },
  {
    id: 'ome402',
    code: 'OME402',
    name: 'Total Quality Management',
    offeredBy: 'Mechanical Engineering',
    playlists: { detailed: [], oneshot: [] },
    notes: [],
  },
  {
    id: 'ome404',
    code: 'OME404',
    name: '3-D Printing',
    offeredBy: 'Mechanical Engineering',
    playlists: { detailed: [], oneshot: [] },
    notes: [],
  },
  {
    id: 'oot402',
    code: 'OOT402',
    name: 'Technology of Surface-Active Agents',
    offeredBy: 'Oil Technology',
    playlists: { detailed: [], oneshot: [] },
    notes: [],
  },
  {
    id: 'opt402',
    code: 'OPT402',
    name: 'Testing of Raw Materials and Paints',
    offeredBy: 'Paint Technology',
    playlists: { detailed: [], oneshot: [] },
    notes: [],
  },
  {
    id: 'opl402',
    code: 'OPL402',
    name: 'Testing of Polymers',
    offeredBy: 'Plastic Technology',
    playlists: { detailed: [], oneshot: [] },
    notes: [],
  },
  {
    id: 'oma402',
    code: 'OMA402',
    name: 'Soft Computing',
    offeredBy: 'Mathematics',
    playlists: { detailed: [], oneshot: [] },
    notes: [],
  },
  {
    id: 'ohs402',
    code: 'OHS402',
    name: 'Business Intelligence',
    offeredBy: 'Humanities & Social Sciences',
    playlists: { detailed: [], oneshot: [] },
    notes: [],
  },
  {
    id: 'ohs404',
    code: 'OHS404',
    name: 'Human Resource Management',
    offeredBy: 'Humanities & Social Sciences',
    playlists: { detailed: [], oneshot: [] },
    notes: [],
  },
];

const EighthSemesterOpenElectives = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const sourceBranch = searchParams.get('source');
  const sourceSem = searchParams.get('sem') || '8';
  const { user, isOwner } = useAuth();
  const { toast } = useToast();
  const [selectedSubject, setSelectedSubject] = useSelectedSubjectParam();
  const [showPlaylistModal, setShowPlaylistModal] = useState(false);
  const [selectedPlaylistType, setSelectedPlaylistType] = useState<'detailed' | 'oneshot' | 'workshop'>('detailed');
  const [selectedSubjectForPlaylist, setSelectedSubjectForPlaylist] = useState<string>('');
  const [expandedSubjects, setExpandedSubjects] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState('');

  const { data: communityNotes, deletedStaticItems, syllabi, playlists: communityPlaylists, refetch: refreshNotes } = useCommunityNotes('btech', OE_III_DB_SEMESTERS);

  const toggleSubjectExpansion = (subjectId: string) => {
    setExpandedSubjects(prev =>
      prev.includes(subjectId) ? prev.filter(id => id !== subjectId) : [...prev, subjectId]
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

  const coursesWithNotes = OE_III_COURSES.map(course => {
    const matchedNotes = (communityNotes || [])
      .filter(cn => {
        const cnSem = (cn.semester || '').toLowerCase();
        const isOeMarked =
          isOpenElectiveEntry(cn) ||
          cnSem === 'oe-iii' ||
          cnSem === 'open elective-iii' ||
          cnSem === 'oe-ii' ||
          cnSem === 'open elective-ii';
        return matchOeCourseRecord(cn, course, {
          isOeMarked,
          matchesSubjectFn: matchesSubject,
        });
      })
      .map(cn => ({
        id: cn.id,
        title: cn.title,
        url: cn.file_url,
        isCommunity: true,
        fileName: cn.file_name,
        uploadedBy: cn.uploaded_by,
        userName: cn.user_name,
        materialType: cn.material_type,
      }));

    return {
      ...course,
      notes: sortNotesBeforePyqs(dedupeOeItems([
        ...course.notes.filter(n => !isStaticItemDeleted('note', 'OE-III', n.url, deletedStaticItems)),
        ...matchedNotes,
      ])),
    };
  });

  const subjects = attachCrossSyncedOePlaylists(
    coursesWithNotes,
    communityPlaylists,
    isOpenElectiveEntry,
    matchesSubject
  );

  useSubjectAutoScroll(subjects, matched => {
    if (matched.id) {
      setExpandedSubjects(prev => (prev.includes(matched.id) ? prev : [...prev, matched.id]));
    }
  });

  const handleDeleteCommunityNote = async (id: string, fileName?: string, fileUrl?: string) => {
    if (!user || !isOwner) return;
    if (!window.confirm('Delete this material from Cloudflare R2, database & all sections? (Contributor count will NOT decrease.)')) return;
    try {
      const target = communityNotes?.find((n: any) => n.id === id);
      const res = await deleteNoteCompletely({
        id,
        fileUrl: fileUrl || target?.file_url,
        fileName: fileName || target?.file_name,
      });
      toast({
        title: res.storageWarning ? 'Deleted from DB (Storage Warning)' : 'Deleted',
        description: res.storageWarning
          ? `Note removed from DB, but ${res.storageWarning}`
          : res.deletedFromR2
            ? 'Material deleted from Cloudflare R2 & database.'
            : 'Material removed successfully.',
        variant: res.storageWarning ? 'destructive' : 'default',
      });
      refreshNotes();
    } catch (error: any) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    }
  };

  const handleDeleteStaticNote = async (note: any, subjectName?: string) => {
    if (!user || !isOwner || !note?.url) return;
    if (!window.confirm(`Remove pre-existing Google Drive link "${note.title}" for all students?`)) return;
    const ok = await deleteStaticItem('note', 'OE-III', note.url, note.title, subjectName || 'Open Elective-III', user);
    if (ok) {
      toast({ title: 'Removed', description: `"${note.title}" removed from this page.` });
      refreshNotes();
    } else {
      toast({ title: 'Error', description: 'Could not remove link.', variant: 'destructive' });
    }
  };

  const handleDownload = (url: string, title: string) => smartDownload(url, title);

  const filteredSubjects = subjects.filter(s => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase().trim();
    return (
      s.name.toLowerCase().includes(q) ||
      s.code.toLowerCase().includes(q) ||
      s.offeredBy.toLowerCase().includes(q)
    );
  });

  if (selectedSubject) {
    const subject = subjects.find(s => s.id === selectedSubject);
    if (!subject) return null;

    const isSharedWithOe2 = isCrossSharedOeCourse(subject.code);
    const subjectSyllabi = dedupeOeItems(
      (syllabi || []).filter(syl => {
        const sSem = (syl.semester || '').toLowerCase();
        const isOeMarked =
          isOpenElectiveEntry(syl) ||
          sSem === 'oe-iii' ||
          sSem === 'open elective-iii' ||
          sSem === 'oe-ii' ||
          sSem === 'open elective-ii';
        return matchOeCourseRecord(syl, subject, {
          isOeMarked,
          matchesSubjectFn: matchesSubject,
          includeTitleFallback: true,
        });
      })
    );
    return (
      <OpenElectivePageShell>
        <Navbar />
        <OpenElectiveHero>
          <button
            onClick={() => {
              setSelectedSubject(null);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="inline-flex items-center gap-2 text-xs font-semibold tracking-widest uppercase text-slate-300/80 hover:text-white transition-colors mb-4 cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Open Electives
          </button>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2.5 mb-2 flex-wrap">
                <OpenElectiveCodeBadge code={subject.code} tone="hero" />
                <OpenElectivePortalTag label="8th Sem · OE-III" />
                {isSharedWithOe2 && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-teal-400/20 text-teal-200 border border-teal-400/35">
                    <RefreshCw className="h-2.5 w-2.5" /> Synced w/ OE-II
                  </span>
                )}
                <span className="text-[11px] font-medium text-slate-300/80">
                  {subject.offeredBy} · {subject.notes.length} file{subject.notes.length !== 1 ? 's' : ''}
                </span>
              </div>
              <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-white">{subject.name}</h1>
            </div>
          </div>
        </OpenElectiveHero>

        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-8 space-y-6 flex-1 w-full mb-12">
          <BranchSyllabusCard
            title={`${subject.name} (${subject.code}) Syllabus`}
            subtitle={
              isSharedWithOe2
                ? `Official OE-III syllabus for ${subject.code} (synced with OE-II)`
                : `Official OE-III syllabus for ${subject.code}`
            }
            uploadedSyllabi={subjectSyllabi}
            dbSemester="OE-III"
            category="btech"
            year="4th"
            subjectName={`${subject.name} (${subject.code})`}
            onRefresh={refreshNotes}
          />
          {subject.notes.length === 0 ? (
            <div className="text-center py-16 text-muted-foreground border border-dashed border-emerald-500/30 rounded-2xl bg-white/80 dark:bg-slate-900/60 backdrop-blur-sm">
              <FileText className="h-10 w-10 mx-auto mb-3 text-emerald-600/40" />
              <p className="text-base font-bold text-foreground">No notes uploaded yet</p>
              <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
                {isSharedWithOe2
                  ? 'Notes & playlists uploaded under either OE-II or OE-III will automatically appear here.'
                  : 'Admins can upload notes for this course from the Admin Portal under 8th Semester > OE-III.'}
              </p>
            </div>
          ) : (
            <SortableNotesSection
              scopeKey={`btech::OE-III::${subject.id}`}
              notes={subject.notes}
              gridClassName="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5"
              renderCard={(note: any) => (
                <NoteResourceCard
                  note={note}
                  isOwner={isOwner}
                  onDeleteCommunity={(n) => handleDeleteCommunityNote(n.id!, n.fileName, n.url)}
                  onDeleteStatic={(n) => handleDeleteStaticNote(n, subject.name)}
                />
              )}
            />
          )}
        </div>
        <Footer />
      </OpenElectivePageShell>
    );
  }

  return (
    <OpenElectivePageShell>
      <Navbar />

      <OpenElectiveHero>
        <button
          onClick={() => {
            if (sourceBranch && sourceBranch.toLowerCase() !== 'cse') {
              navigate(`/final-year-notes?branch=${sourceBranch}&sem=${sourceSem}`);
            } else {
              navigate('/eighth-semester-cse');
            }
          }}
          className="inline-flex items-center gap-2 text-xs font-semibold tracking-widest uppercase text-slate-300/80 hover:text-white transition-colors mb-4 cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to {sourceBranch && sourceBranch.toLowerCase() !== 'cse' ? `${sourceSem}th Sem ${sourceBranch}` : '8th Semester CSE'}
        </button>
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-2">
            <OpenElectivePortalTag label="Common Open Elective Portal · All 15 Departments" />
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
              Open Elective-III (OE-III)
            </h1>
            <p className="text-xs sm:text-sm text-slate-300/80 max-w-2xl">
              Final-semester inter-departmental electives across Engineering, Technology, Mathematics &amp; Humanities. BI &amp; HRM stay synced with OE-II.
            </p>
          </div>
          <span className="text-xs font-bold uppercase tracking-wider px-3.5 py-1.5 rounded-full bg-emerald-500/20 text-emerald-200 border border-emerald-400/35 self-start sm:self-auto whitespace-nowrap">
            8th Semester · {OE_III_COURSES.length} Courses
          </span>
        </div>
      </OpenElectiveHero>

      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-8 flex-1 w-full space-y-6 mb-12">
        {/* Search bar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white/90 dark:bg-slate-900/75 backdrop-blur-sm border border-slate-200/90 dark:border-slate-800 p-3.5 rounded-2xl shadow-xs">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search course name, code (e.g. OCS492, OME404) or department..."
              className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-background text-foreground text-xs placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
            />
          </div>
          <div className="text-xs text-muted-foreground font-semibold flex items-center gap-1.5">
            <span>Showing {filteredSubjects.length} of {OE_III_COURSES.length} Open Electives</span>
          </div>
        </div>

        {/* Electives Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {filteredSubjects.map((sub, idx) => {
            const isShared = isCrossSharedOeCourse(sub.code);
            return (
              <motion.div
                key={sub.id}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.035, duration: 0.3 }}
              >
                <div className={OE_CARD_CLASS}>
                  <OpenElectiveCardAccent />
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-4">
                      <OpenElectiveCodeBadge code={sub.code} />
                      <div className="flex items-center gap-1.5 flex-wrap justify-end">
                        <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-600 text-white shadow-xs">
                          {sub.notes.length} files
                        </span>
                        <SubjectShareButton subjectName={sub.name} subjectId={sub.id} />
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap mb-1">
                      <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-emerald-700/80 dark:text-emerald-400/85">
                        {sub.offeredBy}
                      </p>
                    </div>
                    <h3 className="font-bold text-foreground text-base leading-snug mb-2 group-hover:text-emerald-900 dark:group-hover:text-emerald-100 transition-colors">
                      {sub.name}
                    </h3>
                    {isShared && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-teal-500/10 text-teal-700 dark:text-teal-300 border border-teal-500/25 mb-2">
                        <RefreshCw className="h-2.5 w-2.5" /> Shared w/ OE-II
                      </span>
                    )}
                  </div>

                  <div className="mt-auto">
                    <SubjectPlaylistSection
                      subjectId={sub.id}
                      playlists={sub.playlists}
                      isExpanded={expandedSubjects.includes(sub.id)}
                      onToggleExpand={toggleSubjectExpansion}
                      onOpenPlaylist={handlePlaylistClick}
                    />

                    <div className="pt-3 border-t border-slate-200/80 dark:border-slate-800 group-hover:border-emerald-300/70 dark:group-hover:border-emerald-700/60 mt-3 transition-colors">
                      <button
                        onClick={() => setSelectedSubject(sub.id)}
                        className="w-full text-xs font-bold tracking-wider uppercase py-2.5 px-4 rounded-xl border border-foreground/20 group-hover:bg-foreground group-hover:text-background group-hover:border-foreground transition-all duration-200 cursor-pointer"
                      >
                        View Notes
                      </button>
                    </div>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>

      <Footer />

      <PlaylistModal
        isOpen={showPlaylistModal}
        onClose={() => setShowPlaylistModal(false)}
        title={subjects.find(s => s.id === selectedSubjectForPlaylist)?.name || ''}
        playlists={selectedSubjectForPlaylist ? getSubjectPlaylists(selectedSubjectForPlaylist)[selectedPlaylistType as 'detailed' | 'oneshot'] : []}
        type={selectedPlaylistType}
        onRefresh={refreshNotes}
      />
    </OpenElectivePageShell>
  );
};

export default EighthSemesterOpenElectives;
