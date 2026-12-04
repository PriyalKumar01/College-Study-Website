// Syllabus: computer science eighth semester core curriculum
// 8th semester CSE branch notes
import { useState } from 'react';
import { motion } from 'framer-motion';
import { useAuth } from '@/contexts/AuthContext';
import { useCommunityNotes } from '@/hooks/useCommunityNotes';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Download, ArrowLeft, FileText, Play, ChevronDown, ChevronRight, Share2, Trash2, ExternalLink, Eye } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import Navbar from '@/components/Navbar';
import { SubjectShareButton } from '@/components/SubjectShareButton';
import { useSubjectAutoScroll } from '@/hooks/useSubjectAutoScroll';
import { SessionPyqAccordion } from '@/components/SessionPyqAccordion';
import { getUnifiedSubjectNotes } from '@/data/semesterSubjectsCatalog';
import Footer from '@/components/Footer';
import { PlaylistModal } from '@/components/PlaylistModal';
import { BranchSyllabusCard } from '@/components/BranchSyllabusCard';
import { BranchInstructionsButton } from '@/components/BranchInstructionsButton';
import { mergeSubjectsWithDynamic } from '@/lib/customSubjects';
import { smartDownload, viewInBrowser } from '@/lib/downloadUtils';
import { RecommendationBadge } from '@/components/RecommendationBadge';

const EighthSemesterCSENotes = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isOwner } = useAuth();
  const { toast } = useToast();
  const [selectedSubject, setSelectedSubject] = useState<string | null>(null);
  const [showPlaylistModal, setShowPlaylistModal] = useState(false);
  const [selectedPlaylistType, setSelectedPlaylistType] = useState<'detailed' | 'oneshot'>('detailed');
  const [selectedSubjectForPlaylist, setSelectedSubjectForPlaylist] = useState<string>('');
  const [expandedSubjects, setExpandedSubjects] = useState<string[]>([]);
  const handleWhatsAppShare = (subjectName: string, subjectId: string) => {
    const shareUrl = `${window.location.origin}${location.pathname}?subject=${encodeURIComponent(subjectId)}`;
    const message = `Check out ${subjectName} notes for 8th Semester CSE on College Study Hub: ${shareUrl}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, '_blank');
  };

  const toggleSubjectExpansion = (subjectId: string) => {
    setExpandedSubjects(prev =>
      prev.includes(subjectId)
        ? prev.filter(id => id !== subjectId)
        : [...prev, subjectId]
    );
  };

  const handlePlaylistClick = (subjectId: string, type: 'detailed' | 'oneshot') => {
    const subject = subjects.find(s => s.id === subjectId);
    if (subject?.playlists?.[type]?.length > 0) {
      setSelectedSubjectForPlaylist(subjectId);
      setSelectedPlaylistType(type);
      setShowPlaylistModal(true);
    }
  };

  const getSubjectPlaylists = (subjectId: string) => {
    const subject = subjects.find(s => s.id === subjectId);
    return subject?.playlists || { detailed: [], oneshot: [] };
  };

  const staticSubjects = [
    {
      id: 'dl_ai',
      name: 'Deep Learning & Artificial Intelligence',
      icon: '🧠',
      color: 'bg-purple-600',
      playlists: {
        detailed: [],
        oneshot: []
      },
      notes: []
    },
    {
      id: 'bigdata',
      name: 'Big Data Analytics',
      icon: '📊',
      color: 'bg-blue-600',
      playlists: {
        detailed: [],
        oneshot: []
      },
      notes: []
    },
    {
      id: 'cybersecurity',
      name: 'Cyber Security & Laws',
      icon: '⚖️',
      color: 'bg-red-600',
      playlists: {
        detailed: [],
        oneshot: []
      },
      notes: []
    },
    {
      id: 'dept_elective_8',
      name: 'Departmental Elective',
      icon: '📘',
      color: 'bg-green-600',
      playlists: {
        detailed: [],
        oneshot: []
      },
      notes: []
    },
    {
      id: 'open_elective_8',
      name: 'Open Elective',
      icon: '🌐',
      color: 'bg-indigo-500',
      playlists: {
        detailed: [],
        oneshot: []
      },
      notes: []
    },
    {
      id: 'major_project',
      name: 'Major Project / Seminar',
      icon: '🏗️',
      color: 'bg-orange-500',
      playlists: {
        detailed: [],
        oneshot: []
      },
      notes: []
    },
    {
      id: 'pyqs',
      name: 'ALL MID & ESE PYQs',
      icon: '📚',
      color: 'bg-gray-600',
      playlists: {
        detailed: [],
        oneshot: []
      },
      notes: []
    },
    {
      id: 'assignments',
      name: 'Assignments - All Subjects',
      icon: '📝',
      color: 'bg-yellow-500',
      playlists: {
        detailed: [],
        oneshot: []
      },
      notes: []
    }
  ];

  const syllabus = {
    title: '8th Semester CSE Syllabus',
    url: '#'
  };

  const { data: communityNotes, customSubjects: remoteCustomSubjects, syllabi, instructions, refetch: refreshNotes } = useCommunityNotes('btech', ['CSE-8th Semester', 'IT-8th Semester', 'CSE-AIML-8th Semester']);
  const subjects = mergeSubjectsWithDynamic(staticSubjects, communityNotes, remoteCustomSubjects, {
    category: 'btech',
    semester: '8th Semester',
    branch: 'CSE',
  });

  useSubjectAutoScroll(subjects, (matched) => {
    if (matched.id) {
      setExpandedSubjects(prev => prev.includes(matched.id) ? prev : [...prev, matched.id]);
    }
  });

  const handleDeleteCommunityNote = async (id: string, fileName?: string) => {
    if (!user || !isOwner) return;
    if (!window.confirm('Delete this material?')) return;
    try {
      if (fileName) await supabase.storage.from('study-materials').remove([fileName]);
      const { error } = await supabase.from('notes').delete().eq('id', id);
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
            <div className="flex items-center gap-3 mb-2">
              <span className="text-3xl">{subject.icon}</span>
              <h1 className="text-2xl md:text-3xl font-bold">{subject.name}</h1>
            </div>
            <p className="opacity-60 text-sm">{subject.notes.length} file{subject.notes.length !== 1 ? 's' : ''} available · 8th Semester B.Tech</p>
          </div>
        </div>
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-10 flex-1">
          {subject.id === 'pyqs' || subject.name.toLowerCase().includes('previous year') || subject.name.toLowerCase().includes('pyq') ? (
            <SessionPyqAccordion
              notes={subject.notes}
              title={`${subject.name} - Semester 8`}
              onDelete={handleDeleteCommunityNote}
              isOwner={isOwner}
            />
          ) : subject.notes.length === 0 ? (
            <div className="text-center py-16 text-muted-foreground">
              <FileText className="h-12 w-12 mx-auto mb-4 opacity-30" />
              <p className="text-lg font-medium">No notes yet</p>
              <p className="text-sm">Notes for this subject will be added soon.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {subject.notes.map((note, index) => (
                <motion.div key={index} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.05, duration: 0.3 }}>
                  <div className="group relative flex flex-col h-full rounded-xl border border-border bg-card hover:border-foreground/30 transition-all duration-200 p-4 gap-3">
                    <div>
                      <RecommendationBadge note={note} />
                      {(note as any).isCommunity && (
                        <span className="inline-block text-[10px] font-bold tracking-widest uppercase text-blue-500 dark:text-blue-400 mb-2 ml-2">Community</span>
                      )}
                      <p className="text-sm font-medium text-foreground leading-snug mt-1 mb-3 pr-24 sm:pr-28">{note.title}</p>
                    </div>
                    <div className="flex gap-2 pt-2 border-t border-border mt-auto">
                      <button onClick={() => viewInBrowser(note.url)} className="flex-1 inline-flex items-center justify-center gap-1.5 text-xs font-bold tracking-wider uppercase py-2 px-3 rounded-lg bg-foreground text-background hover:opacity-85 transition-opacity cursor-pointer" disabled={(note as any).url === '#'}>
                        <Eye className="h-3.5 w-3.5" /> {(note as any).url === '#' ? 'Coming Soon' : 'View'}
                      </button>
                      <button onClick={() => handleDownload(note.url, note.title)} className="inline-flex items-center justify-center p-2 rounded-lg border border-border hover:bg-muted transition-colors cursor-pointer" disabled={(note as any).url === '#'} title="Download PDF">
                        <Download className="h-3.5 w-3.5 text-foreground" />
                      </button>
                      {(note as any).isCommunity && isOwner && (
                        <button onClick={() => handleDeleteCommunityNote((note as any).id, (note as any).fileName)} className="inline-flex items-center justify-center py-2 px-3 rounded-lg border border-red-200 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/20 transition-colors text-xs">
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
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="bg-foreground dark:bg-card text-background dark:text-foreground pt-16 pb-12 px-4 sm:px-8">
        <div className="max-w-7xl mx-auto">
          <button onClick={() => navigate('/btech-notes/fourth-year/semester-8')} className="inline-flex items-center gap-2 text-xs font-semibold tracking-widest uppercase opacity-50 hover:opacity-100 transition-opacity mb-8">
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Branches
          </button>
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold tracking-[0.2em] uppercase opacity-50 mb-3">8th Semester — B.Tech Notes</p>
              <h1 className="text-4xl md:text-6xl font-extrabold tracking-tight mb-1">
                CSE / IT
              </h1>
              <p className="text-xl font-bold opacity-80 mb-4">
                (+ CSE- AI & ML)
              </p>
              <p className="text-sm opacity-60 mb-8 max-w-xl">Comprehensive study materials, notes, playlists, and PYQs for CSE, IT and CSE (AI & ML) 8th Semester.</p>
              <div className="flex flex-wrap gap-2">
                <span className="text-xs font-semibold tracking-wider uppercase border border-background/30 px-3 py-1.5 rounded">CSE / IT / CSE-AIML</span>
                <span className="text-xs font-semibold tracking-wider uppercase border border-background/30 px-3 py-1.5 rounded">{subjects.filter(s => s.id !== 'pyqs' && s.id !== 'assignments').length} Subjects</span>
                <span className="text-xs font-semibold tracking-wider uppercase border border-background/30 px-3 py-1.5 rounded">8th Semester</span>
              </div>
            </div>
            <div className="shrink-0 md:pt-2">
              <BranchInstructionsButton
                branchLabel="8th Semester CSE / IT"
                dbSemester="CSE-8th Semester"
                category="btech"
                year="4th"
                uploadedInstructions={instructions}
                onRefresh={refreshNotes}
              />
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-10 space-y-10">
        {/* Syllabus Card */}
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1, duration: 0.4 }} className="border border-border rounded-xl p-5 bg-card flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-foreground/10 flex items-center justify-center">
              <FileText className="h-5 w-5 text-foreground" />
            </div>
            <div>
              <p className="font-semibold text-foreground text-sm">{syllabus.title}</p>
              <p className="text-xs text-muted-foreground">Official syllabus for 8th semester CSE</p>
            </div>
          </div>
          <button onClick={() => handleDownload(syllabus.url, syllabus.title)} className="inline-flex items-center gap-2 text-xs font-bold tracking-wider uppercase py-2.5 px-5 rounded-lg bg-foreground text-background hover:opacity-80 transition-opacity" disabled={syllabus.url === '#'}>
            <Download className="h-3.5 w-3.5" /> Download Syllabus
          </button>
        </motion.div>

        {/* Subjects Grid */}
        <div>
          <p className="text-xs font-bold tracking-[0.15em] uppercase text-muted-foreground mb-5">Study Resources</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {subjects.map((subject, index) => (
              <motion.div key={subject.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.06, duration: 0.4 }}>
                <div className="group border border-border bg-card hover:border-foreground/30 rounded-xl p-5 transition-all duration-300 hover:shadow-lg h-full flex flex-col justify-between" id={`subject-${subject.id}`} data-subject-id={subject.id} data-subject-name={subject.name}>
                  <div>
                    <div className="flex items-start justify-between mb-4">
                      <span className="text-2xl">{subject.icon}</span>
                      <div className="flex gap-2 items-center">
                        <span className="text-xs font-bold text-white bg-green-500 px-2 py-0.5 rounded-full">
                          {subject.notes.length} files
                        </span>
                        <SubjectShareButton subjectName={subject.name} subjectId={subject.id} />
                      </div>
                    </div>
                    <h3 className="font-semibold text-foreground text-sm leading-snug mb-1">{subject.name}</h3>

                    {/* Playlist section */}
                    {subject.id !== 'pyqs' && subject.id !== 'assignments' && (
                      <div className="mt-3 pt-3 border-t border-border">
                        <button
                        className={`flex items-center justify-between w-full text-xs font-bold px-3 py-2 rounded-xl border transition-all duration-200 cursor-pointer shadow-2xs ${
                          expandedSubjects.includes(subject.id)
                            ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 border-emerald-500/40 shadow-xs'
                            : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25 hover:bg-emerald-500/20 hover:border-emerald-500/40'
                        }`}
                        onClick={() => toggleSubjectExpansion(subject.id)}
                      >
                        <span className="flex items-center gap-1.5">
                          <Play className="h-3 w-3 fill-emerald-600/30 text-emerald-600 dark:text-emerald-400" /> Curated Playlists
                        </span>
                        {expandedSubjects.includes(subject.id) ? (
                          <ChevronDown className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                        ) : (
                          <ChevronRight className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                        )}
                      </button>
                        {expandedSubjects.includes(subject.id) && (
                          <div className="mt-2 space-y-1">
                            {getSubjectPlaylists(subject.id).detailed.length > 0 && (
                              <button className="w-full text-left text-xs py-1.5 px-2 rounded-lg hover:bg-muted transition-colors text-muted-foreground hover:text-foreground" onClick={() => handlePlaylistClick(subject.id, 'detailed')}>
                                📚 Detailed ({getSubjectPlaylists(subject.id).detailed.length})
                              </button>
                            )}
                            {getSubjectPlaylists(subject.id).oneshot.length > 0 && (
                              <button className="w-full text-left text-xs py-1.5 px-2 rounded-lg hover:bg-muted transition-colors text-muted-foreground hover:text-foreground" onClick={() => handlePlaylistClick(subject.id, 'oneshot')}>
                                ⚡ One Shot ({getSubjectPlaylists(subject.id).oneshot.length})
                              </button>
                            )}
                            {getSubjectPlaylists(subject.id).detailed.length === 0 && getSubjectPlaylists(subject.id).oneshot.length === 0 && (
                              <p className="text-xs text-muted-foreground px-2 py-1">Not available yet</p>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="mt-4">
                    <button onClick={() => setSelectedSubject(subject.id)} className="w-full text-xs font-bold tracking-wider uppercase py-2.5 px-4 rounded-lg border border-foreground/20 hover:bg-foreground hover:text-background transition-all duration-200">
                      View Notes
                    </button>
                  </div>
                </div>
              </motion.div>
            ))}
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

export default EighthSemesterCSENotes;
// Includes CSE, IT, and CSE-AIML notes integration

// AI/ML badge styled with dark purple badge theme

// Verified against 8th sem CSE syllabus
// Reviewed: academic catalog & interface consistency check (v2.0.174)
