// Footer: platform footer containing quick links, policies, and acknowledgments
import { useNavigate } from 'react-router-dom';
import { Mail, Heart, ExternalLink } from 'lucide-react';

const NOTES_LINKS = [
  { label: 'All Courses', to: '/notes' },
  { label: 'B.Tech Notes', to: '/btech-notes' },
  { label: 'BBA Notes', to: '/bba-notes' },
  { label: 'MBA Notes', to: '/mba-notes' },
  { label: 'BS-MS Notes', to: '/bsms-notes' },
  { label: 'B.Pharma Notes', to: '/bpharma-notes' },
  { label: 'DSA Notes', to: '/dsa-notes' },
  { label: 'Web Dev Notes', to: '/web-development-notes' },
];

const CODING_PREP_LINKS = [
  { label: 'Coding Study', to: '/coding-study-material' },
  { label: 'Coding Calendar', to: '/coding-calendar' },
  { label: 'GATE Study', to: '/gate-study' },
  { label: 'Placement Prep', to: '/placement-preparation' },
  { label: 'Fresher Roadmap', to: '/roadmaps/fresher-job-guide' },
  { label: 'ATS Resume', to: '/ats-friendly-resume' },
];

const TOOLS_PORTAL_LINKS = [
  { label: 'Dashboard', to: '/dashboard' },
  { label: 'CGPA Calculator', to: '/cgpa-calculator' },
  { label: 'Scholarships', to: '/scholarship-portal' },
  { label: 'Opportunities', to: '/opportunities' },
  { label: 'Useful Websites', to: '/useful-websites' },
  { label: '500+ AI Tools', to: '/useful-ai-tools' },
  { label: 'Premium Content', to: '/premium-content' },
  { label: 'Contributors', to: '/notes-contributors' },
];

const Footer = () => {
  const navigate = useNavigate();

  const handleNavigation = (path: string) => {
    const mainEl = document.querySelector('main');
    if (mainEl) mainEl.scrollTo({ top: 0, behavior: 'auto' });
    window.scrollTo({ top: 0, behavior: 'auto' });
    navigate(path);
  };

  return (
    <footer className="bg-slate-950 border-t border-slate-900 py-10 sm:py-12 text-slate-400 mt-auto w-full font-sans antialiased">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-8 lg:gap-6">
          {/* Brand & Logo with Crisp High-Contrast Backdrop */}
          <div className="lg:col-span-3 space-y-3.5">
            <div className="flex items-center gap-3">
              <div className="bg-white p-1.5 rounded-md shadow-sm inline-flex items-center justify-center shrink-0">
                <img
                  src="/lovable-uploads/f3b6ce00-a0ff-4b44-bbdb-ab5640339741.png"
                  alt="College Study"
                  className="h-8 w-auto object-contain"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                />
              </div>
              <div>
                <span className="text-lg font-black text-white tracking-wide block leading-none">
                  College Study
                </span>
                <span className="text-[10px] text-sky-400 font-semibold uppercase tracking-wider mt-1 block">
                  Your Study Hub
                </span>
              </div>
            </div>
            <p className="text-slate-400 leading-relaxed text-xs max-w-xs">
              Empowering students with curated notes, PYQs, coding calendars, GATE prep, scholarships &amp; career portals.
            </p>
            <div className="text-[11px] flex items-center gap-1.5 text-slate-500 font-medium">
              Made with <Heart className="h-3 w-3 text-rose-500 fill-rose-500" /> for the student community.
            </div>
          </div>

          {/* Academic Notes Links */}
          <div className="lg:col-span-3">
            <h3 className="font-bold text-indigo-400 mb-3 uppercase tracking-wider text-[11px]">
              Academic Notes
            </h3>
            <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
              {NOTES_LINKS.map((item) => (
                <button
                  key={item.to}
                  type="button"
                  onClick={() => handleNavigation(item.to)}
                  className="text-left text-slate-300/90 hover:text-white transition-colors truncate cursor-pointer"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {/* Coding & Career Prep Links */}
          <div className="lg:col-span-2">
            <h3 className="font-bold text-sky-400 mb-3 uppercase tracking-wider text-[11px]">
              Coding &amp; Prep
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-1 gap-x-3 gap-y-1.5 text-xs">
              {CODING_PREP_LINKS.map((item) => (
                <button
                  key={item.to}
                  type="button"
                  onClick={() => handleNavigation(item.to)}
                  className="text-left text-slate-300/90 hover:text-white transition-colors truncate cursor-pointer"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {/* Tools & Portals Links */}
          <div className="lg:col-span-2">
            <h3 className="font-bold text-emerald-400 mb-3 uppercase tracking-wider text-[11px]">
              Tools &amp; Portals
            </h3>
            <div className="grid grid-cols-2 lg:grid-cols-1 gap-x-3 gap-y-1.5 text-xs">
              {TOOLS_PORTAL_LINKS.map((item) => (
                <button
                  key={item.to}
                  type="button"
                  onClick={() => handleNavigation(item.to)}
                  className="text-left text-slate-300/90 hover:text-white transition-colors truncate cursor-pointer"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {/* Support & Partner */}
          <div className="lg:col-span-2 space-y-3">
            <h3 className="font-bold text-amber-400 mb-3 uppercase tracking-wider text-[11px]">
              Support &amp; More
            </h3>
            <div className="space-y-2 text-xs">
              <a
                href="mailto:collegestudy.support@gmail.com"
                className="flex items-start gap-2 text-slate-300/90 hover:text-white transition-colors break-all"
              >
                <Mail className="h-3.5 w-3.5 text-slate-400 mt-0.5 shrink-0" />
                <span>collegestudy.support@gmail.com</span>
              </a>
              <button
                type="button"
                onClick={() => handleNavigation('/about')}
                className="block text-left text-slate-300/90 hover:text-white transition-colors cursor-pointer"
              >
                About College Study
              </button>
              <a
                href="https://qwiksave.vercel.app/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-sky-400 hover:text-sky-300 font-semibold transition-colors"
              >
                <span>Qwik Save Tools</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </div>
        </div>

        {/* Bottom Copyright & Policies */}
        <div className="border-t border-slate-900 mt-8 pt-5 text-[11px] text-slate-500 flex flex-col sm:flex-row justify-between items-center gap-3">
          <p>&copy; {new Date().getFullYear()} College Study. All rights reserved.</p>
          <div className="flex flex-wrap items-center gap-5">
            <button
              type="button"
              onClick={() => handleNavigation('/privacy-policy')}
              className="hover:text-white hover:underline cursor-pointer transition-colors"
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => handleNavigation('/terms-of-service')}
              className="hover:text-white hover:underline cursor-pointer transition-colors"
            >
              Terms of Service
            </button>
            <button
              type="button"
              onClick={() => handleNavigation('/about')}
              className="hover:text-white hover:underline cursor-pointer transition-colors"
            <span className="hover:text-white hover:underline cursor-pointer transition-colors" onClick={() => handleNavigation("/terms")}>Terms of Service</span>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
// Reviewed: academic catalog & interface consistency check (v2.0.33)
// Reviewed: academic catalog & interface consistency check (v2.1.308)
