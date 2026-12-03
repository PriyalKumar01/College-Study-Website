// Promotion: sleek slim top announcement bar for Qwik Save shown to verified users
import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ExternalLink, ChevronDown, ChevronUp, X, Sparkles, FileText, Video, QrCode, FileStack } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';

const DISMISS_KEY = 'qwiksave_promo_dismissed_at';
const REAPPEAR_COOLDOWN_MS = 2 * 60 * 1000; // Re-show politely on next open/after 2 mins

const QwikSaveBanner = () => {
  const { user, loading, approvalStatus } = useAuth();
  const [visible, setVisible] = useState(false);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    if (loading || !user || approvalStatus === 'rejected') {
      setVisible(false);
      return;
    }

    const isEmailAccount =
      user.app_metadata?.provider === 'email' ||
      (user.app_metadata?.providers || []).includes('email');
    const isConfirmed = Boolean(
      user.email_confirmed_at ||
      (user as any).confirmed_at ||
      user.user_metadata?.email_verified === true
    );
    if (isEmailAccount && !isConfirmed) {
      setVisible(false);
      return;
    }

    try {
      const raw = localStorage.getItem(DISMISS_KEY);
      if (raw) {
        const elapsed = Date.now() - parseInt(raw, 10);
        if (!Number.isNaN(elapsed) && elapsed < REAPPEAR_COOLDOWN_MS) {
          setVisible(false);
          return;
        }
      }
    } catch {}

    const timer = window.setTimeout(() => {
      setVisible(true);
    }, 500);

    return () => window.clearTimeout(timer);
  }, [user, loading, approvalStatus]);

  const handleDismiss = () => {
    setVisible(false);
    setExpanded(false);
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {}
  };

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: 'auto', opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.4, ease: 'easeInOut' }}
          className="overflow-hidden bg-gradient-to-r from-sky-950 via-slate-900 to-indigo-950 text-white border-b border-sky-800/60"
        >
          <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-1.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-500/20 border border-sky-400/30 text-sky-300 font-bold text-[10px] uppercase tracking-wider shrink-0">
                  <Sparkles className="h-2.5 w-2.5" /> New Website
                </span>
                <p className="truncate text-[11px] sm:text-xs text-slate-100 font-medium">
                  Introducing <strong className="text-sky-300 font-bold">Qwik Save</strong> — Save AI chats to PDF, download Reels/YT/FB videos, private Chat QR & PDF/PPT tools.
                </p>
                <button
                  type="button"
                  onClick={() => setExpanded((prev) => !prev)}
                  className="hidden md:inline-flex items-center gap-0.5 text-[11px] text-sky-300 hover:text-white font-semibold shrink-0 cursor-pointer underline-offset-2 hover:underline"
                >
                  {expanded ? (
                    <>
                      Less <ChevronUp className="h-3 w-3" />
                    </>
                  ) : (
                    <>
                      More <ChevronDown className="h-3 w-3" />
                    </>
                  )}
                </button>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <a
                  href="https://qwiksave.vercel.app/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-[11px] transition-colors shadow-xs whitespace-nowrap"
                >
                  <span>Try Now</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
                <button
                  type="button"
                  onClick={() => setExpanded((prev) => !prev)}
                  className="md:hidden p-1 rounded hover:bg-white/10 text-sky-300 cursor-pointer"
                  aria-label={expanded ? 'Collapse details' : 'Expand details'}
                >
                  {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={handleDismiss}
                  className="p-1 rounded hover:bg-white/10 text-slate-300 hover:text-white transition-colors cursor-pointer"
                  aria-label="Close promotion bar"
                  title="Dismiss"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <AnimatePresence>
              {expanded && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.25 }}
                  className="overflow-hidden"
                >
                  <div className="pt-2 pb-1 mt-1.5 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-200">
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                      <span className="inline-flex items-center gap-1">
                        <FileText className="h-3 w-3 text-sky-400" />
                        ChatGPT & AI Chat to PDF
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Video className="h-3 w-3 text-rose-400" />
                        YouTube Shorts, Reels & FB Video Downloader
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <QrCode className="h-3 w-3 text-emerald-400" />
                        Private Chat to QR Code
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <FileStack className="h-3 w-3 text-amber-400" />
                        Compress PDF, JPG/PNG & PPT to PDF
                      </span>
                    </div>
                    <a
                      href="https://qwiksave.vercel.app/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sky-300 hover:text-white font-semibold underline"
                    >
                      qwiksave.vercel.app ↗
                    </a>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default QwikSaveBanner;
