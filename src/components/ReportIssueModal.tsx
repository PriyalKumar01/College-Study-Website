// Feedback: student issue submission modal matching AdminApplicationModal layout with fixed verified email
import React, { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Send,
  Loader2,
  RefreshCw,
  Lock,
  GraduationCap,
  Building2,
  X
} from 'lucide-react';
import {
  ReportedIssue,
  submitReportedIssue,
  fetchUserReportedIssues
} from '@/lib/reportedIssuesService';

interface ReportIssueModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ReportIssueModal: React.FC<ReportIssueModalProps> = ({
  isOpen,
  onClose,
}) => {
  const { user } = useAuth();
  const { toast } = useToast();

  const [category, setCategory] = useState<string>('Website Glitch / UI Bug');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [userName, setUserName] = useState('');
  const [studentCollege, setStudentCollege] = useState('');
  const [studentBranch, setStudentBranch] = useState('');
  const [studentYear, setStudentYear] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [userIssues, setUserIssues] = useState<ReportedIssue[]>([]);
  const [isLoadingIssues, setIsLoadingIssues] = useState(false);

  const verifiedEmail = (user?.email || '').trim().toLowerCase();

  useEffect(() => {
    if (!isOpen || !user) return;
    const meta = user.user_metadata || {};
    const fullName = [meta.first_name, meta.last_name].filter(Boolean).join(' ');
    setUserName(fullName || user.email?.split('@')[0] || '');
    if (meta.college) setStudentCollege(meta.college);
    if (meta.branch) setStudentBranch(meta.branch);
    if (meta.year || meta.grad_year) setStudentYear(String(meta.year || meta.grad_year));

    let active = true;
    supabase
      .from('profiles')
      .select('college, branch, year, first_name, last_name')
      .or(`id.eq.${user.id},user_id.eq.${user.id}${verifiedEmail ? `,email.ilike.${verifiedEmail}` : ''}`)
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle()
      .then(({ data }) => {
        if (!active || !data) return;
        if (data.college) setStudentCollege(data.college);
        if (data.branch) setStudentBranch(data.branch);
        if (data.year) setStudentYear(String(data.year));
        const dbName = [data.first_name, data.last_name].filter(Boolean).join(' ').trim();
        if (dbName) setUserName(dbName);
      });

    return () => {
      active = false;
    };
  }, [isOpen, user, verifiedEmail]);

  const loadUserIssues = async () => {
    if (!verifiedEmail) return;
    setIsLoadingIssues(true);
    try {
      const issues = await fetchUserReportedIssues(verifiedEmail);
      setUserIssues(issues);
    } finally {
      setIsLoadingIssues(false);
    }
  };

  useEffect(() => {
    if (isOpen && verifiedEmail) {
      loadUserIssues();
    }
  }, [isOpen, verifiedEmail]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !verifiedEmail) {
      toast({
        title: 'Authentication Required',
        description: 'You must be logged in with a verified student account to report an issue.',
        variant: 'destructive',
      });
      return;
    }

    if (!subject.trim() || !description.trim()) {
      toast({
        title: 'Missing information',
        description: 'Please provide both subject and description.',
        variant: 'destructive',
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await submitReportedIssue({
        category,
        subject,
        description,
        userName: userName.trim() || 'Student',
        userEmail: verifiedEmail,
        userId: user.id,
        college: studentCollege.trim() || undefined,
        branch: studentBranch.trim() || undefined,
        year: studentYear.trim() || undefined,
      });

      if (res.success) {
        toast({
          title: 'Issue Submitted!',
          description: 'Our support team has logged your issue. Track updates below.',
        });
        setSubject('');
        setDescription('');
        await loadUserIssues();
      } else {
        toast({
          title: 'Could not submit',
          description: res.error || 'Please try again later.',
          variant: 'destructive',
        });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent
        hideDefaultClose
        className="max-w-2xl w-[95vw] p-0 gap-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg sm:rounded-[6px] shadow-2xl overflow-hidden flex flex-col max-h-[88dvh]"
      >
        <DialogTitle className="sr-only">Report an Issue</DialogTitle>
        <DialogDescription className="sr-only">Submit a support issue or track reported tickets</DialogDescription>

        {/* Pinned Header matching AdminApplicationModal */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-md bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/25 flex items-center justify-center shrink-0">
              <AlertCircle className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm sm:text-lg font-bold text-slate-900 dark:text-white leading-tight">
                Report an Issue / Support Ticket
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
                Report a bug, broken link, or missing notes — status updates in real time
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

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6 space-y-4">
          <form id="report-issue-form" onSubmit={handleSubmit} className="space-y-3.5">
            {/* Editable Prefilled Student Info */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Full Name
                </label>
                <Input
                  type="text"
                  value={userName}
                  onChange={(e) => setUserName(e.target.value)}
                  placeholder="Your name"
                  className="h-9 text-xs rounded-md border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center justify-between">
                  <span>Verified Email</span>
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-500/25 px-1.5 py-0.5 rounded">
                    <Lock className="h-2.5 w-2.5" /> Fixed
                  </span>
                </label>
                <Input
                  type="email"
                  value={verifiedEmail}
                  readOnly
                  disabled
                  className="h-9 text-xs font-mono rounded-md bg-slate-100 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-not-allowed"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1">
                  <GraduationCap className="h-3 w-3 text-slate-400" />
                  <span>Branch</span>
                </label>
                <Input
                  type="text"
                  value={studentBranch}
                  onChange={(e) => setStudentBranch(e.target.value)}
                  placeholder="e.g. CSE, IT, ME..."
                  className="h-9 text-xs rounded-md border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1">
                  <Building2 className="h-3 w-3 text-slate-400" />
                  <span>College</span>
                </label>
                <Input
                  type="text"
                  value={studentCollege}
                  onChange={(e) => setStudentCollege(e.target.value)}
                  placeholder="e.g. HBTU Kanpur"
                  className="h-9 text-xs rounded-md border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Issue Category
                </label>
                <Select value={category} onValueChange={setCategory}>
                  <SelectTrigger className="h-9 text-xs rounded-md border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950">
                    <SelectValue placeholder="Select Category" />
                  </SelectTrigger>
                  <SelectContent className="rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl z-[220]">
                    <SelectItem value="Notes & Syllabus Content">Notes & Syllabus Content</SelectItem>
                    <SelectItem value="Coding Space & Contest Bug">Coding Space & Contest Bug</SelectItem>
                    <SelectItem value="GATE Study Feature">GATE Study Feature</SelectItem>
                    <SelectItem value="Account & Access Verification">Account & Access</SelectItem>
                    <SelectItem value="Website Glitch / UI Bug">Website Glitch / UI Bug</SelectItem>
                    <SelectItem value="General Feedback / Suggestion">General Suggestion</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Issue Subject <span className="text-red-500">*</span>
                </label>
                <Input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="e.g., Missing Unit 3 notes"
                  required
                  className="h-9 text-xs rounded-md border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Description / Details <span className="text-red-500">*</span>
              </label>
              <Textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Explain what happened or what resource is needed in detail..."
                rows={3}
                required
                className="text-xs rounded-md border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 resize-none"
              />
            </div>
          </form>

          {/* Student's Reported Issues Tracker */}
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase text-slate-700 dark:text-slate-300 tracking-wider flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                Your Reported Issues ({userIssues.length})
              </h4>
              {userIssues.length > 0 && (
                <button
                  type="button"
                  onClick={loadUserIssues}
                  disabled={isLoadingIssues}
                  className="text-[11px] font-bold text-slate-500 hover:text-slate-900 dark:hover:text-white flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <RefreshCw className={`w-3 h-3 ${isLoadingIssues ? 'animate-spin' : ''}`} />
                  Refresh Status
                </button>
              )}
            </div>

            {userIssues.length === 0 ? (
              <p className="text-[11px] text-slate-400 dark:text-slate-500 italic py-1">
                You haven&apos;t reported any issues yet. If you notice any bug or missing paper, report it above.
              </p>
            ) : (
              <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                {userIssues.map((issue) => {
                  const isFixed = issue.status === 'fixed';
                  return (
                    <div
                      key={issue.id}
                      className={`p-2.5 rounded-md border transition-all text-xs space-y-1 ${
                        isFixed
                          ? 'border-emerald-500/30 bg-emerald-50/40 dark:bg-emerald-950/20'
                          : 'border-amber-500/30 bg-amber-50/40 dark:bg-amber-950/20'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-slate-900 dark:text-white truncate">
                          {issue.subject}
                        </span>
                        {isFixed ? (
                          <Badge className="bg-emerald-600 text-white rounded text-[10px] px-2 py-0.5 flex items-center gap-1 shrink-0">
                            <CheckCircle2 className="w-3 h-3" />
                            Fixed
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="border-amber-500/50 text-amber-700 dark:text-amber-400 bg-amber-50/50 dark:bg-amber-950/30 rounded text-[10px] px-2 py-0.5 flex items-center gap-1 shrink-0">
                            <Clock className="w-3 h-3" />
                            Pending
                          </Badge>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2">
                        {issue.description}
                      </p>
                      <div className="flex items-center justify-between text-[10px] text-slate-400 pt-0.5">
                        <span>{issue.category}</span>
                        <span>
                          {new Date(issue.createdAt).toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                          })}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
          {(studentBranch || studentYear) && (
            <div className="text-right shrink-0 hidden sm:block">
              <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 block">
                {studentBranch}
              </span>
              <span className="text-[10px] text-slate-400">
                {studentYear ? `Year ${studentYear}` : ''}
              </span>
            </div>
          )}
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-3 pt-1">
          <div>
            <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300 block mb-1">
              Issue Category
            </label>
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger className="h-9 text-xs rounded-xl border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/80 focus:ring-1 focus:ring-slate-400">
                <SelectValue placeholder="Select Category" />
              </SelectTrigger>
              <SelectContent className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl">
                <SelectItem value="Notes & Syllabus Content">Notes & Syllabus Content</SelectItem>
                <SelectItem value="Coding Space & Contest Bug">Coding Space & Contest Bug</SelectItem>
                <SelectItem value="GATE Study Feature">GATE Study Feature</SelectItem>
                <SelectItem value="Account & Access Verification">Account & Access</SelectItem>
                <SelectItem value="Website Glitch / UI Bug">Website Glitch / UI Bug</SelectItem>
                <SelectItem value="General Feedback / Suggestion">General Suggestion</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div>
            <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300 block mb-1">
              Issue Subject
            </label>
            <Input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g., Missing Unit 3 notes in Chemical Engineering"
              required
              className="h-9 text-xs rounded-xl border-slate-300 dark:border-slate-700 focus:ring-1 focus:ring-slate-400"
            />
          </div>

          <div>
            <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300 block mb-1">
              Description / Details
            </label>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Explain what happened or what resource is needed in detail..."
              rows={3}
              required
              className="text-xs rounded-xl border-slate-300 dark:border-slate-700 focus:ring-1 focus:ring-slate-400 resize-none"
            />
          </div>

          <Button
            type="submit"
            disabled={isSubmitting}
            className="w-full h-10 rounded-xl bg-slate-900 hover:bg-black text-white dark:bg-emerald-600 dark:hover:bg-emerald-700 font-bold text-xs gap-1.5 shadow-md shadow-emerald-900/10 transition-all hover:scale-[1.01] active:scale-[0.99]"
          >
            {isSubmitting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Send className="w-3.5 h-3.5" />
            )}
            <span>Submit Issue to Support Team</span>
          </Button>
        </form>

        {/* Student's Reported Issues Tracker */}
        <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-black uppercase text-slate-700 dark:text-slate-300 tracking-wider flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
              Your Reported Issues ({userIssues.length})
            </h4>
            {userIssues.length > 0 && (
              <button
                onClick={loadUserIssues}
                disabled={isLoadingIssues}
                className="text-[11px] font-bold text-slate-500 hover:text-slate-900 dark:hover:text-white flex items-center gap-1 transition-colors"
              >
                <RefreshCw className={`w-3 h-3 ${isLoadingIssues ? 'animate-spin' : ''}`} />
                Refresh Status
              </button>
            )}
          </div>

          {userIssues.length === 0 ? (
            <p className="text-[11px] text-slate-400 dark:text-slate-500 italic py-1">
              You haven't reported any issues yet. If you notice any bug or missing paper, report it above.
            </p>
          ) : (
            <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
              {userIssues.map((issue) => {
                const isFixed = issue.status === 'fixed';
                return (
                  <div
                    key={issue.id}
                    className={`p-2.5 rounded-xl border transition-all text-xs space-y-1 ${
                      isFixed
                        ? 'border-emerald-500/30 bg-emerald-50/40 dark:bg-emerald-950/20'
                        : 'border-amber-500/30 bg-amber-50/40 dark:bg-amber-950/20'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900 dark:text-white truncate">
                        {issue.subject}
                      </span>
                      {isFixed ? (
                        <Badge className="bg-emerald-600 text-white rounded-full text-[10px] px-2 py-0.5 flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" />
                          Fixed 🎉
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="border-amber-500/50 text-amber-700 dark:text-amber-400 bg-amber-50/50 dark:bg-amber-950/30 rounded-full text-[10px] px-2 py-0.5 flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          Pending (Resolve soon...)
                        </Badge>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2">
                      {issue.description}
                    </p>
                    <div className="flex items-center justify-between text-[10px] text-slate-400 pt-0.5">
                      <span>Category: {issue.category}</span>
                      <span>
                        {new Date(issue.createdAt).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                        })}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
// Reviewed: academic catalog & interface consistency check (v2.0.50)
