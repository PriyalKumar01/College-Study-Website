import { useSelectedSubjectParam } from '@/hooks/useSelectedSubjectParam';
// 5th semester open electives notes
import { useState } from 'react';
import { motion } from 'framer-motion';
import { Download, ArrowLeft, FileText, Eye } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import Navbar from '@/components/Navbar';
import { SubjectShareButton } from '@/components/SubjectShareButton';
import { useSubjectAutoScroll } from '@/hooks/useSubjectAutoScroll';
import Footer from '@/components/Footer';
import { RecommendationBadge } from '@/components/RecommendationBadge';
import { PlaylistModal } from '@/components/PlaylistModal';
import { SubjectPlaylistSection } from '@/components/SubjectPlaylistSection';
import { BranchSyllabusCard } from '@/components/BranchSyllabusCard';
import { smartDownload, viewInBrowser } from '@/lib/downloadUtils';
import { useCommunityNotes } from '@/hooks/useCommunityNotes';
import { attachDynamicPlaylists, isPyqMaterial, sortNotesBeforePyqs } from '@/lib/customSubjects';
import { matchesSubject } from '@/utils/subjectMatcher';
import {
  OE_I_DB_SEMESTERS,
  OE_I_SHARED_NOTES,
  OE_I_SHARED_PLAYLISTS,
  OE_CARD_CLASS,
  OE_NOTE_CARD_CLASS,
  OpenElectiveCardAccent,
  OpenElectiveCodeBadge,
  OpenElectiveHero,
  OpenElectivePageShell,
  OpenElectivePortalTag,
  matchesOeCommunityNote,
} from '@/components/OpenElectiveTheme';

const FifthSemesterOpenElectives = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const source = searchParams.get('source');
  const [selectedSubject, setSelectedSubject] = useSelectedSubjectParam();
  const [showPlaylistModal, setShowPlaylistModal] = useState(false);
  const [selectedPlaylistType, setSelectedPlaylistType] = useState<'detailed' | 'oneshot'>('detailed');
  const [selectedSubjectForPlaylist, setSelectedSubjectForPlaylist] = useState<string>('');
  const [expandedSubjects, setExpandedSubjects] = useState<string[]>([]);
  const { data: communityNotes, syllabi, playlists: communityPlaylists, refetch: refreshNotes } = useCommunityNotes('btech', OE_I_DB_SEMESTERS);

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
      id: 'business-ethics',
      code: 'BE',
      discipline: 'Management & Governance',
      name: 'Business Ethics',
      fullName: 'Business Ethics (Open Elective)',
      playlists: OE_I_SHARED_PLAYLISTS['business-ethics'],
      notes: OE_I_SHARED_NOTES['business-ethics'],
    },
    {
      id: 'soft-skills',
      code: 'SS',
      discipline: 'Communication & Career',
      name: 'Soft Skills & PD',
      fullName: 'Soft Skills & Personality Development (Open Elective)',
      playlists: OE_I_SHARED_PLAYLISTS['soft-skills'],
      notes: OE_I_SHARED_NOTES['soft-skills'],
    },
    {
      id: 'critical-thinking',
      code: 'CT',
      discipline: 'Analytical Reasoning',
      name: 'Critical & Logical Thinking',
      fullName: 'Critical & Logical Thinking (Open Elective)',
      playlists: { detailed: [], oneshot: [] },
      notes: OE_I_SHARED_NOTES['critical-thinking'],
    },
    {
      id: 'solar-energy',
      code: 'SE',
      discipline: 'Renewable Systems',
      name: 'Solar Energy',
      fullName: 'Solar Energy (Open Elective)',
      playlists: { detailed: [], oneshot: [] },
      notes: [
        { title: 'Solar Energy Syllabus', url: 'https://drive.google.com/file/d/1BJe0qZi7wRoM8W10zhAeVkdsct2638cK/view?usp=drivesdk' },
        { title: 'Unit-2 FPC Notes', url: 'https://drive.google.com/file/d/19v7kKUZbLeCXdzL2GHEUMlEYTcmP--vs/view?usp=drivesdk' },
        { title: 'Unit-3 Solar air Heater Notes', url: 'https://drive.google.com/file/d/1UUMXTQntr4nQrjaY8l29CrJQhgasuTTh/view?usp=drivesdk' },
        { title: 'Unit-3 Solar Collector Notes', url: 'https://drive.google.com/file/d/1ACoU5BnJAqPzjyKM91WQXcR4z7GGZuzC/view?usp=drivesdk' },
        { title: 'Unit-4 Various Coeff. Calculations Notes', url: 'https://drive.google.com/file/d/1pmO3WOItulIDw348_RX1r5bMvfAkqe3A/view?usp=drivesdk' },
        { title: 'Unit-4 Solar Distillation Notes', url: 'https://drive.google.com/file/d/1CZ3OrOsEqJ_UPvbinc5Ge-Ppff0fjgr3/view?usp=drivesdk' },
        { title: 'Thermal Energy Storage Notes', url: 'https://drive.google.com/file/d/1XllAfIWX0cevnmjScouebOh4-ToXZ-rt/view?usp=drivesdk' },
        { title: 'Solar Angles PDF', url: 'https://drive.google.com/file/d/17x7ZXOsJwOLLyY06f5riCIvI57FWuG6C/view?usp=drivesdk' },
        { title: 'PV Economic Analysis Notes', url: 'https://drive.google.com/file/d/1JAYx_sZhppkXAfBctDStrIXnz9bnN7-i/view?usp=drivesdk' },
        { title: 'PN Junction Characteristics Notes', url: 'https://drive.google.com/file/d/1swQYtgNu0ZQ9huSkO_xchLNDprm7n6y_/view?usp=drivesdk' },
        { title: 'Central Receiver System Notes', url: 'https://drive.google.com/file/d/1ua4vQxqB0ZbkTB-bDTYelEMurSjmTmBI/view?usp=drivesdk' },
        { title: 'Comparision of analysis of collectors Notes', url: 'https://drive.google.com/file/d/1WIwb0YH1wwvG7g2xm3abQ9lYmgQDSiC-/view?usp=drivesdk' },
        { title: 'All Year - PYQS', url: 'https://drive.google.com/file/d/1QOAVF7JMHNMx98oWkrWkgnZSlGJoAq72/view?usp=drivesdk' },
      ],
    },
    {
      id: 'env-ecology',
      code: 'EE',
      discipline: 'Sustainability Studies',
      name: 'Environment & Ecology',
      fullName: 'Environment & Ecology (Open Elective)',
      playlists: { detailed: [], oneshot: [] },
      notes: [
        { title: 'Env. & Ecology Lecture Notes', url: 'https://drive.google.com/file/d/1taWO5of2LSvA1MTtIvI6AdSf3t-ZrVJ-/view?usp=drivesdk' },
        { title: 'Env. & Ecology Notes', url: 'https://drive.google.com/file/d/12LxbDeBxI4bUNx6lKqct5YCHzuQueCe4/view?usp=drivesdk' },
      ],
    },
    {
      id: 'discrete-maths',
      code: 'DM',
      discipline: 'Applied Mathematics',
      name: 'Discrete Maths',
      fullName: 'Discrete Mathematics (Open Elective)',
      playlists: { detailed: [], oneshot: [] },
      notes: [
        { title: 'Discrete Math Book', url: 'https://drive.google.com/file/d/1qrF_EAftAlDNmb-5AIfTcqxEK1YYqouW/view?usp=drivesdk' },
        { title: 'Discrete Math Handwritten Notes', url: 'https://drive.google.com/file/d/1s07BRK08It_XdHn3FgNnWpru_DCwYe8Z/view?usp=drivesdk' },
      ],
    },
    {
      id: 'non-conventional-energy',
      code: 'NE',
      discipline: 'Energy Resources',
      name: 'Non-Conventional Energy',
      fullName: 'Non-Conventional Energy Resources (Open Elective)',
      playlists: { detailed: [], oneshot: [] },
      notes: [],
    },
    {
      id: 'cybersecurity',
      code: 'CS',
      discipline: 'Information Security',
      name: 'Cybersecurity',
      fullName: 'Cybersecurity (Open Elective)',
      playlists: { detailed: [], oneshot: [] },
      notes: OE_I_SHARED_NOTES['cybersecurity'],
    },
  ];

  const subjects = attachDynamicPlaylists(
    staticSubjects.map(s => ({
      ...s,
      playlists: {
        detailed: (s.playlists?.detailed || []).filter(p => p.url && p.url !== '#'),
        oneshot: (s.playlists?.oneshot || []).filter(p => p.url && p.url !== '#'),
      },
    })),
    communityPlaylists
  );

  useSubjectAutoScroll(subjects, (matched) => {
    if (matched.id) {
      setExpandedSubjects(prev => prev.includes(matched.id) ? prev : [...prev, matched.id]);
    }
  });

  const handleDownload = (url: string, title: string) => smartDownload(url, title);

  if (selectedSubject) {
    const subject = subjects.find(s => s.id === selectedSubject);
    if (!subject) return null;

    const subjectSyllabi = (syllabi || []).filter(syl => {
      const sTitle = (syl.title || '').toLowerCase();
      const sDesc = (syl.description || '').toLowerCase();
      const name = subject.name.toLowerCase();
      return (
        sTitle.includes(name) ||
        sDesc.includes(name) ||
        matchesSubject(syl.subject, subject.name, subject.id)
      );
    });
    const staticSyllabusNote = (subject.notes || []).find(
      n => n.url && n.url !== '#' && (n.title || '').toLowerCase().includes('syllabus')
    );
    const primarySyllabusUrl = subjectSyllabi[0]?.file_url || staticSyllabusNote?.url;
    const primarySyllabusTitle = subjectSyllabi[0]?.title || `${subject.name} Syllabus`;

    return (
      <OpenElectivePageShell>
        <Navbar />
        <OpenElectiveHero>
          <button
            onClick={() => {
              setSelectedSubject(null);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="inline-flex items-center gap-2 text-xs font-semibold tracking-widest uppercase text-slate-300/80 hover:text-white transition-colors mb-4 cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Open Electives
          </button>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2.5 mb-2 flex-wrap">
                <OpenElectiveCodeBadge code={subject.code} tone="hero" />
                <OpenElectivePortalTag label="5th Sem · OE-I" />
                <span className="text-[11px] font-medium text-slate-300/80">{subject.discipline}</span>
              </div>
              <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-white">{subject.name}</h1>
            </div>

            {primarySyllabusUrl && (
              <button
                onClick={() => viewInBrowser(primarySyllabusUrl, primarySyllabusTitle)}
                className="shrink-0 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold uppercase tracking-wider shadow-sm transition-all cursor-pointer"
              >
                <FileText className="h-4 w-4" />
                <span>View Syllabus</span>
              </button>
            )}
          </div>
        </OpenElectiveHero>

        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-8 space-y-6 flex-1 w-full mb-12">
          <BranchSyllabusCard
            title={`${subject.name} Syllabus`}
            subtitle="Official OE-I syllabus"
            staticUrl={staticSyllabusNote?.url}
            uploadedSyllabi={subjectSyllabi}
            dbSemester="OE-I"
            category="btech"
            year="3rd"
            subjectName={subject.name}
            onRefresh={refreshNotes}
          />
          {(() => {
            const staticNotes = (subject.notes || []).filter(n => n.url && n.url !== '#');
            const matchingCommunity = (communityNotes || [])
              .filter((cn: any) => matchesOeCommunityNote(cn, subject, matchesSubject))
              .map((cn: any) => ({
                id: cn.id,
                title: cn.title,
                url: cn.file_url,
                isCommunity: true,
                fileName: cn.file_name,
                uploadedBy: cn.user_name || 'Community Member',
                materialType: cn.material_type,
              }));

            const allNotes = sortNotesBeforePyqs([...staticNotes, ...matchingCommunity]);

            if (allNotes.length === 0) {
              return (
                <div className="text-center py-16 border border-dashed border-emerald-500/30 rounded-2xl bg-white/80 dark:bg-slate-900/60 backdrop-blur-sm">
                  <FileText className="h-10 w-10 mx-auto mb-3 text-emerald-600/40" />
                  <p className="text-foreground font-semibold text-sm mb-1">No study materials uploaded yet for this subject.</p>
                  <p className="text-xs text-muted-foreground">Contributions from students and admins are welcome.</p>
                </div>
              );
            }

            return (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                {allNotes.map((note: any, index: number) => {
                  const isPyq = isPyqMaterial(note);
                  return (
                    <motion.div
                      key={note.id || `${note.title}-${index}`}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.04, duration: 0.28 }}
                    >
                      <div className={OE_NOTE_CARD_CLASS}>
                        <OpenElectiveCardAccent />
                        <div className="flex items-start justify-between gap-2 mb-3">
                          <div className="flex items-center gap-2 flex-wrap">
                            <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 group-hover:bg-emerald-600 group-hover:text-white group-hover:border-emerald-600 transition-colors shrink-0">
                              <FileText className="h-4 w-4" />
                            </div>
                            {note.materialType === 'assignments' ? (
                              <span className="text-[10px] font-bold tracking-wider uppercase px-2 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                                Assignment
                              </span>
                            ) : !isPyq ? (
                              <span className="text-[10px] font-bold tracking-wider uppercase px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-muted-foreground">
                                PDF
                              </span>
                            ) : null}
                            {note.isCommunity && (
                              <span className="text-[10px] font-bold uppercase bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 rounded border border-emerald-500/25">
                                Verified Upload
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 flex-wrap justify-end ml-auto shrink-0">
                            {isPyq && (
                              <span className="inline-flex items-center text-[10px] font-extrabold tracking-wider uppercase px-2 py-0.5 rounded-full bg-purple-500/15 text-purple-600 dark:text-purple-400 border border-purple-500/30 whitespace-nowrap">
                                PYQs
                              </span>
                            )}
                            <RecommendationBadge note={note} inline />
                          </div>
                        </div>
                        <h3 className="font-semibold text-foreground text-sm leading-snug flex-1 mb-2">{note.title}</h3>
                        {note.uploadedBy && (
                          <p className="text-[11px] text-muted-foreground mb-3">By {note.uploadedBy}</p>
                        )}
                        <div className="flex gap-2 mt-auto">
                          <button
                            onClick={() => viewInBrowser(note.url)}
                            className="flex-1 inline-flex items-center justify-center gap-1.5 text-xs font-bold tracking-wider uppercase py-2 px-3 rounded-lg bg-foreground text-background hover:opacity-85 transition-opacity cursor-pointer"
                            disabled={note.url === '#'}
                          >
                            <Eye className="h-3.5 w-3.5" /> View
                          </button>
                          <button
                            onClick={() => handleDownload(note.url, note.title)}
                            className="inline-flex items-center justify-center p-2 rounded-lg border border-foreground/20 hover:bg-emerald-100/70 dark:hover:bg-emerald-900/40 transition-colors cursor-pointer"
                            disabled={note.url === '#'}
                            title="Download PDF"
                          >
                            <Download className="h-3.5 w-3.5 text-foreground" />
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            );
          })()}
        </div>
        <Footer />
      </OpenElectivePageShell>
    );
  }

  return (
    <OpenElectivePageShell>
      <Navbar />

      <OpenElectiveHero>
        <button
          onClick={() => navigate(source === 'bsms' ? '/bsms/sem-5' : '/btech-notes/third-year/semester-5')}
          className="inline-flex items-center gap-2 text-xs font-semibold tracking-widest uppercase text-slate-300/80 hover:text-white transition-colors mb-4 cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> {source === 'bsms' ? 'Back to 5th Sem BS-MS' : 'Back to 5th Sem'}
        </button>
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-2">
            <OpenElectivePortalTag label="Common Open Elective Portal · Engineering Branches" />
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
              Open Elective-I (OE-I)
            </h1>
            <p className="text-xs sm:text-sm text-slate-300/80 max-w-2xl">
              Shared interdisciplinary electives for CSE, IT, CSE (AI & ML), ET, EE, ME & CE — 5th Semester.
            </p>
          </div>
          <span className="text-xs font-bold uppercase tracking-wider px-3.5 py-1.5 rounded-full bg-emerald-500/20 text-emerald-200 border border-emerald-400/35 self-start sm:self-auto whitespace-nowrap">
            5th Semester · {subjects.length} Subjects
          </span>
        </div>
      </OpenElectiveHero>

      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-8 space-y-6 flex-1 w-full mb-12">
        <div>
          <div className="flex items-center justify-between gap-3 mb-5">
            <p className="text-xs font-bold tracking-[0.16em] uppercase text-slate-600 dark:text-emerald-200/75">
              Available Electives
            </p>
            <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              Synced across all 5th &amp; 6th Sem OE-I branches
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {subjects.map((subject, index) => {
              const playlists = getSubjectPlaylists(subject.id);
              const commCount = (communityNotes || []).filter((cn: any) =>
                matchesOeCommunityNote(cn, subject, matchesSubject)
              ).length;
              const staticCount = subject.notes[0]?.url === '#' ? 0 : subject.notes.length;
              const totalFiles = staticCount + commCount;

              return (
                <motion.div
                  key={subject.id}
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.045, duration: 0.35 }}
                >
                  <div className={OE_CARD_CLASS}>
                    <OpenElectiveCardAccent />
                    <div className="flex items-start justify-between gap-2 mb-4">
                      <OpenElectiveCodeBadge code={subject.code} />
                      <div className="flex items-center gap-1.5">
                        <span className="text-[11px] font-bold text-white bg-emerald-600 px-2.5 py-0.5 rounded-full shadow-xs">
                          {totalFiles} files
                        </span>
                        <SubjectShareButton subjectName={subject.name} subjectId={subject.id} />
                      </div>
                    </div>

                    <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-emerald-700/80 dark:text-emerald-400/85 mb-1">
                      {subject.discipline}
                    </p>
                    <h3 className="font-bold text-foreground text-base leading-snug mb-2 flex-1 group-hover:text-emerald-900 dark:group-hover:text-emerald-100 transition-colors">
                      {subject.name}
                    </h3>

                    <SubjectPlaylistSection
                      subjectId={subject.id}
                      playlists={playlists}
                      isExpanded={expandedSubjects.includes(subject.id)}
                      onToggleExpand={toggleSubjectExpansion}
                      onOpenPlaylist={handlePlaylistClick}
                    />

                    <div className="mt-4 pt-3 border-t border-slate-200/80 dark:border-slate-800 group-hover:border-emerald-300/70 dark:group-hover:border-emerald-700/60 transition-colors">
                      <button
                        onClick={() => setSelectedSubject(subject.id)}
                        className="w-full text-xs font-bold tracking-wider uppercase py-2.5 px-4 rounded-xl border border-foreground/20 group-hover:bg-foreground group-hover:text-background group-hover:border-foreground hover:bg-foreground hover:text-background transition-all duration-200 cursor-pointer"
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
      <PlaylistModal
        isOpen={showPlaylistModal}
        onClose={() => setShowPlaylistModal(false)}
        playlists={getSubjectPlaylists(selectedSubjectForPlaylist)[selectedPlaylistType] || []}
        type={selectedPlaylistType}
        title={subjects.find(s => s.id === selectedSubjectForPlaylist)?.name || ''}
        onRefresh={refreshNotes}
      />
    </OpenElectivePageShell>
  );
};

export default FifthSemesterOpenElectives;
// Reviewed: academic catalog & interface consistency check (v2.0.185)
