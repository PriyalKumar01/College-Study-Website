import { deleteNoteCompletely } from '@/lib/noteDeletion';
import { useSelectedSubjectParam } from '@/hooks/useSelectedSubjectParam';
/** BS-MS 6th Semester scientific curriculum notes */
// Syllabus: sixth semester science curriculum subject modules
// BS-MS 6th semester notes
import { useState } from 'react';
import { motion } from 'framer-motion';
import { useAuth } from '@/contexts/AuthContext';
import { useCommunityNotes } from '@/hooks/useCommunityNotes';
import { BranchSyllabusCard } from '@/components/BranchSyllabusCard';
import { SubjectSyllabusHeaderActions } from '@/components/SubjectSyllabusHeaderActions';
import { BranchInstructionsButton } from '@/components/BranchInstructionsButton';
import { attachDynamicPlaylists, extractDynamicSubjects } from '@/lib/customSubjects';
import { matchesSubject } from '@/utils/subjectMatcher';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Download, ArrowLeft, FileText, Play, ChevronDown, ChevronRight, Trash2, Eye } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import Navbar from '@/components/Navbar';
import { RecommendationBadge } from '@/components/RecommendationBadge';
import { PlaylistModal } from '@/components/PlaylistModal';
import { SubjectPlaylistSection } from '@/components/SubjectPlaylistSection';
import { smartDownload, viewInBrowser } from '@/lib/downloadUtils';
import { SortableNotesSection } from '@/components/SortableNotesSection';

const BSMSSem6Notes = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { isOwner } = useAuth();
  const { toast } = useToast();

  const handleWhatsAppShare = (subjectName: string) => {
    const shareUrl = `${window.location.origin}${location.pathname}?subject=${encodeURIComponent(subjectName)}`;
    const message = `Check out ${subjectName} notes for BS-MS 6th Semester on College Study Hub: ${shareUrl}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, '_blank');
  };

  const [selectedSubject, setSelectedSubject] = useSelectedSubjectParam();
  const [showPlaylistModal, setShowPlaylistModal] = useState(false);
  const [selectedPlaylistType, setSelectedPlaylistType] = useState<'detailed' | 'oneshot' | 'workshop'>('detailed');
  const [selectedSubjectForPlaylist, setSelectedSubjectForPlaylist] = useState<string>('');
  const [expandedSubjects, setExpandedSubjects] = useState<string[]>([]);

  const subjectPlaylists: Record<string, { detailed: any[]; oneshot: any[] }> = {
    ma: { detailed: [], oneshot: [] },
    foc: { detailed: [], oneshot: [] },
    fa: { detailed: [], oneshot: [] },
    Pelective: { detailed: [], oneshot: [] },
    Oelective: { detailed: [], oneshot: [] },
    bda: { detailed: [], oneshot: [] },
    dl: { detailed: [], oneshot: [] },

  };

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
    if ((sub as any)?.playlists) return (sub as any).playlists;
    const playlistKey = subjectId as keyof typeof subjectPlaylists;
    return subjectPlaylists[playlistKey] || { detailed: [], oneshot: [] };
  };

  const staticSubjects = [
    {
      id: 'dl',
      name: 'Deep Learning',
      icon: '🌌',
      color: 'bg-violet-500',
      notes: []
    },
    {
      id: 'foc',
      name: 'Fundamental of Computing',
      icon: '📚',
      color: 'bg-teal-500',
      notes: []
    },
    {
      id: 'fa',
      name: 'Functional Analysis',
      icon: '☢️',
      color: 'bg-red-600',
      notes: []
    },
    {
      id: 'bda',
      name: 'Big Data Analytics',
      icon: '🔭',
      color: 'bg-cyan-500',
      notes: []
    },
    {
      id: 'Oelective',
      name: 'Program Elective (POC)',
      icon: '📚',
      color: 'bg-teal-500',
      notes: []
    },
    {
      id: 'Pelective',
      name: 'Open Elective (OEC)',
      icon: '📚',
      color: 'bg-teal-500',
      notes: []
    },
    {
      id: 'ma',
      name: 'Multivariate Analysis',
      icon: '📝',
      color: 'bg-orange-500',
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

  const { data: communityNotes, customSubjects: remoteCustomSubjects, deletedSubjects: remoteDeletedSubjects, syllabi, instructions, playlists: communityPlaylists, refetch: refreshNotes } = useCommunityNotes('btech', ['BSMS-6th Semester', '6th Semester']);
  const dynamicCustomSubjects = extractDynamicSubjects(communityNotes, staticSubjects, remoteCustomSubjects, { category: 'bsms', semester: '6th Semester' , deletedSubjects: remoteDeletedSubjects });
  const allSubjectsWithDynamic: any[] = [...staticSubjects, ...dynamicCustomSubjects];

  const subjects = attachDynamicPlaylists(
    allSubjectsWithDynamic.map((sub) => {
      const playlistKey = sub.id as keyof typeof subjectPlaylists;
      const basePl = (sub as any).playlists || subjectPlaylists[playlistKey] || { detailed: [], oneshot: [] };
      return {
    ...sub,
    notes: [
      ...sub.notes,
      ...(communityNotes || [])
        .filter((cn) => {
          if (matchesSubject(cn.subject, sub.name, sub.id)) return true;
          if (sub.id === 'pyqs' && (cn.material_type === 'pyqs' || (cn.subject && cn.subject.toLowerCase().includes('pyq')))) return true;
          if (sub.id === 'assignments' && (cn.material_type === 'assignments' || (cn.subject && cn.subject.toLowerCase().includes('assignment')))) return true;
          return false;
        })
        .map((cn) => ({
          id: cn.id, title: cn.title, url: cn.file_url, isCommunity: true,
          fileName: cn.file_name, uploadedBy: cn.uploaded_by, userName: cn.user_name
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

  const syllabus = { title: 'BS-MS 6th Sem Syllabus', url: 'https://hbtu.ac.in/wp-content/uploads/2024/11/BS-MS-Course-Structure.pdf' };
  const handleDownload = (url: string, title: string) => smartDownload(url, title);

  if (selectedSubject) {
    const subject = subjects.find(s => s.id === selectedSubject);
    if (!subject) return null;
    return (
      <div className="min-h-screen bg-gradient-hero">
        <Navbar />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="mb-8">
            <Button onClick={() => setSelectedSubject(null)} variant="outline" className="mb-4">
              <ArrowLeft className="h-4 w-4 mr-2" /> Back to Subjects
            </Button>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="min-w-0">
                <h1 className="text-3xl md:text-4xl font-bold text-foreground mb-2">{subject.name} 📚</h1>
                <p className="text-muted-foreground text-lg">All notes for {subject.name} - BS-MS 6th Semester</p>
              </div>
              <SubjectSyllabusHeaderActions
                subject={subject}
                syllabi={syllabi}
                category="bsms"
                isOwner={isOwner}
                onRefresh={refreshNotes}
                tone="adaptive"
              />
            </div>
          </motion.div>
          <SortableNotesSection
            scopeKey={`btech::BSMSSem6Notes::${subject.id}`}
            notes={subject.notes}
            separatePyqs={!(subject.id === 'pyqs' || subject.name?.toLowerCase().includes('previous year') || subject.name?.toLowerCase().includes('pyq'))}
            gridClassName="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6"
            renderCard={(note: any, index: number) => (
              <Card className="relative feature-card h-full border-2 border-transparent hover:border-primary/20 shadow-lg hover:shadow-xl transition-all duration-300">
                  <RecommendationBadge note={note} isOwner={isOwner} />
                  <CardHeader className="pr-20">
                    <div className="flex items-center gap-3 mb-2">
                      <div className={`w-10 h-10 ${subject.color} rounded-full flex items-center justify-center text-white text-lg`}><FileText className="h-5 w-5" /></div>
                      <Badge variant="secondary">PDF</Badge>
                    </div>
                    <CardTitle className="text-lg leading-tight">{note.title}</CardTitle>
                    <CardDescription>{subject.name} study material</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="flex gap-2">
                      <Button onClick={() => viewInBrowser(note.url)} className="flex-1 btn-hero text-xs" disabled={(note as any).url === '#'}>
                        <Eye className="h-4 w-4 mr-1.5" />{(note as any).url === '#' ? 'Coming Soon' : 'View'}
                      </Button>
                      <Button variant="outline" size="icon" onClick={() => handleDownload(note.url, note.title)} disabled={(note as any).url === '#'} title="Download PDF">
                        <Download className="h-4 w-4" />
                      </Button>
                      {(note as any).isCommunity && isOwner && (
                        <Button variant="destructive" size="icon" onClick={() => handleDeleteCommunityNote((note as any).id)} title="Delete"><Trash2 className="h-4 w-4" /></Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
            )}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-hero">
      <Navbar />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="mb-8">
          <Button onClick={() => navigate('/bsms-notes/third-year')} variant="outline" className="mb-4">
            <ArrowLeft className="h-4 w-4 mr-2" /> Back to 3rd Year
          </Button>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <h1 className="text-3xl md:text-4xl font-bold text-foreground mb-2">BS-MS 6th Semester Notes 🌌</h1>
            <BranchInstructionsButton
                branchLabel="BS-MS 6th Semester"
                dbSemester="BSMS-6th Semester"
                category="bsms"
                year="3rd"
                uploadedInstructions={instructions}
                onRefresh={refreshNotes}
              />
          </div>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1, duration: 0.5 }}
          className="mb-8 p-6 bg-gradient-to-r from-violet-50 to-purple-50 dark:from-violet-900/20 dark:to-purple-900/20 rounded-lg border-2 border-violet-200 dark:border-violet-800">
          <div className="flex items-start gap-3">
            <div className="flex-shrink-0 w-8 h-8 bg-violet-500 rounded-full flex items-center justify-center">
              <span className="text-white text-sm font-bold">!</span>
            </div>
            <div>
              <h3 className="text-lg font-semibold text-violet-800 dark:text-violet-200 mb-2">📚 BS-MS 6th Semester Info</h3>
              <div className="space-y-2 text-sm text-violet-700 dark:text-violet-300">
                <p><strong>✨ For BS-MS students:</strong> 6th Semester introduces specialization topics and research electives.</p>
                <p>• <strong>Condensed Matter Physics:</strong> Crystal structure, band theory, semiconductors, and superconductivity.</p>
                <p>• <strong>Nuclear & Particle Physics:</strong> Nuclear models, radioactivity, particle accelerators, and the Standard Model.</p>
                <p>• <strong>Optics & Photonics:</strong> Wave optics, laser physics, fiber optics, and optical instruments.</p>
              </div>
            </div>
          </div>
        </motion.div>

        <BranchSyllabusCard
          title={syllabus.title}
          subtitle="Official syllabus structure for BS-MS 6th Semester (HBTU Kanpur)"
          staticUrl={syllabus.url}
          uploadedSyllabi={syllabi}
          dbSemester="BSMS-6th Semester"
          category="bsms"
          year="3rd"
          onRefresh={refreshNotes}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {subjects.map((subject, index) => (
            <motion.div key={subject.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: (index + 1) * 0.1, duration: 0.5 }} whileHover={{ scale: 1.02 }}>
              <Card className="group feature-card h-full transition-all duration-300 border-2 border-transparent hover:border-primary/20 shadow-lg hover:shadow-xl">
                <CardHeader>
                  <div className={`w-16 h-16 ${subject.color} rounded-full flex items-center justify-center text-white text-2xl mb-4 mx-auto shadow-lg`}>{subject.icon}</div>
                  <CardTitle className="text-lg text-center">{subject.name}</CardTitle>
                  <CardDescription className="text-center">{subject.notes.length} notes available</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-col gap-3">
                    {subject.id !== 'pyqs' && subject.id !== 'assignments' && (
                      <SubjectPlaylistSection
                        subjectId={subject.id}
                        playlists={getSubjectPlaylists(subject.id)}
                        isExpanded={expandedSubjects.includes(subject.id)}
                        onToggleExpand={toggleSubjectExpansion}
                        onOpenPlaylist={handlePlaylistClick}
                      />
                    )}
                    <div className="flex items-center justify-between">
                      <Badge variant="secondary">{subject.notes.length} Files</Badge>
                      <Button variant="outline" size="sm" className="cursor-pointer transition-all duration-200 group-hover:bg-foreground group-hover:text-background group-hover:border-foreground" onClick={() => setSelectedSubject(subject.id)}>{subject.id === 'pyqs' || subject.name?.toLowerCase().includes('previous year') || subject.name?.toLowerCase().includes('pyq') ? 'View PYQs' : 'View Notes'}</Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>

        {showPlaylistModal && (
          <PlaylistModal
            isOpen={showPlaylistModal}
            onClose={() => setShowPlaylistModal(false)}
            title={subjects.find(s => s.id === selectedSubjectForPlaylist)?.name || ''}
            playlists={selectedSubjectForPlaylist ? getSubjectPlaylists(selectedSubjectForPlaylist)[selectedPlaylistType] : []}
            type={selectedPlaylistType}
            onRefresh={refreshNotes}
          />
        )}
      </div>
    </div>
  );
};

export default BSMSSem6Notes;
// Reviewed: academic catalog & interface consistency check (v2.0.162)
