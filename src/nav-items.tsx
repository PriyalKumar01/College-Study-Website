// Navigation route definitions and lazy loaded page components
import { lazyWithRetry } from "./lib/lazyWithRetry";

const Index = lazyWithRetry(() => import("./pages/Index"));
const About = lazyWithRetry(() => import("./pages/About"));
const BTechYears = lazyWithRetry(() => import("./pages/BTechYears"));
const FirstYearNotes = lazyWithRetry(() => import("./pages/FirstYearNotes"));
const BTechSemesters = lazyWithRetry(() => import("./pages/BTechSemesters"));
const BTechBranches = lazyWithRetry(() => import("./pages/BTechBranches"));
const NotesCategories = lazyWithRetry(() => import("./pages/NotesCategories"));
const CGPACalculator = lazyWithRetry(() => import("./pages/CGPACalculator"));
const CodingStudyMaterial = lazyWithRetry(() => import("./pages/CodingStudyMaterial"));
const DSANotes = lazyWithRetry(() => import("./pages/DSANotes"));
const Dashboard = lazyWithRetry(() => import("./pages/Dashboard"));
const FirstSemesterNotes = lazyWithRetry(() => import("./pages/FirstSemesterNotes"));
const SecondSemesterNotes = lazyWithRetry(() => import("./pages/SecondSemesterNotes"));
const ThirdSemesterCSENotes = lazyWithRetry(() => import("./pages/ThirdSemesterCSENotes"));
const FourthSemesterCSENotes = lazyWithRetry(() => import("./pages/FourthSemesterCSENotes"));
const FifthSemesterCSENotes = lazyWithRetry(() => import("./pages/FifthSemesterCSENotes"));
const FifthSemesterOpenElectives = lazyWithRetry(() => import("./pages/FifthSemesterOpenElectives"));
const ThirdSemesterMENotes = lazyWithRetry(() => import("./pages/ThirdSemesterMENotes"));
const ThirdSemesterCHENotes = lazyWithRetry(() => import("./pages/ThirdSemesterCHENotes"));
const ThirdSemesterCENotes = lazyWithRetry(() => import("./pages/ThirdSemesterCENotes"));
const MBANotes = lazyWithRetry(() => import("./pages/MBANotes"));
const BBANotes = lazyWithRetry(() => import("./pages/BBANotes"));
const BPharmaNotes = lazyWithRetry(() => import("./pages/BPharmaNotes"));
const ThirdSemesterLFTNotes = lazyWithRetry(() => import("./pages/ThirdSemesterLFTNotes"));
const ThirdSemesterETNotes = lazyWithRetry(() => import("./pages/ThirdSemesterETNotes"));
const ThirdSemesterPTNotes = lazyWithRetry(() => import("./pages/ThirdSemesterPTNotes"));
const ThirdSemesterBENotes = lazyWithRetry(() => import("./pages/ThirdSemesterBENotes"));
const ThirdSemesterFTNotes = lazyWithRetry(() => import("./pages/ThirdSemesterFTNotes"));
const ThirdSemesterOTNotes = lazyWithRetry(() => import("./pages/ThirdSemesterOTNotes"));
const ThirdSemesterEENotes = lazyWithRetry(() => import("./pages/ThirdSemesterEENotes"));
const NotFound = lazyWithRetry(() => import("./pages/NotFound"));
const Opportunities = lazyWithRetry(() => import("./pages/Opportunities"));
const PremiumDirectory = lazyWithRetry(() => import("./pages/PremiumDirectory"));
const PremiumContent = lazyWithRetry(() => import("./pages/PremiumContent"));
const OpportunityUpload = lazyWithRetry(() => import("./pages/OpportunityUpload"));
const PlacementPreparation = lazyWithRetry(() => import("./pages/PlacementPreparation"));
const PrivacyPolicy = lazyWithRetry(() => import("./pages/PrivacyPolicy"));
const TermsOfService = lazyWithRetry(() => import("./pages/TermsOfService"));
const UsefulAITools = lazyWithRetry(() => import("./pages/UsefulAITools"));
const UsefulWebsites = lazyWithRetry(() => import("./pages/UsefulWebsites"));
const ViewNotes = lazyWithRetry(() => import("./pages/ViewNotes"));
const WebDevelopmentNotes = lazyWithRetry(() => import("./pages/WebDevelopmentNotes"));
const NotesContributors = lazyWithRetry(() => import("./pages/NotesContributors"));
const FourthSemesterMENotes = lazyWithRetry(() => import("./pages/FourthSemesterMENotes"));
const FourthSemesterCENotes = lazyWithRetry(() => import("./pages/FourthSemesterCENotes"));
const FourthSemesterCHENotes = lazyWithRetry(() => import("./pages/FourthSemesterCHENotes"));
const FourthSemesterETNotes = lazyWithRetry(() => import("./pages/FourthSemesterETNotes"));
const FourthSemesterEENotes = lazyWithRetry(() => import("./pages/FourthSemesterEENotes"));
const FourthSemesterBENotes = lazyWithRetry(() => import("./pages/FourthSemesterBENotes"));
const FourthSemesterLFTNotes = lazyWithRetry(() => import("./pages/FourthSemesterLFTNotes"));
const FourthSemesterPTNotes = lazyWithRetry(() => import("./pages/FourthSemesterPTNotes"));
const FourthSemesterOTNotes = lazyWithRetry(() => import("./pages/FourthSemesterOTNotes"));
const FourthSemesterFTNotes = lazyWithRetry(() => import("./pages/FourthSemesterFTNotes"));
const FifthSemesterMENotes = lazyWithRetry(() => import("./pages/FifthSemesterMENotes"));
const FifthSemesterCENotes = lazyWithRetry(() => import("./pages/FifthSemesterCENotes"));
const FifthSemesterCHENotes = lazyWithRetry(() => import("./pages/FifthSemesterCHENotes"));
const FifthSemesterETNotes = lazyWithRetry(() => import("./pages/FifthSemesterETNotes"));
const FifthSemesterEENotes = lazyWithRetry(() => import("./pages/FifthSemesterEENotes"));
const FifthSemesterBENotes = lazyWithRetry(() => import("./pages/FifthSemesterBENotes"));
const FifthSemesterLFTNotes = lazyWithRetry(() => import("./pages/FifthSemesterLFTNotes"));
const FifthSemesterPTNotes = lazyWithRetry(() => import("./pages/FifthSemesterPTNotes"));
const FifthSemesterBTNotes = lazyWithRetry(() => import("./pages/FifthSemesterBTNotes"));
const FifthSemesterPLNotes = lazyWithRetry(() => import("./pages/FifthSemesterPLNotes"));
const FifthSemesterOTNotes = lazyWithRetry(() => import("./pages/FifthSemesterOTNotes"));
const FifthSemesterFTNotes = lazyWithRetry(() => import("./pages/FifthSemesterFTNotes"));
const SixthSemesterCSENotes = lazyWithRetry(() => import("./pages/SixthSemesterCSENotes"));
const SixthSemesterOpenElectives = lazyWithRetry(() => import("./pages/SixthSemesterOpenElectives"));
const SixthSemesterETNotes = lazyWithRetry(() => import("./pages/SixthSemesterETNotes"));
const SixthSemesterMENotes = lazyWithRetry(() => import("./pages/SixthSemesterMENotes"));
const SixthSemesterCENotes = lazyWithRetry(() => import("./pages/SixthSemesterCENotes"));
const SixthSemesterCHENotes = lazyWithRetry(() => import("./pages/SixthSemesterCHENotes"));
const SixthSemesterEENotes = lazyWithRetry(() => import("./pages/SixthSemesterEENotes"));
const SixthSemesterBENotes = lazyWithRetry(() => import("./pages/SixthSemesterBENotes"));
const SixthSemesterLFTNotes = lazyWithRetry(() => import("./pages/SixthSemesterLFTNotes"));
const SixthSemesterPTNotes = lazyWithRetry(() => import("./pages/SixthSemesterPTNotes"));
const SixthSemesterBTNotes = lazyWithRetry(() => import("./pages/SixthSemesterBTNotes"));
const SixthSemesterPLNotes = lazyWithRetry(() => import("./pages/SixthSemesterPLNotes"));
const SixthSemesterOTNotes = lazyWithRetry(() => import("./pages/SixthSemesterOTNotes"));
const SixthSemesterFTNotes = lazyWithRetry(() => import("./pages/SixthSemesterFTNotes"));
const Profile = lazyWithRetry(() => import("./pages/Profile"));
const ATSFriendlyResume = lazyWithRetry(() => import("./pages/ATSFriendlyResume"));
const AdminPortal = lazyWithRetry(() => import("./pages/AdminPortal"));
const AdminKnowledgeBase = lazyWithRetry(() => import("./pages/AdminKnowledgeBase"));
const OwnerDashboard = lazyWithRetry(() => import("./pages/OwnerDashboard"));
const BSMSYears = lazyWithRetry(() => import("./pages/BSMSYears"));
const BSMSSecondYearNotes = lazyWithRetry(() => import("./pages/BSMSSecondYearNotes"));
const BSMSThirdYearNotes = lazyWithRetry(() => import("./pages/BSMSThirdYearNotes"));
const BSMSSem3Notes = lazyWithRetry(() => import("./pages/BSMSSem3Notes"));
const BSMSSem4Notes = lazyWithRetry(() => import("./pages/BSMSSem4Notes"));
const BSMSSem5Notes = lazyWithRetry(() => import("./pages/BSMSSem5Notes"));
const BSMSSem6Notes = lazyWithRetry(() => import("./pages/BSMSSem6Notes"));
const ScholarshipsPortal = lazyWithRetry(() => import("./pages/ScholarshipsPortal"));
const ThirdSemesterBTNotes = lazyWithRetry(() => import("./pages/ThirdSemesterBTNotes"));
const ThirdSemesterPLNotes = lazyWithRetry(() => import("./pages/ThirdSemesterPLNotes"));
const FourthSemesterBTNotes = lazyWithRetry(() => import("./pages/FourthSemesterBTNotes"));
const FourthSemesterPLNotes = lazyWithRetry(() => import("./pages/FourthSemesterPLNotes"));
const SeventhSemesterCSENotes = lazyWithRetry(() => import("./pages/SeventhSemesterCSENotes"));
const SeventhSemesterOpenElectives = lazyWithRetry(() => import("./pages/SeventhSemesterOpenElectives"));
const EighthSemesterCSENotes = lazyWithRetry(() => import("./pages/EighthSemesterCSENotes"));
const EighthSemesterOpenElectives = lazyWithRetry(() => import("./pages/EighthSemesterOpenElectives"));
const FinalYearBranchNotes = lazyWithRetry(() => import("./pages/FinalYearBranchNotes"));
const RoadmapGuide = lazyWithRetry(() => import("./pages/RoadmapGuide"));
const GateStudy = lazyWithRetry(() => import("./pages/GateStudy"));
const GateStudyQuiz = lazyWithRetry(() => import("./pages/GateStudyQuiz"));
const CodingCalendar = lazyWithRetry(() => import("./pages/CodingCalendar"));

export const navItems = [
  { to: "/", page: <Index /> },
  { to: "/about", page: <About /> },
  { to: "/profile", page: <Profile /> },
  { to: "/coding-space", page: <CodingCalendar /> },
  { to: "/coding-calendar", page: <CodingCalendar /> },
  { to: "/btech-notes", page: <BTechYears /> },
  { to: "/btech-notes/first-year", page: <FirstYearNotes /> },
  { to: "/btech-notes/:year", page: <BTechSemesters /> },
  { to: "/btech-notes/:year/:semester", page: <BTechBranches /> },
  { to: "/notes", page: <NotesCategories /> },
  { to: "/cgpa-calculator", page: <CGPACalculator /> },
  { to: "/coding-study-material", page: <CodingStudyMaterial /> },
  { to: "/dsa-notes", page: <DSANotes /> },
  { to: "/gate-study", page: <GateStudy /> },
  { to: "/gate-study/quiz/:branch/:year", page: <GateStudyQuiz /> },
  { to: "/dashboard", page: <Dashboard /> },
  { to: "/first-semester", page: <FirstYearNotes /> },
  { to: "/second-semester", page: <FirstYearNotes /> },
  { to: "/first-semester-notes", page: <FirstYearNotes /> },
  { to: "/second-semester-notes", page: <FirstYearNotes /> },
  { to: "/third-semester-cse", page: <ThirdSemesterCSENotes /> },
  { to: "/third-semester-me", page: <ThirdSemesterMENotes /> },
  { to: "/third-semester-che", page: <ThirdSemesterCHENotes /> },
  { to: "/third-semester-ce", page: <ThirdSemesterCENotes /> },
  { to: "/third-semester-lft", page: <ThirdSemesterLFTNotes /> },
  { to: "/third-semester-et", page: <ThirdSemesterETNotes /> },
  { to: "/third-semester-pt", page: <ThirdSemesterPTNotes /> },
  { to: "/third-semester-be", page: <ThirdSemesterBENotes /> },
  { to: "/third-semester-ft", page: <ThirdSemesterFTNotes /> },
  { to: "/third-semester-ot", page: <ThirdSemesterOTNotes /> },
  { to: "/third-semester-ee", page: <ThirdSemesterEENotes /> },
  { to: "/fourth-semester-cse", page: <FourthSemesterCSENotes /> },
  { to: "/fourth-semester-me", page: <FourthSemesterMENotes /> },
  { to: "/fourth-semester-ce", page: <FourthSemesterCENotes /> },
  { to: "/fourth-semester-che", page: <FourthSemesterCHENotes /> },
  { to: "/fourth-semester-et", page: <FourthSemesterETNotes /> },
  { to: "/fourth-semester-ee", page: <FourthSemesterEENotes /> },
  { to: "/fourth-semester-be", page: <FourthSemesterBENotes /> },
  { to: "/fourth-semester-lft", page: <FourthSemesterLFTNotes /> },
  { to: "/fourth-semester-pt", page: <FourthSemesterPTNotes /> },
  { to: "/fourth-semester-ot", page: <FourthSemesterOTNotes /> },
  { to: "/fourth-semester-ft", page: <FourthSemesterFTNotes /> },
  { to: "/fifth-semester-cse", page: <FifthSemesterCSENotes /> },
  { to: "/fifth-semester-open-electives", page: <FifthSemesterOpenElectives /> },
  { to: "/fifth-semester-me", page: <FifthSemesterMENotes /> },
  { to: "/fifth-semester-ce", page: <FifthSemesterCENotes /> },
  { to: "/fifth-semester-che", page: <FifthSemesterCHENotes /> },
  { to: "/fifth-semester-et", page: <FifthSemesterETNotes /> },
  { to: "/fifth-semester-ee", page: <FifthSemesterEENotes /> },
  { to: "/fifth-semester-be", page: <FifthSemesterBENotes /> },
  { to: "/fifth-semester-lft", page: <FifthSemesterLFTNotes /> },
  { to: "/fifth-semester-pt", page: <FifthSemesterPTNotes /> },
  { to: "/fifth-semester-bt", page: <FifthSemesterBTNotes /> },
  { to: "/fifth-semester-pl", page: <FifthSemesterPLNotes /> },
  { to: "/fifth-semester-ot", page: <FifthSemesterOTNotes /> },
  { to: "/fifth-semester-ft", page: <FifthSemesterFTNotes /> },
  { to: "/sixth-semester-cse", page: <SixthSemesterCSENotes /> },
  { to: "/sixth-semester-open-electives", page: <SixthSemesterOpenElectives /> },
  { to: "/sixth-semester-me", page: <SixthSemesterMENotes /> },
  { to: "/sixth-semester-ce", page: <SixthSemesterCENotes /> },
  { to: "/sixth-semester-che", page: <SixthSemesterCHENotes /> },
  { to: "/sixth-semester-et", page: <SixthSemesterETNotes /> },
  { to: "/sixth-semester-ee", page: <SixthSemesterEENotes /> },
  { to: "/sixth-semester-be", page: <SixthSemesterBENotes /> },
  { to: "/sixth-semester-lft", page: <SixthSemesterLFTNotes /> },
  { to: "/sixth-semester-pt", page: <SixthSemesterPTNotes /> },
  { to: "/sixth-semester-bt", page: <SixthSemesterBTNotes /> },
  { to: "/sixth-semester-pl", page: <SixthSemesterPLNotes /> },
  { to: "/sixth-semester-ot", page: <SixthSemesterOTNotes /> },
  { to: "/sixth-semester-ft", page: <SixthSemesterFTNotes /> },
  { to: "/opportunities", page: <Opportunities /> },
  { to: "/opportunities/directory", page: <PremiumDirectory /> },
  { to: "/premium-content", page: <PremiumContent /> },
  { to: "/opportunity-upload", page: <OpportunityUpload /> },
  { to: "/placement-preparation", page: <PlacementPreparation /> },
  { to: "/privacy-policy", page: <PrivacyPolicy /> },
  { to: "/terms-of-service", page: <TermsOfService /> },
  { to: "/useful-ai-tools", page: <UsefulAITools /> },
  { to: "/useful-websites", page: <UsefulWebsites /> },
  { to: "/view-notes/:noteType", page: <ViewNotes /> },
  { to: "/web-development-notes", page: <WebDevelopmentNotes /> },
  { to: "/notes-contributors", page: <NotesContributors /> },
  { to: "/admins", page: <NotesContributors defaultTab="admins" /> },
  { to: "/team", page: <NotesContributors defaultTab="admins" /> },
  { to: "/bba-notes", page: <BBANotes /> },
  { to: "/bpharma-notes", page: <BPharmaNotes /> },
  { to: "/mba-notes", page: <MBANotes /> },
  { to: "/ats-friendly-resume", page: <ATSFriendlyResume /> },
  { to: "/admin", page: <AdminPortal /> },
  { to: "/admin-portal", page: <AdminPortal /> },
  { to: "/admin/knowledge-base", page: <AdminKnowledgeBase /> },
  { to: "/admin-portal/knowledge-base", page: <AdminKnowledgeBase /> },
  { to: "/rag-eval", page: <AdminKnowledgeBase /> },
  { to: "/evaluation", page: <AdminKnowledgeBase /> },
  { to: "/owner", page: <OwnerDashboard /> },
  { to: "/owner-dashboard", page: <OwnerDashboard /> },
  // BS-MS Routes
  { to: "/bsms-notes", page: <BSMSYears /> },
  { to: "/bsms-notes/second-year", page: <BSMSSecondYearNotes /> },
  { to: "/bsms-notes/third-year", page: <BSMSThirdYearNotes /> },
  { to: "/bsms/sem-3", page: <BSMSSem3Notes /> },
  { to: "/bsms/sem-4", page: <BSMSSem4Notes /> },
  { to: "/bsms/sem-5", page: <BSMSSem5Notes /> },
  { to: "/bsms/sem-6", page: <BSMSSem6Notes /> },
  // Scholarship Portal
  { to: "/scholarship-portal", page: <ScholarshipsPortal /> },
  { to: "/third-semester-bt", page: <ThirdSemesterBTNotes /> },
  { to: "/third-semester-pl", page: <ThirdSemesterPLNotes /> },
  { to: "/fourth-semester-bt", page: <FourthSemesterBTNotes /> },
  { to: "/fourth-semester-pl", page: <FourthSemesterPLNotes /> },
  { to: "/seventh-semester-cse", page: <SeventhSemesterCSENotes /> },
  { to: "/seventh-semester-open-electives", page: <SeventhSemesterOpenElectives /> },
  { to: "/eighth-semester-cse", page: <EighthSemesterCSENotes /> },
  { to: "/eighth-semester-open-electives", page: <EighthSemesterOpenElectives /> },
  { to: "/final-year-notes", page: <FinalYearBranchNotes /> },
  { to: "/roadmaps/fresher-job-guide", page: <RoadmapGuide /> },
  { to: "*", page: <NotFound /> },
];
// Reviewed: academic catalog & interface consistency check (v2.0.148)
