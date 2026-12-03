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
