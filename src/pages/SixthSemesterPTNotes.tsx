import { deleteNoteCompletely } from '@/lib/noteDeletion';
import { useSelectedSubjectParam } from '@/hooks/useSelectedSubjectParam';
// 6th semester Paint Technology notes
import { useState } from 'react';
import { motion } from 'framer-motion';
import { useAuth } from '@/contexts/AuthContext';
import { useCommunityNotes } from '@/hooks/useCommunityNotes';
import { BranchSyllabusCard } from '@/components/BranchSyllabusCard';
import { SubjectSyllabusHeaderActions } from '@/components/SubjectSyllabusHeaderActions';
import { BranchInstructionsButton } from '@/components/BranchInstructionsButton';
import { attachDynamicPlaylists, extractDynamicSubjects, isSubjectDeleted, isOpenElectiveEntry } from '@/lib/customSubjects';
import { matchesSubject } from '@/utils/subjectMatcher';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Download, ArrowLeft, ExternalLink, Share2, Trash2, BookOpen, FileText, Eye } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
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
import { SortableNotesSection } from '@/components/SortableNotesSection';

const SixthSemesterPTNotes = () => {
  const navigate = useNavigate();
  const location = useLocation();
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
  const handleWhatsAppShare = (subjectName: string, subjectId: string) => {
    const shareUrl = `${window.location.origin}${location.pathname}?subject=${encodeURIComponent(subjectId)}`;
    const message = `Check out ${subjectName} notes for 6th Semester B.Tech on College Study Hub: ${shareUrl}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, '_blank');
  };

  const staticSubjects = [
    { id: 'ipc', name: 'Instrumentation & Process Control', icon: '🎛️', color: 'bg-emerald-500', notes: [] },
    { id: 'surfacePrep', name: 'Technology of Surface Preparation, Treatments and Coating Applications', icon: '✨', color: 'bg-purple-500', notes: [] },
    { id: 'characterization', name: 'Characterization, Analysis and Evaluation of Coatings', icon: '🔬', color: 'bg-indigo-500', notes: [] },
    { id: 'inks', name: 'Technology of Printing Inks and Coatings', icon: '🖨️', color: 'bg-teal-500', notes: [] },
    { id: 'coatingsLab', name: 'Characterization, Analysis and Evaluation of Coatings Lab', icon: '🥼', color: 'bg-emerald-500', notes: [] },
    { id: 'basicPaint', name: 'Basic Paint Technology', icon: '🎨', color: 'bg-amber-500', notes: [] },
    { id: 'openElective', name: 'Open Elective-I (OE-I)', icon: '📚', color: 'bg-gradient-to-br from-purple-500 to-pink-500', isSpecial: true, notes: [] },
    { id: 'pyqs', name: 'ALL MID & ESE PYQs', icon: '❓', color: 'bg-red-500', notes: [] },
  ];

  const { data: communityNotes, customSubjects: remoteCustomSubjects, deletedSubjects: remoteDeletedSubjects, syllabi, instructions, playlists: communityPlaylists, refetch: refreshNotes } = useCommunityNotes('btech', 'PT-6th Semester');
  const dynamicCustomSubjects = extractDynamicSubjects(communityNotes, staticSubjects, remoteCustomSubjects, { category: 'btech', semester: '6th Semester', branch: 'PT' , deletedSubjects: remoteDeletedSubjects });
  const allSubjectsWithDynamic: any[] = [...staticSubjects.filter(s => !isSubjectDeleted(s.name, 'btech', '6th Semester', 'PT', remoteDeletedSubjects)), ...dynamicCustomSubjects];

  const subjects: any[] = attachDynamicPlaylists(
    allSubjectsWithDynamic.map((sub) => {
      const basePl = (sub as any).playlists || { detailed: [], oneshot: [] };
      return {
    ...sub,
    notes: [
      ...sub.notes,
      ...(communityNotes || [])
        .filter((cn) => {
          if ((sub as any).isSpecial) return false;
          if (sub.id === 'pyqs' || sub.name.toLowerCase().includes('pyq') || sub.name.toLowerCase().includes('previous year')) {
            if (isOpenElectiveEntry(cn)) return false;
            return cn.material_type === 'pyqs' || matchesSubject(cn.subject, sub.name, sub.id);
          }
          if (sub.id === 'assignments' || sub.name.toLowerCase().includes('assignment')) {
            return cn.material_type === 'assignments' || matchesSubject(cn.subject, sub.name, sub.id);
          }
          return cn.subject === sub.name || cn.subject === sub.id || matchesSubject(cn.subject, sub.name, sub.id);
        })
        .map((cn) => ({ id: cn.id, title: cn.title, url: cn.file_url, isCommunity: true, fileName: cn.file_name, uploadedBy: cn.uploaded_by, userName: cn.user_name })),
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
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="bg-foreground dark:bg-card text-background dark:text-foreground py-8 px-4">
          <div className="max-w-7xl mx-auto">
            <button onClick={() => setSelectedSubject(null)} className="flex items-center gap-2 text-sm mb-4 opacity-70 hover:opacity-100 transition-opacity">
              <ArrowLeft className="h-4 w-4" /> Back to Subjects
            </button>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="flex items-center gap-3 mb-2">
              <span className="text-3xl">{subject.icon}</span>
              <h1 className="text-2xl md:text-3xl font-bold">{subject.name}</h1>
            </div>
            <p className="opacity-70 text-sm">{subject.notes.length} file{subject.notes.length !== 1 ? 's' : ''} available · 6th Semester B.Tech</p>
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
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {subject.id === 'pyqs' || subject.name.toLowerCase().includes('previous year') || subject.name.toLowerCase().includes('pyq') ? (
            <SessionPyqAccordion
              notes={subject.notes}
              title={`${subject.name} - Semester 6`}
              onDelete={handleDeleteCommunityNote}
              isOwner={isOwner}
            />
          ) : subject.notes.length === 0 ? (
            <div className="text-center py-16 text-muted-foreground">
              <BookOpen className="h-12 w-12 mx-auto mb-4 opacity-30" />
              <p className="text-lg font-medium">No notes yet</p>
              <p className="text-sm">Notes for this subject will be added soon.</p>
            </div>
          ) : (
            <SortableNotesSection
            scopeKey={`btech::PT-6th Semester::${subject.id}`}
            notes={subject.notes}
            separatePyqs={!(subject.id === 'pyqs' || subject.name?.toLowerCase().includes('previous year') || subject.name?.toLowerCase().includes('pyq'))}
            gridClassName="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4"
            renderCard={(note: any, index: number) => (
              <div className="group relative flex flex-col h-full rounded-xl border border-border bg-card hover:border-primary/40 hover:shadow-md transition-all duration-200 p-4 gap-3">
                    <RecommendationBadge note={note} isOwner={isOwner} />
                    <div className="flex items-center gap-2 flex-wrap pr-20">
                      <span className="text-[10px] font-semibold tracking-wider uppercase bg-primary/10 text-primary px-2 py-0.5 rounded">PDF</span>
                      {(note as any).isCommunity && <span className="text-[10px] font-semibold tracking-wider uppercase bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 px-2 py-0.5 rounded border border-blue-200 dark:border-emerald-900/50">Community</span>}
                    </div>
                    <p className="text-sm font-medium leading-snug flex-1">{note.title}</p>
                    <div className="flex gap-2 mt-1">
                      <Button onClick={() => viewInBrowser(note.url)} className="flex-1 h-8 text-xs bg-foreground text-background hover:opacity-85 cursor-pointer" disabled={(note as any).url === '#'}>
                        <Eye className="h-3.5 w-3.5 mr-1.5" />{(note as any).url === '#' ? 'Coming Soon' : 'View'}
                      </Button>
                      <Button variant="outline" size="icon" className="h-8 w-8 border border-border hover:bg-muted cursor-pointer" onClick={() => handleDownload(note.url, note.title)} disabled={(note as any).url === '#'} title="Download PDF">
                        <Download className="h-3.5 w-3.5" />
                      </Button>
                      {(note as any).isCommunity && isOwner && (
                        <Button variant="destructive" size="icon" className="h-8 w-8" onClick={() => handleDeleteCommunityNote((note as any).id, (note as any).fileName)}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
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
      <div className="bg-foreground dark:bg-card text-background dark:text-foreground py-10 px-4">
        <div className="max-w-7xl mx-auto">
          <button onClick={() => navigate('/btech-notes/third-year/semester-6')} className="flex items-center gap-2 text-sm mb-4 opacity-70 hover:opacity-100 transition-opacity">
            <ArrowLeft className="h-4 w-4" /> Back to Branches
          </button>
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
          <h1 className="text-3xl md:text-4xl font-bold mb-1">6th Semester PT Notes 🧶</h1>
          <p className="opacity-70 text-sm">Polymer Technology · 6th Semester B.Tech</p>
            </div>
            <div className="shrink-0 md:pt-1">
              <BranchInstructionsButton
                branchLabel="PT 6th Semester"
                dbSemester="PT-6th Semester"
                category="btech"
                year="3rd"
                uploadedInstructions={instructions}
                onRefresh={refreshNotes}
              />
            </div>
          </div>
        </div>
      </div>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        <BranchSyllabusCard
          title={"PT 6th Semester Syllabus"}
          subtitle="Official syllabus structure for PT 6th Semester (HBTU Kanpur)"
          uploadedSyllabi={syllabi}
          dbSemester="PT-6th Semester"
          category="btech"
          year="3rd"
          onRefresh={refreshNotes}
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {subjects.map((subject, index) => (
            <motion.div key={subject.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.05, duration: 0.3 }}>
              <div className={`group flex flex-col h-full rounded-xl border transition-all duration-200 overflow-hidden ${(subject as any).isSpecial ? 'border-2 border-primary/35 bg-gradient-to-br from-primary/5 to-purple-500/5 hover:border-primary hover:shadow-lg' : 'border-border bg-card hover:border-primary/40 hover:shadow-lg'}`}>
                <div className="p-5 flex items-center gap-4">
                  <div className={`w-12 h-12 ${subject.color} rounded-xl flex items-center justify-center text-white text-2xl shadow-md flex-shrink-0`}>{subject.icon}</div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-sm leading-tight truncate">{subject.name}</h3>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {(subject as any).isSpecial ? '7 subjects' : `${subject.notes.length} file${subject.notes.length !== 1 ? 's' : ''}`}
                    </p>
                  </div>
                  {!(subject as any).isSpecial && (
                    <SubjectShareButton subjectName={subject.name} subjectId={subject.id} />
                  )}
                </div>
                <div className="px-5 pb-5 flex flex-col gap-3 flex-1">

                  {!(subject as any).isSpecial && subject.id !== 'pyqs' && subject.id !== 'assignments' && (

                    <SubjectPlaylistSection

                      subjectId={subject.id}

                      playlists={getSubjectPlaylists(subject.id)}

                      isExpanded={expandedSubjects.includes(subject.id)}

                      onToggleExpand={toggleSubjectExpansion}

                      onOpenPlaylist={handlePlaylistClick}

                    />

                  )}

                  <Button

                    variant={(subject as any).isSpecial ? 'default' : 'outline'}

                    size="sm"

                    className={`w-full text-xs h-8 mt-auto cursor-pointer transition-all duration-200 ${(subject as any).isSpecial ? 'group-hover:brightness-110' : 'group-hover:bg-foreground group-hover:text-background group-hover:border-foreground'}`}

                    onClick={() => {

                      if ((subject as any).isSpecial) {

                        navigate('/sixth-semester-open-electives?source=pt');

                      } else {

                        setSelectedSubject(subject.id);

                      }

                    }}

                  >

                    <FileText className="h-3.5 w-3.5 mr-1.5" />

                    {(subject as any).isSpecial ? 'View Open Electives' : 'View Notes'}

                  </Button>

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
        title={subjects.find((s: any) => s.id === selectedSubjectForPlaylist)?.name || ''}
        playlists={selectedSubjectForPlaylist ? getSubjectPlaylists(selectedSubjectForPlaylist)[selectedPlaylistType] : []}
        type={selectedPlaylistType}
        onRefresh={refreshNotes}
      />
    </div>
  );
};

export default SixthSemesterPTNotes;

// Paint Technology 6th Semester Note Section

// Verified against 6th sem PT syllabus
// Reviewed: academic catalog & interface consistency check (v2.0.240)
