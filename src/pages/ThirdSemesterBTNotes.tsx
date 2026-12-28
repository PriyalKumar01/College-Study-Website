import { deleteNoteCompletely } from '@/lib/noteDeletion';
import { useSelectedSubjectParam } from '@/hooks/useSelectedSubjectParam';
/** 3rd Semester Biotechnology course notes */
import { PdfCardBadge } from '@/components/PdfCardBadge';
// 3rd semester Biotechnology notes
import { useState } from 'react';
import { motion } from 'framer-motion';
import { useAuth } from '@/contexts/AuthContext';
import { useCommunityNotes } from '@/hooks/useCommunityNotes';
import { BranchSyllabusCard } from '@/components/BranchSyllabusCard';
import { SubjectSyllabusHeaderActions } from '@/components/SubjectSyllabusHeaderActions';
import { BranchInstructionsButton } from '@/components/BranchInstructionsButton';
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
import { PlaylistModal } from '@/components/PlaylistModal';
import { SubjectPlaylistSection } from '@/components/SubjectPlaylistSection';
import { smartDownload, viewInBrowser } from '@/lib/downloadUtils';
import { matchesSubject } from '@/utils/subjectMatcher';
import { RecommendationBadge } from '@/components/RecommendationBadge';
import { SortableNotesSection } from '@/components/SortableNotesSection';

const ThirdSemesterBTNotes = () => {
  const navigate = useNavigate();

  const { data: communityNotes, customSubjects: remoteCustomSubjects, deletedSubjects: remoteDeletedSubjects, syllabi, instructions, playlists: communityPlaylists, refetch: refreshNotes } = useCommunityNotes('btech', 'BT-3rd Semester');
  const { user, isOwner } = useAuth();
  const { toast } = useToast();

  const [showPlaylistModal, setShowPlaylistModal] = useState(false);
  const [selectedPlaylistType, setSelectedPlaylistType] = useState<'detailed' | 'oneshot' | 'workshop'>('detailed');
  const [selectedSubjectForPlaylist, setSelectedSubjectForPlaylist] = useState<string>('');
  const [expandedSubjects, setExpandedSubjects] = useState<string[]>([]);
  const [selectedSubject, setSelectedSubject] = useSelectedSubjectParam();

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

  const toggleSubjectExpansion = (subjectId: string) => {
    setExpandedSubjects(prev =>
      prev.includes(subjectId)
        ? prev.filter(id => id !== subjectId)
        : [...prev, subjectId]
    );
  };

  // Playlists for Biotech
  const subjectPlaylists = {
    biochemistry: { detailed: [], oneshot: [] },
    immunology: { detailed: [], oneshot: [] },
    ipr: { detailed: [], oneshot: [] },
    microBiology: { detailed: [], oneshot: [] },
    plantAnimal: { detailed: [], oneshot: [] },
    analyticalTechniques: { detailed: [], oneshot: [] }
  };

  const handlePlaylistClick = (subjectId: string, type: 'detailed' | 'oneshot') => {
    setSelectedSubjectForPlaylist(subjectId);
    setSelectedPlaylistType(type);
    setShowPlaylistModal(true);
  };

  const getSubjectPlaylists = (subjectId: string) => {
    const sub = subjects.find((s) => s.id === subjectId);
    if ((sub as any)?.playlists) return (sub as any).playlists;
    const playlistKey = subjectId as keyof typeof subjectPlaylists;
    return subjectPlaylists[playlistKey] || { detailed: [], oneshot: [] };
  };

  const staticSubjects = [
    {
      id: 'biochemistry',
      name: 'BioChemistry Notes',
      icon: '🧪',
      color: 'bg-emerald-500',
      notes: [
        { title: 'Pyrimidine Synthesis', url: 'https://drive.google.com/file/d/1pTJns7FgSGp7qxVu8T2rLknh-HZ85vWJ/view?usp=drivesdk' },
        { title: 'Purine & Pyrimidine Metabolism', url: 'https://drive.google.com/file/d/1OJf9h9G1TaGaRixcRVp-GlfJ3bEN3eTk/view?usp=drivesdk' },
        { title: 'Nucleic Acid Metabolism', url: 'https://drive.google.com/file/d/1a7ZWZ64UBKFg1p5mqkrgM03q9Es4AOgB/view?usp=drivesdk' },
        { title: 'Lipids- Properties, Structure & Classifications', url: 'https://drive.google.com/file/d/1aBwCyYpW8S6qm2wG14-3ZXeDEoKQWRAR/view?usp=drivesdk' },
        { title: 'Lipid Oxidation of Fatty Acid', url: 'https://drive.google.com/file/d/1U4b4as7ATO8c-XaUODewAt_CNKPJqIa0/view?usp=drivesdk' },
        { title: 'Lipid Disorder PDF', url: 'https://drive.google.com/file/d/1gI0lKKXatGxgExHMfD0tFhtvOu8fqm5L/view?usp=drivesdk' },
        { title: 'BOOK-Principles of BioChemistry (by_Lehninger_4th Edition)', url: 'https://drive.google.com/file/d/1EISLid_3Lsy7qnFlOs1uaUWuQ9uU252S/view?usp=drivesdk' },
        { title: 'Enzyme PDF', url: 'https://drive.google.com/file/d/1c4ZNlSxzT0XYgrEVLK7UtMzB-U4Im8tw/view?usp=drivesdk' },
        { title: 'Disorder Of Carbohydrate Metabolism', url: 'https://drive.google.com/file/d/1J4F1SWGUdJ7MIZnZSxZblJIKEbFvtM-d/view?usp=drivesdk' },
        { title: 'Disorder of Purine and Pyrimidine', url: 'https://drive.google.com/file/d/1LUJg1S4KoxMwqUj_gJlI0IfWCtO-P11n/view?usp=drivesdk' },
        { title: 'Amino Acid Disorder', url: 'https://drive.google.com/file/d/1lF5odTEK-gJfp4s8LXUAYq0KSBZKBRTH/view?usp=drivesdk' }
      ]
    },
    {
      id: 'immunology',
      name: 'Immunology & Immunotechnology',
      icon: '🛡️',
      color: 'bg-purple-500',
      notes: [
        { title: 'Hypersensitivity to a Substance', url: 'https://drive.google.com/file/d/1bBXaBG8i55OrKu1OU8gV_Os0td4DU47H/view?usp=drivesdk' },
        { title: 'Immunology PDF Notes', url: 'https://drive.google.com/file/d/1I5CI39rdPx7g5c6YwqLisQ0o2DWa0f79/view?usp=drivesdk' },
        { title: 'Immunology BOOK by-Kuby(5 edition)', url: 'https://drive.google.com/file/d/1qzAlv9xYoYyBOgMgIccmhK_b5wnfkNeH/view?usp=drivesdk' },
        { title: 'Innate Immunity PDF', url: 'https://drive.google.com/file/d/1_m5NlOX_wx5yYF8rxSHn12bf2C5COL1D/view?usp=drivesdk' }
      ]
    },
    {
      id: 'ipr',
      name: 'IPR, Ethics & Patenting in Biotechnology',
      icon: '📄',
      color: 'bg-green-500',
      notes: [
        { title: 'Unit-4 Bio-Safety (BEST)', url: 'https://drive.google.com/file/d/1r_GASU4kLBYxEOmUTBWJxpswvYUCAoAl/view?usp=drivesdk', recommended: true },
        { title: 'Unit-4 Bio Safety PDF', url: 'https://drive.google.com/file/d/1_CbZuuk4AC6-XxhaP4rO4gZD2O4sqigZ/view?usp=drivesdk' },
        { title: 'Bombs, Missiles, Rockets Patentability', url: 'https://drive.google.com/file/d/1-wZNO58wp_uxYYOKgLQekkHWIJ04fi7L/view?usp=drivesdk' },
        { title: 'IPR & Patent in Biotechnology', url: 'https://drive.google.com/file/d/1vJO-9aF4JKKt0H-8JJQXhByZz2Pp3HeO/view?usp=drivesdk' },
        { title: 'International Conventions & GATT', url: 'https://drive.google.com/file/d/1IblrgMSmoj_JS3zpKbYnGGGHsZsPIhgl/view?usp=drivesdk' },
        { title: 'IPR PDF', url: 'https://drive.google.com/file/d/1Jwi8aD6EC3APbE5wYqW_NgqMAKd-XNR1/view?usp=drivesdk' }
      ]
    },
    {
      id: 'microBiology',
      name: 'Micro Biology',
      icon: '🔬',
      color: 'bg-orange-500',
      notes: [
        { title: 'Indicator Micro-Organism & Environment MicroBiology', url: 'https://drive.google.com/file/d/1qvJxb3pyd2xdfi7t8hbROALSb4T8BUim/view?usp=drivesdk' },
        { title: 'Bacterial Isolation, Identification & Storage', url: 'https://drive.google.com/file/d/1KZ84vZaL-nEojZ4h-YXbGw-epfifz_bi/view?usp=drivesdk' },
        { title: 'MicroBiology PDF', url: 'https://drive.google.com/drive/folders/17Z8un86xg-4L-npNqap4AvXGhn8_K-Ka' },
        { title: 'Cont. Culture of Micro-Organism', url: 'https://drive.google.com/file/d/1XnLDMceHy2agIIuIUQIilDraJ3hOLgXR/view?usp=drivesdk' },
        { title: 'Control of Microbes', url: 'https://drive.google.com/file/d/1N6CWrOX0DlkZUpkr-Tg_LV01qEQRQu63/view?usp=drivesdk' },
        { title: 'Effect of factors on Growth', url: 'https://drive.google.com/file/d/18Id-MqneDHdEEfXyyuyqNSSTRlIDaAqk/view?usp=drivesdk' },
        { title: 'Growth Curve PDF', url: 'https://drive.google.com/file/d/1C4i81RqL5jN-Oe5aBc5Pmxy-SA_0Vefw/view?usp=drivesdk' },
        { title: 'Micro-Biology BOOK By-Lansing M.Prescott', url: 'https://drive.google.com/file/d/1ByTWe6o6LPOxuVDJ__Ini7PcHVE538Xx/view?usp=drivesdk' },
        { title: 'Maintenance & Preservation Of Microbes', url: 'https://drive.google.com/file/d/1OaLyAQo7r_DRDpw8JXF6Z6E75hoEYIHc/view?usp=drivesdk' },
        { title: 'Media , Type Culture Media PDF', url: 'https://drive.google.com/file/d/12Hxs3WkB_8Nt4Fk0KG52-LfCFOyu7k3v/view?usp=drivesdk' },
        { title: 'MicroBiology BOOK By-Michael J.Pelczar', url: 'https://drive.google.com/file/d/1vBKvXHb1Af6qomRObNjd-VthHXmNuogy/view?usp=drivesdk' },
        { title: 'Unit-2 Microbial Growth Kinetics PDF', url: 'https://drive.google.com/file/d/1WaBiPgZFn6rOj-dgHHJIEqMUp4RX1Mnx/view?usp=drivesdk' },
        { title: 'Unit-2 Numericals on Batch Reactor', url: 'https://drive.google.com/file/d/1GnE6ZkkqC4WGv2OTsIHAAIrwHg9v6jIT/view?usp=drivesdk' },
        { title: 'Procaryotic & Eukaryotic Microbes', url: 'https://drive.google.com/file/d/1G9JZkUliRjPIaj8I8QXBsZN8K5vFkOdq/view?usp=drivesdk' },
        { title: 'UNIT-2 Microbial Growth Kinetics(Batch,Fed batch,Chemostat microbial)', url: 'https://drive.google.com/file/d/1ftQHcySNxc0olXosmVTeGBcaHft-z3-k/view?usp=drivesdk' },
        { title: 'Viruses PDF', url: 'https://drive.google.com/file/d/15O74fVDx18rZfGSnKECvwVhThwqquhTW/view?usp=drivesdk' }
      ]
    },
    {
      id: 'plantAnimal',
      name: 'Plant & Animal Biotechnology',
      icon: '🌿',
      color: 'bg-indigo-500',
      notes: []
    },
    {
      id: 'analyticalTechniques',
      name: 'Analytical Techniques in Biotechnology',
      icon: '⚙️',
      color: 'bg-teal-500',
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

  const dynamicCustomSubjects = extractDynamicSubjects(communityNotes, staticSubjects, remoteCustomSubjects, { category: 'btech', semester: '3rd Semester', branch: 'BT' , deletedSubjects: remoteDeletedSubjects });
  const allSubjectsWithDynamic: any[] = [...staticSubjects.filter(s => !isSubjectDeleted(s.name, 'btech', '3rd Semester', 'BT', remoteDeletedSubjects)), ...dynamicCustomSubjects];

  const subjects = attachDynamicPlaylists(
    allSubjectsWithDynamic.map((sub) => {
      const playlistKey = sub.id as keyof typeof subjectPlaylists;
      const basePl = (sub as any).playlists || subjectPlaylists[playlistKey] || { detailed: [], oneshot: [] };
      return {
    ...sub,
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
      setExpandedSubjects(prev => prev.includes(matched.id) ? prev : [...prev, matched.id]);
    }
  });

  const syllabus = {
    title: '3rd Semester Syllabus',
    url: 'https://drive.google.com/file/d/1h6AmBh57MfadiOaT377p3xcm4in2hA6R/view?usp=drivesdk'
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
            <p className="text-xs opacity-50 uppercase tracking-widest">BioTechnology — 3rd Semester</p>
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
            scopeKey={`btech::BT-3rd Semester::${subject.id}`}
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
          <p className="text-xs font-bold tracking-[0.2em] uppercase opacity-50 mb-3">BioTechnology Notes</p>
          <h1 className="text-2xl sm:text-3xl font-serif leading-tight mb-1.5">
            3rd Semester<br />
            <span className="opacity-60">BioTechnology Notes</span>
          </h1>
          <p className="text-xs sm:text-sm opacity-60 mb-3">B.Tech. BioTechnology — Comprehensive study materials and resources</p>
          <div className="flex flex-wrap gap-2">
            <span className="text-xs font-semibold tracking-wider uppercase border border-background/30 px-3 py-1.5 rounded">BT Department</span>
            <span className="text-xs font-semibold tracking-wider uppercase border border-background/30 px-3 py-1.5 rounded">{staticSubjects.filter(s => s.id !== 'pyqs' && s.id !== 'assignments').length} Core Subjects</span>
            <span className="text-xs font-semibold tracking-wider uppercase border border-background/30 px-3 py-1.5 rounded">3rd Semester</span>
          </div>
            </div>
            <div className="shrink-0 md:pt-1">
              <BranchInstructionsButton
                branchLabel="BT 3rd Semester"
                dbSemester="BT-3rd Semester"
                category="btech"
                year="2nd"
                uploadedInstructions={instructions}
                onRefresh={refreshNotes}
                staticInstructions={(
                  <div className="p-4 sm:p-5 rounded-2xl border border-primary/20 bg-primary/5 dark:bg-primary/10 space-y-2">
                    <h3 className="text-base font-bold text-foreground mb-3">📚 BioTech 3rd Semester — Important Instructions</h3>
          <div className="space-y-2 text-sm text-muted-foreground">
            <p><strong className="text-foreground">✨ Hi BioTech Juniors!</strong> A few important things to keep in mind as you progress through 3rd semester — read carefully.</p>
            <p>• <strong className="text-foreground">Micro Biology:</strong> Learn the isolation, preservation, and classification methods. Growth kinetics and Chemostat models are highly analytical and important for exams.</p>
            <p>• <strong className="text-foreground">BioChemistry:</strong> Focus on metabolic pathways like Glycolysis, TCA cycle, lipid oxidation, and nucleic acid synthesis. Memorizing structural intermediates is essential.</p>
            <p>• <strong className="text-foreground">Maintain CGPA:</strong> Keep your CGPA above <strong className="text-foreground">7.5+</strong> to be safe for placement cutoffs and academic research profiles.</p>
            <p className="text-red-600 dark:text-red-400"><strong>⚠️ Important:</strong> Draw neat diagrams of biochemical cycles and biological pathways. Clearly label the enzymes, substrates, and regulatory control steps in exam answers.</p>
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
          subtitle="Official syllabus structure for BT 3rd Semester (HBTU Kanpur)"
          staticUrl={syllabus.url}
          uploadedSyllabi={syllabi}
          dbSemester="BT-3rd Semester"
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

export default ThirdSemesterBTNotes;
// Reviewed: academic catalog & interface consistency check (v2.0.243)
