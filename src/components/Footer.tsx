// Footer: Qwik Save-inspired clean multi-column footer with colored icons beside every link
// Preserves seamless layered wave background on all inner pages (non-Home)
import { useNavigate, useLocation } from 'react-router-dom';
import { useIsInsideFooterHost } from '@/contexts/FooterHostContext';
import {
  Mail,
  ExternalLink,
  ArrowUpRight,
  BookOpen,
  GraduationCap,
  Briefcase,
  Award,
  FlaskConical,
  Pill,
  Code2,
  Globe,
  Terminal,
  CalendarDays,
  Target,
  Rocket,
  Compass,
  FileCheck2,
  LayoutDashboard,
  Calculator,
  Trophy,
  Sparkles,
  Users,
  Crown,
  Info,
  ShieldCheck,
  FileText,
  Link2,
} from 'lucide-react';

const NOTES_LINKS = [
  { label: 'All Courses', to: '/notes', icon: BookOpen, color: 'text-indigo-400' },
  { label: 'B.Tech Notes', to: '/btech-notes', icon: GraduationCap, color: 'text-sky-400' },
  { label: 'BBA Notes', to: '/bba-notes', icon: Briefcase, color: 'text-amber-400' },
  { label: 'MBA Notes', to: '/mba-notes', icon: Award, color: 'text-purple-400' },
  { label: 'BS-MS Notes', to: '/bsms-notes', icon: FlaskConical, color: 'text-cyan-400' },
  { label: 'B.Pharma Notes', to: '/bpharma-notes', icon: Pill, color: 'text-emerald-400' },
  { label: 'DSA Notes', to: '/dsa-notes', icon: Code2, color: 'text-rose-400' },
  { label: 'Web Dev Notes', to: '/web-development-notes', icon: Globe, color: 'text-blue-400' },
];

const CODING_PREP_LINKS = [
  { label: 'Coding Study Material', to: '/coding-study-material', icon: Terminal, color: 'text-emerald-400' },
  { label: 'Coding Calendar', to: '/coding-calendar', icon: CalendarDays, color: 'text-sky-400' },
  { label: 'GATE Study & Quizzes', to: '/gate-study', icon: Target, color: 'text-amber-400' },
  { label: 'Placement Preparation', to: '/placement-preparation', icon: Rocket, color: 'text-rose-400' },
  { label: 'Fresher Job Roadmap', to: '/roadmaps/fresher-job-guide', icon: Compass, color: 'text-indigo-400' },
  { label: 'ATS Friendly Resume', to: '/ats-friendly-resume', icon: FileCheck2, color: 'text-teal-400' },
];

const TOOLS_INFO_LINKS = [
  { label: 'Student Dashboard', to: '/dashboard', icon: LayoutDashboard, color: 'text-sky-400' },
  { label: 'CGPA Calculator', to: '/cgpa-calculator', icon: Calculator, color: 'text-emerald-400' },
  { label: 'Scholarships Portal', to: '/scholarship-portal', icon: Trophy, color: 'text-amber-400' },
  { label: 'Jobs & Opportunities', to: '/opportunities', icon: Briefcase, color: 'text-blue-400' },
  { label: 'Useful Websites', to: '/useful-websites', icon: Link2, color: 'text-cyan-400' },
  { label: '500+ AI Tools', to: '/useful-ai-tools', icon: Sparkles, color: 'text-purple-400' },
  { label: 'Premium Content', to: '/premium-content', icon: Crown, color: 'text-yellow-400' },
  { label: 'Contributors Wall', to: '/notes-contributors', icon: Users, color: 'text-pink-400' },
  { label: 'About College Study', to: '/about', icon: Info, color: 'text-slate-300' },
  { label: 'Privacy Policy', to: '/privacy-policy', icon: ShieldCheck, color: 'text-emerald-400' },
  { label: 'Terms of Service', to: '/terms-of-service', icon: FileText, color: 'text-sky-400' },
];

interface FooterProps {
  forceRender?: boolean;
}

const Footer = ({ forceRender = false }: FooterProps) => {
  const navigate = useNavigate();
  const location = useLocation();
  const isInsideFooterHost = useIsInsideFooterHost();
  const isHomePage = location.pathname.replace(/\/+$/, '') === '' || location.pathname === '/';

  // AppLayout renders a single centralized Footer for all routed pages.
  // Skip duplicate page-level <Footer /> instances when hosted inside AppLayout.
  if (isInsideFooterHost && !forceRender) {
    return null;
  }

  const handleNavigation = (path: string) => {
    const mainEl = document.querySelector('main');
    if (mainEl) mainEl.scrollTo({ top: 0, behavior: 'auto' });
    window.scrollTo({ top: 0, behavior: 'auto' });
    navigate(path);
  };

  return (
    <footer
      className={
        isHomePage
          ? 'bg-slate-950 border-t border-slate-800/80 py-12 text-xs text-slate-300 mt-auto w-full font-sans antialiased'
          : 'relative overflow-hidden bg-slate-950/80 backdrop-blur-md border-t border-white/10 py-12 text-xs text-slate-300 mt-auto w-full font-sans antialiased'
      }
    >
      {!isHomePage && (
        <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden" aria-hidden="true">
          <div
            className="absolute inset-0 opacity-[0.06]"
            style={{
              backgroundImage:
                'linear-gradient(to right, #93c5fd 1px, transparent 1px), linear-gradient(to bottom, #93c5fd 1px, transparent 1px)',
              backgroundSize: '36px 36px',
            }}
          />
          <svg
            className="absolute bottom-0 left-0 w-full h-[180px]"
            viewBox="0 0 1440 220"
            preserveAspectRatio="none"
          >
            <path
              fill="currentColor"
              className="text-blue-500/[0.14]"
              d="M0,96L80,112C160,128,320,160,480,154.7C640,149,800,107,960,96C1120,85,1280,107,1360,117.3L1440,128L1440,220L0,220Z"
            />
            <path
              fill="currentColor"
              className="text-sky-400/[0.10]"
              d="M0,160L60,144C120,128,240,96,360,106.7C480,117,600,171,720,176C840,181,960,139,1080,122.7C1200,107,1320,117,1380,122.7L1440,128L1440,220L0,220Z"
            />
          </svg>
        </div>
      )}

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Main Grid matching Qwik Save clean 12-col layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
          {/* Left Brand & Badges Column */}
          <div className="lg:col-span-4 space-y-4">
            <button
              type="button"
              onClick={() => handleNavigation('/')}
              className="flex items-center gap-3 text-left cursor-pointer group"
            >
              <div className="bg-white p-1.5 rounded-md shadow-sm inline-flex items-center justify-center shrink-0">
                <img
                  src="/lovable-uploads/f3b6ce00-a0ff-4b44-bbdb-ab5640339741.png"
                  alt="College Study"
                  className="h-9 w-auto object-contain"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                />
              </div>
              <div>
                <span className="text-lg font-black text-white tracking-wide block leading-none group-hover:text-sky-300 transition-colors">
                  College Study
                </span>
                <span className="text-[10px] text-sky-400 font-semibold uppercase tracking-wider mt-1 block">
                  Your Study Hub
                </span>
              </div>
            </button>

            <p className="text-[11px] text-slate-400 leading-relaxed max-w-sm">
              <strong className="text-slate-200 font-semibold">College Study</strong> — Empowering 5,000+ students with curated handwritten notes, PYQs, coding calendars, GATE prep, CGPA tools, scholarships &amp; placement roadmaps.
            </p>

            {/* Stacked bordered badges (Qwik Save style) */}
            <div className="flex flex-col gap-2 max-w-xs">
              <a
                href="mailto:collegestudy.support@gmail.com"
                className="inline-flex items-center justify-between gap-2 bg-white/[0.06] hover:bg-white/[0.11] border border-white/10 rounded-[4px] px-3 py-1.5 text-[11px] font-medium text-slate-200 transition-colors"
                title="collegestudy.support@gmail.com"
              >
                <span className="inline-flex items-center gap-2 min-w-0">
                  <Mail className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                  <span className="truncate">collegestudy.support@gmail.com</span>
                </span>
                <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              </a>

              <a
                href="https://qwiksave.vercel.app/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-between gap-2 bg-white/[0.04] hover:bg-white/[0.09] border border-white/10 rounded-[4px] px-3 py-1.5 text-[11px] font-semibold text-slate-200 transition-colors"
              >
                <span className="inline-flex items-center gap-2">
                  <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>Partnered with Qwik Save Tools</span>
                </span>
                <ExternalLink className="w-3 h-3 text-sky-400 shrink-0" />
              </a>
            </div>
          </div>

          {/* Right Link Columns */}
          <div className="lg:col-span-8 grid grid-cols-2 sm:grid-cols-3 gap-8">
            {/* Academic Notes */}
            <div>
              <h4 className="font-bold text-white text-xs uppercase tracking-wider mb-3">
                Academic Notes
              </h4>
              <ul className="space-y-2.5 text-xs">
                {NOTES_LINKS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <li key={item.to}>
                      <button
                        type="button"
                        onClick={() => handleNavigation(item.to)}
                        className="text-left text-slate-300 hover:text-white hover:underline transition-colors flex items-center gap-2 cursor-pointer"
                      >
                        <Icon className={`w-3.5 h-3.5 shrink-0 ${item.color}`} />
                        <span>{item.label}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>

            {/* Coding & Career Prep */}
            <div>
              <h4 className="font-bold text-white text-xs uppercase tracking-wider mb-3">
                Coding &amp; Career Prep
              </h4>
              <ul className="space-y-2.5 text-xs">
                {CODING_PREP_LINKS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <li key={item.to}>
                      <button
                        type="button"
                        onClick={() => handleNavigation(item.to)}
                        className="text-left text-slate-300 hover:text-white hover:underline transition-colors flex items-center gap-2 cursor-pointer"
                      >
                        <Icon className={`w-3.5 h-3.5 shrink-0 ${item.color}`} />
                        <span>{item.label}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>

            {/* Tools & Information */}
            <div className="col-span-2 sm:col-span-1">
              <h4 className="font-bold text-white text-xs uppercase tracking-wider mb-3">
                Tools &amp; Information
              </h4>
              <ul className="grid grid-cols-2 sm:grid-cols-1 gap-x-4 gap-y-2.5 text-xs">
                {TOOLS_INFO_LINKS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <li key={item.to}>
                      <button
                        type="button"
                        onClick={() => handleNavigation(item.to)}
                        className="text-left text-slate-300 hover:text-white hover:underline transition-colors flex items-center gap-2 cursor-pointer"
                      >
                        <Icon className={`w-3.5 h-3.5 shrink-0 ${item.color}`} />
                        <span>{item.label}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </div>

        {/* Bottom Legal & Trust Bar (extra horizontal/bottom clearance avoids floating buttons overlap) */}
        <div className="pt-6 pb-16 sm:pb-4 sm:px-14 lg:px-16 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] text-slate-400">
          <p className="text-center sm:text-left">
            &copy; {new Date().getFullYear()} College Study. Built with precision by{' '}
            <button
              type="button"
              onClick={() => handleNavigation('/about')}
              className="text-white font-medium hover:underline cursor-pointer"
            >
              Priyal Kumar
            </button>
            . All rights reserved.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 text-slate-400">
            <span>Free Student Resources</span>
            <span>&bull;</span>
            <span>High-Speed R2 CDN</span>
            <span>&bull;</span>
            <span>No Ad Tracking</span>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
