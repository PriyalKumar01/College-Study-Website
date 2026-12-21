import { useSelectedSubjectParam } from '@/hooks/useSelectedSubjectParam';
// 5th semester open electives notes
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

const FifthSemesterOpenElectives = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const source = searchParams.get('source');
  const [selectedSubject, setSelectedSubject] = useSelectedSubjectParam();
  const [showPlaylistModal, setShowPlaylistModal] = useState(false);
  const [selectedPlaylistType, setSelectedPlaylistType] = useState<'detailed' | 'oneshot'>('detailed');
  const [selectedSubjectForPlaylist, setSelectedSubjectForPlaylist] = useState<string>('');
  const [expandedSubjects, setExpandedSubjects] = useState<string[]>([]);
  const { data: communityNotes, syllabi, playlists: communityPlaylists, refetch: refreshNotes } = useCommunityNotes('btech', [
    'CSE-5th Semester',
    'IT-5th Semester',
    'CSE-AIML-5th Semester',
    'ET-5th Semester',
    'EE-5th Semester',
    'ME-5th Semester',
    'CE-5th Semester',
    'ALL-5th Semester',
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
      fullName: 'Business Ethics (Open Elective)',
      icon: '📋',
      color: 'bg-indigo-500',
      playlists: {
        detailed: [
          { title: 'Business Ethics Playlist', url: 'https://youtube.com/playlist?list=PLsh2FvSr3n7ejgPDoJZW9Q22qJgXDB8IA&si=pDbk-4sUa5AdafNx', recommended: true },
          { title: 'Playlist -Only watch related topics', url: 'https://youtube.com/playlist?list=PLI8rtkxfMUYVuC_POmiWKTlRutAdGWfSq&si=KjP_lyImdrxB37mk' },
          { title: 'Playlist -Only watch topics-wise', url: 'https://youtube.com/playlist?list=PLeUIXA68NobWnEOojETHpolPkR6qXszU2&si=AoNt743N0d1I3_A7', recommended: true },
        ],
        oneshot: [
          { title: 'Business Ethics', url: 'https://youtu.be/ltW7KVYJ1go?si=VNMtqFzwF6Ge7wq3' },
          { title: 'Ethical Decision Making', url: 'https://youtu.be/73MnDxDPv6w?si=Q9EnJRn2xxf-vpSw' },
          { title: 'Corporate Social Responsibility', url: 'https://youtu.be/BWQ56WOMTT4?si=GoS-gd2AdrgKY5a2' },
          { title: 'Marketing Ethics', url: 'https://youtu.be/rfAWVcORC_M?si=pDupNteELaSY3L3P' },
          { title: 'Corporate Governance', url: 'https://youtu.be/hVOkmReERiE?si=CihY_vL13DjYlj14' },
          { title: 'Theories of Corporate Governance', url: 'https://youtu.be/SZAHAXYxX34?si=OEhJaTeZ3Y_a8I4k' },
        ]
      },
      notes: [
        { title: 'Syllabus', url: 'https://drive.google.com/uc?export=download&id=1Q7abTYsAJ14M2VgXaKWKYWYKZ1VHzR7O' },
        { title: 'Unit-1 Notes', url: 'https://drive.google.com/uc?export=download&id=1JIhpotQbWbC_ryy7H-fyZOgMmqwXewsA' },
        { title: 'Unit-2 Part-1', url: 'https://drive.google.com/uc?export=download&id=1BG0eCO9jLeoLR68sBreMSxUCPA-DOmSI' },
        { title: 'Unit-2 Part-2', url: 'https://drive.google.com/uc?export=download&id=1BF7V9tNpAK8i3awM6zU8UtW9QDJvkUeV' },
        { title: 'Unit-2 Part-3', url: 'https://drive.google.com/uc?export=download&id=1enrdv3TDcXVAAXOd8zoNAFsBOMi58eNC' },
        { title: 'Unit-2 Part-4', url: 'https://drive.google.com/uc?export=download&id=14C3hUK3bPYA1KpNuBqr7HnQ6pFP8g410' },
        { title: 'Unit-2 Part-5', url: 'https://drive.google.com/uc?export=download&id=1D0QrnqjcONsYvDtyoiZKS4ueGSIMbgAT' },
        { title: 'Unit-2 Case Study: On Dilemma', url: 'https://drive.google.com/uc?export=download&id=1Dp1NF-RIATPr6CU-yQrTka2ibaowWw_l' },
        { title: 'Unit-3 Part-1', url: 'https://drive.google.com/uc?export=download&id=1pB5cQ7iJ_NPiDs-w77Xw0KIIVeEGGLNv' },
        { title: 'Unit-3 Part-2', url: 'https://drive.google.com/uc?export=download&id=1zgzoyye9-shZCxCNYWcP8n5HwJiN09cd' },
        { title: 'Unit-3 Part-3', url: 'https://drive.google.com/uc?export=download&id=1WzQMBm4wG1aUwulXKUeNXMNjmeqX_zFy' },
        { title: 'Unit-3 Part-4', url: 'https://drive.google.com/uc?export=download&id=12alClJeKBTeE_1XIRJvJPkQ-Un9tS4X4' },
        { title: 'Unit-4 Part-1', url: 'https://drive.google.com/uc?export=download&id=1I_1P84wI9Ke8bUuptcCsQq7iSXprJEzT' },
        { title: 'Unit-4 Part-2', url: 'https://drive.google.com/uc?export=download&id=1tHs6ovfZ8dFwsV516_gGRvu4rvtAz899' },
        { title: 'Unit-5 Corporate Governance', url: 'https://drive.google.com/file/d/1h8x6Md6_4X2jn35_W07yCrBpOEfy-OM5/view?usp=drivesdk' },
      ]
    },
    {
      id: 'soft-skills',
      name: 'Soft Skills & PD',
      fullName: 'Soft Skills & Personality Development (Open Elective)',
      icon: '🎯',
      color: 'bg-pink-500',
      playlists: { detailed: [{ title: 'Playlist Coming Soon', url: '#' }], oneshot: [] },
      notes: [
        { title: 'Unit-1 Notes', url: 'https://drive.google.com/file/d/1_SQXLSyKAfmLYXkcYDlR40jldU39WCw2/view?usp=drivesdk' },
        { title: 'Unit-2 Notes', url: 'https://drive.google.com/file/d/1OW8xUrc3rNGGwJj-Xnlhem4tXjimSw1y/view?usp=drivesdk' },
        { title: 'Unit-3 Notes', url: 'https://drive.google.com/file/d/1GyQCW3ExIqvL9GwrRT0T0itfb0VTeGmI/view?usp=drivesdk' },
        { title: 'Unit-4 Notes', url: 'https://drive.google.com/file/d/1BLPEIzV4rmxd-y8QlFcPW9oNMJe-FtAt/view?usp=drivesdk' },
        { title: 'Unit-5 HR Interview Notes', url: 'https://www.indiabix.com/hr-interview/questions-and-answers/' },
        { title: 'Soft Skill PYQ\'s(2025-26)', url: 'https://drive.google.com/file/d/16rXmTcUFOuBLqO1Gf_Nzg_xo7I2UthMS/view?usp=drivesdk' },
      ]
    },
    {
      id: 'critical-thinking',
      name: 'Critical & Logical Thinking',
      fullName: 'Critical & Logical Thinking (Open Elective)',
      icon: '🧠',
      color: 'bg-cyan-500',
      playlists: { detailed: [{ title: 'Playlist Coming Soon', url: '#' }], oneshot: [] },
      notes: [
        { title: 'Syllabus (2025-26)', url: 'https://drive.google.com/file/d/1uqzNRJ0DCr6KHeFGFRDr554S-9NqgNC6/view?usp=drivesdk' },
        { title: 'unit-1 Notes', url: 'https://drive.google.com/file/d/1lUmDZWGrB3fcGQZiW4pcBhZsdbe---mB/view?usp=drivesdk' },
        { title: 'Unit-2 Notes', url: 'https://drive.google.com/file/d/1BfRMHIibGiWu3D-QUTo6FedJf4QJp11r/view?usp=drivesdk' },
        { title: 'Unit-3 Notes', url: 'https://drive.google.com/file/d/14fH-6bnIUW5-YXjCp7pW-fL9I1-KG3Ty/view?usp=drivesdk' },
        { title: 'Unit-4 Notes', url: 'https://drive.google.com/file/d/1qsCpiTxYAqg8p2zkMnqSl0IcszHUYZYv/view?usp=drivesdk' },
        { title: 'Unit-5 Notes', url: 'https://drive.google.com/file/d/1zmi0qVacaSHXZYALEbIyXAzLL_ZnLGnU/view?usp=drivesdk' },
      ]
    },
    {
      id: 'solar-energy',
      name: 'Solar Energy',
      fullName: 'Solar Energy (Open Elective)',
      icon: '☀️',
      color: 'bg-yellow-500',
      playlists: { detailed: [{ title: 'Playlist Coming Soon', url: '#' }], oneshot: [] },
      notes: [
        { title: 'Solar Energy Syallbus', url: 'https://drive.google.com/file/d/1BJe0qZi7wRoM8W10zhAeVkdsct2638cK/view?usp=drivesdk' },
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
      ]
    },
    {
      id: 'env-ecology',
      name: 'Environment & Ecology',
      fullName: 'Environment & Ecology (Open Elective)',
      icon: '🌿',
      color: 'bg-emerald-500',
      playlists: { detailed: [{ title: 'Playlist Coming Soon', url: '#' }], oneshot: [] },
      notes: [
        { title: 'Env. & Ecology Lecture Notes', url: 'https://drive.google.com/file/d/1taWO5of2LSvA1MTtIvI6AdSf3t-ZrVJ-/view?usp=drivesdk' },
        { title: 'Env. & Ecology Notes', url: 'https://drive.google.com/file/d/12LxbDeBxI4bUNx6lKqct5YCHzuQueCe4/view?usp=drivesdk' },
      ]
    },
    {
      id: 'discrete-maths',
      name: 'Discrete Maths',
      fullName: 'Discrete Mathematics (Open Elective)',
      icon: '🔢',
      color: 'bg-violet-500',
      playlists: { detailed: [{ title: 'Playlist Coming Soon', url: '#' }], oneshot: [] },
      notes: [
        { title: 'Discrete Math Book', url: 'https://drive.google.com/file/d/1qrF_EAftAlDNmb-5AIfTcqxEK1YYqouW/view?usp=drivesdk' },
        { title: 'Discrete Math Handwritten Notes', url: 'https://drive.google.com/file/d/1s07BRK08It_XdHn3FgNnWpru_DCwYe8Z/view?usp=drivesdk' },
      ]
    },
    {
      id: 'non-conventional-energy',
      name: 'Non-Conventional Energy',
      fullName: 'Non-Conventional Energy Resources (Open Elective)',
      icon: '⚡',
      color: 'bg-amber-500',
      playlists: { detailed: [{ title: 'Playlist Coming Soon', url: '#' }], oneshot: [] },
      notes: [{ title: 'Notes Coming Soon', url: '#' }]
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
                    5th Sem · OE-I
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
            const matchingCommunity = (communityNotes || []).filter((cn: any) => {
              const sLower = (cn.subject || '').toLowerCase().trim();
              const subNameLower = subject.name.toLowerCase().trim();
              const subFullLower = subject.fullName.toLowerCase().trim();
              const subIdLower = subject.id.toLowerCase().trim();
              return (
                sLower === subNameLower ||
                sLower === subFullLower ||
                sLower === subIdLower ||
                sLower.includes(subNameLower) ||
                subNameLower.includes(sLower) ||
                ((sLower.includes('open elective') || sLower.includes('oe')) && (
                  (cn.title || '').toLowerCase().includes(subNameLower) ||
                  (cn.description || '').toLowerCase().includes(subNameLower) ||
                  sLower.includes(subNameLower)
                )) ||
                matchesSubject(cn.subject, subject.name, subject.id)
              );
            }).map((cn: any) => ({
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
                          {note.materialType === 'assignments' ? (
                            <span className="text-[10px] font-bold tracking-wider uppercase px-2 py-0.5 rounded bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30">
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
            onClick={() => navigate(source === 'bsms' ? '/bsms/sem-5' : '/btech-notes/third-year/semester-5')}
            className="inline-flex items-center gap-2 text-xs font-semibold tracking-widest uppercase opacity-60 hover:opacity-100 transition-opacity mb-4 cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> {source === 'bsms' ? 'Back to 5th Sem BS-MS' : 'Back to 5th Sem'}
          </button>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
              Open Elective-I (OE-I)
            </h1>
            <span className="text-xs font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-emerald-600/20 text-emerald-300 border border-emerald-500/30 self-start sm:self-auto">
              5th Semester · {subjects.length} Subjects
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
              const commCount = communityNotes.filter(cn => {
                const cnClean = cleanStr(cn.subject || '');
                return matchesSubject(cn.subject, subject.name) ||
                  (subject.fullName && matchesSubject(cn.subject, subject.fullName)) ||
                  cnClean === sClean ||
                  cnClean === sFullClean ||
                  cnClean.includes(sClean) ||
                  sClean.includes(cnClean) ||
                  cn.subject.toLowerCase() === subject.id.toLowerCase();
              }).length;
              const staticCount = subject.notes[0]?.url === '#' ? 0 : subject.notes.length;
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

export default FifthSemesterOpenElectives;
// Reviewed: academic catalog & interface consistency check (v2.0.185)
