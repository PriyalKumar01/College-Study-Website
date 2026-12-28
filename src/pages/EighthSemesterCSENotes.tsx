import { deleteNoteCompletely } from '@/lib/noteDeletion';
import { useSelectedSubjectParam } from '@/hooks/useSelectedSubjectParam';
// Syllabus: computer science eighth semester core curriculum
// 8th semester CSE branch notes
import { useState } from 'react';
import { motion } from 'framer-motion';
import { useAuth } from '@/contexts/AuthContext';
import { useCommunityNotes } from '@/hooks/useCommunityNotes';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Download, ArrowLeft, FileText, Play, ChevronDown, ChevronRight, Share2, Trash2, ExternalLink, Eye, Sparkles } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import Navbar from '@/components/Navbar';
import { SubjectShareButton } from '@/components/SubjectShareButton';
import { useSubjectAutoScroll } from '@/hooks/useSubjectAutoScroll';
import { SessionPyqAccordion } from '@/components/SessionPyqAccordion';
import { getUnifiedSubjectNotes } from '@/data/semesterSubjectsCatalog';
import Footer from '@/components/Footer';
import { PlaylistModal } from '@/components/PlaylistModal';
import { SubjectPlaylistSection } from '@/components/SubjectPlaylistSection';
import { BranchSyllabusCard } from '@/components/BranchSyllabusCard';
import { SubjectSyllabusHeaderActions } from '@/components/SubjectSyllabusHeaderActions';
import { BranchInstructionsButton } from '@/components/BranchInstructionsButton';
import { mergeSubjectsWithDynamic, isOpenElectiveEntry } from '@/lib/customSubjects';
import { OPEN_ELECTIVE_III_SUBJECTS } from '@/data/courseStructure';
import { smartDownload, viewInBrowser } from '@/lib/downloadUtils';
import { RecommendationBadge } from '@/components/RecommendationBadge';
import { SortableNotesSection } from '@/components/SortableNotesSection';

const EighthSemesterCSENotes = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isOwner } = useAuth();
  const { toast } = useToast();
  const [selectedSubject, setSelectedSubject] = useSelectedSubjectParam();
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
    setSelectedSubjectForPlaylist(subjectId);
    setSelectedPlaylistType(type);
    setShowPlaylistModal(true);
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
  const filteredCommunityNotes = (communityNotes || []).filter((cn: any) => !isOpenElectiveEntry(cn));
  const filteredPlaceholders = (remoteCustomSubjects || []).filter((cp: any) => {
    const s = (cp.subject || '').toLowerCase();
    return !s.includes('open elective') && !s.includes('oe-iii') && !s.includes('oe-ii');
  });
  const subjects = mergeSubjectsWithDynamic(staticSubjects, filteredCommunityNotes, filteredPlaceholders, {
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
            <p className="opacity-60 text-sm">{subject.notes.length} file{subject.notes.length !== 1 ? 's' : ''} available · 8th Semester B.Tech</p>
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
            <SortableNotesSection
            scopeKey={`btech::CSE-8th Semester::${subject.id}`}
            notes={subject.notes}
            separatePyqs={!(subject.id === 'pyqs' || subject.name?.toLowerCase().includes('previous year') || subject.name?.toLowerCase().includes('pyq'))}
            gridClassName="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4"
            renderCard={(note: any, index: number) => (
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
          <button onClick={() => navigate('/btech-notes/fourth-year/semester-8')} className="inline-flex items-center gap-2 text-xs font-semibold tracking-widest uppercase opacity-50 hover:opacity-100 transition-opacity mb-3">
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
        <BranchSyllabusCard
          title={syllabus.title}
          subtitle="Official syllabus for 8th semester CSE"
          staticUrl={syllabus.url}
          uploadedSyllabi={syllabi}
          dbSemester="CSE-8th Semester"
          category="btech"
          year="4th"
          onRefresh={refreshNotes}
        />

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
                      <SubjectPlaylistSection
                        subjectId={subject.id}
                        playlists={getSubjectPlaylists(subject.id)}
                        isExpanded={expandedSubjects.includes(subject.id)}
                        onToggleExpand={toggleSubjectExpansion}
                        onOpenPlaylist={handlePlaylistClick}
                      />
                    )}
                  </div>

                  <div className="mt-4">
                    <button onClick={() => setSelectedSubject(subject.id)} className="w-full text-xs font-bold tracking-wider uppercase py-2.5 px-4 rounded-lg border border-foreground/20 group-hover:bg-foreground group-hover:text-background group-hover:border-foreground hover:bg-foreground hover:text-background transition-all duration-200 cursor-pointer">
                      {subject.id === 'pyqs' || subject.name?.toLowerCase().includes('previous year') || subject.name?.toLowerCase().includes('pyq') ? 'View PYQs' : 'View Notes'}
                    </button>
                  </div>
                </div>
              </motion.div>
            ))}

            {/* Special Highlighted Open Elective-III (OE-III) Card */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: subjects.length * 0.06, duration: 0.4 }}
            >
              <div className="group border-2 border-teal-500/45 hover:border-teal-500 bg-gradient-to-br from-teal-500/10 via-emerald-500/5 to-transparent dark:from-teal-900/25 dark:to-emerald-950/20 hover:bg-emerald-50/70 dark:hover:bg-emerald-950/40 rounded-xl p-5 transition-all duration-300 hover:shadow-lg h-full flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between gap-2 mb-4">
                    <span className="inline-flex items-center justify-center h-9 px-2.5 rounded-lg font-mono text-xs font-extrabold tracking-wider uppercase bg-teal-600/15 text-teal-700 dark:text-teal-300 border border-teal-500/30">
                      OE-III
                    </span>
                    <span className="text-[10px] font-bold tracking-wider uppercase text-white bg-teal-600 px-2.5 py-0.5 rounded-full">
                      {OPEN_ELECTIVE_III_SUBJECTS.length} Courses
                    </span>
                  </div>
                  <h3 className="font-bold text-foreground text-sm leading-snug mb-1.5">Open Elective-III</h3>
                  <p className="text-xs text-muted-foreground leading-relaxed mb-4">
                    Inter-departmental electives across 15 departments — OCS492, OME404, OMA402, OHS402 (BI), OHS404 (HRM) &amp; more.
                  </p>
                </div>
                <div className="mt-auto">
                  <button
                    onClick={() => navigate('/eighth-semester-open-electives?source=cse&sem=8')}
                    className="w-full text-xs font-bold tracking-wider uppercase py-2.5 px-4 rounded-lg bg-teal-600 hover:bg-teal-500 text-white transition-all duration-200 cursor-pointer flex items-center justify-center gap-1.5 shadow-xs"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>View Open Electives</span>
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
        onRefresh={refreshNotes}
      />
    </div>
  );
};

export default EighthSemesterCSENotes;
// Includes CSE, IT, and CSE-AIML notes integration

// AI/ML badge styled with dark purple badge theme

// Verified against 8th sem CSE syllabus
// Reviewed: academic catalog & interface consistency check (v2.0.174)
