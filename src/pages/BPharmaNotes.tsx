// Curriculum: pharmaceutical sciences course syllabus and lab files
// B.Pharma pharmacy program notes — exact B.Tech card-grid layout
import { useState } from 'react';
import { motion } from 'framer-motion';
import { Download, ArrowLeft, BookOpen, Trash2, Eye, Search } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import { PlaylistModal } from '@/components/PlaylistModal';
import { SubjectPlaylistSection } from '@/components/SubjectPlaylistSection';
import { SubjectShareButton } from '@/components/SubjectShareButton';
import { RecommendationBadge } from '@/components/RecommendationBadge';
import { PdfCardBadge } from '@/components/PdfCardBadge';
import { BranchSyllabusCard } from '@/components/BranchSyllabusCard';
import { SubjectSyllabusHeaderActions } from '@/components/SubjectSyllabusHeaderActions';
import { BranchInstructionsButton } from '@/components/BranchInstructionsButton';
import { SessionPyqAccordion } from '@/components/SessionPyqAccordion';
import { useCommunityNotes } from '@/hooks/useCommunityNotes';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { useSelectedSubjectParam } from '@/hooks/useSelectedSubjectParam';
import { useSubjectAutoScroll } from '@/hooks/useSubjectAutoScroll';
import { attachDynamicPlaylists, extractDynamicSubjects, isPyqMaterial, sortNotesBeforePyqs } from '@/lib/customSubjects';
import { deleteNoteCompletely } from '@/lib/noteDeletion';
import { matchesSubject } from '@/utils/subjectMatcher';
import { smartDownload, viewInBrowser } from '@/lib/downloadUtils';
import { Badge } from '@/components/ui/badge';
import { getSubjectsOnly } from '@/data/courseStructure';
import { SortableNotesSection } from '@/components/SortableNotesSection';

const SEMESTERS = [
  '1st Semester', '2nd Semester', '3rd Semester', '4th Semester',
  '5th Semester', '6th Semester', '7th Semester', '8th Semester'
];

const SUBJECT_ICONS = ['💊', '🧪', '🧬', '⚗️', '🔬', '🩺', '🧫', '📘', '🌿', '🏥'];

const BPharmaNotes = () => {
  const navigate = useNavigate();
  const { user, isOwner } = useAuth();
  const { toast } = useToast();
  const [activeSem, setActiveSem] = useState<string>('1st Semester');
  const [selectedSubject, setSelectedSubject] = useSelectedSubjectParam();
  const [expandedSubjects, setExpandedSubjects] = useState<string[]>([]);
  const [showPlaylistModal, setShowPlaylistModal] = useState(false);
  const [selectedPlaylistType, setSelectedPlaylistType] = useState<'detailed' | 'oneshot'>('detailed');
  const [selectedSubjectForPlaylist, setSelectedSubjectForPlaylist] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState('');

  // Fetch real-time community & admin uploaded materials for B.Pharma
  const {
    data: communityNotes,
    customSubjects: remoteCustomSubjects,
    deletedSubjects: remoteDeletedSubjects,
    syllabi,
    instructions,
    playlists: communityPlaylists,
    refetch: refreshNotes,
  } = useCommunityNotes('bpharma', [
    activeSem,
    `BPHARMA-${activeSem}`,
    'bpharma',
  ]);

  const toggleSubjectExpansion = (subjectId: string) => {
    setExpandedSubjects(prev =>
      prev.includes(subjectId) ? prev.filter(id => id !== subjectId) : [...prev, subjectId]
    );
  };

  const handlePlaylistClick = (subjectId: string, type: 'detailed' | 'oneshot') => {
    setSelectedSubjectForPlaylist(subjectId);
    setSelectedPlaylistType(type);
    setShowPlaylistModal(true);
  };

  const semSubjects = getSubjectsOnly('bpharma', activeSem);
  const dynamicSubs = extractDynamicSubjects(
    communityNotes,
    semSubjects.map(s => ({ id: s.name, name: s.name })),
    remoteCustomSubjects,
    {
      category: 'bpharma',
      semester: activeSem,
      deletedSubjects: remoteDeletedSubjects,
    }
  );

  // Deduplicate and append PYQs + Assignments special cards just like B.Tech
  const baseSubjects = [
    ...semSubjects.map((s, i) => ({
      id: s.name,
      name: s.name,
      fullName: s.fullName || s.name,
      icon: SUBJECT_ICONS[i % SUBJECT_ICONS.length],
      isSpecial: false,
    })),
    ...dynamicSubs
      .filter(d => !semSubjects.some(s => s.name.toLowerCase() === d.name.toLowerCase()))
      .map((d, i) => ({
        id: d.name,
        name: d.name,
        fullName: d.fullName || d.name,
        icon: SUBJECT_ICONS[(semSubjects.length + i) % SUBJECT_ICONS.length],
        isSpecial: false,
      })),
    {
      id: 'pyqs',
      name: 'Previous Year Questions',
      fullName: `${activeSem} Mid Sem & End Sem PYQs`,
      icon: '❓',
      isSpecial: true,
    },
    {
      id: 'assignments',
      name: 'Assignments - All Subjects',
      fullName: 'Lab assignments, tutorials and practice sheets',
      icon: '📝',
      isSpecial: true,
    },
  ];

  const subjects = attachDynamicPlaylists(
    baseSubjects.map(sub => {
      const matched = (communityNotes || []).filter(cn => {
        if (sub.id === 'pyqs') {
          return isPyqMaterial(cn) || (cn.subject && cn.subject.toLowerCase().includes('pyq'));
        }
        if (sub.id === 'assignments') {
          return cn.material_type === 'assignments' || (cn.subject && cn.subject.toLowerCase().includes('assignment'));
        }
        return (
          matchesSubject(cn.subject, sub.name) ||
          cn.subject === sub.name ||
          (sub.fullName && cn.subject === sub.fullName)
        );
      });

      return {
        ...sub,
        playlists: { detailed: [], oneshot: [] },
        notes: sortNotesBeforePyqs(
          matched.map(m => ({
            id: m.id,
            title: m.title,
            url: m.file_url,
            isCommunity: true,
            fileName: m.file_name,
            uploadedBy: m.uploaded_by,
            userName: m.user_name,
            materialType: m.material_type,
          }))
        ),
      };
    }),
    communityPlaylists
  );

  const getSubjectPlaylists = (subjectName: string) => {
    const sub = subjects.find((s: any) => s.name === subjectName || s.id === subjectName);
    return (sub as any)?.playlists || { detailed: [], oneshot: [] };
  };

  useSubjectAutoScroll(subjects, matched => {
    if (matched.id) {
      setExpandedSubjects(prev => (prev.includes(matched.id) ? prev : [...prev, matched.id]));
    }
  });

  const handleDeleteCommunityNote = async (id: string, fileName?: string, fileUrl?: string) => {
    if (!user || !isOwner) return;
    if (!window.confirm('Delete this material from Cloudflare R2, database & all sections? (Contributor count will NOT decrease.)')) return;
    try {
      const res = await deleteNoteCompletely({ id, fileUrl, fileName });
      toast({
        title: 'Deleted',
        description: res.deletedFromR2
          ? 'Material removed from Cloudflare R2 & database.'
          : 'Material removed successfully.',
      });
      refreshNotes();
    } catch (error: any) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    }
  };

  const filteredSubjects = subjects.filter(sub => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return sub.name.toLowerCase().includes(q) || (sub.fullName || '').toLowerCase().includes(q);
  });

  // ── INDIVIDUAL SUBJECT DETAIL VIEW (Exact B.Tech Card Layout) ─────────────────
  if (selectedSubject) {
    const subject = subjects.find(s => s.id === selectedSubject);
    if (!subject) {
      return (
        <div className="min-h-screen bg-background flex flex-col">
          <Navbar />
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
            <p className="text-muted-foreground mb-4">Subject not found for {activeSem}.</p>
            <button
              onClick={() => setSelectedSubject(null)}
              className="px-4 py-2 rounded-lg bg-foreground text-background text-xs font-bold uppercase tracking-wider cursor-pointer"
            >
              Back to Subjects
            </button>
          </div>
          <Footer />
        </div>
      );
    }

    const isPyqView = subject.id === 'pyqs' || subject.name.toLowerCase().includes('pyq');

    return (
      <div className="min-h-screen bg-background flex flex-col">
        <Navbar />
        <div className="bg-slate-900 text-white pt-16 pb-10 px-4 sm:px-8 border-b border-slate-800">
          <div className="max-w-7xl mx-auto">
            <button
              onClick={() => setSelectedSubject(null)}
              className="inline-flex items-center gap-2 text-xs font-semibold tracking-widest uppercase text-slate-300 hover:text-white transition-colors mb-6 cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back to Subjects
            </button>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="min-w-0">
                <h1 className="text-3xl font-serif leading-tight mb-2">
              {subject.name}
            </h1>
            <p className="text-xs text-slate-400 uppercase tracking-widest">
              B.Pharma — {activeSem}
            </p>
              </div>
              <SubjectSyllabusHeaderActions
                subject={subject}
                syllabi={syllabi}
                category="bpharma"
                isOwner={isOwner}
                onRefresh={refreshNotes}
                tone="adaptive"
              />
            </div>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-10 flex-1 w-full mb-12">
          {subject.notes.length === 0 ? (
            <div className="text-center py-16 border border-dashed rounded-xl bg-card">
              <p className="text-muted-foreground text-sm mb-1">
                No {isPyqView ? 'previous year questions' : 'study materials'} uploaded yet for this subject.
              </p>
              <p className="text-xs text-muted-foreground">
                Contributions from admins & students will appear here immediately after approval!
              </p>
            </div>
          ) : isPyqView ? (
            <SessionPyqAccordion
              notes={subject.notes}
              isOwner={isOwner}
              onDelete={(id) => {
                const target = subject.notes.find((n: any) => n.id === id);
                handleDeleteCommunityNote(id, target?.fileName, target?.url);
              }}
              defaultExpanded={false}
            />
          ) : (
            <SortableNotesSection
            scopeKey={`bpharma::BPharmaNotes::${subject.id}`}
            notes={subject.notes}
            separatePyqs={!(subject.id === 'pyqs' || subject.name?.toLowerCase().includes('previous year') || subject.name?.toLowerCase().includes('pyq'))}
            gridClassName="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5"
            renderCard={(note: any, index: number) => (
              <div className="group border border-border bg-card hover:border-foreground/30 rounded-xl p-4 transition-all duration-300 hover:shadow-md flex flex-col h-full relative">
                    <div className="flex items-start justify-between gap-2 mb-3 min-h-[26px]">
                      <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                        {note.isCommunity && isOwner && (
                          <button
                            type="button"
                            className="inline-flex items-center justify-center text-red-500 hover:text-red-700 bg-red-50 dark:bg-red-950/30 p-1 rounded-md border border-red-200/70 dark:border-red-900/50 transition-colors cursor-pointer shrink-0"
                            onClick={() => handleDeleteCommunityNote(note.id, note.fileName, note.url)}
                            title="Delete material"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                        <PdfCardBadge />
                        {note.isCommunity && (
                          <span className="text-[10px] font-bold tracking-wider uppercase bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 px-2 py-0.5 rounded border border-blue-100 dark:border-blue-900/50">
                            Community
                          </span>
                        )}
                      </div>
                      <RecommendationBadge note={note} isOwner={isOwner} inline />
                    </div>
                    <h3 className="font-semibold text-foreground text-sm leading-tight flex-1 mb-4" title={note.title}>
                      {note.title}
                    </h3>
                    {note.userName && (
                      <p className="text-[10px] text-muted-foreground mb-3">Uploaded by: {note.userName}</p>
                    )}
                    <div className="flex gap-2 mt-auto">
                      <button
                        onClick={() => viewInBrowser(note.url)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 text-xs font-bold tracking-wider uppercase py-2 px-3 rounded bg-foreground text-background hover:opacity-85 transition-opacity cursor-pointer"
                        disabled={note.url === '#'}
                      >
                        <Eye className="h-3.5 w-3.5" /> View
                      </button>
                      <button
                        onClick={() => smartDownload(note.url, note.title)}
                        className="inline-flex items-center justify-center p-2 rounded border border-foreground/20 hover:bg-muted transition-colors cursor-pointer"
                        disabled={note.url === '#'}
                        title="Download PDF"
                      >
                        <Download className="h-3.5 w-3.5 text-foreground" />
                      </button>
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

  // ── MAIN SUBJECT CARDS GRID VIEW (Exact B.Tech Notes Layout) ──────────────────
  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col font-sans">
      <Navbar />

      {/* Solid Dark Hero Header (high-contrast semester tabs — no white washout) */}
      <div className="bg-gradient-to-br from-slate-950 via-emerald-950 to-slate-900 text-white pt-14 pb-6 px-4 sm:px-8 border-b border-emerald-900/60">
        <div className="max-w-7xl mx-auto">
          <button
            onClick={() => navigate('/notes')}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/20 shadow-sm text-xs font-bold tracking-wide transition-all mb-6 cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" /> Back to Categories
          </button>

          <div className="flex items-center gap-3 flex-wrap mb-4">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-2xl shadow-inner">
              💊
            </div>
            <Badge className="bg-emerald-500 hover:bg-emerald-500 text-slate-950 font-extrabold text-xs uppercase px-3 py-1">
              Bachelor of Pharmacy (B.Pharm)
            </Badge>
          </div>

          <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
            <div>
              <h1 className="text-3xl sm:text-4xl md:text-5xl font-extrabold tracking-tight mb-3 text-white">
                B.Pharma Notes & Study Resources
              </h1>
              <p className="text-emerald-100/85 text-sm sm:text-base max-w-2xl leading-relaxed">
                Curated pharmaceutical sciences resources, lecture notes, lab manuals, and previous year examination question papers.
              </p>
            </div>
            <div className="shrink-0">
              <BranchInstructionsButton
                branchLabel={`B.Pharma ${activeSem}`}
                dbSemester={`BPHARMA-${activeSem}`}
                category="bpharma"
                uploadedInstructions={instructions}
                onRefresh={refreshNotes}
              />
            </div>
          </div>

          {/* High-Contrast Semester Selector Tabs */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 pt-6 scrollbar-none">
            {SEMESTERS.map(sem => (
              <button
                key={sem}
                onClick={() => {
                  setActiveSem(sem);
                  setSelectedSubject(null);
                  setExpandedSubjects([]);
                }}
                className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all border cursor-pointer ${
                  activeSem === sem
                    ? 'bg-emerald-400 text-slate-950 border-emerald-300 shadow-md shadow-emerald-500/30'
                    : 'bg-slate-800/90 hover:bg-slate-700 text-white border-slate-600/80'
                }`}
              >
                {sem}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-8 py-10 space-y-6">
        <BranchSyllabusCard
          title={`B.Pharma ${activeSem} Syllabus`}
          subtitle={`Official syllabus structure for B.Pharma ${activeSem} (HBTU Kanpur)`}
          uploadedSyllabi={syllabi}
          dbSemester={`BPHARMA-${activeSem}`}
          category="bpharma"
          onRefresh={refreshNotes}
        />

        {/* Header + Search */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold tracking-[0.15em] uppercase text-muted-foreground mb-1">
              Study Resources
            </p>
            <h2 className="text-xl sm:text-2xl font-bold text-foreground flex items-center gap-2">
              <BookOpen className="h-5 w-5 text-emerald-500" />
              {activeSem} Subjects
            </h2>
          </div>
          <div className="flex items-center gap-3">
            <div className="relative w-full sm:w-64">
              <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Search subjects..."
                className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-border bg-card text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
            </div>
            <Badge variant="outline" className="border-emerald-500/30 text-emerald-600 dark:text-emerald-400 font-semibold whitespace-nowrap">
              {filteredSubjects.length} Cards
            </Badge>
          </div>
        </div>

        {/* Exact B.Tech Card Grid Layout */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredSubjects.map((subject, index) => (
            <motion.div
              key={subject.id}
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(index * 0.04, 0.3), duration: 0.35 }}
            >
              <div
                className="group border border-border bg-card hover:border-foreground/30 rounded-xl p-5 transition-all duration-300 hover:shadow-lg h-full flex flex-col"
                id={`subject-${subject.id}`}
                data-subject-id={subject.id}
                data-subject-name={subject.name}
              >
                <div className="flex items-start justify-between mb-4">
                  <span className="text-2xl">{subject.icon}</span>
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold text-white bg-emerald-500 px-2 py-0.5 rounded-full">
                      {subject.notes.length} files
                    </span>
                    <SubjectShareButton subjectName={subject.name} subjectId={subject.id} />
                  </div>
                </div>
                <h3 className="font-semibold text-foreground text-sm leading-snug mb-1 flex-1">
                  {subject.name}
                </h3>
                {subject.fullName && subject.fullName !== subject.name && (
                  <p className="text-[11px] text-muted-foreground line-clamp-2 mb-2">
                    {subject.fullName}
                  </p>
                )}

                {!subject.isSpecial && (
                  <SubjectPlaylistSection
                    subjectId={subject.id}
                    playlists={getSubjectPlaylists(subject.id)}
                    isExpanded={expandedSubjects.includes(subject.id)}
                    onToggleExpand={toggleSubjectExpansion}
                    onOpenPlaylist={handlePlaylistClick}
                  />
                )}

                <div className="mt-4">
                  <button
                    onClick={() => setSelectedSubject(subject.id)}
                    className="w-full text-xs font-bold tracking-wider uppercase py-2.5 px-4 rounded-lg border border-foreground/20 group-hover:bg-foreground group-hover:text-background group-hover:border-foreground hover:bg-foreground hover:text-background transition-all duration-200 cursor-pointer"
                  >
                    {subject.id === 'pyqs' ? 'View PYQs' : 'View Notes'}
                  </button>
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
        title={selectedSubjectForPlaylist}
        playlists={selectedSubjectForPlaylist ? getSubjectPlaylists(selectedSubjectForPlaylist)[selectedPlaylistType] || [] : []}
        type={selectedPlaylistType}
        onRefresh={refreshNotes}
      />
    </div>
  );
};

export default BPharmaNotes;
