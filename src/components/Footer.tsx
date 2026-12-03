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
            <h3 className="font-extrabold text-white mb-6 uppercase tracking-widest text-xs text-indigo-400">Quick Links</h3>
            <div className="space-y-3 text-sm">
              <div className="hover:text-white cursor-pointer transition-colors flex items-center gap-1.5" onClick={() => handleNavigation("/notes")}>
                <span>Study Notes</span>
              </div>
              <div className="hover:text-white cursor-pointer transition-colors flex items-center gap-1.5" onClick={() => handleNavigation("/opportunities")}>
                <span>Job Openings</span>
              </div>
              <div className="hover:text-white cursor-pointer transition-colors flex items-center gap-1.5" onClick={() => handleNavigation("/scholarship-portal")}>
                <span>Scholarships</span>
              </div>
              <div className="hover:text-white cursor-pointer transition-colors flex items-center gap-1.5" onClick={() => handleNavigation("/cgpa-calculator")}>
                <span>CGPA Calculator</span>
              </div>
            </div>
          </div>

          {/* Premium Packs Column */}
          <div>
            <h3 className="font-extrabold text-white mb-6 uppercase tracking-widest text-xs text-sky-400">Premium Packs</h3>
            <div className="space-y-3 text-sm">
              <div className="hover:text-white cursor-pointer transition-colors flex items-center gap-1.5" onClick={() => handleNavigation("/premium-content")}>
                <span>Career Pages Directory</span>
              </div>
              <div className="hover:text-white cursor-pointer transition-colors flex items-center gap-1.5" onClick={() => handleNavigation("/premium-content")}>
                <span>HR Contacts Directory</span>
              </div>
              <div className="hover:text-white cursor-pointer transition-colors flex items-center gap-1.5" onClick={() => handleNavigation("/ats-friendly-resume")}>
                <span>ATS Resume Builder</span>
              </div>
              <div className="hover:text-white cursor-pointer transition-colors flex items-center gap-1.5" onClick={() => handleNavigation("/premium-content")}>
                <span>Placement Roadmap</span>
              </div>
            </div>
          </div>

          {/* Help & Support Column */}
          <div>
            <h3 className="font-extrabold text-white mb-6 uppercase tracking-widest text-xs text-emerald-400">Support</h3>
            <div className="space-y-4 text-sm">
              <div className="flex items-start gap-2.5">
                <Mail className="h-4 w-4 text-slate-400 mt-0.5 shrink-0" />
                <div>
                  <p className="text-slate-355 hover:text-white transition-colors cursor-pointer font-semibold break-all" onClick={() => window.open('mailto:collegestudy.support@gmail.com')}>
                    collegestudy.support@gmail.com
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">For queries & verification support</p>
                </div>
              </div>
              <div className="hover:text-white cursor-pointer transition-colors flex items-center gap-1.5" onClick={() => handleNavigation("/about")}>
                <HelpCircle className="h-4 w-4 text-slate-400" />
                <span>About College Study Platform</span>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="border-t border-slate-900 mt-12 pt-8 text-xs text-slate-500 flex flex-col md:flex-row justify-between items-center gap-4">
          <p>&copy; {new Date().getFullYear()} College Study Hub. All rights reserved.</p>
          <div className="flex gap-6">
            <span className="hover:text-white hover:underline cursor-pointer transition-colors" onClick={() => handleNavigation("/privacy")}>Privacy Policy</span>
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
