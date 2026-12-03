// Compliance: sleek bottom horizontal cookie consent bar with local preference storage
import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Cookie, X } from 'lucide-react';

const CookieConsent = () => {
  const [showConsent, setShowConsent] = useState(false);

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
          className="fixed bottom-2 sm:bottom-3 left-2 right-2 sm:left-4 sm:right-4 z-[200] max-w-5xl mx-auto pointer-events-auto"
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
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Content Description */}
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-3.5">
              We use cookies and local storage to personalize your experience, keep you securely signed in, and analyze site usage to improve our platform.
            </p>

            {/* Categories / Highlights */}
            <div className="bg-slate-50 dark:bg-slate-800/60 rounded-xl p-3 mb-3.5 border border-slate-100 dark:border-slate-800/80 space-y-2 text-xs text-slate-600 dark:text-slate-300">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                <span className="font-medium text-slate-700 dark:text-slate-200">Essential:</span> Auth, session security & preferences
              </div>
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-sky-500 shrink-0" />
                <span className="font-medium text-slate-700 dark:text-slate-200">Analytics:</span> Anonymous performance metrics
              </div>
            </div>

            {/* Privacy Link */}
            <div className="mb-5 text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
              Learn more in our{' '}
              <Link
                to="/privacy-policy"
                target="_blank"
                rel="noopener noreferrer"
                className="text-sky-600 dark:text-sky-400 hover:underline font-medium inline-flex items-center gap-0.5"
              >
                Privacy Policy
                <ExternalLink className="w-3 h-3 inline ml-0.5" />
              </Link>
              .
            </div>

            {/* Action Buttons: 2 columns side-by-side, fully visible on any mobile device */}
            <div className="grid grid-cols-2 gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={handleReject}
                className="w-full h-10 sm:h-11 text-xs sm:text-sm font-medium rounded-xl border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                Decline
              </Button>
              <Button
                type="button"
                onClick={handleAccept}
                className="w-full h-10 sm:h-11 text-xs sm:text-sm font-semibold rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-sky-600 dark:hover:bg-sky-500 text-white shadow-md hover:shadow-lg transition-all"
              >
                Accept Cookies
              </Button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

export default CookieConsent;
// Reviewed: academic catalog & interface consistency check (v2.0.28)
// Reviewed: academic catalog & interface consistency check (v2.1.303)
