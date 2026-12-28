import { deleteNoteCompletely } from '@/lib/noteDeletion';
import { useSelectedSubjectParam } from '@/hooks/useSelectedSubjectParam';
/** 3rd Semester Civil Engineering course notes */
import { PdfCardBadge } from '@/components/PdfCardBadge';
// Syllabus: civil engineering third semester curriculum
// 3rd semester Civil Engineering notes
import { useState } from 'react';
import { motion } from 'framer-motion';
import { useAuth } from '@/contexts/AuthContext';
import { useCommunityNotes } from '@/hooks/useCommunityNotes';
import { BranchSyllabusCard } from '@/components/BranchSyllabusCard';
import { SubjectSyllabusHeaderActions } from '@/components/SubjectSyllabusHeaderActions';
import { BranchInstructionsButton } from '@/components/BranchInstructionsButton';
import { PlaylistModal } from '@/components/PlaylistModal';
import { SubjectPlaylistSection } from '@/components/SubjectPlaylistSection';
import { attachDynamicPlaylists, extractDynamicSubjects, isSubjectDeleted, isOpenElectiveEntry } from '@/lib/customSubjects';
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
import { smartDownload, viewInBrowser } from '@/lib/downloadUtils';
import { matchesSubject } from '@/utils/subjectMatcher';
import { RecommendationBadge } from '@/components/RecommendationBadge';
import { SortableNotesSection } from '@/components/SortableNotesSection';

const ThirdSemesterCENotes = () => {
  const navigate = useNavigate();
  const { isOwner } = useAuth();
  const { toast } = useToast();

  const { data: communityNotes, customSubjects: remoteCustomSubjects, deletedSubjects: remoteDeletedSubjects, syllabi, instructions, playlists: communityPlaylists, refetch: refreshNotes } = useCommunityNotes('btech', 'CE-3rd Semester');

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
    const sub = subjects.find(s => s.id === subjectId);
    return (sub as any)?.playlists || { detailed: [], oneshot: [] };
  };
  const staticSubjects = [
    {
      id: 'math2',
      name: 'Engineering Mathematics-II',
      icon: '📐',
      color: 'bg-indigo-500',
      notes: [
        { title: 'Complete Notes (Unit 1 to 5)', url: 'https://drive.google.com/file/d/1EZQ7WMY4EoS9kewXgqRp-dbkLFcsVx-J/view?usp=drivesdk' },
        { title: 'Unit 1 C.F & PI Notes', url: 'https://drive.google.com/uc?export=download&id=1_OfjdkVBUxb6352LJcCSqv_nKrjz4uSU' },
        { title: 'Unit 2 Notes', url: 'https://drive.google.com/uc?export=download&id=1_OSlf-B7K9TFC1LgA6yZDUH2sQL-RTy0' },
        { title: 'Unit 3 Notes', url: 'https://drive.google.com/uc?export=download&id=1_PtU2rwcwDjGnrBwBpTtSeohDrbvxDBa' },
        { title: 'Mid Sem 2 Last Minute Revision', url: 'https://drive.google.com/uc?export=download&id=1oGU5M62XSyErVp3qP4CrEj1v0t5FQqej' },
        { title: 'Best Maths Chapter 1 & 2 Notes', url: 'https://drive.google.com/uc?export=download&id=1_JfBOvZp84amQj6Mo7-KtwrARm1kTHUr' },
        { title: 'Formula Sheet Unit 1', url: 'https://drive.google.com/uc?export=download&id=1T6PERNwiIdoA0Vm2EGyIVwp9TlrG7IrX' }
      ]
    },
    {
      id: 'som',
      name: 'Strength of Materials',
      icon: '💪',
      color: 'bg-green-500',
      notes: [
        { title: 'SOM Book-by RK Bansal', url: 'https://drive.google.com/uc?export=download&id=15ahuMSoS3b6XeNwK7WVxOQ93pk9ukMwx' },
        { title: 'SOM lab Ques.', url: 'https://drive.google.com/uc?export=download&id=15aa0NBdtwFBJUaaK1tMdMM8GTxsDvlcL' },
        { title: 'Unit-1, 2 & 3 Handwritten Notes', url: 'https://drive.google.com/uc?export=download&id=17blfHAcJBn3xuR72YyZEos8HpX4gah50' },
        { title: 'Unit-4 Notes', url: 'https://drive.google.com/uc?export=download&id=1oKnyxO-KzRUuu2qFl21zgxyulHTxFZ0S' },
        { title: 'Unit-5 Notes', url: 'https://drive.google.com/uc?export=download&id=1fJZ2clBRsX8t6hZoA_Sue85IueQzL25e' },
        { title: 'Unit-1 pdf Notes', url: 'https://drive.google.com/uc?export=download&id=19bTcoGiDiYm6rtoXGe8IJvhgbCTc48h5' }
      ]
    },
    {
      id: 'fm',
      name: 'Fluid Mechanics',
      icon: '💧',
      color: 'bg-emerald-500',
      notes: []
    },
    {
      id: 'surveying',
      name: 'Surveying',
      icon: '🗺️',
      color: 'bg-orange-500',
      notes: [
        { title: 'Surveying Book', url: 'https://drive.google.com/uc?export=download&id=1qtJeCVp96BCwBEL7VZFnw4ad4s5u5vHi' },
        { title: 'Ch-2 Horizontal Measurement Notes', url: 'https://drive.google.com/uc?export=download&id=1bV1bMacPNYa2zg2cwEsGgSm333f9NIsd' },
        { title: 'Ch-3 Compass Surveying', url: 'https://drive.google.com/uc?export=download&id=1dEQzPdFcZ0H83LHX3ZG_mS3H18fm2-Dk' },
        { title: 'Ch-4 Traversing Notes', url: 'https://drive.google.com/uc?export=download&id=12hNbwceSBlMebKC82Z1A9wMN-Mo0enM2' },
        { title: 'Module 4: Theodolite Surveying', url: 'https://drive.google.com/uc?export=download&id=13RKz1xnIfY2-gVg_4X-tdOM1Taa-jMyH' },
        { title: 'Surveying Lab Manual', url: 'https://drive.google.com/uc?export=download&id=12CaI5d370Xc9fgHwFh2u79DtCAzIuglE' },
        { title: 'Surveying Book-by SK.Duggal', url: 'https://drive.google.com/uc?export=download&id=1PikDBlGKeE3kmqDc8G-4mI_eB0f1t27y' },
        { title: 'Ch-1 Surveying', url: 'https://drive.google.com/uc?export=download&id=1bXv399k77ntNOUN--FfOZpT5icMv1trf' }
      ]
    },
    {
      id: 'geotechnical',
      name: 'Geotechnical Engineering',
      icon: '🪨',
      color: 'bg-yellow-600',
      notes: [
        { title: 'Unit-3 Consolidation of Soil', url: 'https://drive.google.com/uc?export=download&id=1-9mhmPtgVA02vg6g3W1eW87extGq3W92' },
        { title: 'Unit-3 Soil Compaction', url: 'https://drive.google.com/uc?export=download&id=1UpGmsD-noROZH64GTt6mrjQ_7cYDlD8l' },
        { title: 'Unit-4 Shear Stress of Soil', url: 'https://drive.google.com/uc?export=download&id=1luBPv3QT2WpifPJJ5tjJTGvNpyeiUYbE' },
        { title: 'Unit-4 Stress Distribution of Soil', url: 'https://drive.google.com/uc?export=download&id=1Zz6_7Jtjz55SLPQ0GqYxYzvxNZQO08BW' }
      ]
    },
    {
      id: 'bmc',
      name: 'Building Material & Construction',
      icon: '🧱',
      color: 'bg-amber-600',
      notes: [
        { title: 'Exp.16- Compressive Strength', url: 'https://drive.google.com/uc?export=download&id=1Ihajiuc7lfFm9VBNJrPDbrtlCgnBnp8j' },
        { title: 'Unit-1 Composition of Good Bricks', url: 'https://drive.google.com/uc?export=download&id=1rVw0nHZSp4mPoyzsbpJwY4mc9Xayyedb' },
        { title: 'Unit-1 Designing of Stone', url: 'https://drive.google.com/uc?export=download&id=1obFomPg8EBisPXULfw132MELLMLkL9vw' },
        { title: 'Unit-1 Lime', url: 'https://drive.google.com/uc?export=download&id=1l-0Fh4ic3wCqDXChReowInUe-dyJrcP7' },
        { title: 'Unit-1 Topic: Manufacturing of Bricks', url: 'https://drive.google.com/uc?export=download&id=1jXmdfXPYApDYN0CcA1F2RIJM5qs9Z-bL' },
        { title: 'Unit-1 Topic: Stone Notes', url: 'https://drive.google.com/uc?export=download&id=1K8ProTDLlwm2F0rBUP4xYjKGvNdvkw3E' },
        { title: 'Unit-2 Characteristics of Aggregate', url: 'https://drive.google.com/uc?export=download&id=1L_racpULP-TQVAnNTs5GRLkTeZXHeC2-' },
        { title: 'Unit-2 Mortar & Its Classification', url: 'https://drive.google.com/uc?export=download&id=1ZUYNMO5unrpBMwrK7DwKYvhZWS-yczAD' },
        { title: 'Unit-2 Topic Admixture/Additives', url: 'https://drive.google.com/uc?export=download&id=1bTjel4NQY5-V2tIf7RXHtYYnW75lw5kL' },
        { title: 'Unit-2 Topic Cement', url: 'https://drive.google.com/uc?export=download&id=17L-FOB_cSJUuVY9f9KR_5iw0wwChH56T' },
        { title: 'Unit-2 Topic Manufacturing of Cement', url: 'https://drive.google.com/uc?export=download&id=1p6r1z9yh1_XY3ecD_ZQux4D-WL9k1pe8' },
        { title: 'Unit-2 Topic Timber Notes', url: 'https://drive.google.com/uc?export=download&id=1PuttlH6uYi9CqlAtBZ4IuJ7ulcrQRk7z' },
        { title: 'Unit-2 Types of Cement', url: 'https://drive.google.com/uc?export=download&id=1fgln9WybK5lcRmpGRxAJ_sOLaVFvMCwY' },
        { title: 'Unit-2 Aggregate Notes', url: 'https://drive.google.com/uc?export=download&id=19X6xdj_W7dPP1zx_0HLPtPg01ut33-Yn' },
        { title: 'Unit-2 Testing of Cement', url: 'https://drive.google.com/uc?export=download&id=1ym2P7Ik8aEk0zyT0N6kyt5a03hn_C2Pm' }
      ]
    },
    {
      id: 'pyqs',
      name: 'Previous Year Questions',
      icon: '❓',
      color: 'bg-red-500',
      notes: [
        { title: 'Mid Sem-1 PYQS (2025-26)', url: 'https://drive.google.com/file/d/1AbcNUDNorVmQEvFSnSDDGmL9nW5dtYGm/view?usp=drivesdk' },
        { title: 'All PYQS (2024-25)', url: 'https://drive.google.com/file/d/1AbcNUDNorVmQEvFSnSDDGmL9nW5dtYGm/view?usp=drivesdk' },

      ]
    }
  ];

interface Note {
  id?: string;
  title: string;
  url: string;
  recommended?: boolean;
  isCommunity?: boolean;
  fileName?: string;
  uploadedBy?: string;
  userName?: string;
}

  const dynamicCustomSubjects = extractDynamicSubjects(communityNotes, staticSubjects, remoteCustomSubjects, { category: 'btech', semester: '3rd Semester', branch: 'CE' , deletedSubjects: remoteDeletedSubjects });
  const allSubjectsWithDynamic: any[] = [...staticSubjects.filter(s => !isSubjectDeleted(s.name, 'btech', '3rd Semester', 'CE', remoteDeletedSubjects)), ...dynamicCustomSubjects];

  const subjects = attachDynamicPlaylists(
    allSubjectsWithDynamic.map((sub) => ({
      ...sub,
      playlists: (sub as any).playlists || { detailed: [], oneshot: [] },
      notes: [
        ...sub.notes.map(n => ({ ...n, isCommunity: false } as Note)),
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
            return matchesSubject(cn.subject, sub.name, sub.id);
          })
          .map((cn) => ({
            id: cn.id,
            title: cn.title,
            url: cn.file_url,
            isCommunity: true,
            fileName: cn.file_name,
            uploadedBy: cn.uploaded_by,
            userName: cn.user_name
          } as Note))
      ]
    })),
    communityPlaylists
  );

  useSubjectAutoScroll(subjects, (matched) => {
    if (matched.id) {
      setSelectedSubject(matched.id);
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
    title: '3rd Semester Syllabus',
    url: 'https://drive.google.com/file/d/1yGXpaeW4G9unX-fdppgdJHCGgfuUvETn/view?usp=drivesdk'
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
            <p className="text-xs opacity-50 uppercase tracking-widest">Civil Engineering — 3rd Semester</p>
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
              title={`${subject.name} - Semester 3`}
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
            scopeKey={`btech::CE-3rd Semester::${subject.id}`}
            notes={subject.notes}
            separatePyqs={!(subject.id === 'pyqs' || subject.name?.toLowerCase().includes('previous year') || subject.name?.toLowerCase().includes('pyq'))}
            gridClassName="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5"
            renderCard={(note: any, index: number) => (
              <div className="group border border-border bg-card hover:border-foreground/30 rounded-xl p-4 transition-all duration-300 hover:shadow-md flex flex-col h-full relative">
                    <RecommendationBadge note={note} />
                    {note.isCommunity && isOwner && (
                      <button
                        className="absolute top-3 left-3 text-red-500 hover:text-red-700 bg-red-50 dark:bg-red-950/20 p-1.5 rounded-lg transition-colors z-10"
                        onClick={() => handleDeleteCommunityNote(note.id)}
                        title="Delete material"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                    <div className={`flex items-center gap-2 mb-3 flex-wrap pr-24 sm:pr-28 ${note.isCommunity && isOwner ? "pl-9" : ""}`}>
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
            onClick={() => navigate('/btech-notes/second-year/semester-3')}
            className="inline-flex items-center gap-2 text-xs font-semibold tracking-widest uppercase opacity-50 hover:opacity-100 transition-opacity mb-3"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Branches
          </button>
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
          <p className="text-xs font-bold tracking-[0.2em] uppercase opacity-50 mb-3">Civil Engineering Notes</p>
          <h1 className="text-2xl sm:text-3xl font-serif leading-tight mb-1.5">
            3rd Semester<br />
            <span className="opacity-60">Civil Engineering Notes</span>
          </h1>
          <p className="text-xs sm:text-sm opacity-60 mb-3">B.Tech. Civil Engineering — Comprehensive study materials and resources</p>
          <div className="flex flex-wrap gap-2">
            <span className="text-xs font-semibold tracking-wider uppercase border border-background/30 px-3 py-1.5 rounded">CE Department</span>
            <span className="text-xs font-semibold tracking-wider uppercase border border-background/30 px-3 py-1.5 rounded">{staticSubjects.filter(s => s.id !== 'pyqs' && s.id !== 'assignments').length} Core Subjects</span>
            <span className="text-xs font-semibold tracking-wider uppercase border border-background/30 px-3 py-1.5 rounded">3rd Semester</span>
          </div>
            </div>
            <div className="shrink-0 md:pt-1">
              <BranchInstructionsButton
                branchLabel="CE 3rd Semester"
                dbSemester="CE-3rd Semester"
                category="btech"
                year="2nd"
                uploadedInstructions={instructions}
                onRefresh={refreshNotes}
                staticInstructions={(
                  <div className="p-4 sm:p-5 rounded-2xl border border-primary/20 bg-primary/5 dark:bg-primary/10 space-y-2">
                    <h3 className="text-base font-bold text-foreground mb-3">📚 Civil Engg 3rd Semester — Important Instructions</h3>
          <div className="space-y-2 text-sm text-muted-foreground">
            <p><strong className="text-foreground">✨ Hi CE Juniors!</strong> Here are a few important points for your 3rd semester.</p>
            <p>• <strong className="text-foreground">Strength of Materials (SOM):</strong> Extremely important. Focus on internal stress distribution, shear force, and bending moments. Practice numerical problems regularly.</p>
            <p>• <strong className="text-foreground">Surveying:</strong> Understand calculations for traversing and leveling. Lab practicals are very helpful here.</p>
            <p>• <strong className="text-foreground">Maintain CGPA:</strong> Keep target of <strong className="text-foreground">7.5+ CGPA</strong>. Focus on understanding concepts well.</p>
            <p className="text-red-600 dark:text-red-400"><strong>⚠️ Important:</strong> Exams require neat sketches for structural elements and step-by-step mathematical reasoning. Make sure to present your answers clearly.</p>
            <p>✨ Best Wishes — <strong className="text-foreground">Priyal Kumar</strong></p>
          </div>
                  </div>
                )}
              />
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-6 flex-1 w-full mb-12">

        <BranchSyllabusCard
          title={syllabus.title}
          subtitle="Official syllabus structure for CE 3rd Semester (HBTU Kanpur)"
          staticUrl={syllabus.url}
          uploadedSyllabi={syllabi}
          dbSemester="CE-3rd Semester"
          category="btech"
          year="2nd"
          onRefresh={refreshNotes}
        />

        {/* Subjects Grid */}
        <div>
          <p className="text-xs font-bold tracking-[0.15em] uppercase text-muted-foreground mb-5">Study Resources</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {subjects.map((subject, index) => (
              <motion.div
                key={subject.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.06, duration: 0.4 }}
              >
                <div className="group border border-border bg-card hover:border-foreground/30 rounded-xl p-5 transition-all duration-300 hover:shadow-lg h-full flex flex-col" id={`subject-${subject.id}`} data-subject-id={subject.id} data-subject-name={subject.name}>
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
            ))}
          </div>
        </div>
      </div>
      <Footer />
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

export default ThirdSemesterCENotes;
// Reviewed: academic catalog & interface consistency check (v2.0.244)
