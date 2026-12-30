/** Owner administrative dashboard with robust material editing dialog */
// Owner privileged management dashboard
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { ResponsiveContainer, PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, Tooltip, Legend, ComposedChart, Line, AreaChart, Area } from 'recharts';
import { useAuth } from '@/contexts/AuthContext';
import { motion } from 'framer-motion';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  CheckCircle, XCircle, User, Calendar, BookOpen, ShieldAlert,
  Eye, Trash2, Crown, UserPlus, UserMinus, Search, Loader2, FileText, Download, GraduationCap, ExternalLink, Bell, Send, Pencil, Trophy, Coins, Link, Lock, Sparkles, Clock, RefreshCw, RotateCcw, Code2, AlertTriangle, Database, X,
  UserCheck, MessageSquare, Phone, PhoneCall, Mail, ShieldCheck, Cloud, CloudUpload, ChevronDown
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import Navbar from '@/components/Navbar';
import { useTheme } from '@/providers/ThemeProvider';
import { smartDownload } from '@/lib/downloadUtils';
import MassEmailDashboard from '@/components/admin/MassEmailDashboard';
import SubmitScholarshipForm from '@/components/admin/SubmitScholarshipForm';
import { clearCachePrefix, removeCachedData } from '@/lib/cacheUtils';
import { syncContributorCount } from '@/lib/contributorSync';
import { fetchAllReportedIssues, markIssueAsFixed, deleteReportedIssue, ReportedIssue } from '@/lib/reportedIssuesService';
import { fetchAllContactRequests, markContactRequestResolved, deleteContactRequest, ContactRequest } from '@/lib/contactRequestsService';
import CloudflareSyncModal from '@/components/admin/CloudflareSyncModal';
import { getPendingR2SyncNotes } from '@/lib/r2Sync';
import { deleteNoteCompletely, rejectNoteAndPurgeStorage, isPurgedFileUrl } from '@/lib/noteDeletion';

import { BRANCH_SHORT_CODES, normalizeBranchShortCode } from '@/utils/branchNormalizer';

// ── Complete list of branches for Contributor management (15 B.Tech branches + core) ─────────
const ALL_BRANCHES = [...BRANCH_SHORT_CODES].sort((a, b) => a.label.localeCompare(b.label));

// ── Batch options from 2021 to 2040 (displayed as 2028, 2029, 2030 in dropdown) ──────────────
const BATCH_OPTIONS = Array.from({ length: 2040 - 2021 + 1 }, (_, i) => {
  const fullYear = 2021 + i;
  const twoDigit = String(fullYear).slice(-2);
  return {
    value: twoDigit,
    label: `${fullYear}`,
  };
});

interface AdminApplication {
  id: string;
  first_name: string;
  last_name: string;
  email?: string;
  phone?: string;
  branch: string;
  batch_year: string;
  college: string;
  reason?: string;
  status: 'pending' | 'approved' | 'rejected';
  created_at?: string;
  updated_at?: string;
}

interface Material {
  id: string;
  title: string;
  description: string | null;
  subject: string;
  semester: string;
  year: string | null;
  material_type: string;
  status: string;
  file_url: string;
  file_name: string;
  uploaded_by: string;
  user_email: string;
  user_name: string;
  uploaded_at: string | null;
}

interface AdminRole {
  id: string;
  user_email: string;
  user_name: string | null;
  role: string;
  created_at: string | null;
  created_by: string | null;
  from_date: string | null;
  to_date: string | null;
  branch?: string | null;
  batch?: string | null;
  college?: string | null;
}

const ADMIN_OVERRIDES_STORAGE_KEY = 'studyhub_admin_role_overrides';

function getAdminRoleOverrides(): Record<string, { branch?: string; batch?: string; college?: string }> {
  try {
    const raw = localStorage.getItem(ADMIN_OVERRIDES_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveAdminRoleOverride(email: string, data: { branch?: string; batch?: string; college?: string }) {
  try {
    const key = email.trim().toLowerCase();
    if (!key) return;
    const current = getAdminRoleOverrides();
    current[key] = { ...current[key], ...data };
    localStorage.setItem(ADMIN_OVERRIDES_STORAGE_KEY, JSON.stringify(current));
  } catch {}
}

function normalizeBatchTwoDigit(val?: string | null): string {
  if (!val) return '';
  const digits = String(val).replace(/\D/g, '');
  if (digits.length === 4) return digits.slice(-2);
  if (digits.length === 2) return digits;
  return String(val).replace(/^'+/, '').trim();
}

interface ContributorRecord {
  id: string;
  name: string;
  branch: string;
  batch: string;
  coins: number;
  linkedin_url: string | null;
  image_url: string | null;
  created_at: string | null;
}

interface Scholarship {
  id: string;
  name: string;
  org: string;
  amount: string;
  description: string;
  deadline: string;
  apply_url: string;
  approval_status: string;
  status: string;
  submitted_by: string | null;
  submitted_by_email: string | null;
  created_at: string | null;
}

// ─── AdminRoleCard — shows name/email/dates, owner can edit inline ────────────
interface AdminRoleCardProps {
  role: AdminRole;
  rank: number;
  currentUserEmail?: string;
  onRemove: (id: string, email: string) => void;
  onRefresh: () => void;
}

function AdminRoleCard({ role, rank, currentUserEmail, onRemove, onRefresh }: AdminRoleCardProps) {
  const { toast } = useToast();
  const isOwnerRole = role.role === 'owner';
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  // Local display state — optimistic update immediately after save
  const [displayName, setDisplayName] = useState(role.user_name || '');
  const [displayFrom, setDisplayFrom] = useState(role.from_date || '');
  const [displayTo, setDisplayTo] = useState(role.to_date || '');
  const [displayBranch, setDisplayBranch] = useState(normalizeBranchShortCode(role.branch));
  const [displayBatch, setDisplayBatch] = useState(normalizeBatchTwoDigit(role.batch));
  const [displayCollege, setDisplayCollege] = useState(role.college || '');

  // Edit form state
  const [editName, setEditName] = useState(role.user_name || '');
  const [editFromDate, setEditFromDate] = useState(role.from_date || '');
  const [editToDate, setEditToDate] = useState(role.to_date || '');
  const [editBranch, setEditBranch] = useState(normalizeBranchShortCode(role.branch));
  const [editBatch, setEditBatch] = useState(normalizeBatchTwoDigit(role.batch));
  const [editCollege, setEditCollege] = useState(role.college || '');

  // Sync when parent passes fresh role data
  useEffect(() => {
    const normBranch = normalizeBranchShortCode(role.branch);
    const normBatch = normalizeBatchTwoDigit(role.batch);
    const colVal = role.college || '';
    setDisplayName(role.user_name || '');
    setDisplayFrom(role.from_date || '');
    setDisplayTo(role.to_date || '');
    setDisplayBranch(normBranch);
    setDisplayBatch(normBatch);
    setDisplayCollege(colVal);
    setEditName(role.user_name || '');
    setEditFromDate(role.from_date || '');
    setEditToDate(role.to_date || '');
    setEditBranch(normBranch);
    setEditBatch(normBatch);
    setEditCollege(colVal);
  }, [role.user_name, role.from_date, role.to_date, role.branch, role.batch, role.college]);

  const handleSave = async () => {
    setSaving(true);
    const nameVal = editName.trim() || null;
    const fromVal = editFromDate || null;
    const toVal   = editToDate   || null;
    const branchVal = editBranch.trim() || null;
    const batchVal = normalizeBatchTwoDigit(editBatch) || null;
    const collegeVal = editCollege.trim() || null;
    const cleanEmail = (role.user_email || '').trim().toLowerCase();

    try {
      // 1. Update admin_roles (gracefully fallback if branch/batch/college columns aren't migrated yet)
      const { error: fullUpdateErr } = await (supabase as any)
        .from('admin_roles')
        .update({
          user_name: nameVal,
          from_date: fromVal,
          to_date: toVal,
          branch: branchVal,
          batch: batchVal,
          college: collegeVal,
        })
        .eq('id', role.id);

      if (fullUpdateErr) {
        const msg = (fullUpdateErr.message || '').toLowerCase();
        if (msg.includes('column') || msg.includes('schema cache') || msg.includes('branch') || msg.includes('batch') || msg.includes('college')) {
          const { error: baseErr } = await (supabase as any)
            .from('admin_roles')
            .update({ user_name: nameVal, from_date: fromVal, to_date: toVal })
            .eq('id', role.id);
          if (baseErr) throw baseErr;
        } else {
          throw fullUpdateErr;
        }
      }

      // 2. Sync matching admin_applications record in DB & localStorage
      if (cleanEmail && (branchVal || batchVal || collegeVal)) {
        try {
          await (supabase as any)
            .from('admin_applications')
            .update({
              ...(branchVal ? { branch: branchVal } : {}),
              ...(batchVal ? { batch_year: batchVal.length === 2 ? `20${batchVal}` : batchVal } : {}),
              ...(collegeVal ? { college: collegeVal } : {}),
              updated_at: new Date().toISOString(),
            })
            .ilike('email', cleanEmail);
        } catch {}

        try {
          const storedApps = localStorage.getItem('studyhub_admin_applications');
          if (storedApps) {
            const list = JSON.parse(storedApps);
            let changed = false;
            const updatedApps = list.map((a: any) => {
              if (a.email && a.email.trim().toLowerCase() === cleanEmail) {
                changed = true;
                return {
                  ...a,
                  ...(branchVal ? { branch: branchVal } : {}),
                  ...(batchVal ? { batch_year: batchVal.length === 2 ? `20${batchVal}` : batchVal } : {}),
                  ...(collegeVal ? { college: collegeVal } : {}),
                };
              }
              return a;
            });
            if (changed) {
              localStorage.setItem('studyhub_admin_applications', JSON.stringify(updatedApps));
            }
          }
        } catch {}
      }

      // 3. Sync user's profile & auth metadata via Owner RPC (falls back silently if RPC not deployed yet)
      if (cleanEmail && (branchVal || batchVal || collegeVal)) {
        try {
          const fullYear = batchVal ? (batchVal.length === 2 ? `20${batchVal}` : batchVal) : null;
          await (supabase as any).rpc('owner_update_profile_academic', {
            p_email: cleanEmail,
            p_branch: branchVal,
            p_year: fullYear,
            p_college: collegeVal,
          });
        } catch {}
      }

      // 4. Local override + cache invalidation so Admin Team page updates immediately
      if (cleanEmail) {
        saveAdminRoleOverride(cleanEmail, {
          branch: branchVal || '',
          batch: batchVal || '',
          college: collegeVal || '',
        });
      }
      removeCachedData('contributors_admins');
      clearCachePrefix('contributors');
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('studyhub_contributors_updated'));
        window.dispatchEvent(new CustomEvent('studyhub_admin_roles_updated'));
        window.dispatchEvent(new CustomEvent('studyhub_admin_applications_updated'));
      }

      // Optimistic display update immediately
      setDisplayName(nameVal || '');
      setDisplayFrom(fromVal || '');
      setDisplayTo(toVal || '');
      setDisplayBranch(branchVal || '');
      setDisplayBatch(batchVal || '');
      setDisplayCollege(collegeVal || '');
      toast({ title: 'Updated ✅', description: 'Admin details, branch & batch saved.' });
      setEditing(false);
      onRefresh();
    } catch (err: any) {
      toast({ title: 'Error saving', description: err.message, variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const fmtDate = (d: string) => {
    if (!d) return '';
    return new Date(d).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
  };

  const isActive = !displayTo;

  return (
    <Card className={`border-0 shadow-sm transition-all duration-200 ${
      isOwnerRole
        ? 'bg-gradient-to-r from-amber-50 to-yellow-50/60 dark:from-amber-900/20 dark:to-amber-800/10 border-l-4 border-l-amber-400'
        : isActive
          ? 'bg-white dark:bg-slate-800 border-l-4 border-l-blue-400 hover:shadow-md'
          : 'bg-slate-50 dark:bg-slate-800/60 border-l-4 border-l-slate-300'
    }`}>
      <CardContent className="p-4">
        {editing ? (
          /* ── Edit mode ── */
          <div className="space-y-3">
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Editing: {role.user_email}</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
              <input
                value={editName}
                onChange={e => setEditName(e.target.value)}
                placeholder="Full Name (e.g. Rahul Singh)"
                className="sm:col-span-2 text-sm px-3 py-1.5 rounded-lg border border-border bg-background text-foreground outline-none focus:border-primary transition-colors"
              />
              <Select value={editBranch} onValueChange={setEditBranch}>
                <SelectTrigger className="text-xs h-9 bg-background text-foreground">
                  <SelectValue placeholder="Select Branch" />
                </SelectTrigger>
                <SelectContent>
                  {ALL_BRANCHES.map(b => (
                    <SelectItem key={b.code} value={b.code} className="text-xs">
                      {b.label}
                    </SelectItem>
                  ))}
                  {editBranch && !ALL_BRANCHES.some(b => b.code === editBranch) && (
                    <SelectItem value={editBranch} className="text-xs">{editBranch}</SelectItem>
                  )}
                </SelectContent>
              </Select>
              <Select value={editBatch} onValueChange={setEditBatch}>
                <SelectTrigger className="text-xs h-9 bg-background">
                  <SelectValue placeholder="Passout Batch" />
                </SelectTrigger>
                <SelectContent>
                  {BATCH_OPTIONS.map(opt => (
                    <SelectItem key={opt.value} value={opt.value} className="text-xs">
                      Batch '{opt.value} ({opt.label})
                    </SelectItem>
                  ))}
                  {editBatch && !BATCH_OPTIONS.some(opt => opt.value === editBatch) && (
                    <SelectItem value={editBatch} className="text-xs">Batch '{editBatch}</SelectItem>
                  )}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-center text-xs">
              <input
                value={editCollege}
                onChange={e => setEditCollege(e.target.value)}
                placeholder="College (e.g. HBTU Kanpur)"
                className="text-xs px-3 py-1.5 rounded-lg border border-border bg-background text-foreground outline-none focus:border-primary transition-colors"
              />
              <label className="flex items-center gap-2 text-muted-foreground">
                <span className="font-semibold">From:</span>
                <input type="date" value={editFromDate} onChange={e => setEditFromDate(e.target.value)}
                  className="px-2 py-1 rounded border border-border bg-background text-foreground text-xs outline-none flex-1" />
              </label>
              <label className="flex items-center gap-2 text-muted-foreground">
                <span className="font-semibold">To:</span>
                <input type="date" value={editToDate} onChange={e => setEditToDate(e.target.value)}
                  className="px-2 py-1 rounded border border-border bg-background text-foreground text-xs outline-none flex-1" />
              </label>
            </div>
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex gap-2">
                <button onClick={handleSave} disabled={saving}
                  className="px-4 py-1.5 text-xs font-bold rounded-lg text-white transition-opacity cursor-pointer"
                  style={{ background: 'hsl(var(--primary))', opacity: saving ? 0.7 : 1 }}>
                  {saving ? 'Saving…' : 'Save Changes'}
                </button>
                <button onClick={() => {
                  setEditing(false);
                  setEditName(displayName);
                  setEditFromDate(displayFrom);
                  setEditToDate(displayTo);
                  setEditBranch(displayBranch);
                  setEditBatch(displayBatch);
                  setEditCollege(displayCollege);
                }}
                  className="px-4 py-1.5 text-xs font-bold rounded-lg border border-border text-foreground hover:bg-muted transition-colors cursor-pointer">
                  Cancel
                </button>
              </div>
              <span className="text-[10px] text-muted-foreground italic">Leave 'To' empty if currently active</span>
            </div>
          </div>
        ) : (
          /* ── Display mode ── */
          <div className="flex items-center gap-4">
            {/* Rank number */}
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 text-sm font-bold ${
              isOwnerRole ? 'bg-amber-100 dark:bg-amber-900/40 text-amber-600' : 'bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400'
            }`}>
              {isOwnerRole ? <Crown className="h-4 w-4" /> : rank}
            </div>

            {/* Name + Email */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className={`font-bold text-sm ${
                  displayName ? 'text-foreground' : 'text-muted-foreground italic'
                }`}>
                  {displayName || '(no name set)'}
                </span>
                <Badge variant="outline" className={`text-[10px] capitalize px-2 py-0 ${
                  isOwnerRole ? 'border-amber-300 text-amber-600 bg-amber-50 dark:bg-amber-900/20'
                    : 'border-blue-300 text-blue-600 bg-blue-50 dark:bg-blue-900/20'
                }`}>
                  {isOwnerRole ? '👑 Owner' : '🛡️ Admin'}
                </Badge>
                {!isOwnerRole && isActive && (
                  <span className="flex items-center gap-1 text-[10px] font-semibold text-green-600 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 px-1.5 py-0.5 rounded-full">
                    <span className="w-1.5 h-1.5 rounded-full bg-green-500 inline-block animate-pulse" />
                    Active
                  </span>
                )}
                {(displayBranch || displayBatch || displayCollege) && (
                  <Badge variant="secondary" className="text-[10px] font-semibold px-2 py-0 bg-muted/70 text-foreground border border-border">
                    {displayCollege ? `${displayCollege} • ` : ''}{displayBranch || 'Branch'}{displayBatch ? ` '${displayBatch}` : ''}
                  </Badge>
                )}
              </div>
              <p className="text-xs text-muted-foreground mt-0.5 truncate">{role.user_email}</p>
            </div>

            {/* Date range — right side */}
            <div className="text-right flex-shrink-0 min-w-[110px]">
              {(displayFrom || displayTo) ? (
                <>
                  <p className="text-[11px] font-semibold text-foreground/70">
                    {displayFrom ? fmtDate(displayFrom) : '?'}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    → {displayTo ? fmtDate(displayTo) : <span className="text-green-600 font-bold">Present</span>}
                  </p>
                </>
              ) : (
                <p className="text-[10px] text-muted-foreground italic">No dates set</p>
              )}
            </div>

            {/* Actions */}
            {!isOwnerRole && (
              <div className="flex gap-1 items-center flex-shrink-0">
                <Button variant="ghost" size="sm" className="text-primary hover:bg-primary/10 h-8 px-2"
                  onClick={() => setEditing(true)}>
                  <Pencil className="h-3.5 w-3.5" />
                </Button>
                {role.user_email !== currentUserEmail && (
                  <Button variant="ghost" size="sm"
                    className="text-red-500 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900/20 h-8 px-2"
                    onClick={() => onRemove(role.id, role.user_email)}>
                    <UserMinus className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ─── ContributorCard — compact data row with inline edit/delete for each contributor ────────────────
interface ContributorCardProps {
  contributor: ContributorRecord;
  rank: number;
  onRefresh: () => void;
}

function ContributorCard({ contributor, rank, onRefresh }: ContributorCardProps) {
  const { toast } = useToast();
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  // Optimistic display states so UI updates immediately without waiting
  const [displayName, setDisplayName] = useState(contributor.name);
  const [displayBranch, setDisplayBranch] = useState(normalizeBranchShortCode(contributor.branch));
  const [displayBatch, setDisplayBatch] = useState(contributor.batch?.replace(/^'+/, '') || '28');
  const [displayCoins, setDisplayCoins] = useState(contributor.coins || 0);
  const [displayLinkedin, setDisplayLinkedin] = useState(contributor.linkedin_url || '');
  const [displayImage, setDisplayImage] = useState(contributor.image_url || '');

  // Form edit states
  const [editName, setEditName] = useState(contributor.name);
  const [editBranch, setEditBranch] = useState(normalizeBranchShortCode(contributor.branch));
  const [editBatch, setEditBatch] = useState(contributor.batch?.replace(/^'+/, '') || '28');
  const [editCoins, setEditCoins] = useState(String(Math.max(0, contributor.coins || 0)));
  const [editLinkedin, setEditLinkedin] = useState(contributor.linkedin_url || '');
  const [editImage, setEditImage] = useState(contributor.image_url || '');

  // Keep in sync whenever parent re-fetches or passes a fresh contributor
  useEffect(() => {
    const normBranch = normalizeBranchShortCode(contributor.branch);
    setDisplayName(contributor.name);
    setDisplayBranch(normBranch);
    setDisplayBatch(contributor.batch?.replace(/^'+/, '') || '28');
    setDisplayCoins(contributor.coins || 0);
    setDisplayLinkedin(contributor.linkedin_url || '');
    setDisplayImage(contributor.image_url || '');

    setEditName(contributor.name);
    setEditBranch(normBranch);
    setEditBatch(contributor.batch?.replace(/^'+/, '') || '28');
    setEditCoins(String(Math.max(0, contributor.coins || 0)));
    setEditLinkedin(contributor.linkedin_url || '');
    setEditImage(contributor.image_url || '');
  }, [contributor]);

  const MEDAL: Record<number, string> = { 1: '🥇', 2: '🥈', 3: '🥉' };

  const handleSave = async () => {
    if (!editName.trim()) return;
    setSaving(true);
    try {
      const cleanCoins = Math.max(0, parseInt(editCoins) || 0);
      const cleanBatch = editBatch.trim().replace(/^'+/, '');
      const { error } = await (supabase as any)
        .from('contributors')
        .update({
          name: editName.trim(),
          branch: editBranch.trim(),
          batch: cleanBatch,
          coins: cleanCoins,
          linkedin_url: editLinkedin.trim() || null,
          image_url: editImage.trim() || null,
        })
        .eq('id', contributor.id);
      if (error) throw error;

      // Optimistic update so user immediately sees changes on screen
      setDisplayName(editName.trim());
      setDisplayBranch(editBranch.trim());
      setDisplayBatch(cleanBatch);
      setDisplayCoins(cleanCoins);
      setDisplayLinkedin(editLinkedin.trim() || '');
      setDisplayImage(editImage.trim() || '');

      toast({ title: 'Updated ✅', description: 'Contributor details saved.' });
      clearCachePrefix('contributors');
      removeCachedData('contributors_list');
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('studyhub_admin_roles_updated'));
        window.dispatchEvent(new Event('studyhub_contributors_updated'));
      }
      setEditing(false);
      onRefresh();
    } catch (err: any) {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!confirm(`Are you sure you want to remove ${displayName} from the contributors list?`)) return;
    try {
      const { error } = await (supabase as any).from('contributors').delete().eq('id', contributor.id);
      if (error) throw error;
      toast({ title: 'Removed', description: `${displayName} has been deleted.` });
      clearCachePrefix('contributors');
      removeCachedData('contributors_list');
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('studyhub_admin_roles_updated'));
        window.dispatchEvent(new Event('studyhub_contributors_updated'));
      }
      onRefresh();
    } catch (err: any) {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    }
  };

  const cleanBatchDisplay = (displayBatch || '').replace(/^'+/, '');

  return (
    <div className="border border-border/70 rounded-xl p-3 sm:p-3.5 bg-card hover:bg-sky-50/60 dark:hover:bg-sky-950/25 hover:border-sky-300 dark:hover:border-sky-800 transition-all duration-200 shadow-xs">
      {editing ? (
        <div className="space-y-3 p-1">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Editing Contributor</span>
            <span className="text-xs font-mono text-muted-foreground">{contributor.id.slice(0, 8)}...</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
            <Input
              value={editName}
              onChange={e => setEditName(e.target.value)}
              placeholder="Full Name *"
              className="sm:col-span-2 text-sm"
            />
            {/* Branch dropdown */}
            <Select value={editBranch} onValueChange={setEditBranch}>
              <SelectTrigger className="text-xs h-9 bg-background text-foreground">
                <SelectValue placeholder="Select Branch" />
              </SelectTrigger>
              <SelectContent>
                {ALL_BRANCHES.map(b => (
                  <SelectItem key={b.code} value={b.code} className="text-xs">
                    {b.label}
                  </SelectItem>
                ))}
                {editBranch && !ALL_BRANCHES.some(b => b.code === editBranch) && (
                  <SelectItem value={editBranch} className="text-xs">{editBranch}</SelectItem>
                )}
              </SelectContent>
            </Select>

            {/* Passout Year dropdown (2021 to 2040) */}
            <Select value={editBatch} onValueChange={setEditBatch}>
              <SelectTrigger className="text-xs h-9">
                <SelectValue placeholder="Passout Year" />
              </SelectTrigger>
              <SelectContent>
                {BATCH_OPTIONS.map(opt => (
                  <SelectItem key={opt.value} value={opt.value} className="text-xs">
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <Label className="text-[10px] text-muted-foreground">Coins / PDF Count (min 0)</Label>
              <Input
                type="number"
                min="0"
                value={editCoins}
                onKeyDown={e => { if (e.key === '-' || e.key === 'e' || e.key === '+') e.preventDefault(); }}
                onChange={e => setEditCoins(Math.max(0, parseInt(e.target.value) || 0).toString())}
                placeholder="Coins (notes count)"
                className="text-xs h-9"
              />
            </div>
            <div className="sm:col-span-2">
              <Label className="text-[10px] text-muted-foreground">LinkedIn URL (optional)</Label>
              <Input
                value={editLinkedin}
                onChange={e => setEditLinkedin(e.target.value)}
                placeholder="https://linkedin.com/in/..."
                className="text-xs h-9"
              />
            </div>
          </div>
          <div>
            <Label className="text-[10px] text-muted-foreground">Image URL / Path (optional, e.g. /Devanshi.png)</Label>
            <Input
              value={editImage}
              onChange={e => setEditImage(e.target.value)}
              placeholder="e.g. /Devanshi.png or https://..."
              className="text-xs h-9"
            />
          </div>
          <div className="flex gap-2 justify-end pt-1">
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setEditing(false);
                setEditName(contributor.name);
                setEditBranch(normalizeBranchShortCode(contributor.branch));
                setEditBatch(contributor.batch?.replace(/^'+/, '') || '28');
                setEditCoins(String(Math.max(0, contributor.coins || 0)));
                setEditLinkedin(contributor.linkedin_url || '');
                setEditImage(contributor.image_url || '');
              }}
              className="h-8 text-xs font-medium"
            >
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={handleSave}
              disabled={saving || !editName.trim()}
              className="h-8 text-xs font-bold bg-primary text-primary-foreground hover:bg-primary/90"
            >
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" /> : null}
              Save Changes
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {/* Left: Rank, Name, Details */}
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center text-sm font-bold bg-muted/80 text-foreground shrink-0 border border-border/50">
              {MEDAL[rank] || rank}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-semibold text-sm text-foreground truncate">{displayName}</span>
                <Badge variant="outline" className="text-[11px] font-semibold bg-muted/50 border-border px-2 py-0">
                  {displayBranch || 'Engg'} '{cleanBatchDisplay || '28'} • HBTU
                </Badge>
                <Badge className="text-[11px] bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 px-2 py-0 font-bold">
                  <Coins className="h-3 w-3 mr-1 text-amber-500" />
                  {displayCoins || 0} PDFs
                </Badge>
              </div>
              <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground flex-wrap">
                <span className="text-[11px]">Rank #{rank}</span>
                {displayLinkedin && (
                  <a
                    href={displayLinkedin}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[11px] text-blue-500 hover:text-blue-600 hover:underline flex items-center gap-1 font-medium"
                  >
                    <Link className="h-3 w-3" /> LinkedIn
                  </a>
                )}
                {displayImage && (
                  <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-1">
                    📷 Photo linked
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Right: Actions (High contrast, clearly visible on hover and default) */}
          <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
            <Button
              variant="outline"
              size="sm"
              className="h-8 px-2.5 text-xs font-semibold rounded-lg border border-blue-300 dark:border-blue-700 bg-blue-50/80 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 hover:bg-blue-600 hover:text-white dark:hover:bg-blue-600 dark:hover:text-white shadow-xs transition-colors flex items-center gap-1.5"
              onClick={() => setEditing(true)}
            >
              <Pencil className="h-3.5 w-3.5" />
              <span>Edit</span>
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="h-8 px-2.5 text-xs font-semibold rounded-lg border border-red-300 dark:border-red-700 bg-red-50/80 dark:bg-red-950/40 text-red-700 dark:text-red-300 hover:bg-red-600 hover:text-white dark:hover:bg-red-600 dark:hover:text-white shadow-xs transition-colors flex items-center gap-1.5"
              onClick={handleDelete}
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Delete</span>
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

const normalizeBranch = (branch: string | null) => {
  if (!branch) return 'Other Colleges';
  const b = branch.toLowerCase().trim();
  
  if (['cse-aiml', 'ai/ml', 'aiml', 'cse ai ml', 'artificial intelligence'].some(val => b.includes(val))) return 'CSE-AIML';
  if (['cse', 'computer science', 'c.s.e', 'computer science & engineering'].some(val => b.includes(val))) return 'CSE';
  if (['it', 'i.t', 'information technology'].some(val => b.includes(val)) && !b.includes('leather')) return 'IT';
  if (['pt', 'paint', 'paint technology'].some(val => b.includes(val))) return 'PT';
  if (['ot', 'oil', 'oil technology'].some(val => b.includes(val))) return 'OT';
  if (['et', 'ece', 'electronics'].some(val => b.includes(val))) return 'ET';
  if (['ee', 'electrical', 'electrical engineering'].some(val => b.includes(val))) return 'EE';
  if (['pl', 'plastic', 'plastic technology'].some(val => b.includes(val))) return 'PL';
  if (['be', 'biochem', 'biochemical engineering'].some(val => b.includes(val))) return 'BE';
  if (['che', 'chem', 'chemical'].some(val => b.includes(val)) && !b.includes('biochem')) return 'CHE';
  if (['me', 'mech', 'mechanical'].some(val => b.includes(val))) return 'ME';
  if (['ce', 'civil', 'civil engineering'].some(val => b.includes(val))) return 'CE';
  if (['lft', 'leather', 'leather & fashion technology'].some(val => b.includes(val))) return 'LFT';
  if (['ft', 'food', 'food technology'].some(val => b.includes(val))) return 'FT';
  if (['bt', 'biotech', 'biotechnology'].some(val => b.includes(val))) return 'BT';
  
  return 'Other Colleges';
};

const HBTU_PATTERNS = [
  /\bhbtu\b/i,
  /harcourt\s+butler/i,
  /hbtu\s*kanpur/i,
  /hbtuk\b/i,
];

const isHBTUCollege = (name?: string | null): boolean => {
  if (!name) return false;
  return HBTU_PATTERNS.some(re => re.test(name));
};

const PREMIUM_ITEMS_PER_PAGE = 20;

const PremiumSection = ({ title, icon: Icon, color, items, onRevoke, onRevokeAll, revokingId }: any) => {
  const [page, setPage] = useState(1);
  const totalPages = Math.ceil(items.length / PREMIUM_ITEMS_PER_PAGE) || 1;
  const paginated = items.slice((page - 1) * PREMIUM_ITEMS_PER_PAGE, page * PREMIUM_ITEMS_PER_PAGE);
  
  const planLabel = (plan: string) => ({'companies':'Companies Page','hr_emails':'HR Emails','resume':'Resume Guide','roadmaps':'Roadmap Guide','gate_study':'GATE Study'}[plan] || plan);
  const planColor = (plan: string) => (plan === 'gate_study' ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800' : plan === 'companies' ? 'bg-violet-50 text-violet-700 dark:bg-violet-950/40 dark:text-violet-300 border-violet-200 dark:border-violet-800' : plan === 'hr_emails' ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800' : plan === 'roadmaps' ? 'bg-sky-50 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300 border-sky-200 dark:border-sky-800' : 'bg-orange-50 text-orange-700 dark:bg-orange-950/40 dark:text-orange-300 border-orange-200 dark:border-orange-800');

  return (
    <Card className="border border-border/80 shadow-md overflow-hidden bg-card">
      <CardHeader className="border-b pb-3.5 pt-4 bg-muted/20">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <CardTitle className="flex items-center gap-2.5 text-base font-bold text-foreground">
            <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
              <Icon className="h-4 w-4" />
            </div>
            <span>{title}</span>
            <Badge variant="secondary" className="font-bold text-xs">
              {items.length} Total
            </Badge>
          </CardTitle>
          <span className="text-xs text-muted-foreground font-medium bg-background px-2.5 py-1 rounded-md border border-border">
            {PREMIUM_ITEMS_PER_PAGE} per page
          </span>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        {items.length === 0 ? (
          <div className="text-center py-10 text-muted-foreground">
            <UserMinus className="h-8 w-8 mx-auto mb-2 opacity-30" />
            <p className="text-sm">No users in this category.</p>
          </div>
        ) : (
          <div className="divide-y divide-border/60">
            {paginated.map((item: any, idx: number) => {
              const fullName = `${item.first_name || ''} ${item.last_name || ''}`.trim() || 'Anonymous Student';
              const isInBoth = item.purchases.some((p: any) => p.plan === 'gate_study') && item.purchases.some((p: any) => p.plan !== 'gate_study');
              const globalIndex = (page - 1) * PREMIUM_ITEMS_PER_PAGE + idx + 1;

              return (
                <div
                  key={item.user_id}
                  className="p-3.5 sm:p-4 hover:bg-muted/40 transition-colors border-b border-border/50 last:border-b-0"
                >
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                    {/* User Profile Info */}
                    <div className="flex items-center gap-3 min-w-0 md:max-w-md">
                      <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 border border-border text-muted-foreground font-mono font-bold text-xs flex items-center justify-center shrink-0">
                        #{globalIndex}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-sm text-foreground truncate">{fullName}</span>
                          {item.branch && (
                            <Badge variant="outline" className="text-[10px] font-semibold py-0 px-1.5 h-5 bg-background">
                              {item.branch}
                            </Badge>
                          )}
                          {isInBoth && (
                            <span className="text-[10px] font-bold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 px-2 py-0.5 rounded-full border border-amber-300 dark:border-amber-800 shrink-0">
                              ⭐ Both Plans
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground font-mono truncate mt-0.5">{item.email}</p>
                      </div>
                    </div>

                    {/* Active Packages Badges & Actions */}
                    <div className="flex flex-wrap items-center md:justify-end gap-1.5 pl-11 md:pl-0">
                      {item.purchases.map((pur: any) => (
                        <div
                          key={pur.id}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-medium shadow-2xs ${planColor(pur.plan)}`}
                        >
                          <span>{planLabel(pur.plan)}</span>
                          <span className="opacity-60 text-[10px] uppercase font-mono">
                            ({pur.payment_status === 'free' ? 'FREE' : `₹${(pur.amount_paid || 0) / 100}`})
                          </span>
                          <button
                            type="button"
                            onClick={() => onRevoke(item.user_id, pur.plan, fullName)}
                            disabled={revokingId !== null}
                            title={`Revoke ${planLabel(pur.plan)}`}
                            className="ml-0.5 text-red-500 hover:text-red-700 dark:hover:text-red-400 p-0.5 rounded hover:bg-red-100/50 dark:hover:bg-red-950/60 transition-colors disabled:opacity-40"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}

                      {item.purchases.length > 1 && (
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={() => onRevokeAll(item.user_id, fullName)}
                          disabled={revokingId !== null}
                          className="h-7 text-xs font-semibold px-2.5 shadow-xs ml-1"
                        >
                          <Trash2 className="w-3 h-3 mr-1" />
                          Revoke All
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
      {totalPages > 1 && (
        <div className="flex items-center justify-between p-3.5 border-t border-border/80 bg-muted/10 text-xs">
          <span className="text-muted-foreground font-medium">Page {page} of {totalPages} ({items.length} total)</span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => setPage(p => Math.max(1, p-1))} disabled={page === 1} className="h-7 text-xs">← Prev</Button>
            <Button variant="outline" size="sm" onClick={() => setPage(p => Math.min(totalPages, p+1))} disabled={page === totalPages} className="h-7 text-xs">Next →</Button>
          </div>
        </div>
      )}
    </Card>
  );
};

const GATE_ITEMS_PER_PAGE = 50;

const GateEnrolledSection = ({ items, onRevoke, revokingId }: any) => {
  const [page, setPage] = useState(1);
  const totalPages = Math.ceil(items.length / GATE_ITEMS_PER_PAGE) || 1;
  const paginated = items.slice((page - 1) * GATE_ITEMS_PER_PAGE, page * GATE_ITEMS_PER_PAGE);

  return (
    <Card className="gradient-card border border-border/80 shadow-md overflow-hidden">
      <CardHeader className="border-b pb-3.5 pt-4 bg-muted/20">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <CardTitle className="flex items-center gap-2 text-sm sm:text-base font-bold text-foreground flex-wrap">
            <div className="w-8 h-8 rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
              <BookOpen className="h-4 w-4" />
            </div>
            <span>GATE Study Enrolled Students</span>
            <Badge variant="secondary" className="bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300 font-bold text-xs">
              {items.length} Total
            </Badge>
          </CardTitle>
          <span className="text-xs text-muted-foreground font-medium bg-background/80 px-2.5 py-1 rounded-md border border-border">
            50 per page
          </span>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        {items.length === 0 ? (
          <div className="text-center py-10 text-muted-foreground">
            <UserMinus className="h-8 w-8 mx-auto mb-2 opacity-30" />
            <p className="text-sm">No students currently enrolled in GATE Study.</p>
          </div>
        ) : (
          <div className="divide-y divide-border/60">
            {paginated.map((item: any, idx: number) => {
              const fullName = `${item.first_name || ''} ${item.last_name || ''}`.trim() || 'Anonymous Student';
              const pur = item.purchases.find((p: any) => p.plan === 'gate_study') || item.purchases[0];
              const isBoth = item.purchases.some((p: any) => p.plan !== 'gate_study');
              const globalIndex = (page - 1) * GATE_ITEMS_PER_PAGE + idx + 1;
              const isRevoking = revokingId === `${item.user_id}-gate_study` || revokingId === `${item.user_id}-${pur?.plan}`;

              return (
                <div
                  key={item.user_id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between p-3 sm:px-4 sm:py-2.5 hover:bg-muted/30 transition-colors text-xs gap-2 sm:gap-3 w-full"
                >
                  {/* Left: Index + Name & Email */}
                  <div className="flex items-start sm:items-center gap-2.5 min-w-0 flex-1">
                    <span className="w-6 sm:w-8 text-muted-foreground font-mono text-[11px] shrink-0 text-right pt-0.5 sm:pt-0">
                      #{globalIndex}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-semibold text-foreground truncate max-w-[170px] sm:max-w-[280px]">
                          {fullName}
                        </span>
                        {item.branch && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 shrink-0">
                            {item.branch}
                          </span>
                        )}
                        {isBoth && (
                          <span className="text-[10px] font-bold text-amber-700 bg-amber-100 dark:bg-amber-950 dark:text-amber-300 px-1.5 py-0.2 rounded border border-amber-300 dark:border-amber-800 shrink-0">
                            ⭐ Mutual
                          </span>
                        )}
                      </div>
                      <p className="text-muted-foreground text-[11px] truncate break-all">{item.email}</p>
                    </div>
                  </div>

                  {/* Right: Enrolled info & Revoke Button */}
                  <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0 pl-8 sm:pl-0">
                    <span className="text-[11px] text-muted-foreground hidden md:inline">
                      {pur?.purchased_at
                        ? new Date(pur.purchased_at).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric'
                          })
                        : 'Enrolled'}
                    </span>
                    <Badge variant="outline" className="text-[10px] font-semibold text-indigo-600 dark:text-indigo-400 border-indigo-200 dark:border-indigo-800/60 hidden sm:inline-flex">
                      GATE Study
                    </Badge>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => onRevoke(item.user_id, pur?.plan || 'gate_study', fullName)}
                      disabled={revokingId !== null}
                      className="h-7 px-2.5 text-red-500 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs gap-1 font-medium"
                      title="Revoke GATE Access"
                    >
                      {isRevoking ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="w-3.5 h-3.5" />
                      )}
                      <span>Revoke</span>
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {totalPages > 1 && (
          <div className="flex flex-col sm:flex-row items-center justify-between px-4 py-3 border-t bg-muted/20 gap-2">
            <span className="text-xs text-muted-foreground text-center sm:text-left">
              Showing {(page - 1) * GATE_ITEMS_PER_PAGE + 1}–{Math.min(page * GATE_ITEMS_PER_PAGE, items.length)} of {items.length} students (Page {page} of {totalPages})
            </span>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                className="h-8 text-xs"
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page === 1}
              >
                ← Prev
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="h-8 text-xs"
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
              >
                Next →
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

const CodingEnrolledSection = ({ items, onRevoke, revokingId }: any) => {
  const [page, setPage] = useState(1);
  const CODING_ITEMS_PER_PAGE = 50;
  const totalPages = Math.ceil(items.length / CODING_ITEMS_PER_PAGE) || 1;
  const paginated = items.slice((page - 1) * CODING_ITEMS_PER_PAGE, page * CODING_ITEMS_PER_PAGE);

  return (
    <Card className="gradient-card border border-border/80 shadow-md overflow-hidden">
      <CardHeader className="border-b pb-3.5 pt-4 bg-muted/20">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <CardTitle className="flex items-center gap-2.5 text-base font-bold text-foreground">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <Code2 className="h-4 w-4" />
            </div>
            <span>Coding Space Approved Students</span>
            <Badge variant="secondary" className="bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 font-bold text-xs">
              {items.length} Total
            </Badge>
          </CardTitle>
          <span className="text-xs text-muted-foreground font-medium bg-background/80 px-2.5 py-1 rounded-md border border-border">
            50 per page
          </span>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        {items.length === 0 ? (
          <div className="text-center py-10 text-muted-foreground">
            <UserMinus className="h-8 w-8 mx-auto mb-2 opacity-30" />
            <p className="text-sm">No students currently enrolled in Coding Space.</p>
          </div>
        ) : (
          <div className="divide-y divide-border/60">
            {paginated.map((item: any, idx: number) => {
              const fullName = `${item.first_name || ''} ${item.last_name || ''}`.trim() || 'Anonymous Student';
              const pur = item.purchases.find((p: any) => p.plan === 'coding_space' || p.plan?.includes('coding')) || item.purchases[0];
              const globalIndex = (page - 1) * CODING_ITEMS_PER_PAGE + idx + 1;
              const isRevoking = revokingId === `${item.user_id}-${pur?.plan}`;

              return (
                <div
                  key={item.user_id}
                  className="flex items-center justify-between px-4 py-2 hover:bg-muted/30 transition-colors text-xs gap-3 w-full"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <span className="w-8 text-muted-foreground font-mono text-[11px] shrink-0 text-right">
                      #{globalIndex}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-foreground truncate max-w-[200px] sm:max-w-[280px]">
                          {fullName}
                        </span>
                        {item.branch && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 shrink-0">
                            {item.branch}
                          </span>
                        )}
                      </div>
                      <p className="text-muted-foreground text-[11px] truncate">{item.email}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-[11px] text-muted-foreground hidden md:inline">
                      {pur?.purchased_at
                        ? new Date(pur.purchased_at).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric'
                          })
                        : 'Enrolled'}
                    </span>
                    <Badge variant="outline" className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800/60 hidden sm:inline-flex">
                      Coding Space
                    </Badge>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => onRevoke(item.user_id, pur?.plan || 'coding_space', fullName)}
                      disabled={revokingId !== null}
                      className="h-7 px-2.5 text-red-500 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs gap-1 font-medium"
                      title="Revoke Coding Space Access"
                    >
                      {isRevoking ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="w-3.5 h-3.5" />
                      )}
                      <span>Revoke</span>
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t bg-muted/20">
            <span className="text-xs text-muted-foreground">
              Showing {(page - 1) * CODING_ITEMS_PER_PAGE + 1}–{Math.min(page * CODING_ITEMS_PER_PAGE, items.length)} of {items.length} students (Page {page} of {totalPages})
            </span>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                className="h-8 text-xs"
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page === 1}
              >
                ← Prev
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="h-8 text-xs"
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
              >
                Next →
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

const OwnerDashboard = () => {
  const navigate = useNavigate();
  const { user, isOwner, loading: authLoading } = useAuth();
  const { theme } = useTheme();
  const isDark = theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  const { toast } = useToast();

  const [pendingMaterials, setPendingMaterials] = useState<Material[]>([]);
  const [allMaterials, setAllMaterials] = useState<Material[]>([]);
  const [showR2SyncModal, setShowR2SyncModal] = useState(false);
  const [pendingR2Count, setPendingR2Count] = useState(0);
  const [adminRoles, setAdminRoles] = useState<AdminRole[]>([]);
  const [scholarships, setScholarships] = useState<Scholarship[]>([]);
  const [loading, setLoading] = useState(true);
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminName, setNewAdminName] = useState('');
  const [isPromoting, setIsPromoting] = useState(false);
  const [materialFilter, setMaterialFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [materialTypeFilter, setMaterialTypeFilter] = useState<string>('all');
  const [materialUploaderFilter, setMaterialUploaderFilter] = useState<string>('all');
  const [expandedMaterialIds, setExpandedMaterialIds] = useState<Record<string, boolean>>({});
  const [allMaterialsPage, setAllMaterialsPage] = useState(1);
  const [searchQuery, setSearchQuery] = useState('');
  const [scholarshipFilter, setScholarshipFilter] = useState<'all' | 'pending' | 'approved'>('all');
  const [showAddScholarshipModal, setShowAddScholarshipModal] = useState(false);
  const [notifTitle, setNotifTitle] = useState('');
  const [notifBody, setNotifBody] = useState('');
  const [sendingNotif, setSendingNotif] = useState(false);
  const [notifications, setNotifications] = useState<Array<{id:string; title:string; body:string; sent_by:string; created_at:string}>>([]);
  const [contributors, setContributors] = useState<ContributorRecord[]>([]);
  const [newContrib, setNewContrib] = useState({ name: '', branch: '', batch: '', coins: '', linkedin_url: '', image_url: '' });
  const [isAddingContrib, setIsAddingContrib] = useState(false);

  const [premiumPurchases, setPremiumPurchases] = useState<any[]>([]);
  const [pendingGateRequests, setPendingGateRequests] = useState<any[]>([]);
  const [isApprovingGate, setIsApprovingGate] = useState<string | null>(null);
  const [searchPremiumQuery, setSearchPremiumQuery] = useState('');
  const [revokingId, setRevokingId] = useState<string | null>(null);

  const [grantEmail, setGrantEmail] = useState('');
  const [grantPlan, setGrantPlan] = useState('companies');
  const [isGranting, setIsGranting] = useState(false);

  // Analytics and signup stats
  const [signupStats, setSignupStats] = useState<{ verified: number; failed: number; pending: number; disposableBlocked: number }>({ verified: 0, failed: 0, pending: 0, disposableBlocked: 0 });
  const [campaignStats, setCampaignStats] = useState<{ total: number; sent: number; failed: number }>({ total: 0, sent: 0, failed: 0 });
  const [totalStudentsCount, setTotalStudentsCount] = useState(0);
  const [contribPage, setContribPage] = useState(1);
  const [otherCollegeUsers, setOtherCollegeUsers] = useState([]);
  const [showOtherCollegeModal, setShowOtherCollegeModal] = useState(false);
  const [signupDaysFilter, setSignupDaysFilter] = useState<'7days' | '30days'>('7days');
  const [dailySignups, setDailySignups] = useState<{ date: string; count: number }[]>([]);
  const [branchStats, setBranchStats] = useState<{ name: string; count: number }[]>([]);

  // New Dashboard States
  const [collegeStats, setCollegeStats] = useState<{ name: string; value: number }[]>([]);
  const [activeCollegeIndex, setActiveCollegeIndex] = useState<number | null>(null);

  // Card deck stack loop swiping states
  const [pendingStackIndex, setPendingStackIndex] = useState(0);
  const [pendingSwiping, setPendingSwiping] = useState(false);
  const [allStackIndex, setAllStackIndex] = useState(0);
  const [allSwiping, setAllSwiping] = useState(false);

  // Clickable Modal Section view state (default null so no section is expanded on page load)
  const [activeModalSection, setActiveModalSection] = useState<'pending' | 'scholarships' | 'premium' | 'gate_access' | 'coding_access' | 'notifications' | 'contributors' | 'admins' | 'admin_applications' | 'emails' | 'all' | 'account_approvals' | 'gate_requests' | 'reported_issues' | 'contact_requests' | null>(null);
  const [pendingApprovals, setPendingApprovals] = useState<any[]>([]);
  const [isProcessingApproval, setIsProcessingApproval] = useState<string | null>(null);
  const [contribSearch, setContribSearch] = useState('');

  // Admin Applications recruitment state
  const [adminApplications, setAdminApplications] = useState<AdminApplication[]>([]);
  const [loadingApplications, setLoadingApplications] = useState(false);
  const [applicationSearch, setApplicationSearch] = useState('');
  const [applicationFilter, setApplicationFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [processingAppId, setProcessingAppId] = useState<string | null>(null);

  // Reported Issues support tickets state
  const [reportedIssues, setReportedIssues] = useState<ReportedIssue[]>([]);

  // Contact Us requests state
  const [contactRequests, setContactRequests] = useState<ContactRequest[]>([]);
  const [isLoadingContacts, setIsLoadingContacts] = useState(false);
  const [contactFilter, setContactFilter] = useState<'all' | 'pending' | 'resolved'>('all');
  const [resolvingContactId, setResolvingContactId] = useState<string | null>(null);

  const loadContactRequests = useCallback(async () => {
    setIsLoadingContacts(true);
    try {
      const data = await fetchAllContactRequests();
      setContactRequests(data);
    } catch (e) {
      console.error('Failed to load contact requests:', e);
    } finally {
      setIsLoadingContacts(false);
    }
  }, []);

  useEffect(() => {
    loadContactRequests();
  }, [loadContactRequests]);

  const filteredContactRequests = useMemo(() => {
    if (contactFilter === 'pending') return contactRequests.filter((r) => r.status === 'pending');
    if (contactFilter === 'resolved') return contactRequests.filter((r) => r.status === 'resolved');
    return contactRequests;
  }, [contactRequests, contactFilter]);

  // Edit Study Material / Contribution state
  const [editingMaterial, setEditingMaterial] = useState<Material | null>(null);
  const [editMatTitle, setEditMatTitle] = useState('');
  const [editMatSubject, setEditMatSubject] = useState('');
  const [editMatSemester, setEditMatSemester] = useState('');
  const [editMatType, setEditMatType] = useState<string>('notes');
  const [editMatDesc, setEditMatDesc] = useState('');
  const [savingMaterial, setSavingMaterial] = useState(false);

  const handleOpenEditMaterial = (m: Material) => {
    setEditingMaterial(m);
    setEditMatTitle(m.title || '');
    setEditMatSubject(m.subject || '');
    setEditMatSemester(m.semester || '');
    setEditMatType(m.material_type || 'notes');
    setEditMatDesc(m.description || '');
  };

  const handleSaveMaterial = async () => {
    if (!editingMaterial) return;
    if (!editMatTitle.trim()) {
      toast({ title: 'Title required', description: 'Please enter a title for the material.', variant: 'destructive' });
      return;
    }
    setSavingMaterial(true);
    try {
      const { error } = await supabase
        .from('notes')
        .update({
          title: editMatTitle.trim(),
          subject: editMatSubject.trim() || editingMaterial.subject,
          semester: editMatSemester.trim() || editingMaterial.semester,
          material_type: editMatType,
          description: editMatDesc.trim() || null,
        })
        .eq('id', editingMaterial.id);

      if (error) throw error;
      toast({ title: 'Material Updated ✅', description: 'Study material details updated successfully.' });
      clearCachePrefix('notes');
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('studyhub_notes_updated'));
      }
      setEditingMaterial(null);
      fetchPendingMaterials();
      fetchAllMaterials();
    } catch (err: any) {
      toast({ title: 'Error saving material', description: err.message, variant: 'destructive' });
    } finally {
      setSavingMaterial(false);
    }
  };
  const [isLoadingIssues, setIsLoadingIssues] = useState(false);
  const [issueFilter, setIssueFilter] = useState<'all' | 'pending' | 'fixed'>('all');
  const [fixingIssueId, setFixingIssueId] = useState<string | null>(null);

  const loadReportedIssues = useCallback(async () => {
    setIsLoadingIssues(true);
    try {
      const data = await fetchAllReportedIssues();
      setReportedIssues(data);
    } catch (e) {
      console.error('Failed to load reported issues:', e);
    } finally {
      setIsLoadingIssues(false);
    }
  }, []);

  useEffect(() => {
    loadReportedIssues();
  }, [loadReportedIssues]);

  const filteredReportedIssues = useMemo(() => {
    if (issueFilter === 'pending') {
      return reportedIssues.filter((i) => i.status === 'pending');
    }
    if (issueFilter === 'fixed') {
      return reportedIssues.filter((i) => i.status === 'fixed');
    }
    return reportedIssues;
  }, [reportedIssues, issueFilter]);

  // ─── Computed variables (must be before useEffect hooks) ─────────────────────
  
  const last7DaysData = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    const key = d.toISOString().split('T')[0];
    const found = dailySignups.find(s => s.date === key);
    const dayName = d.toLocaleDateString('en-US', { weekday: 'short' });
    return { date: dayName, fullDate: key, count: found ? found.count : 0 };
  });

  const last30DaysWeeklyData = [0, 1, 2, 3].map(w => {
    const endOffset = w * 7;
    const startOffset = endOffset + 6;
    const now = new Date();
    const endDate = new Date(now.getTime() - endOffset * 86400000);
    const startDate = new Date(now.getTime() - startOffset * 86400000);
    
    const startStr = startDate.toISOString().split('T')[0];
    const endStr = endDate.toISOString().split('T')[0];

    const total = dailySignups
      .filter(s => s.date >= startStr && s.date <= endStr)
      .reduce((sum, s) => sum + s.count, 0);

    return { week: `Week ${4 - w}`, count: total };
  }).reverse();

  const getMaterialUploaderInfo = (m: Material): { name: string; email: string; display: string; key: string } => {
    const email = (m.user_email || '').trim().toLowerCase();
    const rawName = (m.user_name || '').trim();
    const adminMatch = email
      ? adminRoles.find((r) => (r.user_email || '').trim().toLowerCase() === email)
      : undefined;
    const isEmailLike = !rawName || rawName.includes('@');
    const resolvedName = !isEmailLike
      ? rawName
      : (adminMatch?.user_name || (email ? email.split('@')[0] : 'Unknown'));
    const display = email ? `${resolvedName} (${email})` : resolvedName;
    const key = email || resolvedName.toLowerCase();
    return { name: resolvedName, email, display, key };
  };

  const materialUploaderOptions = useMemo(() => {
    const map = new Map<string, { key: string; name: string; email: string; display: string; count: number }>();
    allMaterials.forEach((m) => {
      const info = getMaterialUploaderInfo(m);
      const existing = map.get(info.key);
      if (existing) {
        existing.count += 1;
        if (existing.name.includes('@') && !info.name.includes('@')) {
          existing.name = info.name;
          existing.display = info.display;
        }
      } else {
        map.set(info.key, { ...info, count: 1 });
      }
    });
    return Array.from(map.values()).sort((a, b) =>
      a.display.localeCompare(b.display, undefined, { sensitivity: 'base' })
    );
  }, [allMaterials, adminRoles]);

  const filteredMaterials = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return allMaterials
      .filter((m) => {
        const matchesStatus = materialFilter === 'all' || m.status === materialFilter;
        const mType = (m.material_type || 'notes').toLowerCase();
        const matchesType = materialTypeFilter === 'all' || mType === materialTypeFilter;
        const uploader = getMaterialUploaderInfo(m);
        const matchesUploader = materialUploaderFilter === 'all' || uploader.key === materialUploaderFilter;
        const matchesSearch =
          !q ||
          (m.title || '').toLowerCase().includes(q) ||
          (m.subject || '').toLowerCase().includes(q) ||
          (m.semester || '').toLowerCase().includes(q) ||
          (m.user_email || '').toLowerCase().includes(q) ||
          (m.user_name || '').toLowerCase().includes(q) ||
          uploader.display.toLowerCase().includes(q);
        return matchesStatus && matchesType && matchesUploader && matchesSearch;
      })
      .sort((a, b) => new Date(b.uploaded_at || 0).getTime() - new Date(a.uploaded_at || 0).getTime());
  }, [allMaterials, materialFilter, materialTypeFilter, materialUploaderFilter, searchQuery, adminRoles]);

  useEffect(() => {
    setAllMaterialsPage(1);
  }, [materialFilter, materialTypeFilter, materialUploaderFilter, searchQuery]);

  const ALL_MATERIALS_PER_PAGE = 50;
  const totalMaterialsPages = Math.max(1, Math.ceil(filteredMaterials.length / ALL_MATERIALS_PER_PAGE));
  const paginatedMaterials = useMemo(() => {
    return filteredMaterials.slice(
      (allMaterialsPage - 1) * ALL_MATERIALS_PER_PAGE,
      allMaterialsPage * ALL_MATERIALS_PER_PAGE
    );
  }, [filteredMaterials, allMaterialsPage]);

  const toggleExpandMaterial = (id: string) => {
    setExpandedMaterialIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const filteredContributors = useMemo(() => {
    if (!contribSearch.trim()) return contributors;
    const q = contribSearch.toLowerCase().trim();
    return contributors.filter(c =>
      (c.name && c.name.toLowerCase().includes(q)) ||
      (c.branch && c.branch.toLowerCase().includes(q)) ||
      (c.batch && c.batch.includes(q))
    );
  }, [contributors, contribSearch]);

  const totalContribPages = Math.max(1, Math.ceil(filteredContributors.length / 50));
  const currentContribs = useMemo(() => {
    return filteredContributors.slice((contribPage - 1) * 50, contribPage * 50);
  }, [filteredContributors, contribPage]);

  const filteredAdminApplications = useMemo(() => {
    return adminApplications.filter(app => {
      const matchesFilter = applicationFilter === 'all' || app.status === applicationFilter;
      const q = applicationSearch.toLowerCase().trim();
      const matchesSearch = !q ||
        `${app.first_name || ''} ${app.last_name || ''}`.toLowerCase().includes(q) ||
        (app.email && app.email.toLowerCase().includes(q)) ||
        (app.branch && app.branch.toLowerCase().includes(q)) ||
        (app.college && app.college.toLowerCase().includes(q)) ||
        (app.phone && app.phone.includes(q)) ||
        (app.reason && app.reason.toLowerCase().includes(q));
      return matchesFilter && matchesSearch;
    });
  }, [adminApplications, applicationFilter, applicationSearch]);


  // Group premium purchases by user
  const groupedPremiumUsers = premiumPurchases.reduce((acc: any, purchase: any) => {
    const userId = purchase.user_id;
    if (!acc[userId]) {
      acc[userId] = {
        user_id: userId,
        first_name: purchase.first_name || '',
        last_name: purchase.last_name || '',
        branch: purchase.branch || '',
        email: purchase.email || purchase.user_email,
        purchases: [],
      };
    }
    acc[userId].purchases.push(purchase);
    return acc;
  }, {});

  const groupedList = Object.values(groupedPremiumUsers);

  const filteredGroupedList = groupedList.filter((item: any) => {
    const search = searchPremiumQuery.toLowerCase();
    const fullName = `${item.first_name || ''} ${item.last_name || ''}`.toLowerCase();
    return (
      fullName.includes(search) ||
      (item.email || '').toLowerCase().includes(search) ||
      (item.branch || '').toLowerCase().includes(search)
    );
  });

  const gateEnrolledCount = premiumPurchases.filter(p => p.plan === 'gate_study' || p.plan?.includes('gate')).length;
  const codingAccessCount = premiumPurchases.filter(p => p.plan === 'coding_space' || p.plan?.includes('coding')).length;
  const premiumAccessCount = premiumPurchases.filter(p => p.plan !== 'gate_study' && !p.plan?.includes('gate') && p.plan !== 'coding_space' && !p.plan?.includes('coding')).length;

  const textColor = isDark ? '#94a3b8' : '#475569';
  const tooltipBg = isDark ? '#0f172a' : '#ffffff';
  const tooltipColor = isDark ? '#f8fafc' : '#0f172a';
  const tooltipBorder = isDark ? '1px solid #334155' : '1px solid #e2e8f0';

  useEffect(() => {
    if (isOwner) {
      fetchAll();
      fetchNotifications();
    } else if (!authLoading) {
      setLoading(false);
    }
  }, [isOwner, authLoading]);

  useEffect(() => {
    const handleAppsUpdated = () => {
      fetchAdminApplications();
    };
    window.addEventListener('studyhub_admin_applications_updated', handleAppsUpdated);
    return () => window.removeEventListener('studyhub_admin_applications_updated', handleAppsUpdated);
  }, []);

  useEffect(() => {
    setPendingStackIndex(0);
  }, [pendingMaterials.length]);

  useEffect(() => {
    setAllStackIndex(0);
  }, [filteredMaterials.length]);

  const handlePendingSwipe = () => {
    if (pendingSwiping || pendingMaterials.length <= 1) return;
    setPendingSwiping(true);
    setTimeout(() => {
      setPendingStackIndex(prev => (prev + 1) % pendingMaterials.length);
      setPendingSwiping(false);
    }, 300);
  };

  const getPendingCardStyle = (index: number) => {
    const total = pendingMaterials.length;
    if (total === 0) return { scale: 1, y: 0, opacity: 1, zIndex: 1, pointerEvents: 'auto' as const };
    const position = (index - pendingStackIndex + total) % total;
    if (position === 0) {
      return { zIndex: 30, scale: 1, y: 0, opacity: 1, pointerEvents: 'auto' as const };
    } else if (position === 1) {
      return { zIndex: 20, scale: 0.96, y: 12, opacity: 0.85, pointerEvents: 'none' as const };
    } else if (position === 2) {
      return { zIndex: 10, scale: 0.92, y: 24, opacity: 0.60, pointerEvents: 'none' as const };
    } else {
      return { zIndex: 0, scale: 0.88, y: 36, opacity: 0, pointerEvents: 'none' as const };
    }
  };

  const handleAllSwipe = () => {
    if (allSwiping || filteredMaterials.length <= 1) return;
    setAllSwiping(true);
    setTimeout(() => {
      setAllStackIndex(prev => (prev + 1) % filteredMaterials.length);
      setAllSwiping(false);
    }, 300);
  };

  const getAllCardStyle = (index: number) => {
    const total = filteredMaterials.length;
    if (total === 0) return { scale: 1, y: 0, opacity: 1, zIndex: 1, pointerEvents: 'auto' as const };
    const position = (index - allStackIndex + total) % total;
    if (position === 0) {
      return { zIndex: 30, scale: 1, y: 0, opacity: 1, pointerEvents: 'auto' as const };
    } else if (position === 1) {
      return { zIndex: 20, scale: 0.96, y: 12, opacity: 0.85, pointerEvents: 'none' as const };
    } else if (position === 2) {
      return { zIndex: 10, scale: 0.92, y: 24, opacity: 0.60, pointerEvents: 'none' as const };
    } else {
      return { zIndex: 0, scale: 0.88, y: 36, opacity: 0, pointerEvents: 'none' as const };
    }
  };

  const fetchNotifications = async () => {
    const { data } = await (supabase as any)
      .from('notifications')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(20);
    if (data) setNotifications(data);
  };

  const handleSendNotification = async () => {
    if (!notifTitle.trim() || !notifBody.trim()) return;
    setSendingNotif(true);
    try {
      const { error } = await (supabase as any).from('notifications').insert({
        title: notifTitle.trim(),
        body: notifBody.trim(),
        sent_by: user?.user_metadata?.first_name || 'Priyal Kumar',
        sent_by_email: user?.email,
        is_active: true,
      });
      if (error) throw error;
      toast({ title: '🔔 Notification sent!', description: 'All users will see it in the notification bell.' });
      setNotifTitle('');
      setNotifBody('');
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('studyhub_notifications_updated'));
      }
      fetchNotifications();
    } catch (err: any) {
      toast({ title: 'Failed to send', description: err.message, variant: 'destructive' });
    } finally {
      setSendingNotif(false);
    }
  };

  const handleDeleteNotification = async (id: string) => {
    await (supabase as any).from('notifications').delete().eq('id', id);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('studyhub_notifications_updated'));
    }
    fetchNotifications();
  };

  const fetchSignupStats = async () => {
    try {
      const { data, error } = await supabase
        .from('signup_attempts')
        .select('status, error_reason');
      
      if (error) throw error;
      
      let verified = 0;
      let failed = 0;
      let pending = 0;
      let disposableBlocked = 0;
      
      data?.forEach(attempt => {
        if (attempt.status === 'verified') verified++;
        else if (attempt.status === 'pending') pending++;
        else {
          failed++;
          if (attempt.error_reason?.toLowerCase().includes('disposable') || attempt.error_reason?.toLowerCase().includes('temp')) {
            disposableBlocked++;
          }
        }
      });
      
      setSignupStats({ verified, failed, pending, disposableBlocked });
    } catch (err) {
      console.error('Error fetching signup stats:', err);
    }
  };

  const fetchCampaignStats = async () => {
    try {
      const { data, error } = await supabase
        .from('email_campaigns')
        .select('sent_count, failed_count');
      
      if (error) throw error;
      
      const total = data?.length || 0;
      let sent = 0;
      let failed = 0;
      
      data?.forEach(camp => {
        sent += camp.sent_count || 0;
        failed += camp.failed_count || 0;
      });
      
      setCampaignStats({ total, sent, failed });
    } catch (err) {
      console.error('Error fetching campaign stats:', err);
    }
  };

  const fetchTotalStudents = async () => {
    try {
      const { data, error } = await supabase.rpc('get_total_students_count');
      if (error) throw error;
      setTotalStudentsCount(data || 0);
    } catch (err) {
      console.error('Error fetching total students count via RPC:', err);
      // Fallback
      try {
        const { count } = await supabase
          .from('profiles')
          .select('*', { count: 'exact', head: true });
        setTotalStudentsCount(count || 0);
      } catch (fallbackErr) {
        console.error('Error in count fallback:', fallbackErr);
      }
    }
  };

  
  const fetchDashboardStats = async () => {
    try {
      // Optimized query: cache in sessionStorage to prevent downloading all profiles on every render/tab switch
      let profilesData: any[] | null = null;
      try {
        const cached = sessionStorage.getItem('csh_owner_dashboard_stats');
        if (cached) profilesData = JSON.parse(cached);
      } catch {}

      if (!profilesData) {
        const { data } = await supabase
          .from('profiles')
          .select('created_at, branch, college, first_name, last_name, email');
        profilesData = data || null;
        if (data && data.length > 0) {
          try { sessionStorage.setItem('csh_owner_dashboard_stats', JSON.stringify(data)); } catch {}
        }
      }

      if (profilesData) {
        const counts: Record<string, number> = {};
        const others: any[] = [];

        profilesData.forEach((p: any) => {
          const norm = normalizeBranch(p.branch);
          counts[norm] = (counts[norm] || 0) + 1;
          const colName = p.college ? p.college.trim() : '';
          const isOther = (colName && !isHBTUCollege(colName)) || p.branch === 'Other Colleges' || norm === 'Other Colleges';
          if (isOther) {
            others.push(p);
          }
        });
        setOtherCollegeUsers(others as any);

        const statsArr = Object.entries(counts).map(([name, count]) => ({ name, count }));
        statsArr.sort((a, b) => {
          if (a.name === 'Other Colleges') return 1;
          if (b.name === 'Other Colleges') return -1;
          return b.count - a.count;
        });
        setBranchStats(statsArr);

        const dayCounts: Record<string, number> = {};
        profilesData.forEach((p: any) => {
          if (p.created_at) {
            const dateKey = p.created_at.split('T')[0];
            dayCounts[dateKey] = (dayCounts[dateKey] || 0) + 1;
          }
        });

        const sortedDays = Object.entries(dayCounts)
          .map(([date, count]) => ({ date, count }))
          .sort((a, b) => a.date.localeCompare(b.date));

        setDailySignups(sortedDays);
      }
    } catch (err) {
      console.error('Error fetching dashboard stats:', err);
    }
  };

  const fetchCollegeStats = async () => {
    try {
      const { data, error } = await supabase.rpc('get_college_stats');
      if (error) throw error;
      
      let hbtu = 0;
      let other = 0;
      
      if (data && Array.isArray(data)) {
        data.forEach((item: any) => {
          const colName = (item.college_name || '').trim();
          const count = Number(item.student_count) || 0;
          if (isHBTUCollege(colName) || colName.toLowerCase() === 'hbtu' || colName.toLowerCase().includes('harcourt') || colName.toLowerCase() === 'hbtu kanpur') {
            hbtu += count;
          } else {
            other += count;
          }
        });
      }

      if (totalStudentsCount > 0 && hbtu + other < totalStudentsCount) {
        if (hbtu === 0) hbtu = totalStudentsCount - other;
      }

      setCollegeStats([
        { name: 'HBTU', value: hbtu },
        { name: 'Other', value: other }
      ]);
    } catch (err) {
      console.error('Error fetching college stats:', err);
      const other = otherCollegeUsers.length || 0;
      const hbtu = Math.max(0, totalStudentsCount - other);
      setCollegeStats([
        { name: 'HBTU', value: hbtu },
        { name: 'Other', value: other }
      ]);
    }
  };

  const fetchAll = async () => {
    setLoading(true);
    try {
      await Promise.allSettled([
        fetchPendingMaterials(),
        fetchAllMaterials(),
        fetchAdminRoles(),
        fetchAdminApplications(),
        fetchScholarships(),
        fetchContributors(),
        fetchPremiumPurchases(),
        fetchPendingGateRequests(),
        fetchPendingApprovals(),
        fetchSignupStats(),
        fetchCampaignStats(),
        fetchTotalStudents(),
        fetchCollegeStats(),
        fetchDashboardStats(),
        getPendingR2SyncNotes().then(n => setPendingR2Count(n.length)).catch(() => {})
      ]);
    } finally {
      setLoading(false);
    }
  };

  const fetchPendingGateRequests = async () => {
    try {
      const { data, error } = await (supabase as any)
        .from('premium_purchases')
        .select('*')
        .in('plan', ['gate_study', 'coding_calendar'])
        .eq('payment_status', 'pending')
        .order('purchased_at', { ascending: false });

      if (error) throw error;
      if (!data || data.length === 0) {
        setPendingGateRequests([]);
        return;
      }

      const userIds = Array.from(new Set(data.map((p: any) => p.user_id)));
      const { data: profiles } = await supabase
        .from('profiles')
        .select('user_id, first_name, last_name, branch, college, year, email')
        .in('user_id', userIds);

      const profileMap = new Map((profiles || []).map((p: any) => [p.user_id, p]));

      const joined = data.map((p: any) => {
        const prof = profileMap.get(p.user_id);
        return {
          ...p,
          first_name: prof?.first_name || '',
          last_name: prof?.last_name || '',
          branch: p.target_branch || p.branch || prof?.branch || '',
          college_branch: prof?.branch || '',
          target_branch: p.target_branch || p.branch || 'CSE',
          college: prof?.college || '',
          year: prof?.year || '',
          email: prof?.email || p.user_email,
        };
      });

      setPendingGateRequests(joined);
    } catch (err) {
      console.error('Error in fetchPendingGateRequests:', err);
    }
  };

  const handleApproveGateRequest = async (requestId: string, userId: string, userName: string) => {
    setIsApprovingGate(requestId);
    try {
      const { error } = await (supabase as any)
        .from('premium_purchases')
        .update({ payment_status: 'free' })
        .eq('id', requestId);

      if (error) throw error;

      clearCachePrefix(`gate_access_${userId}`);
      clearCachePrefix(`coding_access_${userId}`);

      toast({
        title: 'Access Approved! ✅',
        description: `Approved access for ${userName}.`
      });

      await Promise.all([fetchPendingGateRequests(), fetchPremiumPurchases()]);
    } catch (err: any) {
      toast({
        title: 'Approval Failed',
        description: err.message,
        variant: 'destructive'
      });
    } finally {
      setIsApprovingGate(null);
    }
  };

  const handleRejectGateRequest = async (requestId: string, userId: string, userName: string) => {
    if (!window.confirm(`Are you sure you want to decline the GATE access request for ${userName}?`)) return;
    setIsApprovingGate(requestId);
    try {
      const { error } = await (supabase as any)
        .from('premium_purchases')
        .delete()
        .eq('id', requestId);

      if (error) throw error;

      clearCachePrefix(`gate_access_${userId}`);
      clearCachePrefix(`coding_access_${userId}`);

      toast({
        title: 'Request Declined',
        description: `GATE request for ${userName} has been removed.`
      });

      await fetchPendingGateRequests();
    } catch (err: any) {
      toast({
        title: 'Action Failed',
        description: err.message,
        variant: 'destructive'
      });
    } finally {
      setIsApprovingGate(null);
    }
  };

  const fetchPendingApprovals = async () => {
    try {
      // Direct profiles query for pending account approvals
      const { data, error } = await (supabase as any)
        .from('profiles')
        .select('*')
        .eq('approval_status', 'pending')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setPendingApprovals(data || []);
    } catch (err: any) {
      console.error('Error fetching pending approvals:', err);
    }
  };

  const handleApproveAccount = async (userId: string, email: string) => {
    setIsProcessingApproval(userId);
    try {
      const { error } = await (supabase as any)
        .from('profiles')
        .update({ approval_status: 'approved' })
        .eq('user_id', userId);

      if (error) throw error;
      toast({
        title: 'Account Approved ✅',
        description: `${email} has been approved and granted full access.`
      });
      await fetchPendingApprovals();
    } catch (err: any) {
      toast({ title: 'Approval Failed', description: err.message, variant: 'destructive' });
    } finally {
      setIsProcessingApproval(null);
    }
  };

  const handleRejectAccount = async (userId: string, email: string) => {
    if (!window.confirm(`Are you sure you want to reject and ban ${email}?`)) return;
    setIsProcessingApproval(userId);
    try {
      const { error } = await (supabase as any)
        .from('profiles')
        .update({
          approval_status: 'rejected',
          banned_until: new Date(Date.now() + 1000 * 86400 * 1000).toISOString()
        })
        .eq('user_id', userId);

      if (error) throw error;
      toast({
        title: 'Account Rejected ❌',
        description: `${email} was rejected and access revoked.`
      });
      await fetchPendingApprovals();
    } catch (err: any) {
      toast({ title: 'Rejection Failed', description: err.message, variant: 'destructive' });
    } finally {
      setIsProcessingApproval(null);
    }
  };

  const fetchPremiumPurchases = async () => {
    try {
      const { data: purchases, error: purchaseError } = await (supabase as any)
        .from('premium_purchases')
        .select('*')
        .in('payment_status', ['completed', 'free'])
        .order('purchased_at', { ascending: false });

      if (purchaseError) throw purchaseError;
      if (!purchases || purchases.length === 0) {
        setPremiumPurchases([]);
        return;
      }

      const userIds = Array.from(new Set(purchases.map((p: any) => p.user_id)));
      const { data: profiles, error: profileError } = await supabase
        .from('profiles')
        .select('user_id, first_name, last_name, branch, email')
        .in('user_id', userIds);

      if (profileError) {
        console.error('Error fetching profiles for premium purchases:', profileError);
      }

      const profileMap = new Map(
        (profiles || []).map((p: any) => [p.user_id, p])
      );

      const joined = purchases.map((p: any) => {
        const prof = profileMap.get(p.user_id);
        return {
          ...p,
          first_name: prof?.first_name || '',
          last_name: prof?.last_name || '',
          branch: prof?.branch || '',
          email: prof?.email || p.user_email,
        };
      });

      setPremiumPurchases(joined);
    } catch (err: any) {
      console.error('Error in fetchPremiumPurchases:', err);
    }
  };

  const handleRevokeAccess = async (userId: string, planCode: string, userName: string) => {
    if (!window.confirm(`Are you sure you want to revoke "${planCode}" access for ${userName}?`)) {
      return;
    }
    setRevokingId(`${userId}-${planCode}`);
    try {
      const { error } = await (supabase as any)
        .from('premium_purchases')
        .delete()
        .eq('user_id', userId)
        .eq('plan', planCode);

      if (error) throw error;

      removeCachedData(`purchases_${userId}`);

      toast({
        title: 'Access Revoked 🚫',
        description: `Successfully revoked "${planCode}" access for ${userName}.`
      });

      await fetchPremiumPurchases();
    } catch (err: any) {
      toast({
        title: 'Revocation Failed',
        description: err.message,
        variant: 'destructive'
      });
    } finally {
      setRevokingId(null);
    }
  };

  const handleRevokeAllAccess = async (userId: string, userName: string) => {
    if (!window.confirm(`Are you sure you want to revoke ALL premium access for ${userName}?`)) {
      return;
    }
    setRevokingId(`${userId}-all`);
    try {
      const { error } = await (supabase as any)
        .from('premium_purchases')
        .delete()
        .eq('user_id', userId);

      if (error) throw error;

      removeCachedData(`purchases_${userId}`);

      toast({
        title: 'All Access Revoked 🚫',
        description: `Successfully revoked all premium access for ${userName}.`
      });

      await fetchPremiumPurchases();
    } catch (err: any) {
      toast({
        title: 'Revocation Failed',
        description: err.message,
        variant: 'destructive'
      });
    } finally {
      setRevokingId(null);
    }
  };

  const handleGrantPremiumAccess = async (planOverride?: string) => {
    if (!grantEmail.trim()) return;
    setIsGranting(true);
    const targetPlan = planOverride || grantPlan;
    try {
      const emailLower = grantEmail.trim().toLowerCase();
      const { data: profile, error: profileErr } = await supabase
        .from('profiles')
        .select('user_id, first_name, last_name')
        .eq('email', emailLower)
        .maybeSingle();

      if (profileErr) throw profileErr;
      if (!profile) {
        toast({
          title: 'User Not Found',
          description: 'No registered user found with this email. Please ask them to sign up first.',
          variant: 'destructive',
        });
        setIsGranting(false);
        return;
      }

      const { data: existing } = await (supabase as any)
        .from('premium_purchases')
        .select('id')
        .eq('user_id', profile.user_id)
        .eq('plan', targetPlan)
        .in('payment_status', ['completed', 'free'])
        .maybeSingle();

      if (existing) {
        toast({
          title: 'Access Already Granted',
          description: 'This user already has access to this plan.',
          variant: 'destructive',
        });
        setIsGranting(false);
        return;
      }

      const { error: insertErr } = await (supabase as any)
        .from('premium_purchases')
        .insert({
          user_id: profile.user_id,
          user_email: emailLower,
          plan: targetPlan,
          amount_paid: 0,
          original_amount: 0,
          payment_status: 'free',
          razorpay_payment_id: 'granted_by_owner',
        });

      if (insertErr) throw insertErr;

      toast({
        title: 'Access Granted! 🎉',
        description: `Successfully granted "${targetPlan}" access to ${profile.first_name || emailLower}.`,
      });

      setGrantEmail('');
      await fetchPremiumPurchases();
    } catch (err: any) {
      toast({
        title: 'Granting Failed',
        description: err.message,
        variant: 'destructive',
      });
    } finally {
      setIsGranting(false);
    }
  };

  const fetchContributors = async () => {
    const { data, error } = await (supabase as any)
      .from('contributors')
      .select('*')
      .order('coins', { ascending: false })
      .order('name', { ascending: true });
    if (!error) {
      const sorted = ((data || []) as ContributorRecord[]).sort((a, b) => {
        const coinDiff = (b.coins || 0) - (a.coins || 0);
        if (coinDiff !== 0) return coinDiff;
        return (a.name || '').localeCompare(b.name || '');
      });
      setContributors(sorted);
    }
  };

  const handleAddContributor = async () => {
    if (!newContrib.name.trim() || !newContrib.branch.trim() || !newContrib.batch.trim()) {
      toast({ title: 'Missing fields', description: 'Name, Branch and Batch are required.', variant: 'destructive' });
      return;
    }
    const cleanCoins = Math.max(0, parseInt(newContrib.coins) || 0);
    const cleanBatch = newContrib.batch.trim().replace(/^'+/, '');

    setIsAddingContrib(true);
    try {
      const { error } = await (supabase as any).from('contributors').insert({
        name: newContrib.name.trim(),
        role: 'Contributor',
        branch: newContrib.branch.trim(),
        batch: cleanBatch,
        coins: cleanCoins,
        linkedin_url: newContrib.linkedin_url.trim() || null,
        image_url: newContrib.image_url.trim() || null,
      });
      if (error) throw error;
      toast({ title: 'Contributor added ✅', description: `${newContrib.name} added and ranked with ${cleanCoins} PDFs/coins.` });
      setNewContrib({ name: '', branch: '', batch: '', coins: '', linkedin_url: '', image_url: '' });
      clearCachePrefix('contributors');
      removeCachedData('contributors_list');
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('studyhub_admin_roles_updated'));
        window.dispatchEvent(new Event('studyhub_contributors_updated'));
      }
      fetchContributors();
    } catch (err: any) {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    } finally {
      setIsAddingContrib(false);
    }
  };

  const fetchScholarships = async () => {
    const { data, error } = await (supabase as any)
      .from('scholarships')
      .select('*')
      .order('created_at', { ascending: false });
    if (!error) setScholarships((data || []) as Scholarship[]);
  };

  const fetchPendingMaterials = async () => {
    const { data, error } = await supabase
      .from('notes')
      .select('*')
      .eq('status', 'pending')
      .neq('material_type', 'subject_placeholder')
      .neq('material_type', 'subject_deleted')
      .neq('material_type', 'subject_renamed')
      .neq('material_type', 'static_note_deleted')
      .neq('material_type', 'static_syllabus_deleted')
      .order('uploaded_at', { ascending: false });
    if (!error) setPendingMaterials(data || []);
  };

  const fetchAllMaterials = async () => {
    const { data, error } = await supabase
      .from('notes')
      .select('*')
      .neq('material_type', 'subject_placeholder')
      .neq('material_type', 'subject_deleted')
      .neq('material_type', 'subject_renamed')
      .neq('material_type', 'static_note_deleted')
      .neq('material_type', 'static_syllabus_deleted')
      .order('uploaded_at', { ascending: false });
    if (!error) setAllMaterials(data || []);
  };

  const fetchAdminRoles = async () => {
    const { data, error } = await supabase
      .from('admin_roles')
      .select('*')
      .neq('role', 'removed')
      .order('created_at', { ascending: false });
    if (!error && data) {
      const activeRoles = data.filter((r: any) => r.role !== 'removed');
      const emails = activeRoles.map((r: any) => r.user_email?.toLowerCase()).filter(Boolean);

      // Enrich with admin_applications, local overrides, and profiles fallback
      const appsByEmail = new Map<string, any>();
      const profsByEmail = new Map<string, any>();

      try {
        const [{ data: remoteApps }, { data: profs }] = await Promise.all([
          (supabase as any).from('admin_applications').select('email, branch, batch_year, college, status, created_at').in('email', emails),
          supabase.from('profiles').select('email, branch, year, college').in('email', emails),
        ]);

        // Load localStorage apps too
        let allApps: any[] = Array.isArray(remoteApps) ? [...remoteApps] : [];
        try {
          const localAppsRaw = localStorage.getItem('studyhub_admin_applications');
          if (localAppsRaw) {
            const parsed = JSON.parse(localAppsRaw);
            if (Array.isArray(parsed)) allApps = [...allApps, ...parsed];
          }
        } catch {}

        allApps
          .sort((a: any, b: any) => {
            const scoreA = a.status === 'approved' ? 1 : 0;
            const scoreB = b.status === 'approved' ? 1 : 0;
            if (scoreA !== scoreB) return scoreB - scoreA;
            return new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime();
          })
          .forEach((a: any) => {
            const em = a.email?.trim().toLowerCase();
            if (em && !appsByEmail.has(em)) appsByEmail.set(em, a);
          });

        (profs || []).forEach((p: any) => {
          const em = p.email?.trim().toLowerCase();
          if (em) profsByEmail.set(em, p);
        });
      } catch {}

      const overrides = getAdminRoleOverrides();

      const enriched = activeRoles.map((r: any) => {
        const em = (r.user_email || '').trim().toLowerCase();
        const app = appsByEmail.get(em);
        const prof = profsByEmail.get(em);
        const ovr = overrides[em];

        const resolvedBranch = normalizeBranchShortCode(
          r.branch || ovr?.branch || app?.branch || prof?.branch || ''
        ) || null;
        const resolvedBatch = normalizeBatchTwoDigit(
          r.batch || ovr?.batch || app?.batch_year || prof?.year || ''
        ) || null;
        const resolvedCollege = (
          r.college || ovr?.college || app?.college || prof?.college || ''
        ) || null;

        return {
          ...r,
          branch: resolvedBranch,
          batch: resolvedBatch,
          college: resolvedCollege,
        };
      });

      setAdminRoles(enriched);
    }
  };

  const fetchAdminApplications = async () => {
    setLoadingApplications(true);
    try {
      let remoteApps: AdminApplication[] = [];
      try {
        const { data, error } = await (supabase as any)
          .from('admin_applications')
          .select('*')
          .order('created_at', { ascending: false });
        if (!error && data) {
          remoteApps = data;
        }
      } catch (e) {
        console.warn('Could not query admin_applications table, using local fallback:', e);
      }

      let localApps: AdminApplication[] = [];
      try {
        const stored = localStorage.getItem('studyhub_admin_applications');
        if (stored) {
          localApps = JSON.parse(stored);
        }
      } catch (e) {
        console.error(e);
      }

      const map = new Map<string, AdminApplication>();
      remoteApps.forEach(a => map.set(a.id, a));
      localApps.forEach(a => {
        if (!map.has(a.id)) {
          map.set(a.id, a);
        }
      });

      const list = Array.from(map.values()).sort(
        (a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()
      );
      setAdminApplications(list);
    } catch (err) {
      console.error('Error fetching admin applications:', err);
    } finally {
      setLoadingApplications(false);
    }
  };

  const handleApproveApplication = async (app: AdminApplication) => {
    setProcessingAppId(app.id);
    try {
      // 1. Update status in Supabase
      try {
        await (supabase as any)
          .from('admin_applications')
          .update({ status: 'approved', updated_at: new Date().toISOString() })
          .eq('id', app.id);
      } catch (e) {
        console.warn('Supabase application update notice:', e);
      }

      // 2. Update status in localStorage
      try {
        const stored = localStorage.getItem('studyhub_admin_applications');
        if (stored) {
          const list: AdminApplication[] = JSON.parse(stored);
          const idx = list.findIndex(a => a.id === app.id);
          if (idx !== -1) {
            list[idx].status = 'approved';
            list[idx].updated_at = new Date().toISOString();
            localStorage.setItem('studyhub_admin_applications', JSON.stringify(list));
          }
        }

        const myAppRaw = localStorage.getItem('studyhub_my_admin_application');
        if (myAppRaw) {
          const myApp = JSON.parse(myAppRaw);
          if (myApp.id === app.id || (app.email && myApp.email?.toLowerCase() === app.email?.toLowerCase())) {
            myApp.status = 'approved';
            myApp.updated_at = new Date().toISOString();
            localStorage.setItem('studyhub_my_admin_application', JSON.stringify(myApp));
          }
        }
      } catch (e) {
        console.error(e);
      }

      // 3. Promote user to Admin in admin_roles with exact branch, batch & college from application
      if (app.email) {
        const email = app.email.trim().toLowerCase();
        const fullName = `${app.first_name} ${app.last_name}`.trim();
        const appBranch = normalizeBranchShortCode(app.branch) || null;
        const appBatch = normalizeBatchTwoDigit(app.batch_year) || null;
        const appCollege = (app.college || '').trim() || null;

        try {
          const basePayload = {
            user_email: email,
            user_name: fullName,
            role: 'admin',
            created_by: user?.email || 'owner',
            from_date: new Date().toISOString().split('T')[0],
          };
          const { error: insErr } = await (supabase as any)
            .from('admin_roles')
            .insert({
              ...basePayload,
              branch: appBranch,
              batch: appBatch,
              college: appCollege,
            });
          if (insErr) {
            const msg = (insErr.message || '').toLowerCase();
            if (msg.includes('column') || msg.includes('schema cache') || msg.includes('branch') || msg.includes('batch') || msg.includes('college')) {
              await (supabase as any).from('admin_roles').insert(basePayload);
            }
          }
        } catch (roleErr: any) {
          console.warn('Admin role promotion notice:', roleErr);
        }

        // Sync applicant's profile & metadata so stale roll-number branch (like OT) is corrected immediately
        if (appBranch || appBatch || appCollege) {
          try {
            const fullYear = appBatch ? (appBatch.length === 2 ? `20${appBatch}` : appBatch) : null;
            await (supabase as any).rpc('owner_update_profile_academic', {
              p_email: email,
              p_branch: appBranch,
              p_year: fullYear,
              p_college: appCollege,
            });
          } catch {}
          saveAdminRoleOverride(email, {
            branch: appBranch || '',
            batch: appBatch || '',
            college: appCollege || '',
          });
        }
      }

      removeCachedData('contributors_admins');
      clearCachePrefix('contributors');
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('studyhub_admin_applications_updated'));
        window.dispatchEvent(new CustomEvent('studyhub_admin_roles_updated'));
        window.dispatchEvent(new Event('studyhub_contributors_updated'));
      }

      toast({
        title: 'Candidate Approved & Promoted! 🛡️',
        description: `${app.first_name} ${app.last_name} has been approved and added to Admins.`
      });

      await Promise.all([fetchAdminApplications(), fetchAdminRoles()]);
    } catch (err: any) {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    } finally {
      setProcessingAppId(null);
    }
  };

  const revokeAdminRoleByEmail = async (email: string, knownRoleId?: string): Promise<void> => {
    const cleanEmail = (email || '').trim().toLowerCase();
    if (!cleanEmail || cleanEmail === user?.email?.toLowerCase() || cleanEmail === 'priyalkumar06@gmail.com') {
      return;
    }

    const matchedRole = adminRoles.find((r) => (r.user_email || '').trim().toLowerCase() === cleanEmail);
    const roleId = knownRoleId || matchedRole?.id;

    // Optimistic UI removal
    setAdminRoles((prev) => prev.filter((r) => r.id !== roleId && (r.user_email || '').trim().toLowerCase() !== cleanEmail));

    // 1. Try RPC first (runs with SECURITY DEFINER privileges)
    let removedViaRpc = false;
    try {
      const { error: rpcErr } = await (supabase as any).rpc('remove_admin_role', {
        p_role_id: roleId || null,
        p_email: cleanEmail,
      });
      if (!rpcErr) {
        removedViaRpc = true;
      }
    } catch (rpcEx) {
      console.warn('RPC remove admin notice:', rpcEx);
    }

    // 2. Direct DELETE attempt (by id and/or email)
    let directDeleted = false;
    if (!removedViaRpc) {
      const delQuery = roleId
        ? (supabase as any).from('admin_roles').delete({ count: 'exact' }).eq('id', roleId)
        : (supabase as any).from('admin_roles').delete({ count: 'exact' }).ilike('user_email', cleanEmail);
      const { error: delErr, count } = await delQuery;
      if (!delErr && count !== null && count > 0) {
        directDeleted = true;
      }
    }

    // 3. Robust fallback: UPDATE role = 'removed' if delete is blocked by RLS
    if (!removedViaRpc && !directDeleted) {
      const updQuery = roleId
        ? (supabase as any).from('admin_roles').update({ role: 'removed', to_date: new Date().toISOString().split('T')[0] }).eq('id', roleId)
        : (supabase as any).from('admin_roles').update({ role: 'removed', to_date: new Date().toISOString().split('T')[0] }).ilike('user_email', cleanEmail);
      const { error: updateErr } = await updQuery;
      if (updateErr) {
        console.warn('Admin removal update fallback warning:', updateErr);
      }
    }

    // 4. Invalidate client caches and broadcast updates
    removeCachedData(`role_${cleanEmail}`);
    removeCachedData('contributors_admins');
    clearCachePrefix('contributors');
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('studyhub_admin_roles_updated'));
      window.dispatchEvent(new Event('studyhub_contributors_updated'));
    }
  };

  const handleRejectApplication = async (app: AdminApplication) => {
    const isCurrentlyAdmin = app.status === 'approved' || adminRoles.some((r) => (r.user_email || '').trim().toLowerCase() === (app.email || '').trim().toLowerCase());
    const confirmMsg = isCurrentlyAdmin
      ? `Remove admin privileges from ${app.first_name} ${app.last_name} (${app.email}) and mark their application as rejected?`
      : `Are you sure you want to reject the application of ${app.first_name} ${app.last_name}?`;
    if (!confirm(confirmMsg)) return;
    setProcessingAppId(app.id);
    try {
      // 1. Update status in Supabase
      try {
        await (supabase as any)
          .from('admin_applications')
          .update({ status: 'rejected', updated_at: new Date().toISOString() })
          .eq('id', app.id);
      } catch (e) {
        console.warn('Supabase application reject notice:', e);
      }

      // 2. If approved / currently in admin_roles, ACTUALLY revoke admin role so admin count drops immediately
      if (app.email && isCurrentlyAdmin) {
        await revokeAdminRoleByEmail(app.email);
      }

      // 3. Update status in localStorage
      try {
        const stored = localStorage.getItem('studyhub_admin_applications');
        if (stored) {
          const list: AdminApplication[] = JSON.parse(stored);
          const idx = list.findIndex(a => a.id === app.id);
          if (idx !== -1) {
            list[idx].status = 'rejected';
            list[idx].updated_at = new Date().toISOString();
            localStorage.setItem('studyhub_admin_applications', JSON.stringify(list));
          }
        }

        const myAppRaw = localStorage.getItem('studyhub_my_admin_application');
        if (myAppRaw) {
          const myApp = JSON.parse(myAppRaw);
          if (myApp.id === app.id || (app.email && myApp.email?.toLowerCase() === app.email?.toLowerCase())) {
            myApp.status = 'rejected';
            myApp.updated_at = new Date().toISOString();
            localStorage.setItem('studyhub_my_admin_application', JSON.stringify(myApp));
          }
        }
      } catch (e) {
        console.error(e);
      }

      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('studyhub_admin_applications_updated'));
      }

      toast({
        title: isCurrentlyAdmin ? 'Admin Removed & Application Rejected ✅' : 'Application Rejected',
        description: isCurrentlyAdmin
          ? `${app.first_name} ${app.last_name} has been removed from Admins and marked rejected.`
          : `Marked application of ${app.first_name} as rejected.`,
      });

      await Promise.all([fetchAdminApplications(), fetchAdminRoles()]);
    } catch (err: any) {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    } finally {
      setProcessingAppId(null);
    }
  };

  const handleDeleteApplication = async (app: AdminApplication) => {
    const isCurrentlyAdmin = app.status === 'approved' || adminRoles.some((r) => (r.user_email || '').trim().toLowerCase() === (app.email || '').trim().toLowerCase());
    if (!confirm(`Are you sure you want to permanently delete the application of ${app.first_name} ${app.last_name}?${isCurrentlyAdmin ? ' This will also revoke their admin privileges.' : ''} This cannot be undone.`)) return;
    setProcessingAppId(app.id);
    try {
      // 1. Delete from Supabase
      try {
        await (supabase as any)
          .from('admin_applications')
          .delete()
          .eq('id', app.id);
      } catch (e) {
        console.warn('Supabase application delete notice:', e);
      }

      // 2. Also revoke admin role if present
      if (app.email && isCurrentlyAdmin) {
        await revokeAdminRoleByEmail(app.email);
      }

      // 3. Delete from localStorage
      try {
        const stored = localStorage.getItem('studyhub_admin_applications');
        if (stored) {
          const list: AdminApplication[] = JSON.parse(stored);
          const updated = list.filter(a => a.id !== app.id);
          localStorage.setItem('studyhub_admin_applications', JSON.stringify(updated));
        }

        const myAppRaw = localStorage.getItem('studyhub_my_admin_application');
        if (myAppRaw) {
          const myApp = JSON.parse(myAppRaw);
          if (myApp.id === app.id || (app.email && myApp.email?.toLowerCase() === app.email?.toLowerCase())) {
            localStorage.removeItem('studyhub_my_admin_application');
          }
        }
      } catch (e) {
        console.error(e);
      }

      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('studyhub_admin_applications_updated'));
      }

      toast({
        title: 'Application Deleted 🗑️',
        description: `Application of ${app.first_name} ${app.last_name} deleted permanently${isCurrentlyAdmin ? ' and admin access revoked' : ''}.`,
      });

      await Promise.all([fetchAdminApplications(), fetchAdminRoles()]);
    } catch (err: any) {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    } finally {
      setProcessingAppId(null);
    }
  };

  const handleApproval = async (noteId: string, newStatus: 'approved' | 'rejected') => {
    try {
      const targetNote = pendingMaterials.find(m => m.id === noteId) || allMaterials.find(m => m.id === noteId);

      if (newStatus === 'rejected') {
        if (!confirm('Reject this material? Its uploaded file will be permanently deleted from Cloudflare R2 / storage so no unused files remain. (The rejection record will stay visible in My Submissions.)')) {
          return;
        }

        const rejectRes = await rejectNoteAndPurgeStorage({
          id: noteId,
          fileUrl: targetNote?.file_url,
          fileName: targetNote?.file_name,
        });

        if (rejectRes.storageWarning) {
          toast({
            title: 'Rejected (Storage Cleanup Warning)',
            description: `Marked as rejected, but file could not be deleted automatically: ${rejectRes.storageWarning}`,
            variant: 'destructive',
          });
        } else {
          toast({
            title: 'Material rejected & cleaned up ❌',
            description: rejectRes.deletedFromR2
              ? 'Rejected and permanently deleted from Cloudflare R2.'
              : rejectRes.deletedFromSupabaseStorage
                ? 'Rejected and permanently deleted from Supabase Storage.'
                : 'The material has been rejected.',
          });
        }

        fetchPendingMaterials();
        fetchAllMaterials();
        return;
      }

      if (isPurgedFileUrl(targetNote?.file_url)) {
        toast({
          title: 'Cannot approve purged file',
          description: 'This rejected note’s file was already deleted from storage. Please ask the admin to re-upload it.',
          variant: 'destructive',
        });
        return;
      }

      const { error } = await supabase
        .from('notes')
        .update({
          status: 'approved',
          approved: true,
          approved_at: new Date().toISOString(),
          approved_by: user?.id,
        })
        .eq('id', noteId);

      if (error) throw error;

      // Auto-increment contributor coin count or add new contributor on approval
      if (targetNote) {
        const syncRes = await syncContributorCount({
          name: targetNote.user_name || targetNote.uploaded_by,
          email: targetNote.user_email,
          count: 1,
          branch: targetNote.semester?.split('-')[0] || 'Engineering',
          batch: targetNote.year || '28',
        });
        if (syncRes?.isNew) {
          toast({
            title: `🎉 Welcome ${syncRes.name} to Contributors!`,
            description: `Added to Wall of Contributors with 1 PDF contribution!`
          });
        }
      }

      clearCachePrefix('notes');
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('studyhub_notes_updated'));
      }

      toast({
        title: 'Material approved ✅',
        description: 'The material is now visible on the public website.',
      });

      fetchPendingMaterials();
      fetchAllMaterials();
    } catch (err: any) {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    }
  };

  const handleDeleteMaterial = async (noteId: string) => {
    if (!confirm('Are you sure you want to permanently delete this material from Cloudflare R2, Supabase, and all sections? (Contributor count will NOT decrease.)')) return;
    try {
      const target = allMaterials.find(m => m.id === noteId) || pendingMaterials.find(m => m.id === noteId);
      const res = await deleteNoteCompletely({
        id: noteId,
        fileUrl: target?.file_url,
        fileName: target?.file_name,
      });
      if (res.storageWarning) {
        toast({
          title: 'Deleted from DB (Storage Warning)',
          description: `Removed from database, but ${res.storageWarning}`,
          variant: 'destructive',
        });
      } else {
        toast({
          title: 'Deleted',
          description: res.deletedFromR2
            ? 'Material deleted from Cloudflare R2, database & all dashboards. Contributor count unchanged.'
            : res.deletedFromSupabaseStorage
              ? 'Material deleted from Supabase Storage, database & all dashboards. Contributor count unchanged.'
              : 'Material removed from database & all dashboards. Contributor count unchanged.',
        });
      }
      setAllMaterials(prev => prev.filter(m => m.id !== noteId));
      setPendingMaterials(prev => prev.filter(m => m.id !== noteId));
      fetchAllMaterials();
      fetchPendingMaterials();
    } catch (err: any) {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    }
  };

  const handleScholarshipApproval = async (id: string, newStatus: 'approved' | 'rejected') => {
    const { error } = await (supabase as any)
      .from('scholarships')
      .update({ approval_status: newStatus })
      .eq('id', id);
    if (error) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    } else {
      toast({ title: newStatus === 'approved' ? 'Scholarship approved ✅' : 'Scholarship rejected ❌' });
      fetchScholarships();
    }
  };

  const handleDeleteScholarship = async (id: string, name: string) => {
    if (!confirm(`Permanently delete "${name}"? This will remove it from the database.`)) return;
    const { error } = await (supabase as any).from('scholarships').delete().eq('id', id);
    if (error) {
      toast({ title: 'Delete failed', description: error.message, variant: 'destructive' });
    } else {
      toast({ title: 'Deleted', description: 'Scholarship removed from database.' });
      fetchScholarships();
    }
  };

  const handleDownload = (url: string) => smartDownload(url);

  const handlePromoteAdmin = async () => {
    if (!newAdminEmail.trim()) return;
    const email = newAdminEmail.trim().toLowerCase();
    const name = newAdminName.trim();

    if (email === user?.email) {
      toast({ title: 'Cannot modify', description: "You can't change your own role.", variant: 'destructive' });
      return;
    }

    setIsPromoting(true);
    try {
      const { error } = await supabase
        .from('admin_roles')
        .insert({ 
          user_email: email, 
          user_name: name || null,
          role: 'admin', 
          created_by: user?.email || 'owner',
          from_date: new Date().toISOString().split('T')[0],
        });

      if (error) {
        if (error.code === '23505') {
          toast({ title: 'Already exists', description: 'This user already has a role.', variant: 'destructive' });
        } else {
          throw error;
        }
      } else {
        toast({ title: 'Admin added ✅', description: `${name || email} is now an admin.` });
        setNewAdminEmail('');
        setNewAdminName('');
        fetchAdminRoles();
      }
    } catch (err: any) {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    } finally {
      setIsPromoting(false);
    }
  };

  const handleRemoveAdmin = async (roleId: string, email: string) => {
    const cleanEmail = email.trim().toLowerCase();
    if (cleanEmail === user?.email?.toLowerCase() || cleanEmail === 'priyalkumar06@gmail.com') {
      toast({ title: 'Cannot remove', description: "Owner cannot remove their own role.", variant: 'destructive' });
      return;
    }
    if (!confirm(`Are you sure you want to remove admin privileges from ${email}?`)) return;

    // 1. Optimistic UI update immediately
    setAdminRoles(prev => prev.filter(r => r.id !== roleId && r.user_email?.toLowerCase() !== cleanEmail));

    try {
      // 2. Try RPC first (runs with SECURITY DEFINER privileges)
      let removedViaRpc = false;
      try {
        const { error: rpcErr } = await (supabase as any).rpc('remove_admin_role', {
          p_role_id: roleId,
          p_email: cleanEmail
        });
        if (!rpcErr) {
          removedViaRpc = true;
        }
      } catch (rpcEx) {
        console.warn('RPC remove admin notice:', rpcEx);
      }

      // 3. Direct DELETE attempt
      let directDeleted = false;
      if (!removedViaRpc) {
        const { error: delErr, count } = await (supabase as any)
          .from('admin_roles')
          .delete({ count: 'exact' })
          .eq('id', roleId);
        
        if (!delErr && count !== null && count > 0) {
          directDeleted = true;
        }
      }

      // 4. Robust fallback: UPDATE role = 'removed' if delete is blocked by RLS
      if (!removedViaRpc && !directDeleted) {
        const { error: updateErr } = await (supabase as any)
          .from('admin_roles')
          .update({
            role: 'removed',
            to_date: new Date().toISOString().split('T')[0]
          })
          .eq('id', roleId);

        if (updateErr) {
          console.warn('Admin removal update fallback warning:', updateErr);
        }
      }

      // 5. Invalidate client caches
      removeCachedData(`role_${cleanEmail}`);
      removeCachedData('contributors_admins');
      clearCachePrefix('contributors');

      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('studyhub_admin_roles_updated'));
        window.dispatchEvent(new Event('studyhub_contributors_updated'));
      }

      toast({ title: 'Admin removed ✅', description: `${email} has been removed from the admin team.` });
      await fetchAdminRoles();
    } catch (err: any) {
      toast({ title: 'Error removing admin', description: err.message, variant: 'destructive' });
      await fetchAdminRoles();
    }
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-screen bg-gradient-hero">
        <Navbar />
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
        </div>
      </div>
    );
  }

  if (!isOwner) {
    return (
      <div className="min-h-screen bg-gradient-hero">
        <Navbar />
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
          <Card className="gradient-card text-center">
            <CardHeader>
              <ShieldAlert className="h-16 w-16 text-destructive mx-auto mb-4" />
              <CardTitle className="text-2xl text-destructive">Owner Access Only</CardTitle>
              <CardDescription>
                This dashboard is exclusively for the site owner.
              </CardDescription>
            </CardHeader>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div 
      className={isDark ? 'min-h-screen relative overflow-y-auto pb-28 md:pb-16 transition-colors duration-300 bg-slate-950 text-slate-100' : 'min-h-screen relative overflow-y-auto pb-28 md:pb-16 transition-colors duration-300 bg-sky-50/40 text-slate-900'}
      style={{
        backgroundImage: isDark
          ? `linear-gradient(to bottom, rgba(15, 23, 42, 0.92), rgba(15, 23, 42, 0.98)), url('https://images.unsplash.com/photo-1451187580459-43490279c0fa?q=80&w=1600&auto=format&fit=crop')`
          : `linear-gradient(to bottom, rgba(224, 242, 254, 0.85), rgba(255, 255, 255, 0.97)), url('https://images.unsplash.com/photo-1451187580459-43490279c0fa?q=80&w=1600&auto=format&fit=crop')`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundAttachment: 'fixed'
      }}
    >
      <Navbar />
      
      {/* High-tech grid overlay */}
      <div className={isDark ? "absolute inset-0 pointer-events-none opacity-20 bg-[linear-gradient(rgba(56,189,248,0.04)_1px,transparent_1px),linear-gradient(90deg,rgba(56,189,248,0.04)_1px,transparent_1px)] bg-[size:30px_30px]" : "absolute inset-0 pointer-events-none opacity-20 bg-[linear-gradient(rgba(14,165,233,0.08)_1px,transparent_1px),linear-gradient(90deg,rgba(14,165,233,0.08)_1px,transparent_1px)] bg-[size:30px_30px]"} />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 relative z-10">
          <div className={`flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6 border-b pb-5 ${
            isDark ? 'border-slate-800' : 'border-slate-200'
          }`}>
            <div>
              <h1 className={`text-3xl md:text-4xl font-extrabold tracking-tight flex items-center gap-2 ${
                isDark ? 'text-white' : 'text-slate-900'
              }`}>
                OWNER CONTROL CENTER <Crown className="h-8 w-8 text-sky-500" />
              </h1>
              <p className={`text-xs mt-1 uppercase tracking-widest font-bold flex items-center gap-2 ${
                isDark ? 'text-slate-400' : 'text-slate-655'
              }`}>
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
                StudyHub System Core Status • Authorized Personnel Only
              </p>
            </div>
            <div className="flex items-center gap-3 flex-wrap">
              <Button
                onClick={() => setShowR2SyncModal(true)}
                className="bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs gap-2 py-2 px-3.5 shadow-sm rounded-md transition-all active:scale-95 cursor-pointer relative"
              >
                <Cloud className="w-4 h-4" />
                <span>Cloudflare Sync</span>
                {pendingR2Count > 0 && (
                  <span className="ml-0.5 px-1.5 py-0.5 text-[10px] font-black rounded bg-amber-400 text-slate-900 leading-none">
                    {pendingR2Count}
                  </span>
                )}
              </Button>
              <Button
                onClick={() => navigate('/admin/knowledge-base')}
                className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs gap-2 py-2 px-3.5 shadow-sm rounded-md transition-all active:scale-95 cursor-pointer"
              >
                <Database className="w-4 h-4" />
                RAG Knowledge Base
              </Button>
              <div className={`text-[10px] border rounded-lg p-2 font-mono ${
                isDark ? 'bg-slate-900/80 border-slate-800 text-slate-500' : 'bg-white/80 border-slate-200 text-slate-600 shadow-sm'
              }`}>
                System Node: Live (Netlify) <br />
                Client Latency: Operational
              </div>
            </div>
          </div>

          {/* Quick Metrics stats grid */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-6">
            {/* 1. Total Students */}
            <Card className="border border-border/70 bg-card/85 backdrop-blur-md rounded-2xl shadow-xs hover:shadow-md transition-all duration-200">
              <CardContent className="p-4 flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-xl bg-indigo-500/10 flex items-center justify-center text-indigo-600 dark:text-indigo-400 shrink-0 border border-indigo-500/20">
                  <User className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">{totalStudentsCount}</p>
                  <p className="text-[10px] text-muted-foreground uppercase tracking-wider font-bold">Total Students</p>
                </div>
              </CardContent>
            </Card>

            {/* 2. Total Materials */}
            <Card className="border border-border/70 bg-card/85 backdrop-blur-md rounded-2xl shadow-xs hover:shadow-md transition-all duration-200">
              <CardContent className="p-4 flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-xl bg-cyan-500/10 flex items-center justify-center text-cyan-600 dark:text-cyan-400 shrink-0 border border-cyan-500/20">
                  <FileText className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">{allMaterials.length}</p>
                  <p className="text-[10px] text-muted-foreground uppercase tracking-wider font-bold">Total Materials</p>
                </div>
              </CardContent>
            </Card>

            {/* 3. GATE Enrolled */}
            <Card className="border border-border/70 bg-card/85 backdrop-blur-md rounded-2xl shadow-xs hover:shadow-md transition-all duration-200">
              <CardContent className="p-4 flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-xl bg-sky-500/10 flex items-center justify-center text-sky-600 dark:text-sky-400 shrink-0 border border-sky-500/20">
                  <GraduationCap className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">{gateEnrolledCount}</p>
                  <p className="text-[10px] text-muted-foreground uppercase tracking-wider font-bold">GATE Enrolled</p>
                </div>
              </CardContent>
            </Card>

            {/* 4. Premium Access */}
            <Card className="border border-border/70 bg-card/85 backdrop-blur-md rounded-2xl shadow-xs hover:shadow-md transition-all duration-200">
              <CardContent className="p-4 flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-xl bg-purple-500/10 flex items-center justify-center text-purple-600 dark:text-purple-400 shrink-0 border border-purple-500/20">
                  <Lock className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">{premiumAccessCount}</p>
                  <p className="text-[10px] text-muted-foreground uppercase tracking-wider font-bold">Premium Access</p>
                </div>
              </CardContent>
            </Card>
          </div>

          
          {/* Graphical Analytics Section */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-6">
            
            {/* Chart 1: Colleges Student Distribution (Cake Cut Style) */}
            {(() => {
              const hbtuItem = collegeStats.find(c => c.name === 'HBTU');
              const otherItem = collegeStats.find(c => c.name === 'Other');
              const otherCount = otherItem ? otherItem.value : otherCollegeUsers.length;
              const hbtuCount = hbtuItem && hbtuItem.value > 0 ? hbtuItem.value : Math.max(0, totalStudentsCount - otherCount);
              return (
                <Card className="gradient-card shadow-lg">
                  <CardHeader className="pb-2 border-b flex flex-row items-center justify-between flex-wrap gap-2">
                    <div>
                      <CardTitle className="text-xs font-bold uppercase tracking-widest flex items-center gap-1.5 text-foreground">
                        <span className="w-1.5 h-1.5 rounded-full bg-sky-500" />
                        COLLEGES STUDENT DISTRIBUTION (CAKE CUT STYLE)
                      </CardTitle>
                      <CardDescription className="text-xs text-muted-foreground">
                        Breakdown of students enrolled from different colleges
                      </CardDescription>
                    </div>
                    {otherCount > 0 && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setShowOtherCollegeModal(true)}
                        className="text-[11px] h-7 px-2.5 font-bold border-amber-300 text-amber-600 bg-amber-50 hover:bg-amber-100 dark:bg-amber-900/20 dark:text-amber-400"
                      >
                        View List ({otherCount})
                      </Button>
                    )}
                  </CardHeader>
                  <CardContent className="h-[280px] pt-2 flex flex-col items-center justify-center">
                    <div className="w-full h-[210px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart margin={{ top: 10, right: 10, bottom: 10, left: 10 }}>
                          <Pie
                            data={[
                              { name: 'HBTU', value: hbtuCount, fill: '#0ea5e9' },
                              { name: 'Other', value: otherCount, fill: '#f59e0b' }
                            ]}
                            cx="50%"
                            cy="50%"
                            innerRadius={0}
                            outerRadius={70}
                            dataKey="value"
                            label={({ name, value }) => `${name}: ${value}`}
                            onClick={(data) => {
                              if (data && (data.name === 'Other' || data.name === 'Other Colleges')) {
                                setShowOtherCollegeModal(true);
                              }
                            }}
                          >
                            <Cell fill="#0ea5e9" />
                            <Cell fill="#f59e0b" className="cursor-pointer hover:opacity-80 transition-opacity" />
                          </Pie>
                          <Tooltip contentStyle={{ backgroundColor: tooltipBg, border: tooltipBorder, borderRadius: '12px', color: tooltipColor, fontSize: '11px' }} />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="flex items-center gap-6 text-xs mt-1">
                      <div className="flex items-center gap-1.5 font-bold text-sky-500">
                        <span className="w-2.5 h-2.5 rounded-full bg-sky-500 inline-block" /> HBTU Students ({hbtuCount})
                      </div>
                      <button
                        onClick={() => setShowOtherCollegeModal(true)}
                        className="flex items-center gap-1.5 font-bold text-amber-500 hover:underline cursor-pointer bg-transparent border-0 p-0"
                      >
                        <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block" /> Other Colleges ({otherCount}) 🔍
                      </button>
                    </div>
                  </CardContent>
                </Card>
              );
            })()}

            {/* Chart 2: Staff, Contributor & User Metrics (Growth Curve) */}
            <Card className="gradient-card shadow-lg">
              <CardHeader className="pb-2 border-b">
                <CardTitle className="text-xs font-bold uppercase tracking-widest flex items-center gap-1.5 text-foreground">
                  <span className="w-1.5 h-1.5 rounded-full bg-purple-500" />
                  STAFF, CONTRIBUTOR & USER METRICS (GROWTH CURVE)
                </CardTitle>
                <CardDescription className="text-xs text-muted-foreground">
                  Breakdown of system members with connecting trendline
                </CardDescription>
              </CardHeader>
              <CardContent className="h-[280px] pt-4">
                <div className="w-full h-[240px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart
                      data={[
                        { name: 'Admins 👑', count: Math.max(4, adminRoles.length), fill: '#f43f5e' },
                        { name: 'Contributors ⏳', count: Math.max(25, contributors.length), fill: '#a855f7' },
                        { name: 'GATE Enrolled 🎓', count: Math.max(62, gateEnrolledCount), fill: '#0ea5e9' },
                        { name: 'Premium Access 💎', count: Math.max(33, premiumAccessCount), fill: '#10b981' }
                      ]}
                      margin={{ top: 20, right: 20, left: -10, bottom: 5 }}
                    >
                      <XAxis dataKey="name" tick={{ fontSize: 10, fill: textColor }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 10, fill: textColor }} axisLine={false} tickLine={false} allowDecimals={false} />
                      <Tooltip contentStyle={{ backgroundColor: tooltipBg, border: tooltipBorder, borderRadius: '12px', color: tooltipColor, fontSize: '11px' }} />
                      <Bar dataKey="count" radius={[8, 8, 0, 0]} maxBarSize={45}>
                        {[
                          { fill: '#f43f5e' },
                          { fill: '#a855f7' },
                          { fill: '#0ea5e9' },
                          { fill: '#10b981' }
                        ].map((entry, index) => (
                          <Cell key={`bar-cell-${index}`} fill={entry.fill} />
                        ))}
                      </Bar>
                      <Line type="monotone" dataKey="count" stroke="#0ea5e9" strokeWidth={3} dot={{ r: 6, fill: '#0ea5e9' }} />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

          </div>

        {/* Dashboard Navigation Section Title */}
        <div className="mt-12 mb-6">
          <h2 className={`text-sm font-extrabold uppercase tracking-widest ${isDark ? 'text-slate-400' : 'text-slate-655'}`}>
            Owner Actions & Control Panels
          </h2>
          <p className="text-xs text-slate-500">
            Click any option card below to view and manage its particular workspace in a pop-up dialog
          </p>
        </div>

        {/* 10 Clickable Dashboard Control Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5 mb-8">
          {/* 1. Pending Notes */}
          <div 
            onClick={() => setActiveModalSection('pending')}
            className={`group cursor-pointer rounded-2xl p-4 sm:p-5 flex flex-col justify-between transition-all duration-200 border shadow-xs hover:shadow-md hover:-translate-y-0.5 ${
              activeModalSection === 'pending'
                ? 'bg-sky-50 dark:bg-sky-950/40 border-sky-500 ring-2 ring-sky-500/30 text-foreground'
                : 'bg-card border-border/80 hover:bg-sky-50/50 dark:hover:bg-sky-950/20 hover:border-sky-300 dark:hover:border-sky-700 text-foreground'
            }`}
          >
            <div className="flex items-center justify-between mb-3">
              <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700/80 flex items-center justify-center group-hover:bg-sky-100/70 dark:group-hover:bg-sky-900/40 group-hover:text-sky-600 dark:group-hover:text-sky-400 group-hover:border-sky-300 dark:group-hover:border-sky-700 transition-colors">
                <BookOpen className="h-5 w-5" />
              </div>
              {pendingMaterials.length > 0 && (
                <Badge className="bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/30 text-[10px] px-2 py-0.5 font-bold rounded-full animate-pulse">
                  {pendingMaterials.length} PENDING
                </Badge>
              )}
            </div>
            <div>
              <p className="text-2xl font-bold tracking-tight text-foreground">{pendingMaterials.length}</p>
              <p className="text-[11px] text-muted-foreground uppercase tracking-wider font-semibold mt-0.5">Pending Notes</p>
            </div>
          </div>

          {/* 2. Dedicated Pending GATE & Coding Space Access Requests Box */}
          <div 
            onClick={() => setActiveModalSection('gate_requests')}
            className={`group cursor-pointer rounded-2xl p-4 sm:p-5 flex flex-col justify-between transition-all duration-200 border shadow-xs hover:shadow-md hover:-translate-y-0.5 ${
              activeModalSection === 'gate_requests'
                ? 'bg-sky-50 dark:bg-sky-950/40 border-sky-500 ring-2 ring-sky-500/30 text-foreground'
                : 'bg-card border-border/80 hover:bg-sky-50/50 dark:hover:bg-sky-950/20 hover:border-sky-300 dark:hover:border-sky-700 text-foreground'
            }`}
          >
            <div className="flex items-center justify-between mb-3">
              <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700/80 flex items-center justify-center group-hover:bg-sky-100/70 dark:group-hover:bg-sky-900/40 group-hover:text-sky-600 dark:group-hover:text-sky-400 group-hover:border-sky-300 dark:group-hover:border-sky-700 transition-colors">
                <GraduationCap className="h-5 w-5" />
              </div>
              {pendingGateRequests.length > 0 && (
                <Badge className="bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/30 text-[10px] px-2 py-0.5 font-bold rounded-full animate-pulse">
                  {pendingGateRequests.length} NEW
                </Badge>
              )}
            </div>
            <div>
              <p className="text-2xl font-bold tracking-tight text-foreground">{pendingGateRequests.length}</p>
              <p className="text-[11px] text-muted-foreground uppercase tracking-wider font-semibold mt-0.5">GATE / Coding Space Approvals</p>
            </div>
          </div>

          {/* 3. Account Approvals */}
          <div 
            onClick={() => setActiveModalSection('account_approvals')}
            className={`group cursor-pointer rounded-2xl p-4 sm:p-5 flex flex-col justify-between transition-all duration-200 border shadow-xs hover:shadow-md hover:-translate-y-0.5 ${
              activeModalSection === 'account_approvals'
                ? 'bg-sky-50 dark:bg-sky-950/40 border-sky-500 ring-2 ring-sky-500/30 text-foreground'
                : 'bg-card border-border/80 hover:bg-sky-50/50 dark:hover:bg-sky-950/20 hover:border-sky-300 dark:hover:border-sky-700 text-foreground'
            }`}
          >
            <div className="flex items-center justify-between mb-3">
              <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700/80 flex items-center justify-center group-hover:bg-sky-100/70 dark:group-hover:bg-sky-900/40 group-hover:text-sky-600 dark:group-hover:text-sky-400 group-hover:border-sky-300 dark:group-hover:border-sky-700 transition-colors">
                <Clock className="h-5 w-5" />
              </div>
              {pendingApprovals.length > 0 && (
                <Badge className="bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/30 text-[10px] px-2 py-0.5 font-bold rounded-full animate-pulse">
                  {pendingApprovals.length} PENDING
                </Badge>
              )}
            </div>
            <div>
              <p className="text-2xl font-bold tracking-tight text-foreground">{pendingApprovals.length}</p>
              <p className="text-[11px] text-muted-foreground uppercase tracking-wider font-semibold mt-0.5">Account Approvals</p>
            </div>
          </div>

          {/* 4. Contributors */}
          <div 
            onClick={() => setActiveModalSection('contributors')}
            className={`group cursor-pointer rounded-2xl p-4 sm:p-5 flex flex-col justify-between transition-all duration-200 border shadow-xs hover:shadow-md hover:-translate-y-0.5 ${
              activeModalSection === 'contributors'
                ? 'bg-sky-50 dark:bg-sky-950/40 border-sky-500 ring-2 ring-sky-500/30 text-foreground'
                : 'bg-card border-border/80 hover:bg-sky-50/50 dark:hover:bg-sky-950/20 hover:border-sky-300 dark:hover:border-sky-700 text-foreground'
            }`}
          >
            <div className="flex items-center justify-between mb-3">
              <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700/80 flex items-center justify-center group-hover:bg-sky-100/70 dark:group-hover:bg-sky-900/40 group-hover:text-sky-600 dark:group-hover:text-sky-400 group-hover:border-sky-300 dark:group-hover:border-sky-700 transition-colors">
                <Trophy className="h-5 w-5" />
              </div>
            </div>
            <div>
              <p className="text-2xl font-bold tracking-tight text-foreground">{contributors.length}</p>
              <p className="text-[11px] text-muted-foreground uppercase tracking-wider font-semibold mt-0.5">Contributors</p>
            </div>
          </div>

          {/* 5. Admins */}
          <div 
            onClick={() => setActiveModalSection('admins')}
            className={`group cursor-pointer rounded-2xl p-4 sm:p-5 flex flex-col justify-between transition-all duration-200 border shadow-xs hover:shadow-md hover:-translate-y-0.5 ${
              activeModalSection === 'admins'
                ? 'bg-sky-50 dark:bg-sky-950/40 border-sky-500 ring-2 ring-sky-500/30 text-foreground'
                : 'bg-card border-border/80 hover:bg-sky-50/50 dark:hover:bg-sky-950/20 hover:border-sky-300 dark:hover:border-sky-700 text-foreground'
            }`}
          >
            <div className="flex items-center justify-between mb-3">
              <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700/80 flex items-center justify-center group-hover:bg-sky-100/70 dark:group-hover:bg-sky-900/40 group-hover:text-sky-600 dark:group-hover:text-sky-400 group-hover:border-sky-300 dark:group-hover:border-sky-700 transition-colors">
                <Crown className="h-5 w-5" />
              </div>
            </div>
            <div>
              <p className="text-2xl font-bold tracking-tight text-foreground">{adminRoles.length}</p>
              <p className="text-[11px] text-muted-foreground uppercase tracking-wider font-semibold mt-0.5">Admin Team</p>
            </div>
          </div>

          {/* 5b. Admin Applications */}
          <div 
            onClick={() => setActiveModalSection('admin_applications')}
            className={`group cursor-pointer rounded-2xl p-4 sm:p-5 flex flex-col justify-between transition-all duration-200 border shadow-xs hover:shadow-md hover:-translate-y-0.5 ${
              activeModalSection === 'admin_applications'
                ? 'bg-sky-50 dark:bg-sky-950/40 border-sky-500 ring-2 ring-sky-500/30 text-foreground'
                : 'bg-card border-border/80 hover:bg-sky-50/50 dark:hover:bg-sky-950/20 hover:border-sky-300 dark:hover:border-sky-700 text-foreground'
            }`}
          >
            <div className="flex items-center justify-between mb-3">
              <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-sky-600 dark:text-sky-400 border border-slate-200/80 dark:border-slate-700/80 flex items-center justify-center group-hover:bg-sky-100/70 dark:group-hover:bg-sky-900/40 group-hover:text-sky-600 dark:group-hover:text-sky-400 transition-colors">
                <ShieldCheck className="h-5 w-5" />
              </div>
              {adminApplications.filter(a => a.status === 'pending').length > 0 && (
                <Badge className="bg-sky-500/10 text-sky-700 dark:text-sky-400 border border-sky-500/30 text-[10px] px-2 py-0.5 font-bold rounded-full animate-pulse">
                  {adminApplications.filter(a => a.status === 'pending').length} PENDING
                </Badge>
              )}
            </div>
            <div>
              <p className="text-2xl font-bold tracking-tight text-foreground">{adminApplications.filter(a => a.status === 'pending').length}</p>
              <p className="text-[11px] text-muted-foreground uppercase tracking-wider font-semibold mt-0.5">Pending Admin Applications</p>
            </div>
          </div>

          {/* 6. Premium Access */}
          <div 
            onClick={() => setActiveModalSection('premium')}
            className={`group cursor-pointer rounded-2xl p-4 sm:p-5 flex flex-col justify-between transition-all duration-200 border shadow-xs hover:shadow-md hover:-translate-y-0.5 ${
              activeModalSection === 'premium'
                ? 'bg-sky-50 dark:bg-sky-950/40 border-sky-500 ring-2 ring-sky-500/30 text-foreground'
                : 'bg-card border-border/80 hover:bg-sky-50/50 dark:hover:bg-sky-950/20 hover:border-sky-300 dark:hover:border-sky-700 text-foreground'
            }`}
          >
            <div className="flex items-center justify-between mb-3">
              <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-amber-600 dark:text-amber-400 border border-slate-200/80 dark:border-slate-700/80 flex items-center justify-center group-hover:bg-amber-100/70 dark:group-hover:bg-amber-900/40 group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors">
                <Crown className="h-5 w-5" />
              </div>
            </div>
            <div>
              <p className="text-2xl font-bold tracking-tight text-foreground">{premiumAccessCount}</p>
              <p className="text-[11px] text-muted-foreground uppercase tracking-wider font-semibold mt-0.5">Premium Access</p>
            </div>
          </div>

          {/* 6b. GATE Access */}
          <div 
            onClick={() => setActiveModalSection('gate_access')}
            className={`group cursor-pointer rounded-2xl p-4 sm:p-5 flex flex-col justify-between transition-all duration-200 border shadow-xs hover:shadow-md hover:-translate-y-0.5 ${
              activeModalSection === 'gate_access'
                ? 'bg-sky-50 dark:bg-sky-950/40 border-sky-500 ring-2 ring-sky-500/30 text-foreground'
                : 'bg-card border-border/80 hover:bg-sky-50/50 dark:hover:bg-sky-950/20 hover:border-sky-300 dark:hover:border-sky-700 text-foreground'
            }`}
          >
            <div className="flex items-center justify-between mb-3">
              <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 border border-slate-200/80 dark:border-slate-700/80 flex items-center justify-center group-hover:bg-indigo-100/70 dark:group-hover:bg-indigo-900/40 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                <GraduationCap className="h-5 w-5" />
              </div>
            </div>
            <div>
              <p className="text-2xl font-bold tracking-tight text-foreground">{gateEnrolledCount}</p>
              <p className="text-[11px] text-muted-foreground uppercase tracking-wider font-semibold mt-0.5">GATE Access</p>
            </div>
          </div>

          {/* 6c. Coding Space Access */}
          <div 
            onClick={() => setActiveModalSection('coding_access')}
            className={`group cursor-pointer rounded-2xl p-4 sm:p-5 flex flex-col justify-between transition-all duration-200 border shadow-xs hover:shadow-md hover:-translate-y-0.5 ${
              activeModalSection === 'coding_access'
                ? 'bg-sky-50 dark:bg-sky-950/40 border-sky-500 ring-2 ring-sky-500/30 text-foreground'
                : 'bg-card border-border/80 hover:bg-sky-50/50 dark:hover:bg-sky-950/20 hover:border-sky-300 dark:hover:border-sky-700 text-foreground'
            }`}
          >
            <div className="flex items-center justify-between mb-3">
              <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 border border-slate-200/80 dark:border-slate-700/80 flex items-center justify-center group-hover:bg-emerald-100/70 dark:group-hover:bg-emerald-900/40 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                <Code2 className="h-5 w-5" />
              </div>
            </div>
            <div>
              <p className="text-2xl font-bold tracking-tight text-foreground">{codingAccessCount}</p>
              <p className="text-[11px] text-muted-foreground uppercase tracking-wider font-semibold mt-0.5">Coding Space Access</p>
            </div>
          </div>

          {/* 7. All Materials */}
          <div 
            onClick={() => setActiveModalSection('all')}
            className={`group cursor-pointer rounded-2xl p-4 sm:p-5 flex flex-col justify-between transition-all duration-200 border shadow-xs hover:shadow-md hover:-translate-y-0.5 ${
              activeModalSection === 'all'
                ? 'bg-sky-50 dark:bg-sky-950/40 border-sky-500 ring-2 ring-sky-500/30 text-foreground'
                : 'bg-card border-border/80 hover:bg-sky-50/50 dark:hover:bg-sky-950/20 hover:border-sky-300 dark:hover:border-sky-700 text-foreground'
            }`}
          >
            <div className="flex items-center justify-between mb-3">
              <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700/80 flex items-center justify-center group-hover:bg-sky-100/70 dark:group-hover:bg-sky-900/40 group-hover:text-sky-600 dark:group-hover:text-sky-400 group-hover:border-sky-300 dark:group-hover:border-sky-700 transition-colors">
                <FileText className="h-5 w-5" />
              </div>
            </div>
            <div>
              <p className="text-2xl font-bold tracking-tight text-foreground">{allMaterials.length}</p>
              <p className="text-[11px] text-muted-foreground uppercase tracking-wider font-semibold mt-0.5">All Materials</p>
            </div>
          </div>

          {/* 8. Scholarships */}
          <div 
            onClick={() => setActiveModalSection('scholarships')}
            className={`group cursor-pointer rounded-2xl p-4 sm:p-5 flex flex-col justify-between transition-all duration-200 border shadow-xs hover:shadow-md hover:-translate-y-0.5 ${
              activeModalSection === 'scholarships'
                ? 'bg-sky-50 dark:bg-sky-950/40 border-sky-500 ring-2 ring-sky-500/30 text-foreground'
                : 'bg-card border-border/80 hover:bg-sky-50/50 dark:hover:bg-sky-950/20 hover:border-sky-300 dark:hover:border-sky-700 text-foreground'
            }`}
          >
            <div className="flex items-center justify-between mb-3">
              <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700/80 flex items-center justify-center group-hover:bg-sky-100/70 dark:group-hover:bg-sky-900/40 group-hover:text-sky-600 dark:group-hover:text-sky-400 group-hover:border-sky-300 dark:group-hover:border-sky-700 transition-colors">
                <GraduationCap className="h-5 w-5" />
              </div>
            </div>
            <div>
              <p className="text-2xl font-bold tracking-tight text-foreground">{scholarships.length}</p>
              <p className="text-[11px] text-muted-foreground uppercase tracking-wider font-semibold mt-0.5">Scholarships</p>
            </div>
          </div>

          {/* 9. Mass Emails */}
          <div 
            onClick={() => setActiveModalSection('emails')}
            className={`group cursor-pointer rounded-2xl p-4 sm:p-5 flex flex-col justify-between transition-all duration-200 border shadow-xs hover:shadow-md hover:-translate-y-0.5 ${
              activeModalSection === 'emails'
                ? 'bg-sky-50 dark:bg-sky-950/40 border-sky-500 ring-2 ring-sky-500/30 text-foreground'
                : 'bg-card border-border/80 hover:bg-sky-50/50 dark:hover:bg-sky-950/20 hover:border-sky-300 dark:hover:border-sky-700 text-foreground'
            }`}
          >
            <div className="flex items-center justify-between mb-3">
              <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700/80 flex items-center justify-center group-hover:bg-sky-100/70 dark:group-hover:bg-sky-900/40 group-hover:text-sky-600 dark:group-hover:text-sky-400 group-hover:border-sky-300 dark:group-hover:border-sky-700 transition-colors">
                <Send className="h-5 w-5" />
              </div>
            </div>
            <div>
              <p className="text-2xl font-bold tracking-tight text-foreground">Emails</p>
              <p className="text-[11px] text-muted-foreground uppercase tracking-wider font-semibold mt-0.5">Campaigns</p>
            </div>
          </div>

          {/* 10. Notifications */}
          <div 
            onClick={() => setActiveModalSection('notifications')}
            className={`group cursor-pointer rounded-2xl p-4 sm:p-5 flex flex-col justify-between transition-all duration-200 border shadow-xs hover:shadow-md hover:-translate-y-0.5 ${
              activeModalSection === 'notifications'
                ? 'bg-sky-50 dark:bg-sky-950/40 border-sky-500 ring-2 ring-sky-500/30 text-foreground'
                : 'bg-card border-border/80 hover:bg-sky-50/50 dark:hover:bg-sky-950/20 hover:border-sky-300 dark:hover:border-sky-700 text-foreground'
            }`}
          >
            <div className="flex items-center justify-between mb-3">
              <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700/80 flex items-center justify-center group-hover:bg-sky-100/70 dark:group-hover:bg-sky-900/40 group-hover:text-sky-600 dark:group-hover:text-sky-400 group-hover:border-sky-300 dark:group-hover:border-sky-700 transition-colors">
                <Bell className="h-5 w-5" />
              </div>
            </div>
            <div>
              <p className="text-2xl font-bold tracking-tight text-foreground">{notifications.length}</p>
              <p className="text-[11px] text-muted-foreground uppercase tracking-wider font-semibold mt-0.5">Notifications</p>
            </div>
          </div>

          {/* 11. Reported Issues */}
          <div 
            onClick={() => { setActiveModalSection('reported_issues'); loadReportedIssues(); }}
            className={`group cursor-pointer rounded-2xl p-4 sm:p-5 flex flex-col justify-between transition-all duration-200 border shadow-xs hover:shadow-md hover:-translate-y-0.5 ${
              activeModalSection === 'reported_issues'
                ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-500 ring-2 ring-rose-500/30 text-foreground'
                : 'bg-card border-border/80 hover:bg-rose-50/50 dark:hover:bg-rose-950/20 hover:border-rose-300 dark:hover:border-rose-700 text-foreground'
            }`}
          >
            <div className="flex items-center justify-between mb-3">
              <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700/80 flex items-center justify-center group-hover:bg-rose-100/70 dark:group-hover:bg-rose-900/40 group-hover:text-rose-600 dark:group-hover:text-rose-400 group-hover:border-rose-300 dark:group-hover:border-rose-700 transition-colors">
                <AlertTriangle className="h-5 w-5" />
              </div>
              {reportedIssues.filter(i => i.status === 'pending').length > 0 && (
                <Badge className="bg-rose-500/10 text-rose-700 dark:text-rose-400 border border-rose-500/30 text-[10px] px-2 py-0.5 font-bold rounded-full animate-pulse">
                  {reportedIssues.filter(i => i.status === 'pending').length} PENDING
                </Badge>
              )}
            </div>
            <div>
              <p className="text-2xl font-bold tracking-tight text-foreground">{reportedIssues.length}</p>
              <p className="text-[11px] text-muted-foreground uppercase tracking-wider font-semibold mt-0.5">Reported Issues</p>
            </div>
          </div>

          {/* 12. Contact Requests */}
          <div 
            onClick={() => { setActiveModalSection('contact_requests'); loadContactRequests(); }}
            className={`group cursor-pointer rounded-2xl p-4 sm:p-5 flex flex-col justify-between transition-all duration-200 border shadow-xs hover:shadow-md hover:-translate-y-0.5 ${
              activeModalSection === 'contact_requests'
                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 ring-2 ring-emerald-500/30 text-foreground'
                : 'bg-card border-border/80 hover:bg-emerald-50/50 dark:hover:bg-emerald-950/20 hover:border-emerald-300 dark:hover:border-emerald-700 text-foreground'
            }`}
          >
            <div className="flex items-center justify-between mb-3">
              <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700/80 flex items-center justify-center group-hover:bg-emerald-100/70 dark:group-hover:bg-emerald-900/40 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 group-hover:border-emerald-300 dark:group-hover:border-emerald-700 transition-colors">
                <PhoneCall className="h-5 w-5" />
              </div>
              {contactRequests.filter(r => r.status === 'pending').length > 0 && (
                <Badge className="bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30 text-[10px] px-2 py-0.5 font-bold rounded-full animate-pulse">
                  {contactRequests.filter(r => r.status === 'pending').length} PENDING
                </Badge>
              )}
            </div>
            <div>
              <p className="text-2xl font-bold tracking-tight text-foreground">{contactRequests.length}</p>
              <p className="text-[11px] text-muted-foreground uppercase tracking-wider font-semibold mt-0.5">Contact Requests</p>
            </div>
          </div>
        </div>

        {/* ── Control Panel Full Workspace Pop-up Modal ── */}
        <Dialog open={activeModalSection !== null} onOpenChange={(open) => { if (!open) setActiveModalSection(null); }}>
          <DialogContent className="max-w-6xl w-[96vw] sm:w-[92vw] max-h-[92vh] overflow-y-auto overflow-x-hidden bg-card text-foreground border border-border p-3.5 sm:p-6 rounded-lg shadow-2xl space-y-4 sm:space-y-5">
            <DialogTitle className="sr-only">Owner Control Panel</DialogTitle>
            <DialogDescription className="sr-only">Owner dashboard control workspace pop-up modal</DialogDescription>
            {activeModalSection && (
              <Tabs value={activeModalSection} className="space-y-5 max-w-full overflow-x-hidden">
          <TabsContent value="pending" className="space-y-5">
            {pendingMaterials.length === 0 ? (
              <Card className={`border rounded-lg text-center py-14 ${
                isDark ? 'border-slate-800 bg-slate-900/40 text-slate-100' : 'border-slate-200 bg-white/70 text-slate-900 shadow-sm'
              }`}>
                <CardContent>
                  <CheckCircle className="h-14 w-14 text-emerald-500 mx-auto mb-3 animate-bounce" />
                  <h3 className="text-xl font-bold mb-1.5">Queue is Empty!</h3>
                  <p className={`${isDark ? 'text-slate-400' : 'text-slate-650'} text-sm`}>No notes or study materials are pending approval at this time.</p>
                </CardContent>
              </Card>
            ) : (
              <div className="flex flex-col items-center w-full">
                {/* Interactive Stack Container */}
                <div className="relative w-full max-w-md h-[400px] sm:h-[380px] mb-4">
                  {pendingMaterials.map((material, idx) => {
                    const isTop = idx === pendingStackIndex;
                    const style = getPendingCardStyle(idx);
                    return (
                      <motion.div
                        key={material.id}
                        onClick={isTop ? handlePendingSwipe : undefined}
                        style={{ pointerEvents: style.pointerEvents }}
                        animate={
                          isTop && pendingSwiping
                            ? { x: 320, rotate: 10, opacity: 0, scale: 0.95 }
                            : { x: 0, rotate: 0, scale: style.scale, y: style.y, opacity: style.opacity, zIndex: style.zIndex }
                        }
                        transition={{ type: 'spring', stiffness: 300, damping: 28 }}
                        className={`absolute inset-0 border backdrop-blur-md rounded-lg p-4 sm:p-5 shadow-xl flex flex-col justify-between cursor-pointer select-none text-left ${
                          isDark 
                            ? 'border-slate-800 bg-slate-900' 
                            : 'border-slate-200 bg-white shadow-sky-100/50'
                        }`}
                      >
                        <div>
                          <div className="flex justify-between items-center mb-3 gap-2 pb-2.5 border-b border-slate-100 dark:border-slate-800 flex-wrap">
                            <span className="inline-flex items-center bg-sky-500/10 text-sky-600 dark:text-sky-400 text-[10px] uppercase font-bold border border-sky-500/25 px-2 py-0.5 rounded-md whitespace-nowrap">
                              {material.material_type === 'pyqs'
                                ? 'PYQs'
                                : material.material_type === 'assignments'
                                  ? 'Assignment'
                                  : material.material_type === 'syllabus'
                                    ? 'Syllabus'
                                    : material.material_type === 'instructions'
                                      ? 'Instructions'
                                      : material.material_type === 'playlist'
                                        ? 'Playlist'
                                        : 'Notes'}
                            </span>
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="inline-flex items-center bg-purple-500/10 text-purple-600 dark:text-purple-400 text-[10px] font-bold border border-purple-500/25 px-2 py-0.5 rounded-md truncate max-w-[170px]">
                                Sem {material.semester}
                              </span>
                              <span className="text-[10px] font-mono font-bold text-slate-400 shrink-0">
                                {idx + 1} / {pendingMaterials.length}
                              </span>
                            </div>
                          </div>
                          
                          <h4 className={`text-base font-extrabold mb-1.5 line-clamp-1 group-hover:text-sky-400 transition-colors ${
                            isDark ? 'text-slate-100' : 'text-slate-900'
                          }`} title={material.title}>
                            {material.title}
                          </h4>
                          <p className={`text-xs mb-4 line-clamp-3 h-12 leading-relaxed ${
                            isDark ? 'text-slate-400' : 'text-slate-650'
                          }`}>
                            {material.description || 'No description provided.'}
                          </p>
                        </div>

                        <div className={`space-y-1.5 text-[11px] border-t pt-3 mb-2 ${
                          isDark ? 'text-slate-400 border-slate-800/60' : 'text-slate-500 border-slate-200'
                        }`}>
                          <div className="flex items-center gap-1.5">
                            <BookOpen className="h-3.5 w-3.5 text-sky-500" />
                            <span className={`font-semibold ${isDark ? 'text-slate-305' : 'text-slate-700'}`}>Subject:</span> <span className="truncate max-w-[180px]">{material.subject}</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <User className="h-3.5 w-3.5 text-sky-500" />
                            <span className={`font-semibold ${isDark ? 'text-slate-305' : 'text-slate-700'}`}>Uploader:</span> <span className="truncate max-w-[180px]">{material.user_name || material.user_email}</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <Calendar className="h-3.5 w-3.5 text-sky-500" />
                            <span>{material.uploaded_at ? new Date(material.uploaded_at).toLocaleDateString('en-IN') : 'Unknown Date'}</span>
                          </div>
                        </div>

                        {/* Actions */}
                        <div className="space-y-2 pt-2.5 border-t border-slate-100 dark:border-slate-800">
                          <div className="grid grid-cols-3 gap-1.5">
                            <Button
                              variant="ghost"
                              size="sm"
                              className={`text-[11px] font-semibold h-8 px-1.5 gap-1 rounded-md border w-full ${
                                isDark 
                                  ? 'text-slate-300 hover:text-white hover:bg-slate-800/50 border-slate-800' 
                                  : 'text-slate-750 hover:text-slate-900 hover:bg-slate-100 border-slate-200'
                              }`}
                              onClick={(e) => { e.stopPropagation(); window.open(material.file_url, '_blank'); }}
                            >
                              <Eye className="h-3.5 w-3.5 shrink-0" />
                              <span className="truncate">Preview</span>
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className={`text-[11px] font-semibold h-8 px-1.5 gap-1 rounded-md border w-full ${
                                isDark 
                                  ? 'text-blue-300 hover:text-white hover:bg-blue-900/40 border-slate-800' 
                                  : 'text-blue-700 hover:text-blue-900 hover:bg-blue-50 border-slate-200'
                              }`}
                              onClick={(e) => { e.stopPropagation(); handleOpenEditMaterial(material); }}
                            >
                              <Pencil className="h-3.5 w-3.5 shrink-0" />
                              <span className="truncate">Edit</span>
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className={`text-[11px] font-semibold h-8 px-1.5 gap-1 rounded-md border w-full ${
                                isDark 
                                  ? 'text-slate-300 hover:text-white hover:bg-slate-800/50 border-slate-800' 
                                  : 'text-slate-750 hover:text-slate-900 hover:bg-slate-100 border-slate-200'
                              }`}
                              onClick={(e) => { e.stopPropagation(); handleDownload(material.file_url); }}
                            >
                              <Download className="h-3.5 w-3.5 shrink-0" />
                              <span className="truncate">Save</span>
                            </Button>
                          </div>

                          <div className="grid grid-cols-2 gap-1.5">
                            <Button
                              size="sm"
                              className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs h-8 rounded-md w-full"
                              onClick={(e) => { e.stopPropagation(); handleApproval(material.id, 'approved'); }}
                            >
                              <CheckCircle className="h-3.5 w-3.5 mr-1 shrink-0" /> Approve
                            </Button>
                            <Button
                              variant="destructive"
                              size="sm"
                              className="font-bold text-xs h-8 rounded-md w-full"
                              onClick={(e) => { e.stopPropagation(); handleApproval(material.id, 'rejected'); }}
                            >
                              <XCircle className="h-3.5 w-3.5 mr-1 shrink-0" /> Reject
                            </Button>
                          </div>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              </div>
            )}
          </TabsContent>

          {/* TAB: Scholarships */}
          <TabsContent value="scholarships" className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-4">
              <div className="flex gap-2 flex-wrap">
                {(['all', 'pending', 'approved'] as const).map(filter => (
                  <Button
                    key={filter}
                    size="sm"
                    onClick={() => setScholarshipFilter(filter)}
                    className={`capitalize text-xs font-extrabold rounded-xl px-4 py-2 transition-all shadow-sm ${
                      scholarshipFilter === filter 
                        ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 border border-slate-800' 
                        : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-750'
                    }`}
                  >
                    {filter}
                  </Button>
                ))}
              </div>
              <Button
                onClick={() => setShowAddScholarshipModal(true)}
                className="bg-primary text-primary-foreground font-bold text-xs flex items-center gap-2 h-9 px-4 rounded-xl shadow-md"
              >
                <GraduationCap className="h-4 w-4" /> Add Scholarship
              </Button>
            </div>

            {(() => {
              const list = scholarships.filter(s =>
                scholarshipFilter === 'all' ? true : s.approval_status === scholarshipFilter
              );
              if (list.length === 0) {
                return (
                  <Card className="border border-slate-200 dark:border-slate-800 bg-card text-center py-12 shadow-sm rounded-2xl">
                    <CardContent>
                      <GraduationCap className="h-14 w-14 text-muted-foreground mx-auto mb-3 opacity-60" />
                      <h3 className="text-lg font-bold mb-1">No scholarships found</h3>
                      <p className="text-xs text-muted-foreground">
                        {scholarshipFilter === 'pending'
                          ? 'No pending scholarship approvals in queue.'
                          : 'No scholarships currently match the selected filter.'}
                      </p>
                    </CardContent>
                  </Card>
                );
              }
              return (
                <div className="space-y-3">
                  {list.map(sc => (
                    <Card key={sc.id} className={`feature-card border-l-4 ${
                      sc.approval_status === 'pending' ? 'border-l-yellow-500' :
                      sc.approval_status === 'approved' ? 'border-l-green-500' : 'border-l-red-500'
                    }`}>
                      <CardContent className="p-4">
                        <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1 flex-wrap">
                              <h4 className="font-semibold text-sm">{sc.name}</h4>
                              <Badge variant="outline" className="text-xs capitalize">{sc.approval_status}</Badge>
                            </div>
                            <p className="text-xs text-muted-foreground mb-1">
                              {sc.org} • {sc.amount} • Deadline: {sc.deadline}
                            </p>
                            <p className="text-xs text-muted-foreground line-clamp-2">{sc.description}</p>
                            {sc.submitted_by_email && (
                              <p className="text-[11px] text-muted-foreground mt-1">
                                Submitted by: {sc.submitted_by_email}
                              </p>
                            )}
                          </div>
                          <div className="flex gap-2 flex-wrap">
                            <Button variant="outline" size="sm" onClick={() => window.open(sc.apply_url, '_blank')} title="Visit">
                              <ExternalLink className="h-4 w-4" />
                            </Button>
                            {sc.approval_status === 'pending' && (
                              <>
                                <Button size="sm" className="bg-green-600 hover:bg-green-700" onClick={() => handleScholarshipApproval(sc.id, 'approved')}>
                                  <CheckCircle className="h-4 w-4 mr-1" /> Approve
                                </Button>
                                <Button variant="destructive" size="sm" onClick={() => handleScholarshipApproval(sc.id, 'rejected')}>
                                  <XCircle className="h-4 w-4" />
                                </Button>
                              </>
                            )}
                            <Button variant="ghost" size="sm" className="text-red-500" onClick={() => handleDeleteScholarship(sc.id, sc.name)} title="Delete permanently">
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              );
            })()}
          </TabsContent>

          {/* TAB: Premium Access Management */}
          <TabsContent value="premium" className="space-y-6">
            {/* Grant Access */}
            <Card className="gradient-card">
              <CardHeader className="border-b pb-4">
                <CardTitle className="flex items-center gap-2 text-lg font-bold">
                  <Crown className="h-5 w-5 text-amber-500" /> Grant Premium Access
                </CardTitle>
                <CardDescription>Grant a user access to a premium package.</CardDescription>
              </CardHeader>
              <CardContent className="pt-4">
                <div className="flex flex-col sm:flex-row gap-4">
                  <div className="flex-1 space-y-2">
                    <Label className="text-xs font-bold uppercase text-muted-foreground">User Email</Label>
                    <Input
                      type="email"
                      placeholder="student@example.com"
                      value={grantEmail}
                      onChange={(e) => setGrantEmail(e.target.value)}
                      className="bg-background"
                    />
                  </div>
                  <div className="w-full sm:w-48 space-y-2">
                    <Label className="text-xs font-bold uppercase text-muted-foreground">Package</Label>
                    <select
                      value={grantPlan}
                      onChange={(e) => setGrantPlan(e.target.value)}
                      className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <option value="companies">Companies Page</option>
                      <option value="hr_emails">HR Emails</option>
                      <option value="resume">Resume Guide</option>
                      <option value="roadmaps">Roadmap Guide</option>
                      <option value="gate_study">GATE Study</option>
                      <option value="coding_space">Coding Space</option>
                    </select>
                  </div>
                  <div className="flex items-end">
                    <Button onClick={() => handleGrantPremiumAccess()} disabled={isGranting || !grantEmail.trim()} className="w-full sm:w-auto font-bold bg-slate-900 hover:bg-slate-800 text-white dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200 border border-slate-700 shadow-md h-10 px-5 rounded-xl">
                      {isGranting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Sparkles className="w-4 h-4 mr-2" />}
                      Grant Access
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Search */}
            <div className="relative">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input placeholder="Search by name, email or branch..." value={searchPremiumQuery} onChange={(e) => setSearchPremiumQuery(e.target.value)} className="pl-9" />
            </div>

            {/* Stats row */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Card className="gradient-card"><CardContent className="pt-4"><p className="text-xs text-muted-foreground uppercase font-semibold mb-1">Premium Packages</p><p className="text-2xl font-bold">{filteredGroupedList.filter(item => item.purchases.some((p:any) => p.plan !== 'gate_study' && !p.plan?.includes('gate') && p.plan !== 'coding_space' && !p.plan?.includes('coding'))).length}</p></CardContent></Card>
              <Card className="gradient-card"><CardContent className="pt-4"><p className="text-xs text-muted-foreground uppercase font-semibold mb-1">GATE Enrolled</p><p className="text-2xl font-bold">{filteredGroupedList.filter(item => item.purchases.some((p:any) => p.plan === 'gate_study' || p.plan?.includes('gate'))).length}</p></CardContent></Card>
              <Card className="gradient-card"><CardContent className="pt-4"><p className="text-xs text-muted-foreground uppercase font-semibold mb-1">Coding Space Enrolled</p><p className="text-2xl font-bold">{filteredGroupedList.filter(item => item.purchases.some((p:any) => p.plan === 'coding_space' || p.plan?.includes('coding'))).length}</p></CardContent></Card>
            </div>

            {/* Premium Packages Section (Only shows users with premium package access) */}
            <PremiumSection
              title="Premium Packages Access"
              icon={Crown}
              color="purple"
              items={filteredGroupedList.filter(item => item.purchases.some((p: any) => p.plan !== 'gate_study' && !p.plan?.includes('gate') && p.plan !== 'coding_space' && !p.plan?.includes('coding')))}
              onRevoke={handleRevokeAccess}
              onRevokeAll={handleRevokeAllAccess}
              revokingId={revokingId}
            />
          </TabsContent>

          {/* TAB: GATE Access Management */}
          <TabsContent value="gate_access" className="space-y-6">
            <Card className="gradient-card">
              <CardHeader className="border-b pb-4">
                <CardTitle className="flex items-center gap-2 text-lg font-bold">
                  <GraduationCap className="h-5 w-5 text-indigo-500" /> Grant GATE Access
                </CardTitle>
                <CardDescription>Directly grant a user access to GATE Study preparation materials.</CardDescription>
              </CardHeader>
              <CardContent className="pt-4">
                <div className="flex flex-col sm:flex-row gap-4">
                  <div className="flex-1 space-y-2">
                    <Label className="text-xs font-bold uppercase text-muted-foreground">User Email</Label>
                    <Input
                      type="email"
                      placeholder="student@example.com"
                      value={grantEmail}
                      onChange={(e) => setGrantEmail(e.target.value)}
                      className="bg-background"
                    />
                  </div>
                  <div className="flex items-end">
                    <Button onClick={() => handleGrantPremiumAccess('gate_study')} disabled={isGranting || !grantEmail.trim()} className="w-full sm:w-auto font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-md h-10 px-5 rounded-xl">
                      {isGranting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Sparkles className="w-4 h-4 mr-2" />}
                      Grant GATE Access
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>

            <div className="relative">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input placeholder="Search GATE students by name, email or branch..." value={searchPremiumQuery} onChange={(e) => setSearchPremiumQuery(e.target.value)} className="pl-9" />
            </div>

            <GateEnrolledSection
              items={filteredGroupedList.filter(item => item.purchases.some((p: any) => p.plan === 'gate_study' || p.plan?.includes('gate')))}
              onRevoke={handleRevokeAccess}
              revokingId={revokingId}
            />
          </TabsContent>

          {/* TAB: Coding Space Access Management */}
          <TabsContent value="coding_access" className="space-y-6">
            <Card className="gradient-card">
              <CardHeader className="border-b pb-4">
                <CardTitle className="flex items-center gap-2 text-lg font-bold">
                  <Code2 className="h-5 w-5 text-emerald-500" /> Grant Coding Space Access
                </CardTitle>
                <CardDescription>Directly grant a user access to Coding Space (Contests, DSA Sheets, Interview Kits).</CardDescription>
              </CardHeader>
              <CardContent className="pt-4">
                <div className="flex flex-col sm:flex-row gap-4">
                  <div className="flex-1 space-y-2">
                    <Label className="text-xs font-bold uppercase text-muted-foreground">User Email</Label>
                    <Input
                      type="email"
                      placeholder="student@example.com"
                      value={grantEmail}
                      onChange={(e) => setGrantEmail(e.target.value)}
                      className="bg-background"
                    />
                  </div>
                  <div className="flex items-end">
                    <Button onClick={() => handleGrantPremiumAccess('coding_calendar')} disabled={isGranting || !grantEmail.trim()} className="w-full sm:w-auto font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-md h-10 px-5 rounded-md">
                      {isGranting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Sparkles className="w-4 h-4 mr-2" />}
                      Grant Coding Space Access
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>

            <div className="relative">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input placeholder="Search Coding Space students by name, email or branch..." value={searchPremiumQuery} onChange={(e) => setSearchPremiumQuery(e.target.value)} className="pl-9" />
            </div>

            <CodingEnrolledSection
              items={filteredGroupedList.filter(item => item.purchases.some((p: any) => p.plan === 'coding_space' || p.plan?.includes('coding')))}
              onRevoke={handleRevokeAccess}
              revokingId={revokingId}
            />
          </TabsContent>

          {/* TAB: Dedicated Pending GATE & Coding Access Requests */}
          <TabsContent value="gate_requests" className="space-y-6">
            {/* 1. Dedicated Pending GATE Access Requests */}
            <Card className="border border-border bg-card rounded-sm shadow-xs">
              <CardHeader className="border-b pb-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <CardTitle className="text-lg font-bold flex items-center gap-2 text-foreground">
                      <GraduationCap className="h-5 w-5 text-indigo-500" />
                      Pending GATE Access Requests ({pendingGateRequests.filter((r: any) => r.plan !== 'coding_calendar').length})
                    </CardTitle>
                    <CardDescription className="text-xs text-muted-foreground mt-1">
                      GATE aspirants awaiting access verification.
                    </CardDescription>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="border-amber-500/40 text-amber-600 dark:text-amber-400 bg-amber-500/10 px-2.5 py-1 rounded-sm text-xs">
                      {pendingGateRequests.filter((r: any) => r.plan !== 'coding_calendar').length} Pending
                    </Badge>
                    <Button 
                      variant="outline" 
                      size="sm" 
                      onClick={fetchPendingGateRequests} 
                      className="h-8 text-xs rounded-sm border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <RefreshCw className="h-3.5 w-3.5 mr-1" />
                      Refresh
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="pt-4">
                {pendingGateRequests.filter((r: any) => r.plan !== 'coding_calendar').length === 0 ? (
                  <div className="text-center py-10">
                    <CheckCircle className="h-10 w-10 text-emerald-500 mx-auto mb-2" />
                    <p className="text-sm font-bold text-foreground">All GATE Requests Cleared!</p>
                    <p className="text-xs text-muted-foreground mt-1">No pending GATE approval requests right now.</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {pendingGateRequests.filter((r: any) => r.plan !== 'coding_calendar').map((req: any) => {
                      const fullName = [req.first_name, req.last_name].filter(Boolean).join(' ') || 'Student';
                      const isProcessing = isApprovingGate === req.id;
                      return (
                        <div
                          key={req.id}
                          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-sm border border-border/80 bg-background/70 hover:bg-background transition-all shadow-xs"
                        >
                          <div className="space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-bold text-sm text-foreground">{fullName}</span>
                              <Badge variant="secondary" className="text-xs font-semibold bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20 rounded-sm">
                                GATE Target: {req.target_branch || req.branch || 'CSE'}
                              </Badge>
                              {req.college_branch && (
                                <Badge variant="outline" className="text-xs text-muted-foreground rounded-sm">
                                  College Branch: {req.college_branch}
                                </Badge>
                              )}
                              {req.college && (
                                <span className="text-xs text-muted-foreground font-medium">({req.college})</span>
                              )}
                            </div>
                            <p className="text-xs text-muted-foreground flex items-center gap-2">
                              <span className="font-mono">{req.email}</span>
                              {req.phone && <span>• {req.phone}</span>}
                            </p>
                            <p className="text-[11px] text-muted-foreground/80 flex items-center gap-1">
                              <Calendar className="h-3 w-3 text-indigo-400" />
                              Requested on {new Date(req.purchased_at).toLocaleString('en-IN', {
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit'
                              })}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <Button
                              size="sm"
                              className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold gap-1.5 h-8 text-xs shadow-xs rounded-sm"
                              disabled={isProcessing}
                              onClick={() => handleApproveGateRequest(req.id, req.user_id, fullName)}
                            >
                              {isProcessing ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <CheckCircle className="h-3.5 w-3.5" />
                              )}
                              Approve Access
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              className="border-red-500/30 text-red-600 hover:bg-red-500/10 dark:hover:bg-red-950/30 font-semibold gap-1.5 h-8 text-xs rounded-sm"
                              disabled={isProcessing}
                              onClick={() => handleRejectGateRequest(req.id, req.user_id, fullName)}
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              Decline
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* 2. Dedicated Pending Coding Space Approval Requests */}
            <Card className="border border-border bg-card rounded-sm shadow-xs">
              <CardHeader className="border-b pb-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <CardTitle className="text-lg font-bold flex items-center gap-2 text-foreground">
                      <Code2 className="h-5 w-5 text-emerald-500" />
                      Pending Coding Space Approval Requests ({pendingGateRequests.filter((r: any) => r.plan === 'coding_calendar').length})
                    </CardTitle>
                    <CardDescription className="text-xs text-muted-foreground mt-1">
                      Students who completed Coding Space onboarding and are awaiting verification.
                    </CardDescription>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="border-emerald-500/40 text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-sm text-xs">
                      {pendingGateRequests.filter((r: any) => r.plan === 'coding_calendar').length} Pending
                    </Badge>
                    <Button 
                      variant="outline" 
                      size="sm" 
                      onClick={fetchPendingGateRequests} 
                      className="h-8 text-xs rounded-sm border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <RefreshCw className="h-3.5 w-3.5 mr-1" />
                      Refresh
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="pt-4">
                {pendingGateRequests.filter((r: any) => r.plan === 'coding_calendar').length === 0 ? (
                  <div className="text-center py-10">
                    <CheckCircle className="h-10 w-10 text-emerald-500 mx-auto mb-2" />
                    <p className="text-sm font-bold text-foreground">All Coding Space Requests Cleared!</p>
                    <p className="text-xs text-muted-foreground mt-1">No pending Coding Space approval requests right now.</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {pendingGateRequests.filter((r: any) => r.plan === 'coding_calendar').map((req: any) => {
                      const fullName = [req.first_name, req.last_name].filter(Boolean).join(' ') || 'Student';
                      const isProcessing = isApprovingGate === req.id;
                      return (
                        <div
                          key={req.id}
                          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-sm border border-emerald-500/20 bg-emerald-500/[0.02] hover:bg-emerald-500/[0.05] transition-all shadow-xs"
                        >
                          <div className="space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-bold text-sm text-foreground">{fullName}</span>
                              <Badge variant="secondary" className="text-xs font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 rounded-sm">
                                Coding Space Access
                              </Badge>
                              {req.college_branch && (
                                <Badge variant="outline" className="text-xs text-muted-foreground rounded-sm">
                                  Branch: {req.college_branch}
                                </Badge>
                              )}
                              {req.college && (
                                <span className="text-xs text-muted-foreground font-medium">({req.college})</span>
                              )}
                            </div>
                            <p className="text-xs text-muted-foreground flex items-center gap-2">
                              <span className="font-mono">{req.email}</span>
                              {req.phone && <span>• {req.phone}</span>}
                            </p>
                            <p className="text-[11px] text-muted-foreground/80 flex items-center gap-1">
                              <Calendar className="h-3 w-3 text-emerald-400" />
                              Requested on {new Date(req.purchased_at).toLocaleString('en-IN', {
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit'
                              })}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <Button
                              size="sm"
                              className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold gap-1.5 h-8 text-xs shadow-xs rounded-sm"
                              disabled={isProcessing}
                              onClick={() => handleApproveGateRequest(req.id, req.user_id, fullName)}
                            >
                              {isProcessing ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <CheckCircle className="h-3.5 w-3.5" />
                              )}
                              Approve Access
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              className="border-red-500/30 text-red-600 hover:bg-red-500/10 dark:hover:bg-red-950/30 font-semibold gap-1.5 h-8 text-xs rounded-sm"
                              disabled={isProcessing}
                              onClick={() => handleRejectGateRequest(req.id, req.user_id, fullName)}
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              Decline
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* TAB: Notifications */}
          <TabsContent value="notifications" className="space-y-6">
            {/* Compose */}
            <Card className="gradient-card border-2 border-primary/10">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Bell className="h-5 w-5 text-primary" /> Send Notification to All Users
                </CardTitle>
                <CardDescription>
                  Compose a message that will appear in the 🔔 bell icon for all visitors. Your name will be shown as the sender.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <label className="text-sm font-semibold mb-1 block">Title *</label>
                  <Input
                    value={notifTitle}
                    onChange={e => setNotifTitle(e.target.value)}
                    placeholder="e.g., 🎉 New Feature: CGPA Calculator Updated!"
                  />
                </div>
                <div>
                  <label className="text-sm font-semibold mb-1 block">Message *</label>
                  <textarea
                    value={notifBody}
                    onChange={e => setNotifBody(e.target.value)}
                    rows={3}
                    placeholder="Describe the update, new feature, or announcement..."
                    className="w-full px-3 py-2 rounded-lg border border-border bg-background text-foreground text-sm resize-none outline-none focus:border-primary transition-colors"
                  />
                </div>
                <Button
                  onClick={handleSendNotification}
                  disabled={sendingNotif || !notifTitle.trim() || !notifBody.trim()}
                  className="gap-2"
                >
                  {sendingNotif ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                  {sendingNotif ? 'Sending…' : 'Send to All Users'}
                </Button>
              </CardContent>
            </Card>

            {/* Sent notifications */}
            <div className="space-y-3">
              <h3 className="text-base font-bold">Sent Notifications ({notifications.length})</h3>
              {notifications.length === 0 ? (
                <Card className="gradient-card text-center py-10">
                  <CardContent>
                    <Bell className="h-12 w-12 text-muted-foreground mx-auto mb-3 opacity-40" />
                    <p className="text-muted-foreground text-sm">No notifications sent yet.</p>
                  </CardContent>
                </Card>
              ) : notifications.map(n => (
                <Card key={n.id} className="feature-card border-l-4 border-l-primary">
                  <CardContent className="flex items-start justify-between p-4 gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                        <span className="text-sm font-bold text-foreground">{n.title}</span>
                        <Badge variant="outline" className="text-[10px]">
                          by {n.sent_by}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground mb-1">{n.body}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {new Date(n.created_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                      </p>
                    </div>
                    <Button variant="ghost" size="sm" className="text-red-500 flex-shrink-0"
                      onClick={() => handleDeleteNotification(n.id)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          {/* TAB: Contributors Management */}
          <TabsContent value="contributors" className="space-y-6">
            {/* Add form */}
            <Card className="border border-border bg-card">
              <CardHeader className="border-b pb-4">
                <CardTitle className="flex items-center gap-2 text-base font-bold text-foreground">
                  <Trophy className="h-5 w-5 text-yellow-500" /> Add New Contributor
                </CardTitle>
                <CardDescription>
                  Contributors auto-sort by coins/PDFs count. Top 3 with image show on the podium. Batch is formatted as '28, '29, '30.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4 pt-4">
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <Input
                    value={newContrib.name}
                    onChange={e => setNewContrib({...newContrib, name: e.target.value})}
                    placeholder="Full Name *"
                    className="sm:col-span-2"
                  />
                  {/* Branch select */}
                  <Select
                    value={newContrib.branch}
                    onValueChange={(val) => setNewContrib(prev => ({ ...prev, branch: val }))}
                  >
                    <SelectTrigger className="bg-background text-foreground">
                      <SelectValue placeholder="Select Branch *" />
                    </SelectTrigger>
                    <SelectContent>
                      {ALL_BRANCHES.map(b => (
                        <SelectItem key={b.code} value={b.code}>
                          {b.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  {/* Passout Year select (2021 to 2040) */}
                  <Select
                    value={newContrib.batch}
                    onValueChange={(val) => setNewContrib(prev => ({ ...prev, batch: val }))}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Passout Year *" />
                    </SelectTrigger>
                    <SelectContent>
                      {BATCH_OPTIONS.map(opt => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <Label className="text-[11px] font-semibold text-muted-foreground uppercase">Number of PDFs / Coins (Minimum 0)</Label>
                    <Input
                      type="number"
                      min="0"
                      value={newContrib.coins}
                      onKeyDown={e => { if (e.key === '-' || e.key === 'e' || e.key === '+') e.preventDefault(); }}
                      onChange={e => {
                        const val = e.target.value;
                        if (val === '') {
                          setNewContrib({ ...newContrib, coins: '' });
                        } else {
                          const num = Math.max(0, parseInt(val) || 0);
                          setNewContrib({ ...newContrib, coins: num.toString() });
                        }
                      }}
                      placeholder="e.g. 5"
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <Label className="text-[11px] font-semibold text-muted-foreground uppercase">LinkedIn Profile URL (Optional)</Label>
                    <Input
                      value={newContrib.linkedin_url}
                      onChange={e => setNewContrib({...newContrib, linkedin_url: e.target.value})}
                      placeholder="https://linkedin.com/in/..."
                      className="mt-1"
                    />
                  </div>
                </div>

                <div>
                  <Label className="text-[11px] font-semibold text-muted-foreground uppercase">Avatar Image Path or URL (Optional)</Label>
                  <Input
                    value={newContrib.image_url}
                    onChange={e => setNewContrib({...newContrib, image_url: e.target.value})}
                    placeholder="e.g. /Devanshi.png or https://..."
                    className="mt-1"
                  />
                  <p className="text-[11px] text-muted-foreground mt-1.5">
                    💡 Image is shown on the top-3 podium. Upload image to public folder or paste image URL.
                  </p>
                </div>

                <Button
                  onClick={handleAddContributor}
                  disabled={isAddingContrib || !newContrib.name.trim() || !newContrib.branch.trim() || !newContrib.batch.trim()}
                  className="font-bold gap-2 bg-primary text-primary-foreground hover:bg-primary/90 h-10 px-5 rounded-xl shadow-xs"
                >
                  {isAddingContrib ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
                  Add Contributor
                </Button>
              </CardContent>
            </Card>

            {/* Contributors list with Search and 50-per-page Pagination */}
            <Card className="border border-border bg-card">
              <CardHeader className="border-b pb-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <CardTitle className="flex items-center gap-2 text-base font-bold text-foreground">
                      <Trophy className="h-5 w-5 text-yellow-500" /> All Contributors ({filteredContributors.length})
                    </CardTitle>
                    <CardDescription className="text-xs text-muted-foreground mt-0.5">
                      Sorted by PDF count / coins. 50 items displayed per page.
                    </CardDescription>
                  </div>
                  <Button variant="outline" size="sm" onClick={fetchContributors} className="h-8 text-xs">
                    Refresh
                  </Button>
                </div>
                {/* Search Bar */}
                <div className="relative mt-3">
                  <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search by contributor name, branch, or batch ('28)..."
                    value={contribSearch}
                    onChange={e => {
                      setContribSearch(e.target.value);
                      setContribPage(1);
                    }}
                    className="pl-9 text-xs sm:text-sm bg-background"
                  />
                </div>
              </CardHeader>
              <CardContent className="pt-4">
                {filteredContributors.length === 0 ? (
                  <div className="text-center py-12 text-muted-foreground">
                    <Trophy className="h-10 w-10 mx-auto mb-2 opacity-30" />
                    <p className="text-sm font-semibold">No contributors found.</p>
                    <p className="text-xs mt-1">Try adjusting your search query.</p>
                  </div>
                ) : (
                  <>
                    <div className="space-y-2">
                      {currentContribs.map((c, idx) => (
                        <ContributorCard
                          key={c.id}
                          contributor={c}
                          rank={(contribPage - 1) * 50 + idx + 1}
                          onRefresh={fetchContributors}
                        />
                      ))}
                    </div>
                    {totalContribPages > 1 && (
                      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 mt-4 pt-4 border-t border-border">
                        <span className="text-xs text-muted-foreground font-medium">
                          Showing {(contribPage - 1) * 50 + 1}–{Math.min(contribPage * 50, filteredContributors.length)} of {filteredContributors.length} contributors (Page {contribPage} of {totalContribPages})
                        </span>
                        <div className="flex items-center gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setContribPage(p => Math.max(1, p - 1))}
                            disabled={contribPage === 1}
                            className="h-8 text-xs font-semibold px-3"
                          >
                            ← Previous
                          </Button>
                          <span className="text-xs font-bold px-2 text-foreground">
                            {contribPage} / {totalContribPages}
                          </span>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setContribPage(p => Math.min(totalContribPages, p + 1))}
                            disabled={contribPage >= totalContribPages}
                            className="h-8 text-xs font-semibold px-3"
                          >
                            Next →
                          </Button>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* TAB 2: Manage Admins */}
          <TabsContent value="admins" className="space-y-6">
            {/* Add new admin */}
            <Card className="gradient-card border-2 border-primary/10">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <UserPlus className="h-5 w-5" /> Add New Admin
                </CardTitle>
                <CardDescription>
                  Enter the name and email of the user to grant admin privileges.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex flex-col sm:flex-row gap-3">
                  <Input
                    value={newAdminName}
                    onChange={(e) => setNewAdminName(e.target.value)}
                    placeholder="Full Name (e.g. Rahul Singh)"
                    className="flex-1"
                  />
                  <Input
                    value={newAdminEmail}
                    onChange={(e) => setNewAdminEmail(e.target.value)}
                    placeholder="user@gmail.com"
                    className="flex-1"
                  />
                  <Button
                    onClick={handlePromoteAdmin}
                    disabled={isPromoting || !newAdminEmail.trim()}
                    className="btn-hero flex-shrink-0"
                  >
                    {isPromoting ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <><UserPlus className="h-4 w-4 mr-2" /> Add Admin</>
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Admin list */}
            <div className="space-y-3">
              {adminRoles.map((role, idx) => (
                <AdminRoleCard
                  key={role.id}
                  role={role}
                  rank={idx + 1}
                  currentUserEmail={user?.email}
                  onRemove={handleRemoveAdmin}
                  onRefresh={fetchAdminRoles}
                />
              ))}
            </div>
          </TabsContent>

          {/* TAB 3: All Materials (Compact expandable rows like GATE Section Access) */}
          <TabsContent value="all" className="space-y-4">
            {/* Filters */}
            <div className={`flex flex-col gap-3 border p-3.5 sm:p-4 rounded-xl ${
              isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-white/80 border-slate-200 shadow-sm'
            }`}>
              <div className="flex flex-col lg:flex-row gap-2.5">
                <div className="relative flex-1 min-w-0">
                  <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
                  <Input
                    placeholder='Search by title, subject, semester, or "Name (email)"...'
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className={`pl-9 h-9 text-xs ${
                      isDark ? 'bg-slate-950 border-slate-800 text-slate-200' : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`}
                  />
                </div>

                {/* Category / Type filter */}
                <select
                  value={materialTypeFilter}
                  onChange={(e) => setMaterialTypeFilter(e.target.value)}
                  className={`h-9 px-3 rounded-md border text-xs font-semibold cursor-pointer ${
                    isDark ? 'bg-slate-950 border-slate-800 text-slate-200' : 'bg-slate-50 border-slate-200 text-slate-800'
                  }`}
                  aria-label="Filter by material category"
                >
                  <option value="all">All Categories</option>
                  <option value="assignments">Assignments</option>
                  <option value="book">Books</option>
                  <option value="instructions">Instructions</option>
                  <option value="notes">Notes</option>
                  <option value="playlist">Playlists</option>
                  <option value="practical_file">Practical Files</option>
                  <option value="pyqs">PYQs</option>
                  <option value="syllabus">Syllabus</option>
                </select>

                {/* Uploaded By filter ("Name (email)") */}
                <select
                  value={materialUploaderFilter}
                  onChange={(e) => setMaterialUploaderFilter(e.target.value)}
                  className={`h-9 px-3 rounded-md border text-xs font-semibold cursor-pointer max-w-full lg:max-w-[280px] truncate ${
                    isDark ? 'bg-slate-950 border-slate-800 text-slate-200' : 'bg-slate-50 border-slate-200 text-slate-800'
                  }`}
                  aria-label="Filter by uploader"
                >
                  <option value="all">All Uploaders ({materialUploaderOptions.length})</option>
                  {materialUploaderOptions.map((u) => (
                    <option key={u.key} value={u.key}>
                      {u.display} [{u.count}]
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <div className={`flex items-center gap-1 border p-1 rounded-lg w-fit ${
                    isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-100 border-slate-200'
                  }`}>
                    {(['all', 'pending', 'approved', 'rejected'] as const).map(filter => (
                      <button
                        key={filter}
                        onClick={() => setMaterialFilter(filter)}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-all uppercase tracking-wider cursor-pointer ${
                          materialFilter === filter
                            ? isDark
                              ? 'bg-sky-500/15 text-sky-400 border border-sky-500/30'
                              : 'bg-white text-sky-700 shadow-xs border border-slate-200'
                            : isDark
                              ? 'text-slate-400 hover:text-slate-200 border border-transparent'
                              : 'text-slate-600 hover:text-slate-800 border border-transparent'
                        }`}
                      >
                        {filter === 'all' ? 'All' : filter}
                      </button>
                    ))}
                  </div>
                  {(materialFilter !== 'all' || materialTypeFilter !== 'all' || materialUploaderFilter !== 'all' || searchQuery) && (
                    <button
                      type="button"
                      onClick={() => {
                        setMaterialFilter('all');
                        setMaterialTypeFilter('all');
                        setMaterialUploaderFilter('all');
                        setSearchQuery('');
                      }}
                      className="text-[11px] font-bold text-rose-500 hover:underline px-1.5 cursor-pointer"
                    >
                      Clear Filters
                    </button>
                  )}
                  <span className="text-[11px] text-muted-foreground font-semibold">
                    {filteredMaterials.length} result{filteredMaterials.length === 1 ? '' : 's'}
                  </span>
                </div>

                <Button
                  onClick={() => setShowR2SyncModal(true)}
                  size="sm"
                  className="bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs gap-1.5 h-8 px-3 rounded-md shadow-xs cursor-pointer shrink-0"
                >
                  <Cloud className="w-3.5 h-3.5" />
                  <span>Cloudflare Sync</span>
                  {pendingR2Count > 0 && (
                    <span className="px-1.5 py-0.5 rounded bg-amber-400 text-slate-900 text-[10px] font-black leading-none">
                      {pendingR2Count}
                    </span>
                  )}
                </Button>
              </div>
            </div>

            {filteredMaterials.length === 0 ? (
              <Card className={`border rounded-lg text-center py-12 ${
                isDark ? 'border-slate-800 bg-slate-900/40 text-slate-100' : 'border-slate-200 bg-white/70 text-slate-900 shadow-sm'
              }`}>
                <CardContent>
                  <FileText className="h-12 w-12 text-slate-500 mx-auto mb-3" />
                  <h3 className="text-lg font-bold mb-1">No materials found</h3>
                  <p className="text-slate-400 text-xs">
                    {searchQuery || materialUploaderFilter !== 'all' || materialTypeFilter !== 'all'
                      ? 'Try adjusting your search or filter selections.'
                      : 'No materials recorded yet.'}
                  </p>
                </CardContent>
              </Card>
            ) : (
              <Card className={`border rounded-xl overflow-hidden shadow-sm ${
                isDark ? 'border-slate-800 bg-slate-900/60' : 'border-slate-200 bg-white'
              }`}>
                <div className={`divide-y ${isDark ? 'divide-slate-800/70' : 'divide-slate-200/80'}`}>
                  {paginatedMaterials.map((material, idx) => {
                    const globalIndex = (allMaterialsPage - 1) * ALL_MATERIALS_PER_PAGE + idx + 1;
                    const isExpanded = !!expandedMaterialIds[material.id];
                    const uploader = getMaterialUploaderInfo(material);
                    const typeLabel =
                      material.material_type === 'pyqs'
                        ? 'PYQs'
                        : material.material_type === 'assignments'
                          ? 'Assignment'
                          : material.material_type === 'syllabus'
                            ? 'Syllabus'
                            : material.material_type === 'instructions'
                              ? 'Instructions'
                              : material.material_type === 'playlist'
                                ? 'Playlist'
                                : material.material_type === 'book'
                                  ? 'Book'
                                  : material.material_type === 'practical_file'
                                    ? 'Practical'
                                    : 'Notes';

                    return (
                      <div key={material.id} className="transition-colors">
                        {/* Compact Data-Entry Row */}
                        <div
                          role="button"
                          tabIndex={0}
                          onClick={() => toggleExpandMaterial(material.id)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              toggleExpandMaterial(material.id);
                            }
                          }}
                          className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-3 sm:px-4 py-2.5 text-xs cursor-pointer select-none transition-colors ${
                            isExpanded
                              ? (isDark ? 'bg-sky-950/30' : 'bg-sky-50/70')
                              : (isDark ? 'hover:bg-slate-800/50' : 'hover:bg-slate-50')
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0 flex-1">
                            <span className="w-7 text-muted-foreground font-mono text-[10px] shrink-0 text-right">
                              #{globalIndex}
                            </span>
                            <span className="inline-flex items-center bg-sky-500/10 text-sky-600 dark:text-sky-400 text-[9px] uppercase font-bold border border-sky-500/25 px-1.5 py-0.5 rounded shrink-0">
                              {typeLabel}
                            </span>
                            <span className={`inline-flex items-center text-[9px] uppercase font-bold px-1.5 py-0.5 rounded border shrink-0 ${
                              material.status === 'pending'
                                ? 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/25'
                                : material.status === 'approved'
                                  ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25'
                                  : 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/25'
                            }`}>
                              {material.status}
                            </span>
                            <span className={`font-semibold truncate min-w-0 flex-1 ${isDark ? 'text-slate-100' : 'text-slate-900'}`} title={material.title}>
                              {material.title}
                            </span>
                          </div>

                          <div className="flex items-center justify-between sm:justify-end gap-2 sm:gap-3 pl-9 sm:pl-0 shrink-0 max-w-full">
                            <span className="text-[10px] font-medium text-purple-600 dark:text-purple-400 bg-purple-500/10 border border-purple-500/20 px-1.5 py-0.5 rounded truncate max-w-[140px]" title={`${material.subject} • ${material.semester}`}>
                              {material.semester}
                            </span>
                            <span className="text-[11px] text-muted-foreground truncate max-w-[180px] hidden md:inline" title={`Uploaded by ${uploader.display}`}>
                              {uploader.display}
                            </span>
                            <span className="text-[10px] text-muted-foreground font-mono hidden xl:inline shrink-0">
                              {material.uploaded_at ? new Date(material.uploaded_at).toLocaleDateString('en-IN') : '—'}
                            </span>
                            <ChevronDown className={`h-4 w-4 text-muted-foreground shrink-0 transition-transform duration-200 ${isExpanded ? 'rotate-180 text-sky-500' : ''}`} />
                          </div>
                        </div>

                        {/* Expanded Card Details & Actions */}
                        {isExpanded && (
                          <div className={`px-4 pb-4 pt-2 border-t text-xs space-y-3 ${
                            isDark ? 'bg-slate-950/60 border-slate-800/70' : 'bg-slate-50/70 border-slate-200/80'
                          }`}>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-[11px]">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <BookOpen className="h-3.5 w-3.5 text-sky-500 shrink-0" />
                                <span className="font-semibold shrink-0">Subject:</span>
                                <span className="truncate">{material.subject}</span>
                              </div>
                              <div className="flex items-center gap-1.5 min-w-0">
                                <User className="h-3.5 w-3.5 text-sky-500 shrink-0" />
                                <span className="font-semibold shrink-0">Uploaded by:</span>
                                <span className="truncate" title={uploader.display}>{uploader.display}</span>
                              </div>
                              <div className="flex items-center gap-1.5 min-w-0">
                                <Calendar className="h-3.5 w-3.5 text-sky-500 shrink-0" />
                                <span className="font-semibold shrink-0">Uploaded:</span>
                                <span>{material.uploaded_at ? new Date(material.uploaded_at).toLocaleString('en-IN') : 'Unknown Date'}</span>
                              </div>
                              <div className="flex items-center gap-1.5 min-w-0">
                                <FileText className="h-3.5 w-3.5 text-sky-500 shrink-0" />
                                <span className="font-semibold shrink-0">File:</span>
                                <span className="truncate">{material.file_name || '—'}</span>
                              </div>
                            </div>

                            {material.description && (
                              <p className={`text-xs leading-relaxed p-2.5 rounded-md border ${
                                isDark ? 'bg-slate-900 border-slate-800 text-slate-300' : 'bg-white border-slate-200 text-slate-700'
                              }`}>
                                {material.description}
                              </p>
                            )}

                            <div className="flex flex-wrap items-center gap-2 pt-1">
                              {!isPurgedFileUrl(material.file_url) && (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="text-[11px] font-semibold h-8 px-3 gap-1"
                                  onClick={(e) => { e.stopPropagation(); window.open(material.file_url, '_blank'); }}
                                >
                                  <Eye className="h-3.5 w-3.5" /> Preview
                                </Button>
                              )}
                              <Button
                                variant="outline"
                                size="sm"
                                className="text-[11px] font-semibold h-8 px-3 gap-1 text-blue-600 dark:text-blue-400 border-blue-500/30"
                                onClick={(e) => { e.stopPropagation(); handleOpenEditMaterial(material); }}
                              >
                                <Pencil className="h-3.5 w-3.5" /> Edit
                              </Button>
                              {!isPurgedFileUrl(material.file_url) && (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="text-[11px] font-semibold h-8 px-3 gap-1"
                                  onClick={(e) => { e.stopPropagation(); handleDownload(material.file_url); }}
                                >
                                  <Download className="h-3.5 w-3.5" /> Save
                                </Button>
                              )}

                              {material.status === 'pending' && (
                                <>
                                  <Button
                                    size="sm"
                                    className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] h-8 px-3 gap-1"
                                    onClick={(e) => { e.stopPropagation(); handleApproval(material.id, 'approved'); }}
                                  >
                                    <CheckCircle className="h-3.5 w-3.5" /> Approve
                                  </Button>
                                  <Button
                                    variant="destructive"
                                    size="sm"
                                    className="font-bold text-[11px] h-8 px-3 gap-1"
                                    onClick={(e) => { e.stopPropagation(); handleApproval(material.id, 'rejected'); }}
                                  >
                                    <XCircle className="h-3.5 w-3.5" /> Reject
                                  </Button>
                                </>
                              )}

                              {material.status === 'rejected' && !isPurgedFileUrl(material.file_url) && (
                                <Button
                                  size="sm"
                                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] h-8 px-3 gap-1"
                                  onClick={(e) => { e.stopPropagation(); handleApproval(material.id, 'approved'); }}
                                >
                                  <RotateCcw className="h-3.5 w-3.5" /> Restore
                                </Button>
                              )}

                              {material.status === 'rejected' && isPurgedFileUrl(material.file_url) && (
                                <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-md bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/25">
                                  File deleted from storage
                                </span>
                              )}

                              <Button
                                variant="ghost"
                                size="sm"
                                className="text-[11px] font-bold h-8 px-3 gap-1 text-red-500 hover:text-red-700 hover:bg-red-500/10 border border-red-500/20 ml-auto"
                                onClick={(e) => { e.stopPropagation(); handleDeleteMaterial(material.id); }}
                              >
                                <Trash2 className="h-3.5 w-3.5" /> Delete
                              </Button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {totalMaterialsPages > 1 && (
                  <div className={`flex flex-col sm:flex-row items-center justify-between px-4 py-3 border-t gap-2 text-xs ${
                    isDark ? 'bg-slate-950/40 border-slate-800' : 'bg-slate-50 border-slate-200'
                  }`}>
                    <span className="text-muted-foreground">
                      Showing {(allMaterialsPage - 1) * ALL_MATERIALS_PER_PAGE + 1}–{Math.min(allMaterialsPage * ALL_MATERIALS_PER_PAGE, filteredMaterials.length)} of {filteredMaterials.length} (Page {allMaterialsPage} of {totalMaterialsPages})
                    </span>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={allMaterialsPage <= 1}
                        onClick={() => setAllMaterialsPage((p) => Math.max(1, p - 1))}
                        className="h-7 text-xs"
                      >
                        Previous
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={allMaterialsPage >= totalMaterialsPages}
                        onClick={() => setAllMaterialsPage((p) => Math.min(totalMaterialsPages, p + 1))}
                        className="h-7 text-xs"
                      >
                        Next
                      </Button>
                    </div>
                  </div>
                )}
              </Card>
            )}
          </TabsContent>

          <TabsContent value="emails" className="space-y-6">
            <MassEmailDashboard />
          </TabsContent>

          <TabsContent value="account_approvals" className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-4 border-b">
              <div>
                <h3 className="text-xl font-bold flex items-center gap-2">
                  <Clock className="h-5 w-5 text-amber-500" />
                  <span>Pending Account Approvals</span>
                  <Badge className="bg-amber-500/10 text-amber-500 border border-amber-500/20 text-xs font-bold">
                    {pendingApprovals.length} Pending
                  </Badge>
                </h3>
                <p className="text-xs text-muted-foreground mt-1">
                  Review and approve student registrations from external or custom email domains.
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={fetchPendingApprovals}
                className="text-xs font-semibold gap-1.5"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Refresh
              </Button>
            </div>

            {pendingApprovals.length === 0 ? (
              <Card className={`border text-center py-16 ${
                isDark ? 'border-slate-800 bg-slate-900/40 text-slate-100' : 'border-slate-200 bg-white/70 text-slate-900 shadow-sm'
              }`}>
                <CardContent>
                  <CheckCircle className="h-16 w-16 text-emerald-500 mx-auto mb-4 animate-bounce" />
                  <h3 className="text-xl font-bold mb-2">All Caught Up!</h3>
                  <p className={`${isDark ? 'text-slate-400' : 'text-slate-650'} text-sm`}>
                    There are currently no student accounts waiting for manual approval.
                  </p>
                </CardContent>
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {pendingApprovals.map((account) => {
                  const fullName = `${account.first_name || ''} ${account.last_name || ''}`.trim() || 'Unspecified Name';
                  const domain = account.email?.split('@')[1] || '';
                  const isProcessing = isProcessingApproval === account.user_id;

                  return (
                    <Card
                      key={account.user_id}
                      className={`border p-5 rounded-xl shadow-sm transition-all ${
                        isDark ? 'bg-slate-900/80 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-900'
                      }`}
                    >
                      <div className="flex justify-between items-start gap-2 mb-3">
                        <div>
                          <h4 className="font-bold text-base text-foreground">{fullName}</h4>
                          <p className="text-xs font-mono text-muted-foreground break-all">{account.email}</p>
                        </div>
                        <Badge className="bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/30 text-[10px] font-bold">
                          @{domain}
                        </Badge>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-xs py-2 border-y border-border/60 my-3">
                        <div>
                          <span className="text-muted-foreground block text-[10px] uppercase font-bold">College</span>
                          <span className="font-semibold text-foreground truncate block">{account.college || 'Not specified'}</span>
                        </div>
                        <div>
                          <span className="text-muted-foreground block text-[10px] uppercase font-bold">Branch</span>
                          <span className="font-semibold text-foreground truncate block">{account.branch || 'Not specified'}</span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-3 pt-1">
                        <span className="text-[11px] text-muted-foreground">
                          {account.created_at ? new Date(account.created_at).toLocaleDateString('en-IN') : 'Recent'}
                        </span>
                        <div className="flex items-center gap-2">
                          <Button
                            size="sm"
                            disabled={isProcessing}
                            onClick={() => handleApproveAccount(account.user_id, account.email)}
                            className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs h-8 px-3 gap-1 shadow-sm"
                          >
                            <CheckCircle className="h-3.5 w-3.5" /> Approve
                          </Button>
                          <Button
                            variant="destructive"
                            size="sm"
                            disabled={isProcessing}
                            onClick={() => handleRejectAccount(account.user_id, account.email)}
                            className="font-bold text-xs h-8 px-3 gap-1 shadow-sm"
                          >
                            <XCircle className="h-3.5 w-3.5" /> Reject
                          </Button>
                        </div>
                      </div>
                    </Card>
                  );
                })}
              </div>
            )}
          </TabsContent>

          {/* ========================================================
              REPORTED ISSUES TAB
             ======================================================== */}
          <TabsContent value="reported_issues" className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border">
              <div>
                <h3 className="text-xl font-bold text-foreground flex items-center gap-2">
                  <AlertTriangle className="h-5 w-5 text-rose-500" />
                  Reported Issues & Student Support Tickets
                </h3>
                <p className="text-sm text-muted-foreground mt-0.5">
                  Review student-reported bugs, notes issues, broken links, or feature feedback. Mark as fixed to update the student's status.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={loadReportedIssues}
                  disabled={isLoadingIssues}
                  className="gap-1.5 text-xs font-semibold"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${isLoadingIssues ? 'animate-spin' : ''}`} />
                  Refresh
                </Button>
              </div>
            </div>

            {/* Filter Pills */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => setIssueFilter('all')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  issueFilter === 'all'
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-sm'
                    : 'bg-muted/70 text-muted-foreground hover:bg-muted hover:text-foreground'
                }`}
              >
                All Tickets ({reportedIssues.length})
              </button>
              <button
                onClick={() => setIssueFilter('pending')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                  issueFilter === 'pending'
                    ? 'bg-amber-500 text-white shadow-sm'
                    : 'bg-amber-500/10 text-amber-700 dark:text-amber-400 hover:bg-amber-500/20'
                }`}
              >
                Pending Review ({reportedIssues.filter(i => i.status === 'pending').length})
              </button>
              <button
                onClick={() => setIssueFilter('fixed')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                  issueFilter === 'fixed'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/20'
                }`}
              >
                Resolved / Fixed 🎉 ({reportedIssues.filter(i => i.status === 'fixed').length})
              </button>
            </div>

            {/* List */}
            {isLoadingIssues ? (
              <div className="py-16 text-center text-muted-foreground flex flex-col items-center justify-center gap-3">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
                <p className="text-sm">Fetching student support tickets from database...</p>
              </div>
            ) : filteredReportedIssues.length === 0 ? (
              <div className="py-16 text-center border-2 border-dashed border-border/80 rounded-2xl bg-muted/20">
                <CheckCircle className="h-10 w-10 text-emerald-500 mx-auto mb-2 opacity-80" />
                <h4 className="font-bold text-foreground">No Tickets Found</h4>
                <p className="text-xs text-muted-foreground max-w-sm mx-auto mt-1">
                  {issueFilter === 'pending'
                    ? 'All reported issues have been addressed and marked as fixed! Great job.'
                    : 'There are no student issue reports in this category yet.'}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4">
                {filteredReportedIssues.map((issue) => {
                  const isFixed = issue.status === 'fixed';
                  return (
                    <Card
                      key={issue.id}
                      className={`border transition-all p-5 rounded-2xl ${
                        isFixed
                          ? 'border-emerald-500/30 bg-emerald-500/[0.02] dark:bg-emerald-950/10'
                          : 'border-amber-500/40 bg-amber-500/[0.03] dark:bg-amber-950/15 shadow-xs'
                      }`}
                    >
                      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                        <div className="space-y-2 flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                isFixed
                                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30'
                                  : 'bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30 animate-pulse'
                              }`}
                            >
                              {isFixed ? 'RESOLVED / FIXED 🎉' : 'PENDING REVIEW'}
                            </Badge>
                            <Badge variant="outline" className="text-[10px] font-semibold">
                              {issue.category}
                            </Badge>
                            <span className="text-[11px] text-muted-foreground">
                              {issue.createdAt ? new Date(issue.createdAt).toLocaleString('en-IN', {
                                dateStyle: 'medium',
                                timeStyle: 'short'
                              }) : ''}
                            </span>
                          </div>

                          <h4 className="text-base font-bold text-foreground break-words">
                            {issue.subject}
                          </h4>

                          <p className="text-sm text-foreground/80 whitespace-pre-wrap leading-relaxed bg-background/60 p-3 rounded-xl border border-border/60">
                            {issue.description}
                          </p>

                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground pt-1">
                            <span>
                              <strong>Reported by:</strong> {issue.userEmail || 'Anonymous Student'}
                            </span>
                            {issue.userName && (
                              <span>
                                <strong>Name:</strong> {issue.userName}
                              </span>
                            )}
                            {issue.college && (
                              <span>
                                <strong>College:</strong> {issue.college}
                              </span>
                            )}
                            {issue.branch && (
                              <span>
                                <strong>Branch:</strong> {issue.branch}
                              </span>
                            )}
                            {issue.year && (
                              <span>
                                <strong>Year:</strong> {issue.year}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Actions */}
                        <div className="flex sm:flex-col items-center gap-2 shrink-0">
                          {!isFixed ? (
                            <Button
                              size="sm"
                              onClick={async () => {
                                setFixingIssueId(issue.id);
                                const res = await markIssueAsFixed(issue.id, issue);
                                setFixingIssueId(null);
                                if (res.success) {
                                  toast({
                                    title: 'Issue Marked as Fixed 🎉',
                                    description: `Ticket #${issue.id.slice(0, 8)} marked resolved. Student status updated!`,
                                  });
                                  loadReportedIssues();
                                } else {
                                  toast({
                                    title: 'Failed to update issue',
                                    description: 'Check connection and try again.',
                                    variant: 'destructive',
                                  });
                                }
                              }}
                              disabled={fixingIssueId === issue.id}
                              className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs h-9 px-3 gap-1.5 shadow-sm"
                            >
                              {fixingIssueId === issue.id ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <CheckCircle className="h-3.5 w-3.5" />
                              )}
                              Mark as Fixed
                            </Button>
                          ) : (
                            <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1 py-1">
                              <CheckCircle className="h-3.5 w-3.5" /> Resolved
                            </span>
                          )}

                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={async () => {
                              if (!window.confirm('Delete this reported issue ticket permanently?')) return;
                              const res = await deleteReportedIssue(issue.id);
                              if (res.success) {
                                toast({
                                  title: 'Ticket deleted',
                                  description: 'Issue removed from database.',
                                });
                                loadReportedIssues();
                              }
                            }}
                            className="text-xs text-muted-foreground hover:text-rose-600 h-8 px-2.5"
                          >
                            <Trash2 className="h-3.5 w-3.5 mr-1" /> Delete
                          </Button>
                        </div>
                      </div>
                    </Card>
                  );
                })}
              </div>
            )}
          </TabsContent>

          {/* ========================================================
              CONTACT REQUESTS TAB
             ======================================================== */}
          <TabsContent value="contact_requests" className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border">
              <div>
                <h3 className="text-lg sm:text-xl font-bold text-foreground flex items-center gap-2">
                  <PhoneCall className="h-5 w-5 text-emerald-600" />
                  Student Contact &amp; Callback Requests
                </h3>
                <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
                  Review support requests from students and connect directly via WhatsApp or Email when genuine.
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={loadContactRequests}
                disabled={isLoadingContacts}
                className="gap-1.5 text-xs font-semibold rounded-md self-start sm:self-auto"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isLoadingContacts ? 'animate-spin' : ''}`} />
                Refresh
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {(['all', 'pending', 'resolved'] as const).map((filter) => {
                const count = filter === 'all'
                  ? contactRequests.length
                  : contactRequests.filter((r) => r.status === filter).length;
                return (
                  <button
                    key={filter}
                    onClick={() => setContactFilter(filter)}
                    className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all capitalize cursor-pointer ${
                      contactFilter === filter
                        ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-xs'
                        : 'bg-muted/70 text-muted-foreground hover:bg-muted hover:text-foreground'
                    }`}
                  >
                    {filter} ({count})
                  </button>
                );
              })}
            </div>

            {isLoadingContacts ? (
              <div className="py-14 text-center text-muted-foreground flex flex-col items-center justify-center gap-3">
                <Loader2 className="h-7 w-7 animate-spin text-primary" />
                <p className="text-xs sm:text-sm">Fetching contact requests...</p>
              </div>
            ) : filteredContactRequests.length === 0 ? (
              <div className="py-14 text-center border-2 border-dashed border-border rounded-lg bg-muted/20">
                <CheckCircle className="h-10 w-10 text-emerald-500 mx-auto mb-2 opacity-80" />
                <h4 className="font-bold text-foreground">No Contact Requests</h4>
                <p className="text-xs text-muted-foreground mt-1">No matching support callback requests found.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3.5">
                {filteredContactRequests.map((req) => {
                  const isResolved = req.status === 'resolved';
                  const rawDigits = (req.whatsapp || '').replace(/\D/g, '');
                  const waDigits = rawDigits.length === 10 ? `91${rawDigits}` : rawDigits;
                  const waUrl = waDigits
                    ? `https://wa.me/${waDigits}?text=${encodeURIComponent(
                        `Hii ${req.name}, I received your request, what issue you facing or how can I help you?`
                      )}`
                    : null;

                  return (
                    <Card
                      key={req.id}
                      className={`border rounded-lg p-4 sm:p-5 transition-all ${
                        isResolved
                          ? 'border-emerald-500/30 bg-emerald-500/[0.03]'
                          : 'border-amber-500/40 bg-amber-500/[0.03]'
                      }`}
                    >
                      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                        <div className="space-y-2 flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded border ${
                              isResolved
                                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                                : 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30'
                            }`}>
                              {isResolved ? 'Contacted / Resolved' : 'Pending'}
                            </span>
                            {req.branch && (
                              <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-muted text-foreground border border-border">
                                {req.branch}
                              </span>
                            )}
                            {req.college && (
                              <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-sky-500/10 text-sky-700 dark:text-sky-300 border border-sky-500/20">
                                {req.college}
                              </span>
                            )}
                            <span className="text-[11px] text-muted-foreground">
                              {req.createdAt ? new Date(req.createdAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : ''}
                            </span>
                          </div>

                          <h4 className="text-base font-bold text-foreground">{req.name}</h4>

                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                            <span><strong>Email:</strong> {req.email}</span>
                            <span><strong>WhatsApp:</strong> {req.whatsapp}</span>
                          </div>

                          <p className="text-xs sm:text-sm text-foreground/85 bg-background/70 p-3 rounded-md border border-border/70 whitespace-pre-wrap leading-relaxed">
                            {req.reason}
                          </p>
                        </div>

                        <div className="flex flex-wrap sm:flex-nowrap md:flex-col items-stretch gap-2 shrink-0">
                          {waUrl && (
                            <Button
                              size="sm"
                              onClick={() => window.open(waUrl, '_blank', 'noopener,noreferrer')}
                              className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs h-8 px-3 rounded-md gap-1.5"
                            >
                              <MessageSquare className="h-3.5 w-3.5" />
                              WhatsApp
                            </Button>
                          )}
                          {req.email && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => window.open(`mailto:${req.email}?subject=${encodeURIComponent('Regarding your College Study support request')}`, '_blank')}
                              className="text-xs font-semibold h-8 px-3 rounded-md gap-1.5"
                            >
                              <Mail className="h-3.5 w-3.5" />
                              Email
                            </Button>
                          )}
                          {!isResolved && (
                            <Button
                              size="sm"
                              variant="secondary"
                              disabled={resolvingContactId === req.id}
                              onClick={async () => {
                                setResolvingContactId(req.id);
                                await markContactRequestResolved(req.id, req);
                                setResolvingContactId(null);
                                toast({ title: 'Marked Resolved', description: `Marked ${req.name}'s request as resolved.` });
                                loadContactRequests();
                              }}
                              className="text-xs font-bold h-8 px-3 rounded-md gap-1.5"
                            >
                              <CheckCircle className="h-3.5 w-3.5" />
                              Mark Resolved
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={async () => {
                              if (!window.confirm(`Delete contact request from ${req.name}?`)) return;
                              await deleteContactRequest(req.id);
                              toast({ title: 'Request deleted' });
                              loadContactRequests();
                            }}
                            className="text-xs text-muted-foreground hover:text-rose-600 h-8 px-2.5 rounded-md"
                          >
                            <Trash2 className="h-3.5 w-3.5 mr-1" /> Delete
                          </Button>
                        </div>
                      </div>
                    </Card>
                  );
                })}
              </div>
            )}
          </TabsContent>

          {/* ========================================================
              ADMIN APPLICATIONS TAB
             ======================================================== */}
          <TabsContent value="admin_applications" className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border">
              <div>
                <h3 className="text-xl font-bold text-foreground flex items-center gap-2">
                  <ShieldCheck className="h-5 w-5 text-sky-500" />
                  Student Admin Applications & Recruitment
                </h3>
                <p className="text-sm text-muted-foreground mt-0.5">
                  Review applications submitted by students via the /notes page. Approve to promote directly to the Admin team, connect via WhatsApp, or decline.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={fetchAdminApplications}
                  disabled={loadingApplications}
                  className="gap-1.5 text-xs font-semibold"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loadingApplications ? 'animate-spin' : ''}`} />
                  Refresh
                </Button>
              </div>
            </div>

            {/* Search & Filter Pills */}
            <div className="flex flex-col md:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search by candidate name, email, branch, college, phone..."
                  value={applicationSearch}
                  onChange={(e) => setApplicationSearch(e.target.value)}
                  className="pl-9 h-9 text-xs"
                />
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {(['all', 'pending', 'approved', 'rejected'] as const).map(f => {
                  const count = f === 'all'
                    ? adminApplications.length
                    : adminApplications.filter(a => a.status === f).length;
                  return (
                    <button
                      key={f}
                      onClick={() => setApplicationFilter(f)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all uppercase tracking-wider ${
                        applicationFilter === f
                          ? f === 'pending'
                            ? 'bg-amber-500 text-white shadow-xs'
                            : f === 'approved'
                              ? 'bg-emerald-600 text-white shadow-xs'
                              : f === 'rejected'
                                ? 'bg-slate-700 text-white shadow-xs'
                                : 'bg-primary text-primary-foreground shadow-xs'
                          : 'bg-muted/70 text-muted-foreground hover:bg-muted hover:text-foreground'
                      }`}
                    >
                      {f === 'all' ? 'All' : f} ({count})
                    </button>
                  );
                })}
              </div>
            </div>

            {/* List */}
            {loadingApplications ? (
              <div className="py-16 text-center text-muted-foreground flex flex-col items-center justify-center gap-3">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
                <p className="text-sm">Fetching admin applications...</p>
              </div>
            ) : filteredAdminApplications.length === 0 ? (
              <div className="py-16 text-center border-2 border-dashed border-border/80 rounded-2xl bg-muted/20">
                <ShieldCheck className="h-10 w-10 text-muted-foreground mx-auto mb-2 opacity-60" />
                <h4 className="font-bold text-foreground">No Applications Found</h4>
                <p className="text-xs text-muted-foreground max-w-sm mx-auto mt-1">
                  {applicationFilter === 'pending'
                    ? 'All pending admin applications have been processed. Great job!'
                    : 'No student admin applications recorded in this filter.'}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4">
                {filteredAdminApplications.map((app) => {
                  const fullName = `${app.first_name} ${app.last_name}`.trim();
                  const isPending = app.status === 'pending';
                  const isApproved = app.status === 'approved';
                  const isRejected = app.status === 'rejected';
                  const isProcessing = processingAppId === app.id;
                  const cleanPhone = (app.phone || '').replace(/\D/g, '');
                  const waDigits = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;
                  const waUrl = waDigits
                    ? `https://wa.me/${waDigits}?text=${encodeURIComponent(
                        `Hii ${app.first_name || fullName}, We received your Application request for Website Admin. Are you really want to contribute your notes or available notes for helping others?`
                      )}`
                    : null;

                  return (
                    <Card
                      key={app.id}
                      className={`border p-4 sm:p-5 rounded-2xl transition-all ${
                        isPending
                          ? 'border-amber-500/40 bg-amber-500/[0.02] dark:bg-amber-950/10 shadow-xs'
                          : isApproved
                            ? 'border-emerald-500/30 bg-emerald-500/[0.02] dark:bg-emerald-950/10'
                            : 'border-border/60 bg-muted/20 opacity-80'
                      }`}
                    >
                      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                        <div className="space-y-3 flex-1 min-w-0">
                          {/* Top Badges & Date */}
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                isPending
                                  ? 'bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30 animate-pulse'
                                  : isApproved
                                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30'
                                    : 'bg-slate-500/15 text-slate-700 dark:text-slate-400 border-slate-500/30'
                              }`}
                            >
                              {isPending ? '⏳ PENDING REVIEW' : isApproved ? '✅ APPROVED ADMIN' : '❌ REJECTED'}
                            </Badge>
                            <Badge variant="outline" className="text-[10px] font-bold text-sky-600 dark:text-sky-400 border-sky-400/40">
                              🏫 {app.college || 'COLLEGE'}
                            </Badge>
                            <Badge variant="secondary" className="text-[10px] font-semibold">
                              {normalizeBranchShortCode(app.branch) || 'Branch'} • Batch '{app.batch_year || '28'}
                            </Badge>
                            <span className="text-[11px] text-muted-foreground ml-auto">
                              {app.created_at ? new Date(app.created_at).toLocaleString('en-IN', {
                                dateStyle: 'medium',
                                timeStyle: 'short'
                              }) : 'Recent'}
                            </span>
                          </div>

                          {/* Candidate Identity */}
                          <div>
                            <h4 className="text-base font-bold text-foreground">
                              {fullName}
                            </h4>
                            <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground mt-1">
                              {app.email && (
                                <a
                                  href={`mailto:${app.email}`}
                                  className="hover:text-primary hover:underline flex items-center gap-1 font-mono"
                                >
                                  ✉️ {app.email}
                                </a>
                              )}
                              {app.phone && (
                                <span className="flex items-center gap-1 font-mono">
                                  📞 +91 {app.phone}
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Notes / Syllabus Available */}
                          {app.reason && (
                            <div className="p-3 rounded-xl bg-card border border-border/70 text-xs">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block mb-1">
                                📚 Notes / Contribution Details:
                              </span>
                              <p className="text-foreground leading-relaxed whitespace-pre-wrap">
                                {app.reason}
                              </p>
                            </div>
                          )}
                        </div>

                        {/* Action buttons */}
                        <div className="flex sm:flex-col items-stretch gap-2 shrink-0 md:min-w-[170px]">
                          {waUrl && (
                            <a
                              href={waUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-bold rounded-lg border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-600 hover:text-white transition-colors"
                            >
                              <MessageSquare className="h-3.5 w-3.5" />
                              WhatsApp Chat
                            </a>
                          )}

                          {!isApproved && (
                            <Button
                              size="sm"
                              onClick={() => handleApproveApplication(app)}
                              disabled={isProcessing}
                              className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs h-9 px-3 gap-1.5 shadow-sm"
                            >
                              {isProcessing ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Crown className="h-3.5 w-3.5" />
                              )}
                              Promote to Admin
                            </Button>
                          )}

                          {!isRejected && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleRejectApplication(app)}
                              disabled={isProcessing}
                              className="text-xs text-muted-foreground hover:text-rose-600 border-border hover:border-rose-300 dark:hover:border-rose-800 h-9 px-3 gap-1"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              {isApproved ? 'Remove Admin & Reject' : 'Reject'}
                            </Button>
                          )}

                          {isRejected && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleDeleteApplication(app)}
                              disabled={isProcessing}
                              className="text-xs text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 border-rose-200 dark:border-rose-900/60 hover:border-rose-400 h-9 px-3 gap-1.5 font-medium"
                            >
                              {isProcessing ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Trash2 className="h-3.5 w-3.5" />
                              )}
                              Delete Application
                            </Button>
                          )}
                        </div>
                      </div>
                    </Card>
                  );
                })}
              </div>
            )}
          </TabsContent>
        </Tabs>
      )}
    </DialogContent>
  </Dialog>

  {/* Other Colleges Students Modal */}
  <OtherCollegesModal
    open={showOtherCollegeModal}
    onClose={() => setShowOtherCollegeModal(false)}
    students={otherCollegeUsers}
  />

  {/* Add Scholarship Modal */}
  <Dialog open={showAddScholarshipModal} onOpenChange={setShowAddScholarshipModal}>
    <DialogContent className="max-w-4xl w-[95vw] max-h-[90vh] overflow-y-auto bg-card text-foreground border border-border p-6 rounded-2xl">
      <DialogTitle className="sr-only">Add New Scholarship</DialogTitle>
      <DialogDescription className="sr-only">Form to submit or publish a new scholarship</DialogDescription>
      <SubmitScholarshipForm 
        onSuccess={() => {
          fetchScholarships();
          setShowAddScholarshipModal(false);
        }} 
        onClose={() => setShowAddScholarshipModal(false)}
      />
    </DialogContent>
  </Dialog>

  {/* Edit Study Material / Contribution Modal */}
  <Dialog open={editingMaterial !== null} onOpenChange={(open) => { if (!open) setEditingMaterial(null); }}>
    <DialogContent className="max-w-lg w-[95vw] bg-card text-foreground border border-border p-6 rounded-2xl shadow-2xl">
      <DialogTitle className="text-lg font-bold flex items-center gap-2 border-b border-border pb-3">
        <Pencil className="h-5 w-5 text-primary" /> Edit Study Material / Contribution
      </DialogTitle>
      <DialogDescription className="text-xs text-muted-foreground pt-1">
        Update the title, subject, semester, or description for this submission.
      </DialogDescription>
      {editingMaterial && (
        <div className="space-y-4 py-2">
          <div>
            <Label className="text-xs font-semibold">Title *</Label>
            <Input
              value={editMatTitle}
              onChange={e => setEditMatTitle(e.target.value)}
              placeholder="Material Title"
              className="mt-1 text-sm"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label className="text-xs font-semibold">Subject</Label>
              <Input
                value={editMatSubject}
                onChange={e => setEditMatSubject(e.target.value)}
                placeholder="Subject Name"
                className="mt-1 text-sm"
              />
            </div>
            <div>
              <Label className="text-xs font-semibold">Semester / Tag</Label>
              <Input
                value={editMatSemester}
                onChange={e => setEditMatSemester(e.target.value)}
                placeholder="e.g. 5th Semester"
                className="mt-1 text-sm"
              />
            </div>
          </div>
          <div>
            <Label className="text-xs font-semibold">Material Type</Label>
            <Select value={['notes', 'pyqs', 'assignments', 'book', 'practical_file', 'syllabus', 'instructions'].includes(editMatType) ? editMatType : (editMatType || 'notes')} onValueChange={setEditMatType}>
              <SelectTrigger className="mt-1 text-xs">
                <SelectValue placeholder="Type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="notes">Notes</SelectItem>
                <SelectItem value="pyqs">PYQs</SelectItem>
                <SelectItem value="assignments">Assignments</SelectItem>
                <SelectItem value="book">Book</SelectItem>
                <SelectItem value="practical_file">Practical File</SelectItem>
                <SelectItem value="syllabus">Syllabus</SelectItem>
                <SelectItem value="instructions">Instructions</SelectItem>
                {!['notes', 'pyqs', 'assignments', 'book', 'practical_file', 'syllabus', 'instructions'].includes(editMatType) && editMatType && (
                  <SelectItem value={editMatType}>{editMatType}</SelectItem>
                )}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-xs font-semibold">Description (optional)</Label>
            <Textarea
              value={editMatDesc}
              onChange={e => setEditMatDesc(e.target.value)}
              placeholder="Description..."
              rows={3}
              className="mt-1 text-xs resize-none"
            />
          </div>
          <div className="flex gap-2 justify-end pt-2 border-t border-border">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setEditingMaterial(null)}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={handleSaveMaterial}
              disabled={savingMaterial || !editMatTitle.trim()}
              className="bg-primary text-primary-foreground font-bold"
            >
              {savingMaterial ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : null}
              Save Changes
            </Button>
          </div>
        </div>
      )}
    </DialogContent>
  </Dialog>

        {/* Cloudflare R2 Sync Modal */}
        <CloudflareSyncModal
          open={showR2SyncModal}
          onOpenChange={setShowR2SyncModal}
          onSyncCompleted={() => {
            fetchAllMaterials();
            getPendingR2SyncNotes().then(notes => setPendingR2Count(notes.length));
          }}
        />

      </div>
    </div>
  );
};

interface OtherCollegeStudent {
  full_name?: string;
  first_name?: string;
  last_name?: string;
  email: string;
  college?: string;
  branch?: string;
  created_at?: string;
}

function OtherCollegesModal({
  open,
  onClose,
  students,
}: {
  open: boolean;
  onClose: () => void;
  students: OtherCollegeStudent[];
}) {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const itemsPerPage = 10;

  useEffect(() => {
    setPage(1);
  }, [search, open]);

  const filtered = useMemo(() => {
    if (!search.trim()) return students;
    const q = search.toLowerCase();
    return students.filter(s => {
      const name = (s.full_name || `${s.first_name || ''} ${s.last_name || ''}`).toLowerCase();
      const email = (s.email || '').toLowerCase();
      const college = (s.college || s.branch || '').toLowerCase();
      return name.includes(q) || email.includes(q) || college.includes(q);
    });
  }, [students, search]);

  const totalPages = Math.ceil(filtered.length / itemsPerPage) || 1;
  const paginated = useMemo(() => {
    const start = (page - 1) * itemsPerPage;
    return filtered.slice(start, start + itemsPerPage);
  }, [filtered, page]);

  return (
    <Dialog open={open} onOpenChange={o => !o && onClose()}>
      <DialogContent className="max-w-3xl w-[92vw] max-h-[85vh] overflow-hidden flex flex-col bg-card text-foreground border border-border p-6 rounded-2xl shadow-2xl">
        <DialogTitle className="text-lg font-bold flex items-center justify-between gap-2 border-b pb-3">
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-amber-500 inline-block" />
            <span>Other College Students</span>
            <Badge variant="outline" className="ml-2 border-amber-400 text-amber-600 bg-amber-50 dark:bg-amber-900/20 font-bold">
              {students.length} Total
            </Badge>
          </div>
        </DialogTitle>
        <DialogDescription className="text-xs text-muted-foreground pt-1">
          Complete list of registered students enrolled from non-HBTU colleges and universities.
        </DialogDescription>

        {/* Search Bar */}
        <div className="relative my-3">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by student name, email, or college..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-9 bg-background text-foreground border-border text-xs sm:text-sm"
          />
          {search && (
            <button onClick={() => setSearch('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Students List */}
        <div className="flex-1 overflow-y-auto pr-1 space-y-2.5 my-2">
          {filtered.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground text-sm">
              No students found matching "{search}".
            </div>
          ) : (
            paginated.map((student, idx) => {
              const fullName = student.full_name || `${student.first_name || ''} ${student.last_name || ''}`.trim() || 'Student';
              const collegeName = student.college || (student.branch === 'Other Colleges' ? 'Other College' : student.branch) || 'Not specified';
              const globalIndex = (page - 1) * itemsPerPage + idx + 1;
              return (
                <div
                  key={student.email + idx}
                  className="p-3.5 rounded-xl border border-border bg-muted/20 hover:bg-muted/40 transition-colors flex items-center justify-between gap-4 flex-wrap"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="w-8 h-8 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 font-bold text-xs flex items-center justify-center shrink-0 border border-amber-500/20">
                      {globalIndex}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-sm text-foreground truncate">{fullName}</span>
                        <Badge variant="outline" className="text-[10px] border-border text-muted-foreground bg-background">
                          {collegeName}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground truncate">{student.email}</p>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t pt-3 mt-2 text-xs">
            <span className="text-muted-foreground">
              Page <strong className="text-foreground">{page}</strong> of {totalPages} ({filtered.length} students)
            </span>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page === 1}
                className="h-8 text-xs font-semibold"
              >
                ← Prev
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
                className="h-8 text-xs font-semibold"
              >
                Next →
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

export default OwnerDashboard;
// Reviewed: academic catalog & interface consistency check (v2.0.215)
