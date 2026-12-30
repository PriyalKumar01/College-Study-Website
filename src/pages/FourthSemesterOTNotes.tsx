import { deleteNoteCompletely } from '@/lib/noteDeletion';
import { useSelectedSubjectParam } from '@/hooks/useSelectedSubjectParam';
/** 4th Semester Oil Technology course notes */
import { PdfCardBadge } from '@/components/PdfCardBadge';
// 4th semester Oil Technology notes
import { useState } from 'react';
import { motion } from 'framer-motion';
import { useAuth } from '@/contexts/AuthContext';
import { useCommunityNotes } from '@/hooks/useCommunityNotes';
import { BranchSyllabusCard } from '@/components/BranchSyllabusCard';
import { SubjectSyllabusHeaderActions } from '@/components/SubjectSyllabusHeaderActions';
import { BranchInstructionsButton } from '@/components/BranchInstructionsButton';
import { attachDynamicPlaylists, extractDynamicSubjects, isSubjectDeleted, isOpenElectiveEntry, deleteStaticItem, isStaticItemDeleted, buildMergedRenamedMap, resolveRenamedSubject, buildBranchSubjects } from '@/lib/customSubjects';
import { matchesSubject } from '@/utils/subjectMatcher';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Download, ArrowLeft, FileText, Play, ChevronDown, ChevronRight, Trash2, ExternalLink, Eye,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import Navbar from '@/components/Navbar';
import { SubjectShareButton } from '@/components/SubjectShareButton';
import { useSubjectAutoScroll } from '@/hooks/useSubjectAutoScroll';
import { SessionPyqAccordion } from '@/components/SessionPyqAccordion';
import { getUnifiedSubjectNotes } from '@/data/semesterSubjectsCatalog';
import Footer from '@/components/Footer';
import { PlaylistModal } from '@/components/PlaylistModal';
import { SubjectPlaylistSection } from '@/components/SubjectPlaylistSection';
import { smartDownload, viewInBrowser } from '@/lib/downloadUtils';
import { RecommendationBadge } from '@/components/RecommendationBadge';
import { NoteResourceCard } from '@/components/NoteResourceCard';
import { SortableNotesSection } from '@/components/SortableNotesSection';

const FourthSemesterOTNotes = () => {
  const navigate = useNavigate();
  const { user, isOwner } = useAuth();
  const { toast } = useToast();

  const [selectedSubject, setSelectedSubject] = useSelectedSubjectParam();
  const [showPlaylistModal, setShowPlaylistModal] = useState(false);
  const [selectedPlaylistType, setSelectedPlaylistType] = useState<'detailed' | 'oneshot' | 'workshop'>('detailed');
  const [selectedSubjectForPlaylist, setSelectedSubjectForPlaylist] = useState<string>('');
  const [expandedSubjects, setExpandedSubjects] = useState<string[]>([]);
  const subjectPlaylists = {
    etobm: {
      detailed: [ ],
      oneshot: []
    },
    eoc: {
      detailed: [ ],
      oneshot: []
    },
    hto: {
      detailed: [],
      oneshot: []
    },
    mat: {
      detailed: [],
      oneshot: []
    },
    conm: {
      detailed: [],
      oneshot: []
    },
    cet: {
      detailed: [],
      oneshot: []
    },
    HTO: {
      detailed: [],
      oneshot: []
    }
  };

  const toggleSubjectExpansion = (subjectId: string) => {
    setExpandedSubjects(prev => 
      prev.includes(subjectId) 
        ? prev.filter(id => id !== subjectId)
        : [...prev, subjectId]
    );
  };

  const handlePlaylistClick = (subjectId: string, type: 'detailed' | 'oneshot') => {
    setSelectedSubjectForPlaylist(subjectId);
    setSelectedPlaylistType(type);
    setShowPlaylistModal(true);
  };

  const getSubjectPlaylists = (subjectId: string) => {
    const sub = subjects.find((s: any) => s.id === subjectId);
    if ((sub as any)?.playlists) return (sub as any).playlists;
    const playlistKey = subjectId as keyof typeof subjectPlaylists;
    return subjectPlaylists[playlistKey] || { detailed: [], oneshot: [] };
  };

  const staticSubjects = [
    {
      id: 'mat',
      name: 'Modern Analytical Techniques',
      icon: '💻',
      color: 'bg-emerald-500',
      notes: [

      ]
    },
    {
      id: 'HTO',
      name: 'Heat Transfer Operations',
      icon: '🌐',
      color: 'bg-purple-500',
      notes: []
    },
    {
      id: 'cet',
      name: 'Chemical Engineering Thermodynamics',
      icon: '🔥',
      color: 'bg-red-500',
      notes: [
        { title: 'Full CET Notes (Part-1)', url: 'https://drive.google.com/file/d/1zlfT4jBJLD4CRU_6ZBuxoFV9_K0uXetU/view?usp=drivesdk' },
        { title: 'CET Full Notes (Part-2)', url: 'https://drive.google.com/file/d/1p7fsSI1WveZivltVvUwKI_zxyhB7m0Di/view?usp=drivesdk' }
      ]
    },
    {
      id: 'conm',
      name: 'Computer Oriented Numericals Method',
      icon: '🐍',
      color: 'bg-orange-500',
      notes: []
    },
    {
      id: 'etobm',
      name: 'Expression & Extraction Technique of Oil Bearing Materials',
      icon: '🔌',
      color: 'bg-teal-500',
      notes: []
    },
    {
      id: 'eoc',
      name: 'Essential Oil and Cosmetics',
      icon: '🔌',
      color: 'bg-teal-500',
      notes: []
    },
    {
      id: 'ocl',
      name: 'Oil Characterization Lab',
      icon: '🔌',
      color: 'bg-teal-500',
      notes: []
    },
    {
      id: 'assignments',
      name: 'Assignments - All Subjects',
      icon: '📝',
      color: 'bg-yellow-500',
      notes: []
    },
    {
      id: 'pyqs',
      name: 'Previous Year Questions',
      icon: '❓',
      color: 'bg-red-500',
      notes: []
    }
  ];

  const { data: communityNotes, customSubjects: remoteCustomSubjects, deletedSubjects: remoteDeletedSubjects, syllabi, instructions, playlists: communityPlaylists, refetch: refreshNotes, renamedSubjects: remoteRenamedSubjects, deletedStaticItems } = useCommunityNotes('btech', 'OT-4th Semester');
  const subjects: any[] = buildBranchSubjects(
    staticSubjects,
    communityNotes,
    remoteCustomSubjects,
    {
      category: 'btech',
      semester: '4th Semester',
      branch: 'OT',
      deletedSubjects: remoteDeletedSubjects,
      renamedSubjects: remoteRenamedSubjects,
      deletedStaticItems,
      playlists: communityPlaylists,
      subjectPlaylists,
      isSpecialSubject: (sub: any) => Boolean(sub?.isSpecial),
    }
  );

  useSubjectAutoScroll(subjects, (matched) => {
    if (matched.id) {
      setExpandedSubjects(prev => prev.includes(matched.id) ? prev : [...prev, matched.id]);
    }
  });

  const handleDeleteCommunityNote = async (id: string) => {
    if (!window.confirm('Delete this user-uploaded material?')) return;
    try {
      await deleteNoteCompletely({ id });
      const error: any = null;
      if (error) throw error;
      toast({ title: 'Deleted', description: 'Material removed successfully.' });
      refreshNotes();
    } catch (error: any) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    }
  };

  const syllabus = {
    title: '4th Semester Syllabus',
    url: ''
  };

  const handleDeleteStaticNote = async (note: any, subjectName?: string) => {
    if (!isOwner || !note?.url) return;
    if (!window.confirm(`Remove pre-existing Google Drive link "${note.title}" for all students?`)) return;
    const ok = await deleteStaticItem('note', 'OT-4th Semester', note.url, note.title, subjectName || 'Notes', user);
    if (ok) {
      toast({ title: 'Removed', description: `"${note.title}" removed from this page.` });
      refreshNotes();
    } else {
      toast({ title: 'Error', description: 'Could not remove link.', variant: 'destructive' });
    }
  };

  const handleDownload = (url: string, title: string) => smartDownload(url, title);

  if (selectedSubject) {
    const subject = subjects.find(s => s.id === selectedSubject);
    if (!subject) return null;

    return (
      <div className="min-h-screen bg-background flex flex-col">
        <Navbar />
        <div className="bg-foreground dark:bg-card text-background dark:text-foreground pt-16 pb-10 px-4 sm:px-8">
          <div className="max-w-7xl mx-auto">
            <button
              onClick={() => setSelectedSubject(null)}
              className="inline-flex items-center gap-2 text-xs font-semibold tracking-widest uppercase opacity-60 hover:opacity-100 transition-opacity mb-6"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back to Subjects
            </button>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="min-w-0">
                <h1 className="text-3xl font-serif leading-tight mb-2">
              {subject.name} Notes
            </h1>
            <p className="text-xs opacity-50 uppercase tracking-widest">Oil Tech Engineering — 4th Semester</p>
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
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-10 flex-1 w-full mb-12">
          {subject.id === 'pyqs' || subject.name.toLowerCase().includes('previous year') || subject.name.toLowerCase().includes('pyq') ? (
            <SessionPyqAccordion
              notes={subject.notes}
              title={`${subject.name} - Semester 4`}
              onDelete={handleDeleteCommunityNote}
              isOwner={isOwner}
            />
          ) : subject.notes.length === 0 ? (
            <div className="text-center py-16 border border-dashed rounded-xl bg-card">
              <p className="text-muted-foreground text-sm mb-1">No study materials uploaded yet for this subject.</p>
              <p className="text-xs text-muted-foreground">Contributions from students are welcome!</p>
            </div>
          ) : (
            <SortableNotesSection
            scopeKey={`btech::OT-4th Semester::${subject.id}`}
            notes={subject.notes}
            separatePyqs={!(subject.id === 'pyqs' || subject.name?.toLowerCase().includes('previous year') || subject.name?.toLowerCase().includes('pyq'))}
            gridClassName="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5"
            renderCard={(note: any) => (
              <NoteResourceCard
                note={note}
                isOwner={isOwner}
                onDeleteCommunity={(n) => handleDeleteCommunityNote(n.id!)}
                onDeleteStatic={(n) => handleDeleteStaticNote(n, subject.name)}
              />
            )}
          />
          )}
        </div>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Navbar />

      {/* Hero Banner */}
      <div className="bg-foreground dark:bg-card text-background dark:text-foreground pt-14 pb-6 px-4 sm:px-8">
        <div className="max-w-7xl mx-auto">
          <button
            onClick={() => navigate('/btech-notes/second-year/semester-4')}
            className="inline-flex items-center gap-2 text-xs font-semibold tracking-widest uppercase opacity-50 hover:opacity-100 transition-opacity mb-3"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Branches
          </button>
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
          <p className="text-xs font-bold tracking-[0.2em] uppercase opacity-50 mb-3">Oil Tech Engineering Notes</p>
          <h1 className="text-2xl sm:text-3xl font-serif leading-tight mb-1.5">
            4th Semester<br />
            <span className="opacity-60">Oil Tech Engineering Notes</span>
          </h1>
          <p className="text-xs sm:text-sm opacity-60 mb-3">B.Tech. Oil Tech Engineering — Comprehensive study materials and resources</p>
          <div className="flex flex-wrap gap-2">
            <span className="text-xs font-semibold tracking-wider uppercase border border-background/30 px-3 py-1.5 rounded">OT Department</span>
            <span className="text-xs font-semibold tracking-wider uppercase border border-background/30 px-3 py-1.5 rounded">{subjects.filter(s => s.id !== 'pyqs' && s.id !== 'assignments').length} Core Subjects</span>
            <span className="text-xs font-semibold tracking-wider uppercase border border-background/30 px-3 py-1.5 rounded">4th Semester</span>
          </div>
            </div>
            <div className="shrink-0 md:pt-1">
              <BranchInstructionsButton
                branchLabel="OT 4th Semester"
                dbSemester="OT-4th Semester"
                category="btech"
                year="2nd"
                uploadedInstructions={instructions}
                onRefresh={refreshNotes}
              />
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-6 flex-1 w-full mb-12">

        <BranchSyllabusCard
          title={syllabus.title}
          subtitle="Official syllabus structure for OT 4th Semester (HBTU Kanpur)"
          staticUrl={syllabus.url}
          uploadedSyllabi={syllabi}
          dbSemester="OT-4th Semester"
          category="btech"
          year="2nd"
          onRefresh={refreshNotes}
        />

        {/* Subjects Grid */}
        <div>
          <p className="text-xs font-bold tracking-[0.15em] uppercase text-muted-foreground mb-5">Study Resources</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {subjects.map((subject, index) => {
              const playlists = getSubjectPlaylists(subject.id);
              const isExpanded = expandedSubjects.includes(subject.id);

              return (
                <motion.div
                  key={subject.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.06, duration: 0.4 }}
                >
                  <div className="group border border-border bg-card hover:border-foreground/30 rounded-xl p-5 transition-all duration-300 hover:shadow-lg h-full flex flex-col relative" id={`subject-${subject.id}`} data-subject-id={subject.id} data-subject-name={subject.name}>
                    <div className="flex items-start justify-between mb-4">
                      <span className="text-2xl">{subject.icon}</span>
                      <div className="flex items-center gap-1.5">
                      <span className="text-xs font-bold text-white bg-green-500 px-2 py-0.5 rounded-full">
                        {subject.notes.length} files
                      </span>
                      <SubjectShareButton subjectName={subject.name} subjectId={subject.id} />
                    </div>
                    </div>
                    <h3 className="font-semibold text-foreground text-sm leading-snug mb-1 flex-1">{subject.name}</h3>

                    {subject.id !== 'pyqs' && subject.id !== 'assignments' && (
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
                        {subject.id === 'pyqs' || subject.name?.toLowerCase().includes('previous year') || subject.name?.toLowerCase().includes('pyq') ? 'View PYQs' : 'View Notes'}
                      </button>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      </div>
      <Footer />

      {/* Playlist Modal */}
      <PlaylistModal
        isOpen={showPlaylistModal}
        onClose={() => setShowPlaylistModal(false)}
        title={subjects.find(s => s.id === selectedSubjectForPlaylist)?.name || ''}
        playlists={selectedSubjectForPlaylist ? getSubjectPlaylists(selectedSubjectForPlaylist)[selectedPlaylistType] : []}
        type={selectedPlaylistType}
        onRefresh={refreshNotes}
      />
    </div>
  );
};

export default FourthSemesterOTNotes;
// Reviewed: academic catalog & interface consistency check (v2.0.201)
