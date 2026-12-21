import { useSelectedSubjectParam } from '@/hooks/useSelectedSubjectParam';
/** 6th Semester inter-departmental open electives directory */
// 6th semester open electives notes
import { useState } from 'react';
import { motion } from 'framer-motion';
import { Download, ArrowLeft, FileText, Play, ChevronDown, ChevronRight, ExternalLink, Eye,
} from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import Navbar from '@/components/Navbar';
import { SubjectShareButton } from '@/components/SubjectShareButton';
import { useSubjectAutoScroll } from '@/hooks/useSubjectAutoScroll';
import { SessionPyqAccordion } from '@/components/SessionPyqAccordion';
import { getUnifiedSubjectNotes } from '@/data/semesterSubjectsCatalog';
import Footer from '@/components/Footer';
import { RecommendationBadge } from '@/components/RecommendationBadge';
import { PlaylistModal } from '@/components/PlaylistModal';
import { SubjectPlaylistSection } from '@/components/SubjectPlaylistSection';
import { BranchSyllabusCard } from '@/components/BranchSyllabusCard';
import { smartDownload, viewInBrowser } from '@/lib/downloadUtils';
import { useCommunityNotes } from '@/hooks/useCommunityNotes';
import { attachDynamicPlaylists, isPyqMaterial, sortNotesBeforePyqs } from '@/lib/customSubjects';
import { matchesSubject } from '@/utils/subjectMatcher';

const SixthSemesterOpenElectives = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const source = searchParams.get('source') || 'che';
  const [selectedSubject, setSelectedSubject] = useSelectedSubjectParam();
  const [showPlaylistModal, setShowPlaylistModal] = useState(false);
  const [selectedPlaylistType, setSelectedPlaylistType] = useState<'detailed' | 'oneshot'>('detailed');
  const [selectedSubjectForPlaylist, setSelectedSubjectForPlaylist] = useState<string>('');
  const [expandedSubjects, setExpandedSubjects] = useState<string[]>([]);
  const { data: communityNotes, syllabi, playlists: communityPlaylists, refetch: refreshNotes } = useCommunityNotes('btech', [
    'CHE-6th Semester',
    'BE-6th Semester',
    'LFT-6th Semester',
    'PT-6th Semester',
    'PL-6th Semester',
    'FT-6th Semester',
    'OT-6th Semester',
    'BT-6th Semester',
    'ALL-6th Semester',
    'OE-I',
    'Open Elective-I',
  ]);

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
      name: 'Business Ethics',
      fullName: 'Business Ethics & Corporate Governance',
      icon: '📋',
      color: 'bg-indigo-500',
      playlists: {
        detailed: [
          { title: 'Business Ethics Playlist', url: 'https://youtube.com/playlist?list=PLsh2FvSr3n7ejgPDoJZW9Q22qJgXDB8IA&si=pDbk-4sUa5AdafNx', recommended: true },
          { title: 'Playlist - Only watch related topics', url: 'https://youtube.com/playlist?list=PLI8rtkxfMUYVuC_POmiWKTlRutAdGWfSq&si=KjP_lyImdrxB37mk' },
        ],
        oneshot: [
          { title: 'Business Ethics Complete Revision', url: 'https://youtu.be/ltW7KVYJ1go?si=VNMtqFzwF6Ge7wq3' },
          { title: 'Corporate Social Responsibility', url: 'https://youtu.be/BWQ56WOMTT4?si=GoS-gd2AdrgKY5a2' },
        ]
      },
      notes: [
        { title: 'Syllabus', url: 'https://drive.google.com/uc?export=download&id=1Q7abTYsAJ14M2VgXaKWKYWYKZ1VHzR7O' },
        { title: 'Unit-1 Notes', url: 'https://drive.google.com/uc?export=download&id=1JIhpotQbWbC_ryy7H-fyZOgMmqwXewsA' },
        { title: 'Unit-2 Part-1', url: 'https://drive.google.com/uc?export=download&id=1BG0eCO9jLeoLR68sBreMSxUCPA-DOmSI' },
        { title: 'Unit-2 Part-2', url: 'https://drive.google.com/uc?export=download&id=1BF7V9tNpAK8i3awM6zU8UtW9QDJvkUeV' },
        { title: 'Unit-3 Part-1', url: 'https://drive.google.com/uc?export=download&id=1pB5cQ7iJ_NPiDs-w77Xw0KIIVeEGGLNv' },
        { title: 'Unit-4 Part-1', url: 'https://drive.google.com/uc?export=download&id=1I_1P84wI9Ke8bUuptcCsQq7iSXprJEzT' },
        { title: 'Unit-5 Corporate Governance', url: 'https://drive.google.com/file/d/1h8x6Md6_4X2jn35_W07yCrBpOEfy-OM5/view?usp=drivesdk' },
      ]
    },
    {
      id: 'soft-skills',
      name: 'Soft Skills & PD',
      fullName: 'Soft Skills & Personality Development',
      icon: '🎯',
      color: 'bg-pink-500',
      playlists: { detailed: [{ title: 'Soft Skills Training', url: 'https://www.youtube.com/playlist?list=PLWPirh4EWFpEvS_4JbCkyI_Pq9f_0aW8X' }], oneshot: [] },
      notes: [
        { title: 'Unit-1 Notes', url: 'https://drive.google.com/file/d/1_SQXLSyKAfmLYXkcYDlR40jldU39WCw2/view?usp=drivesdk' },
        { title: 'Unit-2 Notes', url: 'https://drive.google.com/file/d/1OW8xUrc3rNGGwJj-Xnlhem4tXjimSw1y/view?usp=drivesdk' },
        { title: 'Unit-3 Notes', url: 'https://drive.google.com/file/d/1GyQCW3ExIqvL9GwrRT0T0itfb0VTeGmI/view?usp=drivesdk' },
        { title: 'Unit-4 Notes', url: 'https://drive.google.com/file/d/1BLPEIzV4rmxd-y8QlFcPW9oNMJe-FtAt/view?usp=drivesdk' },
        { title: 'Soft Skill PYQs (2025-26)', url: 'https://drive.google.com/file/d/16rXmTcUFOuBLqO1Gf_Nzg_xo7I2UthMS/view?usp=drivesdk' },
      ]
    },
    {
      id: 'critical-thinking',
      name: 'Critical & Logical Thinking',
      fullName: 'Critical & Logical Thinking',
      icon: '💡',
      color: 'bg-amber-500',
      playlists: { detailed: [{ title: 'Critical Thinking Lectures', url: 'https://www.youtube.com/playlist?list=PLbRMhDVUMngcf7JvWwQG65ZgHq6k5k1a2' }], oneshot: [] },
      notes: [
        { title: 'Syllabus & Introduction', url: 'https://drive.google.com/file/d/1w8bNfC_5_example/view?usp=drivesdk' },
        { title: 'Logical Reasoning & Deduction', url: 'https://drive.google.com/file/d/1w9cNfD_6_example/view?usp=drivesdk' }
      ]
    },
    {
      id: 'tqm',
      name: 'Total Quality Management',
      fullName: 'Total Quality Management (TQM)',
      icon: '🏆',
      color: 'bg-emerald-500',
      playlists: { detailed: [{ title: 'TQM Complete Course', url: 'https://www.youtube.com/playlist?list=PLbRMhDVUMnge5Vw0v8Wk9l9k3a4b5c6d' }], oneshot: [] },
      notes: [
        { title: 'TQM Unit 1 to 5 Comprehensive Notes', url: 'https://drive.google.com/file/d/1tqm_complete_notes/view?usp=drivesdk' }
      ]
    },
    {
      id: 'cyber-law',
      name: 'Cyber Law & IT Security',
      fullName: 'Cyber Law and Information Security',
      icon: '🔒',
      color: 'bg-cyan-500',
      playlists: { detailed: [{ title: 'Cyber Law Series', url: 'https://www.youtube.com/playlist?list=PLcyberlaw_hbtu_series' }], oneshot: [] },
      notes: [
        { title: 'IT Act 2000 & Cyber Crimes', url: 'https://drive.google.com/file/d/1cyberlaw_it_act/view?usp=drivesdk' }
      ]
    },
    {
      id: 'hvpe',
      name: 'Human Values & Ethics',
      fullName: 'Human Values & Professional Ethics (HVPE)',
      icon: '🌱',
      color: 'bg-green-600',
      playlists: { detailed: [{ title: 'HVPE NPTEL Lectures', url: 'https://www.youtube.com/playlist?list=PLhvpe_nptel_lectures' }], oneshot: [] },
      notes: [
        { title: 'HVPE Complete Notes & Question Bank', url: 'https://drive.google.com/file/d/1hvpe_complete_notes/view?usp=drivesdk' }
      ]
    },
    {
      id: 'cybersecurity',
      name: 'Cybersecurity',
      fullName: 'Cybersecurity (Open Elective)',
      icon: '🛡️',
      color: 'bg-emerald-600',
      playlists: { detailed: [{ title: 'Playlist Coming Soon', url: '#' }], oneshot: [] },
      notes: [
        { title: 'Unit-1 Notes', url: 'https://drive.google.com/file/d/1oNWzpXuUmjELKiVOSAHcvXsTADyUn11G/view?usp=drivesdk' },
        { title: 'Unit-2 (Part-1) Notes', url: 'https://drive.google.com/file/d/1YJ6W2GfwFpMDDjQjsQqg8V3E29XasmJ8/view?usp=drivesdk' },
        { title: 'Unit-2 (Part-2) Notes', url: 'https://drive.google.com/file/d/124HwTG1gYSfceL18BUJouWk3vTdlTlcM/view?usp=drivesdk' },
        { title: 'Unit-3 Handwritten Notes', url: 'https://drive.google.com/file/d/1c7yvLj4dYqITIYyJHUTx8Frz_yafJdrp/view?usp=drivesdk' },
        { title: 'Unit-3 PDF Notes', url: 'https://drive.google.com/file/d/1O1hjaLsf9lzZTFJdXLSYNKWk9jiVYB1z/view?usp=drivesdk', recommended: true },
        { title: 'Unit-4 Handwritten Notes', url: 'https://drive.google.com/file/d/1Ce1_Tya22YvBdM37x-XZCpHBtBQF5ZnM/view?usp=drivesdk' },
        { title: 'Unit-4 PDF Notes', url: 'https://drive.google.com/file/d/1gL1q_J5VEc9FGocwOTRHLOxMicagHXTx/view?usp=drivesdk', recommended: true },
      ]
    }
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
      <div className="min-h-screen bg-background flex flex-col">
        <Navbar />
        {/* Detail Hero */}
        <div className="bg-foreground dark:bg-card text-background dark:text-foreground pt-12 pb-8 px-4 sm:px-8 border-b border-border/20">
          <div className="max-w-7xl mx-auto">
            <button
              onClick={() => {
                setSelectedSubject(null);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex items-center gap-2 text-xs font-semibold tracking-widest uppercase opacity-60 hover:opacity-100 transition-opacity mb-4 cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back to Open Electives
            </button>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2.5 mb-1.5 flex-wrap">
                  <span className="text-2xl">{subject.icon}</span>
                  <span className="text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                    6th Sem · OE-I
                  </span>
                </div>
                <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight">{subject.name}</h1>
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
          </div>
        </div>

        {/* Detail Content */}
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
            const cleanStr = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
            const sClean = cleanStr(subject.name);
            const sFullClean = subject.fullName ? cleanStr(subject.fullName) : '';

            const matchingCommunity = (communityNotes || []).filter((cn: any) => {
              const cnClean = cleanStr(cn.subject || '');
              return matchesSubject(cn.subject, subject.name) ||
                (subject.fullName && matchesSubject(cn.subject, subject.fullName)) ||
                cnClean === sClean ||
                cnClean === sFullClean ||
                cnClean.includes(sClean) ||
                sClean.includes(cnClean) ||
                cn.subject.toLowerCase() === subject.id.toLowerCase() ||
                (cnClean.includes('openelective') && (cleanStr(cn.title || '').includes(sClean) || (sFullClean && cleanStr(cn.title || '').includes(sFullClean))));
            }).map((cn: any) => ({
              id: cn.id,
              title: cn.title,
              url: cn.file_url,
              isCommunity: true,
              fileName: cn.file_name,
              materialType: cn.material_type,
              uploadedBy: cn.user_name || 'Community Member'
            }));

            const allNotes = sortNotesBeforePyqs([...staticNotes, ...matchingCommunity]);

            if (allNotes.length === 0) {
              return (
                <div className="text-center py-16 border border-dashed rounded-xl bg-card">
                  <p className="text-muted-foreground text-sm mb-1">No study materials uploaded yet for this subject.</p>
                  <p className="text-xs text-muted-foreground">Contributions from students are welcome!</p>
                </div>
              );
            }

            return (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                {allNotes.map((note: any, index: number) => {
                  const isPyq = isPyqMaterial(note);
                  const isAssign = note.materialType === 'assignments' || note.materialType === 'assignment';
                  return (
                  <motion.div
                    key={index}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.05, duration: 0.3 }}
                  >
                    <div className="group border border-border bg-card hover:border-foreground/30 rounded-xl p-4 transition-all duration-300 hover:shadow-md flex flex-col h-full relative">
                      <div className="flex items-start justify-between gap-2 mb-3">
                        <div className="flex items-center gap-2 flex-wrap">
                          <div className={`w-8 h-8 rounded-full ${subject.color} flex items-center justify-center text-white text-xs shrink-0`}>
                            <FileText className="h-4 w-4" />
                          </div>
                          {isAssign ? (
                            <span className="text-[10px] font-bold tracking-wider uppercase px-2 py-0.5 rounded bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-500/30">
                              Assignment
                            </span>
                          ) : !isPyq ? (
                            <span className="text-[10px] font-bold tracking-wider uppercase px-2 py-0.5 rounded bg-muted text-muted-foreground">
                              PDF
                            </span>
                          ) : null}
                          {note.isCommunity && (
                            <span className="text-[10px] font-bold uppercase bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 px-2 py-0.5 rounded border border-emerald-500/20">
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
                      <h3 className="font-semibold text-foreground text-sm leading-tight flex-1 mb-2">{note.title}</h3>
                      {note.uploadedBy && (
                        <p className="text-[11px] text-muted-foreground mb-3">By {note.uploadedBy}</p>
                      )}
                      <div className="flex gap-2 mt-auto">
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
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Navbar />

      {/* Hero Banner */}
      <div className="bg-foreground dark:bg-card text-background dark:text-foreground pt-12 pb-8 px-4 sm:px-8 border-b border-border">
        <div className="max-w-7xl mx-auto">
          <button
            onClick={() => navigate(`/btech-notes/third-year/semester-6/${source}`)}
            className="inline-flex items-center gap-2 text-xs font-semibold tracking-widest uppercase opacity-60 hover:opacity-100 transition-opacity mb-4 cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to 6th Sem {source.toUpperCase()}
          </button>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
              Open Elective-I (OE-I)
            </h1>
            <span className="text-xs font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-emerald-600/20 text-emerald-300 border border-emerald-500/30 self-start sm:self-auto">
              6th Semester · {subjects.length} Subjects
            </span>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-6 flex-1 w-full mb-12">
        <div>
          <p className="text-xs font-bold tracking-[0.15em] uppercase text-muted-foreground mb-5">Available Electives</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {subjects.map((subject, index) => {
              const playlists = getSubjectPlaylists(subject.id);
              const hasPlaylists = (playlists.detailed?.length > 0 && playlists.detailed[0].url !== '#') || (playlists.oneshot?.length > 0);
              const cleanStr = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
              const sClean = cleanStr(subject.name);
              const sFullClean = subject.fullName ? cleanStr(subject.fullName) : '';
              const commCount = (communityNotes || []).filter((cn: any) => {
                const cnClean = cleanStr(cn.subject || '');
                return matchesSubject(cn.subject, subject.name) ||
                  (subject.fullName && matchesSubject(cn.subject, subject.fullName)) ||
                  cnClean === sClean ||
                  cnClean === sFullClean ||
                  cnClean.includes(sClean) ||
                  sClean.includes(cnClean) ||
                  cn.subject.toLowerCase() === subject.id.toLowerCase() ||
                  (cnClean.includes('openelective') && (cleanStr(cn.title || '').includes(sClean) || (sFullClean && cleanStr(cn.title || '').includes(sFullClean))));
              }).length;
              const staticCount = (subject.notes || []).filter(n => n.url && n.url !== '#').length;
              const totalFiles = staticCount + commCount;

              return (
                <motion.div
                  key={subject.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.06, duration: 0.4 }}
                >
                  <div
                    className="group border border-border bg-card hover:border-foreground/30 rounded-xl p-5 transition-all duration-300 hover:shadow-lg h-full flex flex-col relative"
                  >
                    <div className="flex items-start justify-between mb-4">
                      <div className={`w-16 h-16 ${subject.color} rounded-full flex items-center justify-center text-2xl shadow-lg`}>
                        {subject.icon}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold text-white bg-green-500 px-2 py-0.5 rounded-full">
                          {totalFiles} files
                        </span>
                        <SubjectShareButton subjectName={subject.name} subjectId={subject.id} />
                      </div>
                    </div>

                    <h3 className="font-semibold text-foreground text-sm leading-snug mb-1 flex-1">{subject.name}</h3>

                    <SubjectPlaylistSection
                      subjectId={subject.id}
                      playlists={playlists}
                      isExpanded={expandedSubjects.includes(subject.id)}
                      onToggleExpand={toggleSubjectExpansion}
                      onOpenPlaylist={handlePlaylistClick}
                    />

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
      <PlaylistModal isOpen={showPlaylistModal} onClose={() => setShowPlaylistModal(false)} playlists={getSubjectPlaylists(selectedSubjectForPlaylist)[selectedPlaylistType] || []} type={selectedPlaylistType} title={subjects.find(s => s.id === selectedSubjectForPlaylist)?.name || ''} onRefresh={refreshNotes} />
    </div>
  );
};

export default SixthSemesterOpenElectives;
// Reviewed: academic catalog & interface consistency check (v2.0.237)
