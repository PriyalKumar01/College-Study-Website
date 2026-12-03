// Support: structured Contact Us / callback request modal with verified locked email & editable profile defaults
import React, { useState, useEffect } from 'react';
import { X, PhoneCall, Send, CheckCircle2, Lock, GraduationCap, Building2, MessageSquare } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { submitContactRequest } from '@/lib/contactRequestsService';
import { useNavigate } from 'react-router-dom';

export interface ContactUsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ContactUsModal: React.FC<ContactUsModalProps> = ({ isOpen, onClose }) => {
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [branch, setBranch] = useState('');
  const [college, setCollege] = useState('');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const verifiedEmail = (user?.email || '').trim().toLowerCase();

  useEffect(() => {
    if (!isOpen || !user) return;
    const meta = user.user_metadata || {};
    const fullName = [meta.first_name, meta.last_name].filter(Boolean).join(' ') || meta.full_name || meta.name || '';
    setName(fullName);
    setWhatsapp(meta.mobile_number || '');
    setBranch(meta.branch || '');
    setCollege(meta.college || '');

    let active = true;
    supabase
      .from('profiles')
      .select('first_name, last_name, mobile_number, branch, college')
      .or(`id.eq.${user.id},user_id.eq.${user.id}${verifiedEmail ? `,email.ilike.${verifiedEmail}` : ''}`)
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle()
      .then(({ data }) => {
        if (!active || !data) return;
        const dbName = [data.first_name, data.last_name].filter(Boolean).join(' ').trim();
        if (dbName) setName(dbName);
        if (data.mobile_number) setWhatsapp(data.mobile_number);
        if (data.branch) setBranch(data.branch);
        if (data.college) setCollege(data.college);
      });

    return () => {
      active = false;
    };
  }, [isOpen, user, verifiedEmail]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !verifiedEmail) {
      toast({
        title: 'Sign In Required',
        description: 'Please log in with your verified account before requesting support.',
        variant: 'destructive',
      });
      return;
    }

    if (!name.trim() || !whatsapp.trim() || !reason.trim()) {
      toast({
        title: 'Missing Details',
        description: 'Please provide your Name, WhatsApp number, and Reason/Issue for contact.',
        variant: 'destructive',
      });
      return;
    }

    setSubmitting(true);
    try {
      const res = await submitContactRequest({
        name: name.trim(),
        email: verifiedEmail,
        whatsapp: whatsapp.trim(),
        branch: branch.trim(),
        college: college.trim(),
        reason: reason.trim(),
        userId: user.id,
      });

      if (res.success) {
        setSubmitted(true);
        toast({
          title: 'Contact Request Sent',
          description: 'The site owner will review your request and reach out via WhatsApp or Email.',
        });
        setTimeout(() => {
          setSubmitted(false);
          setReason('');
          onClose();
        }, 1800);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[210] flex items-center justify-center p-3 sm:p-6 bg-slate-950/75 backdrop-blur-xs animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg sm:rounded-[6px] shadow-2xl overflow-hidden flex flex-col max-h-[88dvh] sm:max-h-[85vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Fixed Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-md bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25 flex items-center justify-center shrink-0">
              <PhoneCall className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm sm:text-lg font-bold text-slate-900 dark:text-white leading-tight">
                Contact Us &amp; Support Request
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
                Share your issue or query — we will reach out via WhatsApp or Email
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-md hover:bg-slate-200/50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {!user ? (
          <div className="p-6 py-10 text-center space-y-4">
            <div className="w-12 h-12 rounded-md bg-emerald-500/10 text-emerald-600 border border-emerald-500/20 flex items-center justify-center mx-auto">
              <Lock className="h-5 w-5" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Sign In to Contact Us</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                To keep support spam-free and verify your email automatically, please log in first to submit a contact request.
              </p>
            </div>
            <div className="flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-semibold border border-slate-200 dark:border-slate-700 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  navigate('/?auth_modal=signin');
                }}
                className="px-4 py-2 text-xs font-bold rounded-md bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
              >
                Login / Sign Up
              </button>
            </div>
          </div>
        ) : submitted ? (
          <div className="p-6 py-12 text-center space-y-3 flex-1 overflow-y-auto">
            <div className="w-12 h-12 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 rounded-md flex items-center justify-center mx-auto">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Request Received!</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              Thank you! Your contact request has been logged for review. We will contact you shortly on WhatsApp or your verified email.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0 overflow-hidden">
            <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6 space-y-4">
              {/* Name & WhatsApp Number */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Full Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Your name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-md text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    WhatsApp / Phone Number <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="tel"
                    required
                    placeholder="e.g. 9876543210"
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-md text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              {/* Verified Fixed Email (Read-only, non-editable) */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center justify-between">
                  <span>Verified Email Address</span>
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-500/25 px-2 py-0.5 rounded">
                    <Lock className="h-2.5 w-2.5" /> Fixed (Verified Login)
                  </span>
                </label>
                <input
                  type="email"
                  value={verifiedEmail}
                  readOnly
                  disabled
                  className="w-full px-3 py-2 text-xs font-mono bg-slate-100 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-md text-slate-600 dark:text-slate-300 cursor-not-allowed select-all"
                />
              </div>

              {/* Branch & College (Editable, prefilled) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1">
                    <GraduationCap className="h-3 w-3 text-slate-400" />
                    <span>Branch</span>
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. CSE, IT, ME, EE..."
                    value={branch}
                    onChange={(e) => setBranch(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-md text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1">
                    <Building2 className="h-3 w-3 text-slate-400" />
                    <span>College Name</span>
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. HBTU Kanpur"
                    value={college}
                    onChange={(e) => setCollege(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-md text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              {/* Reason / Issue */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1">
                  <MessageSquare className="h-3 w-3 text-slate-400" />
                  <span>Reason / Issue for Contact <span className="text-red-500">*</span></span>
                </label>
                <textarea
                  required
                  rows={4}
                  placeholder="Describe your issue, query, or why you want to connect..."
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-md text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-emerald-500 resize-none"
                />
              </div>
            </div>

            {/* Pinned Footer */}
            <div className="shrink-0 p-3 sm:px-6 sm:py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 px-5 py-2 text-xs font-bold uppercase tracking-wider text-white bg-emerald-600 hover:bg-emerald-700 rounded-md transition-all shadow-xs disabled:opacity-50 cursor-pointer"
              >
                {submitting ? (
                  <span>Sending...</span>
                ) : (
                  <>
                    <span>Submit Request</span>
                    <Send className="h-3.5 w-3.5" />
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export default ContactUsModal;
