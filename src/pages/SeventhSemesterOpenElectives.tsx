import { deleteNoteCompletely } from '@/lib/noteDeletion';
import { useSelectedSubjectParam } from '@/hooks/useSelectedSubjectParam';
// 7th semester open electives notes
import { useState } from 'react';
import { motion } from 'framer-motion';
import { Download, ArrowLeft, FileText, Play, ChevronDown, ChevronRight, ExternalLink, Trash2, Search, Eye } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import Navbar from '@/components/Navbar';
import { SubjectShareButton } from '@/components/SubjectShareButton';
import { useSubjectAutoScroll } from '@/hooks/useSubjectAutoScroll';
import { SessionPyqAccordion } from '@/components/SessionPyqAccordion';
import Footer from '@/components/Footer';
import { RecommendationBadge } from '@/components/RecommendationBadge';
import { PlaylistModal } from '@/components/PlaylistModal';
import { SubjectPlaylistSection } from '@/components/SubjectPlaylistSection';
import { BranchSyllabusCard } from '@/components/BranchSyllabusCard';
import { smartDownload, viewInBrowser } from '@/lib/downloadUtils';
import { useCommunityNotes } from '@/hooks/useCommunityNotes';
import { attachDynamicPlaylists, isOpenElectiveEntry, isPyqMaterial, sortNotesBeforePyqs } from '@/lib/customSubjects';
import { matchesSubject } from '@/utils/subjectMatcher';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

interface OeSubjectDefinition {
  id: string;
  code: string;
  name: string;
  offeredBy: string;
  icon: string;
  color: string;
  playlists: {
    detailed: { title: string; url: string; recommended?: boolean }[];
    oneshot: { title: string; url: string; recommended?: boolean }[];
  };
  notes: { title: string; url: string; recommended?: boolean }[];
}

const OE_II_COURSES: OeSubjectDefinition[] = [
  {
    id: 'obe401',
    code: 'OBE401',
    name: 'Fundamentals of Enzyme Engineering',
    offeredBy: 'Biochemical Engineering',
    icon: '🧬',
    color: 'bg-emerald-600',
    playlists: { detailed: [], oneshot: [] },
    notes: [],
  },
  {
    id: 'och401',
    code: 'OCH401',
    name: 'Energy Resources and Utilization',
    offeredBy: 'Chemical Engineering',
    icon: '⚡',
    color: 'bg-amber-600',
    playlists: { detailed: [], oneshot: [] },
    notes: [],
  },
  {
    id: 'oce401',
    code: 'OCE401',
    name: 'Environmental Pollution and Management',
    offeredBy: 'Civil Engineering',
    icon: '🌱',
    color: 'bg-teal-600',
    playlists: { detailed: [], oneshot: [] },
    notes: [],
  },
  {
    id: 'ocs401',
    code: 'OCS401',
    name: 'Artificial Intelligence',
    offeredBy: 'Computer Science & Engineering',
    icon: '🤖',
    color: 'bg-indigo-600',
    playlists: { detailed: [], oneshot: [] },
    notes: [],
  },
  {
    id: 'oee401',
    code: 'OEE401',
    name: 'Power Plant Engineering',
    offeredBy: 'Electrical Engineering',
    icon: '🏭',
    color: 'bg-yellow-600',
    playlists: { detailed: [], oneshot: [] },
    notes: [],
  },
  {
    id: 'oet403',
    code: 'OET403',
    name: 'Communication Systems',
    offeredBy: 'Electronics Engineering',
    icon: '📡',
    color: 'bg-sky-600',
    playlists: { detailed: [], oneshot: [] },
    notes: [],
  },
  {
    id: 'oft401',
    code: 'OFT401',
    name: 'Nutritional Aspects of Natural & Processed Foods',
    offeredBy: 'Food Technology',
    icon: '🍎',
    color: 'bg-orange-600',
    playlists: { detailed: [], oneshot: [] },
    notes: [],
  },
  {
    id: 'olt401',
    code: 'OLT401',
    name: 'Entrepreneurship for Leather Sector',
    offeredBy: 'Leather Technology',
    icon: '👞',
    color: 'bg-stone-600',
    playlists: { detailed: [], oneshot: [] },
    notes: [],
  },
  {
    id: 'ome401',
    code: 'OME401',
    name: 'Composite Material',
    offeredBy: 'Mechanical Engineering',
    icon: '⚙️',
    color: 'bg-slate-600',
    playlists: { detailed: [], oneshot: [] },
    notes: [],
  },
  {
    id: 'oot401',
    code: 'OOT401',
    name: 'Technology of Soaps',
    offeredBy: 'Oil Technology',
    icon: '🧼',
    color: 'bg-cyan-600',
    playlists: { detailed: [], oneshot: [] },
    notes: [],
  },
  {
    id: 'opt401',
    code: 'OPT401',
    name: 'Basics of Paint Manufacturing',
    offeredBy: 'Paint Technology',
    icon: '🎨',
    color: 'bg-violet-600',
    playlists: { detailed: [], oneshot: [] },
    notes: [],
  },
  {
    id: 'opl401',
    code: 'OPL401',
    name: 'Basics of Polymer Processing',
    offeredBy: 'Plastic Technology',
    icon: '🔬',
    color: 'bg-blue-600',
    playlists: { detailed: [], oneshot: [] },
    notes: [],
  },
  {
    id: 'oma401',
    code: 'OMA401',
    name: 'Operation Research',
    offeredBy: 'Mathematics',
    icon: '📐',
    color: 'bg-red-600',
    playlists: { detailed: [], oneshot: [] },
    notes: [],
  },
  {
    id: 'ohs401',
    code: 'OHS401',
    name: 'Business Intelligence',
    offeredBy: 'Humanities & Social Sciences',
    icon: '📊',
    color: 'bg-purple-600',
    playlists: { detailed: [], oneshot: [] },
    notes: [],
  },
  {
    id: 'ohs403',
    code: 'OHS403',
    name: 'Human Resource Management',
    offeredBy: 'Humanities & Social Sciences',
    icon: '👥',
    color: 'bg-pink-600',
    playlists: { detailed: [], oneshot: [] },
    notes: [],
  },
];

const SeventhSemesterOpenElectives = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const sourceBranch = searchParams.get('source');
  const sourceSem = searchParams.get('sem') || '7';
  const { user, isOwner } = useAuth();
  const { toast } = useToast();
  const [selectedSubject, setSelectedSubject] = useSelectedSubjectParam();
  const [showPlaylistModal, setShowPlaylistModal] = useState(false);
  const [selectedPlaylistType, setSelectedPlaylistType] = useState<'detailed' | 'oneshot' | 'workshop'>('detailed');
  const [selectedSubjectForPlaylist, setSelectedSubjectForPlaylist] = useState<string>('');
  const [expandedSubjects, setExpandedSubjects] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState('');

  const { data: communityNotes, syllabi, playlists: communityPlaylists, refetch: refreshNotes } = useCommunityNotes('btech', [
    '7th Semester',
    'CSE-7th Semester',
    'IT-7th Semester',
    'CSE-AIML-7th Semester',
    'ET-7th Semester',
    'EE-7th Semester',
    'ME-7th Semester',
    'CE-7th Semester',
    'CHE-7th Semester',
    'BE-7th Semester',
    'LFT-7th Semester',
    'PT-7th Semester',
    'PL-7th Semester',
    'FT-7th Semester',
    'OT-7th Semester',
    'BT-7th Semester',
    'CHE-8th Semester',
    'ALL-7th Semester',
    'OE-II',
    'Open Elective-II'
  ]);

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

  // Extract all 7th sem & OE PYQs (Mid Sem 1, Mid Sem 2, and Open Elective question papers)
  const allOePyqs = (communityNotes || [])
    .filter(cn => {
      const cnSub = (cn.subject || '').toLowerCase();
      const cnTitle = (cn.title || '').toLowerCase();
      const cnDesc = (cn.description || '').toLowerCase();
      const cnType = (cn.material_type || '').toLowerCase();
      return (
        cnType === 'pyqs' ||
        cnSub.includes('pyq') ||
        cnSub.includes('previous year') ||
        cnTitle.includes('pyq') ||
        cnTitle.includes('mid sem') ||
        cnTitle.includes('end sem') ||
        cnDesc.includes('pyq') ||
        cnDesc.includes('open elective')
      );
    })
    .map(cn => ({
      id: cn.id,
      title: cn.title,
      url: cn.file_url,
      isCommunity: true,
      fileName: cn.file_name,
      uploadedBy: cn.uploaded_by,
      userName: cn.user_name,
      subject: cn.subject,
    }));

  const subjects = attachDynamicPlaylists(
    OE_II_COURSES.map(course => {
      const matchedNotes = (communityNotes || [])
        .filter(cn => {
          const cnSub = (cn.subject || '').toLowerCase();
          const cnDesc = (cn.description || '').toLowerCase();
          const cnSem = (cn.semester || '').toLowerCase();
          const codeMatch = cnSub.includes(course.code.toLowerCase()) || cnDesc.includes(course.code.toLowerCase());
          const isOeMarked = isOpenElectiveEntry(cn) || cnSem === 'oe-ii' || cnSem === 'open elective-ii';
          const nameMatch = isOeMarked && matchesSubject(cn.subject || '', course.name);
          return codeMatch || nameMatch;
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
        notes: sortNotesBeforePyqs([...course.notes, ...matchedNotes]),
      };
    }),
    communityPlaylists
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
      await deleteNoteCompletely({
        id,
        fileUrl: fileUrl || target?.file_url,
        fileName: fileName || target?.file_name,
      });
      toast({ title: 'Deleted', description: 'Material removed successfully.' });
      refreshNotes();
    } catch (error: any) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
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

    const subjectSyllabi = (syllabi || []).filter(syl => {
      const sSub = (syl.subject || '').toLowerCase();
      const sTitle = (syl.title || '').toLowerCase();
      const sDesc = (syl.description || '').toLowerCase();
      const code = subject.code.toLowerCase();
      const name = subject.name.toLowerCase();
      return (
        sSub.includes(code) ||
        sTitle.includes(code) ||
        sDesc.includes(code) ||
        sTitle.includes(name) ||
        sDesc.includes(name) ||
        matchesSubject(syl.subject, subject.name, subject.id)
      );
    });
    const latestSyllabus = subjectSyllabi[0];

    return (
      <div className="min-h-screen bg-background flex flex-col font-sans">
        <Navbar />
        <div className="bg-foreground dark:bg-card text-background dark:text-foreground pt-12 pb-8 px-4 sm:px-8 border-b border-border/20">
          <div className="max-w-7xl mx-auto">
            <button
              onClick={() => {
                setSelectedSubject(null);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex items-center gap-2 text-xs font-semibold tracking-widest uppercase opacity-60 hover:opacity-100 transition-opacity mb-4 cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back to Open Electives
            </button>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2.5 mb-1.5 flex-wrap">
                  <span className="text-2xl">{subject.icon}</span>
                  <span className="bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full">
                    {subject.code}
                  </span>
                  <span className="text-xs opacity-60 font-medium">
                    {subject.notes.length} file{subject.notes.length !== 1 ? 's' : ''}
                  </span>
                </div>
                <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight">{subject.name}</h1>
              </div>

              {latestSyllabus?.file_url && (
                <button
                  onClick={() => viewInBrowser(latestSyllabus.file_url, latestSyllabus.title || `${subject.name} Syllabus`)}
                  className="shrink-0 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold uppercase tracking-wider shadow-sm transition-all cursor-pointer"
                >
                  <FileText className="h-4 w-4" />
                  <span>View Syllabus</span>
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-8 space-y-6 flex-1 w-full">
          <BranchSyllabusCard
            title={`${subject.name} (${subject.code}) Syllabus`}
            subtitle={`Official OE-II syllabus for ${subject.code}`}
            uploadedSyllabi={subjectSyllabi}
            dbSemester="OE-II"
            category="btech"
            year="4th"
            subjectName={`${subject.name} (${subject.code})`}
            onRefresh={refreshNotes}
          />
          {subject.notes.length === 0 ? (
            <div className="text-center py-16 text-muted-foreground border border-dashed border-border rounded-2xl bg-card/50">
              <FileText className="h-12 w-12 mx-auto mb-4 opacity-30 text-emerald-500" />
              <p className="text-lg font-bold text-foreground">No notes uploaded yet</p>
              <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
                Admins can upload notes for this course from the Admin Portal under 7th Semester &gt; OE-II.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {subject.notes.map((note, index) => (
                <motion.div
                  key={index}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.05, duration: 0.3 }}
                >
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
                </motion.div>
              ))}
            </div>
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
      <div className="bg-foreground dark:bg-card text-background dark:text-foreground pt-12 pb-8 px-4 sm:px-8 border-b border-border">
        <div className="max-w-7xl mx-auto">
          <button
            onClick={() => {
              if (sourceBranch && sourceBranch !== 'cse') {
                navigate(`/final-year-notes?branch=${sourceBranch}&sem=${sourceSem}`);
              } else {
                navigate('/seventh-semester-cse');
              }
            }}
            className="inline-flex items-center gap-2 text-xs font-semibold tracking-widest uppercase opacity-60 hover:opacity-100 transition-opacity mb-4 cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to {sourceBranch && sourceBranch !== 'cse' ? `${sourceSem}th Sem ${sourceBranch}` : '7th Semester CSE'}
          </button>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
              Open Elective-II (OE-II)
            </h1>
            <span className="text-xs font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-emerald-600/20 text-emerald-300 border border-emerald-500/30 self-start sm:self-auto">
              7th Semester · {OE_II_COURSES.length} Courses
            </span>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-8 flex-1 w-full space-y-6">
        {/* Search bar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-card border border-border p-3.5 rounded-2xl shadow-xs">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search course name, code (e.g. OCS401, OBE401) or department..."
              className="w-full pl-9 pr-4 py-2 rounded-xl border border-border bg-background text-foreground text-xs placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
            />
          </div>
          <div className="text-xs text-muted-foreground font-semibold flex items-center gap-1.5">
            <span>Showing {filteredSubjects.length} of {OE_II_COURSES.length} Open Electives</span>
          </div>
        </div>

        {/* Electives Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {filteredSubjects.map((sub, idx) => (
            <motion.div
              key={sub.id}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.04, duration: 0.3 }}
            >
              <div className="group border border-border bg-card hover:border-emerald-500/60 hover:bg-muted/30 rounded-2xl p-5 transition-all duration-200 hover:shadow-md h-full flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <span className="text-2xl p-2 rounded-xl bg-muted/60">{sub.icon}</span>
                    <div className="flex items-center gap-1.5 flex-wrap justify-end">
                      <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-md bg-muted text-foreground border border-border">
                        {sub.code}
                      </span>
                      <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-600 text-white">
                        {sub.notes.length} files
                      </span>
                      <SubjectShareButton subjectName={sub.name} subjectId={sub.id} />
                    </div>
                  </div>

                  <h3 className="font-bold text-foreground text-base leading-snug mb-2 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                    {sub.name}
                  </h3>
                </div>

                <div className="mt-auto">
                  <SubjectPlaylistSection
                    subjectId={sub.id}
                    playlists={sub.playlists}
                    isExpanded={expandedSubjects.includes(sub.id)}
                    onToggleExpand={toggleSubjectExpansion}
                    onOpenPlaylist={handlePlaylistClick}
                  />

                  <div className="pt-3 border-t border-border mt-3">
                    <button
                      onClick={() => setSelectedSubject(sub.id)}
                      className="w-full text-xs font-bold tracking-wider uppercase py-2.5 px-4 rounded-xl border border-foreground/20 group-hover:bg-foreground group-hover:text-background group-hover:border-foreground transition-all duration-200 cursor-pointer"
                    >
                      {subject.id === 'pyqs' || subject.name?.toLowerCase().includes('previous year') || subject.name?.toLowerCase().includes('pyq') ? 'View PYQs' : 'View Notes'}
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          ))}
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
    </div>
  );
};

export default SeventhSemesterOpenElectives;
// Reviewed: academic catalog & interface consistency check (v2.0.226)
