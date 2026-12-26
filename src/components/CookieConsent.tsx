// Compliance: sleek bottom horizontal cookie consent bar with local preference storage
import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { Cookie, X } from 'lucide-react';

const CookieConsent = () => {
  const { user, approvalStatus, isProfileComplete } = useAuth();
  const [showConsent, setShowConsent] = useState(false);
  const hasMobileBottomNav = !!user && approvalStatus === 'approved' && isProfileComplete;

  useEffect(() => {
    try {
      const consent = localStorage.getItem('cookie-consent');
      if (!consent) {
        const timer = setTimeout(() => {
          setShowConsent(true);
        }, 900);
        return () => clearTimeout(timer);
      }
    } catch {
      // Ignore storage error
    }
  }, []);

  const handleAccept = (e?: React.MouseEvent | React.TouchEvent) => {
    if (e) e.stopPropagation();
    try {
      localStorage.setItem('cookie-consent', 'accepted');
    } catch {
      // Ignore storage error
    }
    setShowConsent(false);
  };

  const handleReject = (e?: React.MouseEvent | React.TouchEvent) => {
    if (e) e.stopPropagation();
    try {
      localStorage.setItem('cookie-consent', 'rejected');
    } catch {
      // Ignore storage error
    }
    setShowConsent(false);
  };

  return (
    <AnimatePresence>
      {showConsent && (
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 40 }}
          transition={{ duration: 0.45, ease: 'easeOut' }}
          role="region"
          aria-label="Cookie consent"
          className={`fixed ${hasMobileBottomNav ? 'bottom-[74px] md:bottom-3' : 'bottom-2 sm:bottom-3'} left-2 right-2 sm:left-4 sm:right-4 z-[200] max-w-4xl mx-auto pointer-events-auto`}
        >
          <div className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200 dark:border-slate-800 rounded-md shadow-lg px-3.5 py-2.5 sm:px-5 sm:py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-4 text-slate-800 dark:text-slate-100">
            <div className="flex items-start sm:items-center gap-2.5 min-w-0 flex-1 pr-6 sm:pr-0">
              <div className="w-7 h-7 rounded bg-amber-500/10 border border-amber-500/25 flex items-center justify-center text-amber-600 dark:text-amber-400 shrink-0 mt-0.5 sm:mt-0">
                <Cookie className="h-3.5 w-3.5" />
              </div>
              <p className="text-[11px] sm:text-xs text-slate-600 dark:text-slate-300 leading-snug">
                We use essential cookies and local storage to keep you signed in and improve site performance.{' '}
                <Link
                  to="/privacy-policy"
                  className="text-sky-600 dark:text-sky-400 hover:underline font-semibold whitespace-nowrap"
                >
                  Privacy Policy
                </Link>
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0 justify-end">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleReject}
                className="h-7 px-3 text-[11px] font-semibold rounded border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Reject
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={handleAccept}
                className="h-7 px-3.5 text-[11px] font-semibold rounded bg-slate-900 hover:bg-slate-800 dark:bg-sky-600 dark:hover:bg-sky-500 text-white cursor-pointer"
              >
                Accept Cookies
              </Button>
              <button
                type="button"
                onClick={handleReject}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                aria-label="Close cookie banner"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default CookieConsent;
