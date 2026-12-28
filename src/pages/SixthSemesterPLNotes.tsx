import { deleteNoteCompletely } from '@/lib/noteDeletion';
import { useSelectedSubjectParam } from '@/hooks/useSelectedSubjectParam';
// 6th semester Plastic Technology notes
import { useState } from 'react';
import { motion } from 'framer-motion';
import { useAuth } from '@/contexts/AuthContext';
import { useCommunityNotes } from '@/hooks/useCommunityNotes';
import { BranchSyllabusCard } from '@/components/BranchSyllabusCard';
import { SubjectSyllabusHeaderActions } from '@/components/SubjectSyllabusHeaderActions';
import { BranchInstructionsButton } from '@/components/BranchInstructionsButton';
import { attachDynamicPlaylists, extractDynamicSubjects, isSubjectDeleted } from '@/lib/customSubjects';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Download, ArrowLeft, FileText, Trash2, ExternalLink, Eye } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import Navbar from '@/components/Navbar';
import { SubjectShareButton } from '@/components/SubjectShareButton';
import { useSubjectAutoScroll } from '@/hooks/useSubjectAutoScroll';
import { SessionPyqAccordion } from '@/components/SessionPyqAccordion';
import { getUnifiedSubjectNotes } from '@/data/semesterSubjectsCatalog';
import Footer from '@/components/Footer';
import { PlaylistModal } from '@/components/PlaylistModal';
import { SubjectPlaylistSection } from '@/components/SubjectPlaylistSection';
import { RecommendationBadge } from '@/components/RecommendationBadge';
import { smartDownload, viewInBrowser } from '@/lib/downloadUtils';
import { matchesSubject } from '@/utils/subjectMatcher';
import { SortableNotesSection } from '@/components/SortableNotesSection';

const SixthSemesterPLNotes = () => {
  const navigate = useNavigate();
  const { user, isOwner } = useAuth();
  const { toast } = useToast();
  const [selectedSubject, setSelectedSubject] = useSelectedSubjectParam();
  const [showPlaylistModal, setShowPlaylistModal] = useState(false);
  const [selectedPlaylistType, setSelectedPlaylistType] = useState<'detailed' | 'oneshot'>('detailed');
  const [selectedSubjectForPlaylist, setSelectedSubjectForPlaylist] = useState<string>('');
  const [expandedSubjects, setExpandedSubjects] = useState<string[]>([]);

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

  const getSubjectPlaylists = (subjectId: string) => {
    const sub = subjects.find((s: any) => s.id === subjectId);
    return (sub as any)?.playlists || { detailed: [], oneshot: [] };
  };
  const { data: communityNotes, customSubjects: remoteCustomSubjects, deletedSubjects: remoteDeletedSubjects, syllabi, instructions, playlists: communityPlaylists, refetch: refreshNotes } = useCommunityNotes('btech', 'PL-6th Semester');

  const staticSubjects = [
    {
      id: 'ipc',
      name: 'Instrumentation & Process Control (IPC)',
      icon: '🎛️',
      color: 'bg-emerald-500',
      notes: []
    },
    {
      id: 'sprp',
      name: 'Structure & Properties Relationship of Polymers (SPRP)',
      icon: '🔬',
      color: 'bg-purple-500',
      notes: []
    },
    {
      id: 'rt',
      name: 'Rubber Technology (RT)',
      icon: '⚙️',
      color: 'bg-indigo-500',
      notes: []
    },
    {
      id: 'pc',
      name: 'Polymer Composite (PC)',
      icon: '🧱',
      color: 'bg-teal-500',
      notes: []
    },
    {
      id: 'pclab',
      name: 'Polymer Characterization Lab (PC LAB)',
      icon: '🥼',
      color: 'bg-emerald-500',
      notes: []
    },
    {
      id: 'ips',
      name: 'Introduction to Polymer Science (IPS)',
      icon: '🧪',
      color: 'bg-orange-500',
      notes: []
    },
    {
      id: 'openElective',
      name: 'Open Elective-I (OE-I)',
      icon: '📚',
      color: 'bg-gradient-to-br from-purple-500 to-pink-500',
      isSpecial: true,
      notes: []
    },
    {
      id: 'pyqs',
      name: 'ALL MID & ESE PYQs',
      icon: '❓',
      color: 'bg-red-500',
      notes: []
    }
  ];

  const dynamicCustomSubjects = extractDynamicSubjects(communityNotes, staticSubjects, remoteCustomSubjects, { category: 'btech', semester: '6th Semester', branch: 'PL' , deletedSubjects: remoteDeletedSubjects });
  const allSubjectsWithDynamic: any[] = [...staticSubjects.filter(s => !isSubjectDeleted(s.name, 'btech', '6th Semester', 'PL', remoteDeletedSubjects)), ...dynamicCustomSubjects];

  const subjects: any[] = attachDynamicPlaylists(
    allSubjectsWithDynamic.map((sub) => {
      const basePl = (sub as any).playlists || { detailed: [], oneshot: [] };
      return {
    ...sub,
    notes: [
      ...sub.notes,
      ...(communityNotes || [])
        .filter(cn => matchesSubject(cn.subject, sub.name, sub.id))
        .map(cn => ({
          id: cn.id,
          title: cn.title,
          url: cn.file_url,
          isCommunity: true,
          fileName: cn.file_name,
          uploadedBy: cn.uploaded_by,
          userName: cn.user_name
        }))
    ],
        playlists: {
          detailed: [...(basePl.detailed || [])],
          oneshot: [...(basePl.oneshot || [])],
        },
      };
    }),
    communityPlaylists
  );

  useSubjectAutoScroll(subjects, (matched) => {
    if (matched.id) {
      setSelectedSubject(matched.id);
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

  const handleDownload = (url: string, title: string) => smartDownload(url, title);

  if (selectedSubject) {
    const subject = subjects.find(s => s.id === selectedSubject);
    if (!subject) return null;
    return (
      <div className="min-h-screen bg-background flex flex-col">
        <Navbar />
        <div className="bg-foreground dark:bg-card text-background dark:text-foreground pt-16 pb-10 px-4 sm:px-8">
          <div className="max-w-7xl mx-auto">
            <button onClick={() => setSelectedSubject(null)} className="inline-flex items-center gap-2 text-xs font-semibold tracking-widest uppercase opacity-60 hover:opacity-100 transition-opacity mb-6">
              <ArrowLeft className="h-3.5 w-3.5" /> Back to Subjects
            </button>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="flex items-center gap-3 mb-2">
              <span className="text-3xl">{subject.icon}</span>
              <h1 className="text-2xl md:text-3xl font-bold">{subject.name}</h1>
            </div>
            <p className="opacity-60 text-sm">{subject.notes.length} file{subject.notes.length !== 1 ? 's' : ''} available · 6th Semester B.Tech</p>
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
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-10 flex-1">
          {subject.id === 'pyqs' || subject.name.toLowerCase().includes('previous year') || subject.name.toLowerCase().includes('pyq') ? (
            <SessionPyqAccordion
              notes={subject.notes}
              title={`${subject.name} - Semester 6`}
              onDelete={handleDeleteCommunityNote}
              isOwner={isOwner}
            />
          ) : subject.notes.length === 0 ? (
            <div className="text-center py-16 border border-dashed rounded-xl bg-card">
              <FileText className="h-12 w-12 mx-auto mb-4 opacity-30" />
              <p className="text-lg font-medium">No notes yet</p>
              <p className="text-sm text-muted-foreground">Notes for this subject will be added soon.</p>
            </div>
          ) : (
            <SortableNotesSection
            scopeKey={`btech::PL-6th Semester::${subject.id}`}
            notes={subject.notes}
            separatePyqs={!(subject.id === 'pyqs' || subject.name?.toLowerCase().includes('previous year') || subject.name?.toLowerCase().includes('pyq'))}
            gridClassName="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4"
            renderCard={(note: any, index: number) => (
              <div className="group relative border border-border bg-card hover:border-foreground/30 rounded-xl p-4 transition-all duration-300 hover:shadow-lg h-full flex flex-col justify-between">
                    <RecommendationBadge note={note} isOwner={isOwner} />
                    <div>
                      {note.isCommunity && (
                        <span className="inline-block text-[10px] font-bold tracking-widest uppercase text-blue-500 dark:text-emerald-400 mb-2">Community</span>
                      )}
                      <p className="text-sm font-medium text-foreground leading-snug mt-1 mb-3 pr-24 sm:pr-28">{note.title}</p>
                    </div>
                    <div className="flex gap-2 pt-2 border-t border-border">
                      <button onClick={() => viewInBrowser(note.url)} className="flex-1 inline-flex items-center justify-center gap-1.5 text-xs font-bold tracking-wider uppercase py-2 px-3 rounded-lg bg-foreground text-background hover:opacity-85 transition-opacity cursor-pointer" disabled={note.url === '#'}>
                        <Eye className="h-3.5 w-3.5" /> {note.url === '#' ? 'Coming Soon' : 'View'}
                      </button>
                      <button onClick={() => handleDownload(note.url, note.title)} className="inline-flex items-center justify-center p-2 rounded-lg border border-border hover:bg-muted transition-colors cursor-pointer" disabled={note.url === '#'} title="Download PDF">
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

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="bg-foreground dark:bg-card text-background dark:text-foreground pt-14 pb-6 px-4 sm:px-8">
        <div className="max-w-7xl mx-auto">
          <button onClick={() => navigate('/btech-notes/third-year/semester-6')} className="inline-flex items-center gap-2 text-xs font-semibold tracking-widest uppercase opacity-50 hover:opacity-100 transition-opacity mb-3">
            <ArrowLeft className="h-3.5 w-3.5" /> Back to 6th Semester
          </button>
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
          <p className="text-xs font-bold tracking-[0.2em] uppercase opacity-50 mb-3">Plastic Technology Notes</p>
          <h1 className="text-2xl sm:text-3xl font-serif leading-tight mb-1.5">
            6th Semester<br />
            <span className="opacity-60">Plastic Technology Notes</span>
          </h1>
          <p className="text-xs sm:text-sm opacity-60 mb-3">B.Tech. Plastic Technology — 6th Semester resources</p>
            </div>
            <div className="shrink-0 md:pt-1">
              <BranchInstructionsButton
                branchLabel="PL 6th Semester"
                dbSemester="PL-6th Semester"
                category="btech"
                year="3rd"
                uploadedInstructions={instructions}
                onRefresh={refreshNotes}
              />
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-10 space-y-8">
        <BranchSyllabusCard
          title={"PL 6th Semester Syllabus"}
          subtitle="Official syllabus structure for PL 6th Semester (HBTU Kanpur)"
          uploadedSyllabi={syllabi}
          dbSemester="PL-6th Semester"
          category="btech"
          year="3rd"
          onRefresh={refreshNotes}
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {subjects.map((subject, index) => {
            if (subject.isSpecial) {
              return (
                <motion.div key={subject.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.05, duration: 0.4 }}>
                  <div className="group border-2 border-primary/35 bg-gradient-to-br from-primary/5 to-purple-500/5 hover:border-primary rounded-xl p-5 transition-all duration-300 hover:shadow-lg h-full flex flex-col relative" id={`subject-${subject.id}`} data-subject-id={subject.id} data-subject-name={subject.name}>
                    <div className="flex items-start justify-between mb-4">
                      <span className="text-2xl">{subject.icon}</span>
                      <span className="text-[10px] font-bold tracking-wider uppercase bg-primary text-white px-2 py-0.5 rounded-full">7 subjects</span>
                    </div>
                    <h3 className="font-semibold text-foreground text-sm leading-snug mb-2">{subject.name}</h3>
                    <p className="text-xs text-muted-foreground mb-4 flex-1">Open electives portal for 6th semester.</p>
                    <button onClick={() => navigate('/sixth-semester-open-electives?source=pl')} className="w-full text-xs font-bold tracking-wider uppercase py-2.5 px-4 rounded-lg border border-primary/30 group-hover:bg-primary group-hover:text-white hover:bg-primary hover:text-white transition-all duration-200 cursor-pointer">View Open Electives</button>
                  </div>
                </motion.div>
              );
            }

            return (
              <motion.div key={subject.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.05, duration: 0.4 }}>
                <div className="group border border-border bg-card hover:border-foreground/30 rounded-xl p-5 transition-all duration-300 hover:shadow-lg h-full flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-2xl">{subject.icon}</span>
                      <div className="flex items-center gap-1.5">
                      <span className="text-xs font-bold text-white bg-green-500 px-2 py-0.5 rounded-full">{subject.notes.length} files</span>
                      <SubjectShareButton subjectName={subject.name} subjectId={subject.id} />
                    </div>
                    </div>
                    <h3 className="font-semibold text-foreground text-sm leading-tight mb-2">{subject.name}</h3>
                  </div>
                  {subject.id !== 'pyqs' && subject.id !== 'assignments' && (

                    <SubjectPlaylistSection

                      subjectId={subject.id}

                      playlists={getSubjectPlaylists(subject.id)}

                      isExpanded={expandedSubjects.includes(subject.id)}

                      onToggleExpand={toggleSubjectExpansion}

                      onOpenPlaylist={handlePlaylistClick}

                    />

                  )}

                  <button onClick={() => setSelectedSubject(subject.id)} className="w-full text-xs font-bold tracking-wider uppercase py-2.5 px-4 rounded-lg border border-foreground/20 group-hover:bg-foreground group-hover:text-background group-hover:border-foreground hover:bg-foreground hover:text-background transition-all duration-200 cursor-pointer mt-4">

                    {subject.id === 'pyqs' || subject.name?.toLowerCase().includes('previous year') || subject.name?.toLowerCase().includes('pyq') ? 'View PYQs' : 'View Notes'}

                  </button>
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
        title={subjects.find((s: any) => s.id === selectedSubjectForPlaylist)?.name || ''}
        playlists={selectedSubjectForPlaylist ? getSubjectPlaylists(selectedSubjectForPlaylist)[selectedPlaylistType] : []}
        type={selectedPlaylistType}
        onRefresh={refreshNotes}
      />
    </div>
  );
};

export default SixthSemesterPLNotes;

// Plastic Technology 6th Semester Note Section

// Verified against 6th sem PL syllabus
// Reviewed: academic catalog & interface consistency check (v2.0.239)
