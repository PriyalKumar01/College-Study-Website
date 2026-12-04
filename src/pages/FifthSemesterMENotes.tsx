import { PdfCardBadge } from '@/components/PdfCardBadge';
// 5th semester Mechanical Engineering notes
import { useState } from 'react';
import { motion } from 'framer-motion';
import { useAuth } from '@/contexts/AuthContext';
import { useCommunityNotes } from '@/hooks/useCommunityNotes';
import { BranchSyllabusCard } from '@/components/BranchSyllabusCard';
import { BranchInstructionsButton } from '@/components/BranchInstructionsButton';
import { extractDynamicSubjects } from '@/lib/customSubjects';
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
import { smartDownload, viewInBrowser } from '@/lib/downloadUtils';
import { RecommendationBadge } from '@/components/RecommendationBadge';

const FifthSemesterMENotes = () => {
  const navigate = useNavigate();
  const { user, isOwner } = useAuth();
  const { toast } = useToast();

  const [selectedSubject, setSelectedSubject] = useState<string | null>(null);
  const [showPlaylistModal, setShowPlaylistModal] = useState(false);
  const [selectedPlaylistType, setSelectedPlaylistType] = useState<'detailed' | 'oneshot'>('detailed');
  const [selectedSubjectForPlaylist, setSelectedSubjectForPlaylist] = useState<string>('');
  const [expandedSubjects, setExpandedSubjects] = useState<string[]>([]);
  const subjectPlaylists: Record<string, { detailed: any[]; oneshot: any[] }> = {
    math4: { detailed: [], oneshot: [] },
    'heat-transfer': { detailed: [], oneshot: [] },
    'machine-design': { detailed: [], oneshot: [] },
    'theory-of-machines': { detailed: [], oneshot: [] },
    iem: { detailed: [], oneshot: [] }
  };

  const toggleSubjectExpansion = (subjectId: string) => {
    setExpandedSubjects(prev =>
      prev.includes(subjectId) ? prev.filter(id => id !== subjectId) : [...prev, subjectId]
    );
  };

  const handlePlaylistClick = (subjectId: string, type: 'detailed' | 'oneshot') => {
    const playlistKey = subjectId as keyof typeof subjectPlaylists;
    if (subjectPlaylists[playlistKey] && subjectPlaylists[playlistKey][type].length > 0) {
      setSelectedSubjectForPlaylist(subjectId);
      setSelectedPlaylistType(type);
      setShowPlaylistModal(true);
    }
  };

  const getSubjectPlaylists = (subjectId: string) => {
    const playlistKey = subjectId as keyof typeof subjectPlaylists;
    return subjectPlaylists[playlistKey] || { detailed: [], oneshot: [] };
  };

  const staticSubjects = [
    {
      id: 'math4',
      name: 'Engineering Mathematics-IV',
      icon: '📐',
      color: 'bg-purple-500',
      notes: [{ title: 'EM-IV Notes', url: '#' }]
    },
    {
      id: 'heat-transfer',
      name: 'Heat Transfer',
      icon: '🔥',
      color: 'bg-orange-500',
      notes: [{ title: 'Heat Transfer Notes', url: '#' }]
    },
    {
      id: 'machine-design',
      name: 'Machine Design',
      icon: '⚙️',
      color: 'bg-emerald-500',
      notes: [{ title: 'Machine Design Notes', url: '#' }]
    },
    {
      id: 'theory-of-machines',
      name: 'Theory of Machines-II',
      icon: '🔧',
      color: 'bg-green-500',
      notes: [{ title: 'Theory of Machines-II Notes', url: '#' }]
    },
    {
      id: 'iem',
      name: 'Industrial Engineering & Management',
      icon: '🏭',
      color: 'bg-teal-500',
      notes: [{ title: 'IEM Notes', url: '#' }]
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
      notes: [{ title: 'All 5th Sem ME PYQs', url: '#' }]
    }
  ];

  const { data: communityNotes, customSubjects: remoteCustomSubjects, syllabi, instructions, refetch: refreshNotes } = useCommunityNotes('btech', 'ME-5th Semester');
  const dynamicCustomSubjects = extractDynamicSubjects(communityNotes, staticSubjects, remoteCustomSubjects, { category: 'btech', semester: '5th Semester', branch: 'ME' });
  const allSubjectsWithDynamic: any[] = [...staticSubjects, ...dynamicCustomSubjects];

  const subjects = allSubjectsWithDynamic.map((sub) => ({
    ...sub,
    notes: [
      ...sub.notes,
      ...(communityNotes || [])
        .filter((cn) => {
          if ((sub as any).isSpecial) return false;
          if (sub.id === 'pyqs' || sub.name.toLowerCase().includes('pyq') || sub.name.toLowerCase().includes('previous year')) {
            return cn.material_type === 'pyqs' || matchesSubject(cn.subject, sub.name, sub.id);
          }
          if (sub.id === 'assignments' || sub.name.toLowerCase().includes('assignment')) {
            return cn.material_type === 'assignments' || matchesSubject(cn.subject, sub.name, sub.id);
          }
          return cn.subject === sub.name || cn.subject === sub.id || matchesSubject(cn.subject, sub.name, sub.id);
        })
        .map((cn) => ({
          id: cn.id,
          title: cn.title,
          url: cn.file_url,
          isCommunity: true,
          fileName: cn.file_name,
          uploadedBy: cn.uploaded_by,
          userName: cn.user_name
        }))
    ]
  }));

  useSubjectAutoScroll(subjects, (matched) => {
    if (matched.id) {
      setExpandedSubjects(prev => prev.includes(matched.id) ? prev : [...prev, matched.id]);
    }
  });

  const handleDeleteCommunityNote = async (id: string, fileName: string) => {
    if (!user || !isOwner) return;
    if (!window.confirm('Delete this user-uploaded material?')) return;
    try {
      if (fileName) {
        const { error: storageError } = await supabase.storage.from('study-materials').remove([fileName]);
        if (storageError) console.error('Storage deletion error:', storageError);
      }
      const { error: dbError } = await supabase.from('notes').delete().eq('id', id);
      if (dbError) throw dbError;
      toast({ title: "Deleted securely", description: "Material removed successfully." });
      refreshNotes();
    } catch (error: any) {
      toast({ title: "Deletion failed", description: error.message, variant: 'destructive' });
    }
  };

  const syllabus = { title: '5th Sem ME Syllabus', url: '#' };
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
            <h1 className="text-3xl font-serif leading-tight mb-2">
              {subject.name} Notes
            </h1>
            <p className="text-xs opacity-50 uppercase tracking-widest">Mechanical Engineering — 5th Semester</p>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-10 flex-1 w-full mb-12">
          {subject.id === 'pyqs' || subject.name.toLowerCase().includes('previous year') || subject.name.toLowerCase().includes('pyq') ? (
            <SessionPyqAccordion
              notes={subject.notes}
              title={`${subject.name} - Semester 5`}
              onDelete={handleDeleteCommunityNote}
              isOwner={isOwner}
            />
          ) : subject.notes.length === 0 ? (
            <div className="text-center py-16 border border-dashed rounded-xl bg-card">
              <p className="text-muted-foreground text-sm mb-1">No study materials uploaded yet for this subject.</p>
              <p className="text-xs text-muted-foreground">Contributions from students are welcome!</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
              {subject.notes.map((note, index) => (
                <motion.div
                  key={note.id || index}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.05, duration: 0.3 }}
                >
                  <div className="group border border-border bg-card hover:border-foreground/30 rounded-xl p-4 transition-all duration-300 hover:shadow-md flex flex-col h-full relative">
                    <RecommendationBadge note={note} />
                    {note.isCommunity && isOwner && (
                      <button
                        className="absolute top-3 right-3 text-red-500 hover:text-red-700 bg-red-50 dark:bg-red-950/20 p-1.5 rounded-lg transition-colors z-10"
                        onClick={() => handleDeleteCommunityNote(note.id, note.fileName || '')}
                        title="Delete material"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                    <div className="flex items-center gap-2 mb-3 flex-wrap pr-24 sm:pr-28">
                      <PdfCardBadge />
                      {note.isCommunity && (
                        <span className="text-[10px] font-bold tracking-wider uppercase bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 px-2 py-0.5 rounded border border-emerald-100 dark:border-emerald-900/50">Community</span>
                      )}
                      {note.recommended && (
                        <span className="text-[10px] font-bold tracking-wider uppercase bg-yellow-50 dark:bg-yellow-950/40 text-yellow-600 dark:text-yellow-500 px-2 py-0.5 rounded border border-yellow-200 dark:border-yellow-900/50">â­ Best</span>
                      )}
                    </div>
                    <h3 className="font-semibold text-foreground text-sm leading-tight flex-1 mb-4">{note.title}</h3>
                    {note.userName && (
                      <p className="text-[10px] text-muted-foreground mb-3">Uploaded by: {note.userName}</p>
                    )}
                    <div className="flex gap-2">
                      {note.isCommunity ? (
                        <>
<button
                          onClick={() => viewInBrowser(note.url)}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 text-xs font-bold tracking-wider uppercase py-2 px-3 rounded bg-foreground text-background hover:opacity-85 transition-opacity cursor-pointer"
                          disabled={note.url === '#'}
                        >
                          <Eye className="h-3.5 w-3.5" /> View
                        </button>
                        <button
                          onClick={() => handleDownload(note.url, note.title)}
                          className="inline-flex items-center justify-center p-2 rounded border border-foreground/20 hover:bg-muted transition-colors cursor-pointer"
                          disabled={note.url === '#'}
                          title="Download PDF"
                        >
                          <Download className="h-3.5 w-3.5 text-foreground" />
                        </button>
</>
                      ) : (
                        <>
                          <button
                            onClick={() => viewInBrowser(note.url)}
                            className="flex-1 inline-flex items-center justify-center gap-1.5 text-xs font-bold tracking-wider uppercase py-2 px-3 rounded bg-foreground text-background hover:opacity-85 transition-opacity cursor-pointer"
                            disabled={note.url === '#'}
                          >
                            <Eye className="h-3.5 w-3.5" /> View
                          </button>
                          <button
                            onClick={() => handleDownload(note.url, note.title)}
                            className="inline-flex items-center justify-center p-2 rounded border border-foreground/20 hover:bg-muted transition-colors cursor-pointer"
                            disabled={note.url === '#'}
                            title="Download PDF"
                          >
                            <Download className="h-3.5 w-3.5 text-foreground" />
                          </button>
                        </>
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
    <div className="min-h-screen bg-background flex flex-col">
      <Navbar />

      {/* Hero Banner */}
      <div className="bg-foreground dark:bg-card text-background dark:text-foreground pt-16 pb-12 px-4 sm:px-8">
        <div className="max-w-7xl mx-auto">
          <button
            onClick={() => navigate('/btech-notes/third-year/semester-5')}
            className="inline-flex items-center gap-2 text-xs font-semibold tracking-widest uppercase opacity-50 hover:opacity-100 transition-opacity mb-8"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to 5th Semester
          </button>
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
          <p className="text-xs font-bold tracking-[0.2em] uppercase opacity-50 mb-3">Mechanical Engineering Notes</p>
          <h1 className="text-4xl md:text-5xl font-serif leading-tight mb-3">
            5th Semester<br />
            <span className="opacity-60">Mechanical Engineering Notes</span>
          </h1>
          <p className="text-sm opacity-50 mb-8">B.Tech. Mechanical Engineering — Comprehensive study materials and resources</p>
          <div className="flex flex-wrap gap-2">
            <span className="text-xs font-semibold tracking-wider uppercase border border-background/30 px-3 py-1.5 rounded">ME Department</span>
            <span className="text-xs font-semibold tracking-wider uppercase border border-background/30 px-3 py-1.5 rounded">{staticSubjects.filter(s => s.id !== 'pyqs' && s.id !== 'assignments').length} Core Subjects</span>
            <span className="text-xs font-semibold tracking-wider uppercase border border-background/30 px-3 py-1.5 rounded">5th Semester</span>
          </div>
            </div>
            <div className="shrink-0 md:pt-1">
              <BranchInstructionsButton
                branchLabel="ME 5th Semester"
                dbSemester="ME-5th Semester"
                category="btech"
                year="3rd"
                uploadedInstructions={instructions}
                onRefresh={refreshNotes}
              />
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-10 space-y-10 flex-1 w-full mb-12">
        {/* Instructions */}
        <div className="border-l-4 border-primary pl-6 py-4 bg-primary/5 dark:bg-primary/10 rounded-r-xl">
          <h3 className="text-base font-bold text-foreground mb-3">📚 Important Branch Information:</h3>
          <div className="space-y-2 text-sm text-muted-foreground">
            <p><strong>✨ Only for ME students:</strong> These notes are specifically designed for Mechanical Engineering students.</p>
            <p>• <strong>Heat Transfer:</strong> Understand conduction, convection, and radiation. Numericals on fins and heat exchangers are commonly asked.</p>
            <p>• <strong>Machine Design:</strong> Focus on design of shafts, keys, couplings and fasteners. Practice numerical problems.</p>
            <p>• <strong>Theory of Machines-II:</strong> Dynamic analysis of mechanisms — balancing, vibration, governors are key topics.</p>
            <p>• <strong>Assignments:</strong> Follow your professors' instructions and review assignments before exams.</p>
          </div>
        </div>

        {/* Syllabus */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1, duration: 0.4 }}
          className="border border-border rounded-xl p-5 bg-card flex items-center justify-between gap-4 flex-wrap"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-foreground/10 flex items-center justify-center">
              <FileText className="h-5 w-5 text-foreground" />
            </div>
            <div>
              <p className="font-semibold text-foreground text-sm">5th Sem ME Syllabus</p>
              <p className="text-xs text-muted-foreground">Official syllabus for 5th Semester B.Tech ME</p>
            </div>
          </div>
          <button
            onClick={() => handleDownload(syllabus.url, syllabus.title)}
            className="inline-flex items-center gap-2 text-xs font-bold tracking-wider uppercase py-2.5 px-5 rounded-lg bg-foreground text-background hover:opacity-85 transition-opacity"
            disabled={syllabus.url === '#'}
          >
            <Download className="h-3.5 w-3.5" /> Download Syllabus
          </button>
        </motion.div>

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

                    {/* Playlist section */}
                    {subject.id !== 'pyqs' && subject.id !== 'assignments' && (
                      <div className="mt-3 pt-3 border-t border-border">
                        <button
                          className="flex items-center justify-between w-full text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors"
                          onClick={() => toggleSubjectExpansion(subject.id)}
                        >
                          <span className="flex items-center gap-1.5">
                            <Play className="h-3 w-3" /> Study Playlists
                          </span>
                          {isExpanded ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                        </button>
                        {isExpanded && (
                          <div className="mt-2 space-y-1">
                            {playlists.detailed.length > 0 && (
                              <button
                                className="w-full text-left text-xs py-1.5 px-2 rounded-lg hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
                                onClick={() => handlePlaylistClick(subject.id, 'detailed')}
                              >
                                📚 Detailed ({playlists.detailed.length})
                              </button>
                            )}
                            {playlists.oneshot.length > 0 && (
                              <button
                                className="w-full text-left text-xs py-1.5 px-2 rounded-lg hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
                                onClick={() => handlePlaylistClick(subject.id, 'oneshot')}
                              >
                                ⚡ One Shot ({playlists.oneshot.length})
                              </button>
                            )}
                            {playlists.detailed.length === 0 && playlists.oneshot.length === 0 && (
                              <p className="text-xs text-muted-foreground px-2 py-1">Not available yet</p>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    <div className="mt-4">
                      <button
                        onClick={() => setSelectedSubject(subject.id)}
                        className="w-full text-xs font-bold tracking-wider uppercase py-2.5 px-4 rounded-lg border border-foreground/20 hover:bg-foreground hover:text-background transition-all duration-200"
                      >
                        View Notes
                      </button>
                    </div>
                  </div>
                </motion.div>
              );
            })}

            {/* Open Electives Card */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: (subjects.length + 1) * 0.06, duration: 0.4 }}
            >
              <div 
                className="group border-2 border-yellow-500/50 bg-gradient-to-br from-yellow-50/50 to-amber-50/50 dark:from-yellow-950/10 dark:to-amber-950/10 hover:border-yellow-500 rounded-xl p-5 transition-all duration-300 hover:shadow-lg h-full flex flex-col relative cursor-pointer"
                onClick={() => navigate('/fifth-semester-open-electives')}
              >
                <div className="flex items-start justify-between mb-4">
                  <span className="text-2xl">📚</span>
                  <span className="text-[10px] font-bold tracking-wider uppercase bg-yellow-500 text-white px-2 py-0.5 rounded">
                    OE-I
                  </span>
                </div>
                <h3 className="font-semibold text-foreground text-sm leading-snug mb-2">Open Elective-I</h3>
                <p className="text-xs text-muted-foreground mb-4 flex-1">
                  Choose from Cybersecurity, Business Ethics, Soft Skills, and more...
                </p>
                <div>
                  <button
                    className="w-full text-xs font-bold tracking-wider uppercase py-2.5 px-4 rounded-lg border border-yellow-500/30 hover:bg-yellow-500 hover:text-white transition-all duration-200"
                  >
                    View Electives
                  </button>
                </div>
              </div>
            </motion.div>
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
      />
    </div>
  );
};

export default FifthSemesterMENotes;
// Reviewed: academic catalog & interface consistency check (v2.0.184)
