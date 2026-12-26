// Navigation: global top navbar with student dashboard and solid dark professional mobile drawer
import { useState } from 'react';
import {
  Menu, Moon, Sun, LogOut, Home,
  BookOpen, Calculator,
  Users, Award, Briefcase, Info,
  Shield, Crown, Lock, Trophy, ChevronRight, Globe,
  Clock, AlertCircle, Calendar
} from 'lucide-react';
import { useTheme } from '@/providers/ThemeProvider';
import { useAuth } from '@/contexts/AuthContext';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import ProfileDropdown from './ProfileDropdown';
import NotificationBell from './NotificationBell';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ReportIssueModal } from './ReportIssueModal';
import QwikSaveBanner from './QwikSaveBanner';

interface NavbarProps {
  onOpenAuth?: (mode: 'signin' | 'signup') => void;
}

interface DrawerNavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
}

const Navbar = ({ onOpenAuth }: NavbarProps) => {
  const { theme, toggleTheme } = useTheme();
  const { user, signOut, isAdmin, isOwner, approvalStatus, avatarUrl: ctxAvatarUrl } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);
  const [reportIssueOpen, setReportIssueOpen] = useState(false);

  const isActive = (path: string) => {
    if (path === '/') return location.pathname === '/';
    return location.pathname === path || location.pathname.startsWith(`${path}/`);
  };
  const isApproved = !!user && approvalStatus === 'approved';
  const isPending = !!user && approvalStatus === 'pending';

  // Uniform grouped navigation items for mobile drawer
  const exploreItems: DrawerNavItem[] = isApproved
    ? [
        { href: '/', label: 'Home', icon: Home },
        { href: '/gate-study', label: 'GATE Study & Quizzes', icon: Trophy },
        { href: '/useful-websites', label: 'Useful Websites', icon: Globe },
        { href: '/cgpa-calculator', label: 'CGPA Calculator', icon: Calculator },
        { href: '/scholarship-portal', label: 'Scholarships', icon: Award },
        { href: '/premium-content', label: 'Premium Content', icon: Lock, badge: 'PRO' },
      ]
    : [
        { href: '/', label: 'Home', icon: Home },
        { href: '/notes', label: 'Curated Notes & PYQs', icon: BookOpen },
        { href: '/coding-calendar', label: 'Coding Calendar', icon: Calendar },
        { href: '/gate-study', label: 'GATE Study & Quizzes', icon: Trophy },
        { href: '/cgpa-calculator', label: 'CGPA Calculator', icon: Calculator },
        { href: '/opportunities', label: 'Jobs & Opportunities', icon: Briefcase },
        { href: '/scholarship-portal', label: 'Scholarships', icon: Award },
      ];

  const communityItems: DrawerNavItem[] = isApproved
    ? [
        { href: '/notes-contributors', label: 'Contributors & Admins', icon: Users },
        { href: '/about', label: 'About College Study', icon: Info },
      ]
    : [
        { href: '/about', label: 'About College Study', icon: Info },
      ];

  const adminItems: DrawerNavItem[] = [
    ...(isAdmin ? [{ href: '/admin-portal', label: 'Admin Portal', icon: Shield, badge: 'ADMIN' }] : []),
    ...(isOwner ? [{ href: '/owner-dashboard', label: 'Owner Dashboard', icon: Crown, badge: 'OWNER' }] : []),
  ];

  const firstName = user?.user_metadata?.first_name || 'User';
  const resolvedAvatar = (
    ctxAvatarUrl ||
    (user?.id ? (() => { try { return sessionStorage.getItem(`cached_avatar_${user.id}`) || localStorage.getItem(`csh_avatar_${user.id}`); } catch { return ''; } })() : '') ||
    user?.user_metadata?.avatar_url ||
    user?.user_metadata?.picture ||
    ''
  ).trim();

  const renderDrawerLink = (item: DrawerNavItem) => {
    const active = isActive(item.href);
    const Icon = item.icon;
    return (
      <Link
        key={item.href}
        to={item.href}
        onClick={() => setIsOpen(false)}
        className={`relative flex items-center gap-3 h-11 px-3 rounded-lg text-[13px] transition-colors border ${
          active
            ? 'bg-slate-800 border-slate-700 text-white font-semibold'
            : 'bg-transparent border-transparent text-slate-300 hover:bg-slate-900 hover:text-white font-medium'
        }`}
      >
        {active && (
          <span className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-sm bg-white" />
        )}
        <div
          className={`w-8 h-8 rounded-md flex items-center justify-center shrink-0 border transition-colors ${
            active
              ? 'bg-slate-700 border-slate-600 text-white'
              : 'bg-slate-900 border-slate-800 text-slate-400'
          }`}
        >
          <Icon className="h-4 w-4" />
        </div>
        <span className="flex-1 truncate">{item.label}</span>
        {item.badge && (
          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-300 uppercase tracking-wider shrink-0">
            {item.badge}
          </span>
        )}
        <ChevronRight className={`h-3.5 w-3.5 shrink-0 ${active ? 'text-white' : 'text-slate-600'}`} />
      </Link>
    );
  };

  return (
    <>
      <header className="sticky top-0 inset-x-0 z-[120] w-full shrink-0">
        <QwikSaveBanner />
        <nav className="bg-white/95 dark:bg-slate-950/95 backdrop-blur-md border-b border-gray-200 dark:border-slate-800 shadow-xs w-full transition-colors duration-200">
          <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
            <div className="flex justify-between items-center h-16">

              {/* Left: Platform Logo (Clicking navigates to Home) */}
              <div className="flex items-center">
                <Link to="/" className="flex items-center space-x-2 mr-2 sm:mr-6 shrink-0" title="College Study Hub">
                  <img
                    src="/lovable-uploads/f3b6ce00-a0ff-4b44-bbdb-ab5640339741.png"
                    alt="College Study Hub"
                    className="h-7 sm:h-8 md:h-10 w-auto max-w-[120px] xs:max-w-none object-contain block"
                  />
                </Link>
              </div>

              {/* Desktop Menu */}
              <div className="hidden md:flex items-center space-x-5 lg:space-x-6 flex-1 justify-start">
                {isApproved && (
                  <>
                    <Link
                      to="/dashboard"
                      className={`text-sm font-medium transition-colors relative group py-1 ${
                        isActive('/dashboard') ? 'text-primary font-bold' : 'text-foreground/80 hover:text-foreground'
                      }`}
                    >
                      Explore Dashboard
                      <span className={`absolute bottom-0 left-0 w-full h-0.5 bg-primary transform transition-transform duration-300 origin-left ${
                        isActive('/dashboard') ? 'scale-x-100' : 'scale-x-0 group-hover:scale-x-100'
                      }`} />
                    </Link>
                    <Link
                      to="/notes"
                      className={`text-sm font-medium transition-colors relative group py-1 ${
                        isActive('/notes') ? 'text-primary font-bold' : 'text-foreground/80 hover:text-foreground'
                      }`}
                    >
                      Curated Notes
                      <span className={`absolute bottom-0 left-0 w-full h-0.5 bg-primary transform transition-transform duration-300 origin-left ${
                        isActive('/notes') ? 'scale-x-100' : 'scale-x-0 group-hover:scale-x-100'
                      }`} />
                    </Link>
                    <Link
                      to="/coding-space"
                      className={`text-sm font-medium transition-colors relative group py-1 ${
                        isActive('/coding-space') || isActive('/coding-calendar') ? 'text-primary font-bold' : 'text-foreground/80 hover:text-foreground'
                      }`}
                    >
                      Coding Calendar
                      <span className={`absolute bottom-0 left-0 w-full h-0.5 bg-primary transform transition-transform duration-300 origin-left ${
                        isActive('/coding-space') || isActive('/coding-calendar') ? 'scale-x-100' : 'scale-x-0 group-hover:scale-x-100'
                      }`} />
                    </Link>
                    <Link
                      to="/useful-websites"
                      className={`text-sm font-medium transition-colors relative group py-1 ${
                        isActive('/useful-websites') ? 'text-primary font-bold' : 'text-foreground/80 hover:text-foreground'
                      }`}
                    >
                      Useful Websites
                      <span className={`absolute bottom-0 left-0 w-full h-0.5 bg-primary transform transition-transform duration-300 origin-left ${
                        isActive('/useful-websites') ? 'scale-x-100' : 'scale-x-0 group-hover:scale-x-100'
                      }`} />
                    </Link>
                  </>
                )}

                {isPending && (
                  <Link
                    to="/pending-approval"
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 hover:bg-amber-500/25 text-amber-600 dark:text-amber-400 border border-amber-500/30 text-xs font-bold transition-all shadow-xs"
                  >
                    <Clock className="w-3.5 h-3.5 animate-pulse" />
                    <span>Pending Approval</span>
                  </Link>
                )}

                <Link
                  to="/about"
                  className={`text-sm font-medium transition-colors relative group py-1 ${
                    isActive('/about') ? 'text-primary font-bold' : 'text-foreground/80 hover:text-foreground'
                  }`}
                >
                  About
                  <span className={`absolute bottom-0 left-0 w-full h-0.5 bg-primary transform transition-transform duration-300 origin-left ${
                    isActive('/about') ? 'scale-x-100' : 'scale-x-0 group-hover:scale-x-100'
                  }`} />
                </Link>
              </div>

              {/* Right Section: Desktop Auth/Actions & Mobile Header Actions */}
              <div className="flex items-center gap-2 sm:gap-2.5">
                {user && (
                  <button
                    onClick={() => setReportIssueOpen(true)}
                    className="hidden md:inline-flex items-center gap-1.5 h-8 px-2.5 rounded-sm border border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-700 dark:text-slate-300 hover:text-amber-600 dark:hover:text-amber-400 hover:border-amber-400/50 hover:bg-amber-50/50 dark:hover:bg-amber-950/20 transition-all shadow-xs cursor-pointer"
                    title="Report any issue, glitch or missing notes directly to the support team"
                  >
                    <AlertCircle className="w-3.5 h-3.5 text-amber-500" />
                    <span>Report Issue</span>
                  </button>
                )}

                {user && (
                  <div className="hidden md:block">
                    <NotificationBell />
                  </div>
                )}

                {/* Desktop Theme Toggle & Auth */}
                <div className="hidden md:flex items-center gap-2">
                  <button
                    onClick={toggleTheme}
                    className="h-8 w-8 rounded-sm flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 transition-colors cursor-pointer"
                    aria-label="Toggle theme"
                    title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                  >
                    {theme === 'dark' ? <Sun className="h-4 w-4 text-amber-500" /> : <Moon className="h-4 w-4 text-slate-700 dark:text-slate-300" />}
                  </button>
                  {!user ? (
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => onOpenAuth ? onOpenAuth('signin') : navigate('/auth')}
                        className="h-8 px-3.5 text-xs font-semibold rounded-sm border border-slate-300 dark:border-slate-700 bg-white/80 dark:bg-slate-900/80 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 shadow-xs transition-all active:scale-95 flex items-center justify-center cursor-pointer"
                      >
                        Login
                      </button>
                      <button
                        onClick={() => onOpenAuth ? onOpenAuth('signup') : navigate('/auth')}
                        className="h-8 px-3.5 text-xs font-semibold rounded-sm bg-slate-900 hover:bg-black text-white dark:bg-emerald-600 dark:hover:bg-emerald-700 shadow-xs transition-all active:scale-95 flex items-center justify-center cursor-pointer"
                      >
                        Get Started
                      </button>
                    </div>
                  ) : (
                    <ProfileDropdown />
                  )}
                </div>

                {/* ── Mobile Top Header Actions ── */}
                <div className="md:hidden flex items-center gap-1.5 shrink-0">
                  {user && (
                    <Link
                      to="/useful-websites"
                      className={`flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-semibold transition-colors shrink-0 whitespace-nowrap ${
                        isActive('/useful-websites')
                          ? 'bg-blue-600/15 text-blue-600 dark:text-blue-400 font-bold'
                          : 'text-slate-700 dark:text-slate-200 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                      title="Useful Websites & Portals"
                      aria-label="Useful Websites"
                    >
                      <Globe className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                      <span className="text-[11px] font-bold whitespace-nowrap hidden sm:inline">Websites</span>
                    </Link>
                  )}

                  {user && <NotificationBell />}

                  <button
                    onClick={toggleTheme}
                    className="h-8 w-8 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                    aria-label="Toggle theme"
                  >
                    {theme === 'dark' ? <Sun className="h-4 w-4 text-amber-500" /> : <Moon className="h-4 w-4 text-slate-700 dark:text-slate-300" />}
                  </button>

                  {/* Solid Dark Professional Mobile Drawer */}
                  <Sheet open={isOpen} onOpenChange={setIsOpen}>
                    <SheetTrigger asChild>
                      <button className="h-8 w-8 rounded-lg flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 focus:outline-none cursor-pointer" aria-label="Menu">
                        <Menu className="h-5 w-5" />
                      </button>
                    </SheetTrigger>
                    <SheetContent
                      side="right"
                      className="w-[84vw] max-w-[320px] p-0 flex flex-col h-[100dvh] bg-slate-950 text-slate-100 border-l border-slate-800 z-[200] [&>button]:text-slate-400 [&>button]:hover:text-white [&>button]:hover:bg-slate-800"
                    >
                      {/* Solid Dark Header */}
                      <SheetHeader className="px-4 py-4 pr-12 border-b border-slate-800 bg-slate-950 shrink-0">
                        <SheetTitle className="text-left flex items-center gap-3">
                          <div className="h-9 w-9 rounded-md bg-white flex items-center justify-center shrink-0 p-1">
                            <img
                              src="/lovable-uploads/f3b6ce00-a0ff-4b44-bbdb-ab5640339741.png"
                              alt="College Study"
                              className="h-full w-full object-contain"
                            />
                          </div>
                          <div className="min-w-0 leading-tight">
                            <span className="block text-sm font-bold tracking-wide text-white truncate">
                              College Study
                            </span>
                            <span className="block text-[10px] font-medium uppercase tracking-widest text-slate-400 mt-0.5">
                              Academic Platform
                            </span>
                          </div>
                        </SheetTitle>
                      </SheetHeader>

                      {/* Scrollable Navigation Body */}
                      <div className="flex-1 overflow-y-auto overscroll-contain px-3 py-4 space-y-5 bg-slate-950">
                        {/* Profile Card (Signed-in Users) */}
                        {user && (
                          <Link
                            to="/profile"
                            onClick={() => setIsOpen(false)}
                            className="flex items-center gap-3 p-3 rounded-lg bg-slate-900 hover:bg-slate-800/90 border border-slate-800 transition-colors"
                          >
                            <Avatar className="h-9 w-9 shrink-0 border border-slate-700">
                              <AvatarImage src={resolvedAvatar} referrerPolicy="no-referrer" className="object-cover" />
                              <AvatarFallback className="text-xs font-bold bg-slate-800 text-slate-200">
                                {user.user_metadata?.first_name?.[0] || 'U'}
                              </AvatarFallback>
                            </Avatar>
                            <div className="min-w-0 flex-1 leading-tight">
                              <p className="font-semibold text-[13px] truncate text-white">{firstName}</p>
                              <p className="text-[11px] text-slate-400 truncate mt-0.5">{user.email}</p>
                            </div>
                            <ChevronRight className="h-4 w-4 text-slate-500 shrink-0" />
                          </Link>
                        )}

                        {/* Navigation Section */}
                        <div>
                          <p className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-widest text-slate-500">
                            {isApproved ? 'Navigation' : 'Explore'}
                          </p>
                          <div className="flex flex-col gap-1">
                            {exploreItems.map(renderDrawerLink)}
                          </div>
                        </div>

                        {/* Community & Support Section */}
                        <div className="pt-2 border-t border-slate-800/80">
                          <p className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-widest text-slate-500">
                            More
                          </p>
                          <div className="flex flex-col gap-1">
                            {communityItems.map(renderDrawerLink)}
                            {user && (
                              <button
                                onClick={() => {
                                  setIsOpen(false);
                                  setReportIssueOpen(true);
                                }}
                                className="flex items-center gap-3 h-11 px-3 rounded-lg text-[13px] font-medium text-slate-300 hover:bg-slate-900 hover:text-white border border-transparent transition-colors text-left cursor-pointer w-full"
                              >
                                <div className="w-8 h-8 rounded-md bg-slate-900 border border-slate-800 flex items-center justify-center shrink-0 text-slate-400">
                                  <AlertCircle className="h-4 w-4" />
                                </div>
                                <span className="flex-1 truncate">Report Issue</span>
                                <ChevronRight className="h-3.5 w-3.5 text-slate-600 shrink-0" />
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Administration Section */}
                        {adminItems.length > 0 && (
                          <div className="pt-2 border-t border-slate-800/80">
                            <p className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-widest text-slate-500">
                              Administration
                            </p>
                            <div className="flex flex-col gap-1">
                              {adminItems.map(renderDrawerLink)}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Solid Dark Footer */}
                      <div className="shrink-0 px-3.5 py-3.5 border-t border-slate-800 bg-slate-900/90 pb-[calc(0.875rem+env(safe-area-inset-bottom,0px))]">
                        {user ? (
                          <button
                            onClick={() => { setIsOpen(false); signOut(); }}
                            className="w-full h-11 flex items-center justify-center gap-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 text-[13px] font-semibold transition-colors cursor-pointer"
                          >
                            <LogOut className="h-4 w-4 text-slate-300" />
                            <span>Sign Out</span>
                          </button>
                        ) : (
                          <div className="grid grid-cols-2 gap-2.5">
                            <button
                              onClick={() => { setIsOpen(false); if (onOpenAuth) onOpenAuth('signin'); else navigate('/auth'); }}
                              className="h-11 px-3 text-[13px] font-semibold rounded-lg border border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800 hover:text-white text-center transition-colors cursor-pointer"
                            >
                              Login
                            </button>
                            <button
                              onClick={() => { setIsOpen(false); if (onOpenAuth) onOpenAuth('signup'); else navigate('/auth'); }}
                              className="h-11 px-3 text-[13px] font-semibold rounded-lg bg-white text-slate-950 hover:bg-slate-200 text-center transition-colors cursor-pointer"
                            >
                              Join Free
                            </button>
                          </div>
                        )}
                      </div>
                    </SheetContent>
                  </Sheet>
                </div>
              </div>
            </div>
          </div>
        </nav>
      </header>

      {/* Global Report Issue Modal */}
      <ReportIssueModal
        isOpen={reportIssueOpen}
        onClose={() => setReportIssueOpen(false)}
      />
    </>
  );
};

export default Navbar;
// Reviewed: academic catalog & interface consistency check (v2.0.38)
// Reviewed: academic catalog & interface consistency check (v2.1.313)
