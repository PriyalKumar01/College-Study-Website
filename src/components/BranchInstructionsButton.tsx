import { useState } from 'react';
import { Sparkles, Plus, Trash2, BookOpen, Loader2, ListChecks, X } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { clearCachePrefix } from '@/lib/cacheUtils';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import {
  InstructionsEditorFields,
  InstructionPoint,
  serializeInstructionsPayload,
  parseInstructionsPayload,
} from '@/components/admin/InstructionsEditorFields';

interface BranchInstructionsButtonProps {
  branchLabel: string;
  dbSemester: string;
  category?: string;
  year?: string;
  uploadedInstructions?: any[];
  staticInstructions?: React.ReactNode;
  onRefresh?: () => void;
  className?: string;
}

export const BranchInstructionsButton = ({
  branchLabel,
  dbSemester,
  category = 'btech',
  year,
  uploadedInstructions = [],
  staticInstructions,
  onRefresh,
  className = '',
}: BranchInstructionsButtonProps) => {
  const { user, isOwner, isAdmin } = useAuth();
  const { toast } = useToast();
  const canManage = isOwner || isAdmin;

  const [open, setOpen] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);
  const [title, setTitle] = useState(`${branchLabel} — Preparation & Subject Instructions`);
  const [intro, setIntro] = useState('');
  const [points, setPoints] = useState<InstructionPoint[]>([{ heading: '', text: '' }]);
  const [submitting, setSubmitting] = useState(false);

  const totalCount = uploadedInstructions.length;

  const handleSaveInstructions = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !canManage) return;

    const validPoints = points.filter(p => p.text.trim().length > 0 || p.heading.trim().length > 0);
    if (validPoints.length === 0) {
      toast({
        title: 'Add at least one point',
        description: 'Please write at least one instruction point.',
        variant: 'destructive',
      });
      return;
    }

    setSubmitting(true);
    try {
      const payload = serializeInstructionsPayload(intro, validPoints);
      const finalTitle = title.trim() || `${branchLabel} Instructions`;

      const { error } = await supabase.from('notes').insert({
        title: finalTitle,
        subject: 'Instructions',
        semester: dbSemester,
        material_type: 'instructions',
        year: year || null,
        description: payload,
        file_url: 'instruction://point-wise',
        file_name: 'instructions.json',
        uploaded_by: user.id,
        user_email: user.email || 'admin@studyhub.com',
        user_name: user.user_metadata?.first_name || user.email?.split('@')[0] || 'Admin',
        status: isOwner ? 'approved' : 'pending',
        approved: isOwner ? true : false,
        approved_at: isOwner ? new Date().toISOString() : null,
        approved_by: isOwner ? user.id : null,
      });

      if (error) throw error;

      clearCachePrefix('notes');
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('studyhub_notes_updated'));
      }

      toast({
        title: isOwner ? 'Instructions Published! 📋' : 'Instructions Submitted for Approval!',
        description: isOwner
          ? `Instructions are now live in ${branchLabel}.`
          : 'Your point-wise instructions have been submitted for owner approval.',
      });

      setIntro('');
      setPoints([{ heading: '', text: '' }]);
      setShowAddForm(false);
      onRefresh?.();
    } catch (err: any) {
      toast({
        title: 'Failed to save instructions',
        description: err?.message || 'Could not save instructions.',
        variant: 'destructive',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteInstruction = async (id: string) => {
    if (!isOwner) return;
    if (!window.confirm('Delete these instructions?')) return;
    try {
      const { error } = await supabase.from('notes').delete().eq('id', id);
      if (error) throw error;
      clearCachePrefix('notes');
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('studyhub_notes_updated'));
      }
      toast({ title: 'Deleted', description: 'Instructions removed successfully.' });
      onRefresh?.();
    } catch (err: any) {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider bg-emerald-600 hover:bg-emerald-500 text-white shadow-md shadow-emerald-950/30 border border-emerald-400/30 transition-all hover:scale-[1.01] active:scale-95 cursor-pointer shrink-0 ${className}`}
      >
        <Sparkles className="h-4 w-4 text-amber-300 shrink-0" />
        <span>Instructions &amp; Guidance</span>
        {totalCount > 0 && (
          <span className="bg-white/20 text-white text-[10px] font-extrabold px-1.5 py-0.5 rounded-full">
            {totalCount}
          </span>
        )}
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-3xl w-[95vw] max-h-[85vh] overflow-y-auto p-5 sm:p-8 bg-card text-foreground border border-border rounded-2xl shadow-2xl space-y-5">
          <DialogHeader className="border-b border-border pb-4">
            <div className="flex items-start justify-between gap-3 flex-wrap pr-6">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 border border-emerald-500/20 shadow-sm">
                  <Sparkles className="h-5 w-5 text-amber-500" />
                </div>
                <div>
                  <DialogTitle className="text-lg sm:text-2xl font-extrabold tracking-tight text-foreground">
                    Important Instructions &amp; Guidance
                  </DialogTitle>
                  <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                    Subject-wise preparation tips, exam strategy, and guidance for {branchLabel}.
                  </DialogDescription>
                </div>
              </div>

              {canManage && (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    setTitle(`${branchLabel} — Study Strategy & Subject Guide`);
                    setShowAddForm(v => !v);
                  }}
                  className={
                    showAddForm
                      ? 'bg-red-600 hover:bg-red-500 text-white text-xs font-bold gap-1.5'
                      : 'bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold gap-1.5'
                  }
                >
                  <Plus className="h-3.5 w-3.5" />
                  {showAddForm ? 'Close Editor' : 'Add Instructions'}
                </Button>
              )}
            </div>
          </DialogHeader>

          {/* Inline Admin / Owner Add Point-wise Instructions Form */}
          {canManage && showAddForm && (
            <form
              onSubmit={handleSaveInstructions}
              className="p-4 sm:p-5 rounded-2xl border border-emerald-500/30 bg-emerald-500/5 space-y-4"
            >
              <InstructionsEditorFields
                title={title}
                onTitleChange={setTitle}
                intro={intro}
                onIntroChange={setIntro}
                points={points}
                onPointsChange={setPoints}
                titlePlaceholder={`e.g., ${branchLabel} — Subject-wise Study Plan`}
              />
              <div className="flex justify-end gap-2 pt-2 border-t border-border">
                <Button type="button" variant="outline" size="sm" onClick={() => setShowAddForm(false)}>
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={submitting}
                  className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold"
                >
                  {submitting ? (
                    <><Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" /> Saving...</>
                  ) : (
                    isOwner ? 'Publish Instructions' : 'Submit Instructions'
                  )}
                </Button>
              </div>
            </form>
          )}

          {/* Uploaded Dynamic Instructions */}
          <div className="space-y-4">
            {uploadedInstructions.map((item) => {
              const parsed = parseInstructionsPayload(item.description);
              return (
                <div
                  key={item.id}
                  className="p-4 sm:p-5 rounded-2xl border border-border bg-background/60 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                        <ListChecks className="h-4 w-4" />
                      </div>
                      <div>
                        <h3 className="font-extrabold text-sm sm:text-base text-foreground">{item.title}</h3>
                        <p className="text-[11px] text-muted-foreground">
                          Added by {item.user_name || 'Admin'}
                          {item.uploaded_at ? ` • ${new Date(item.uploaded_at).toLocaleDateString('en-IN')}` : ''}
                        </p>
                      </div>
                    </div>
                    {isOwner && (
                      <button
                        type="button"
                        onClick={() => handleDeleteInstruction(item.id)}
                        className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer"
                        title="Delete instructions"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>

                  {parsed.intro && (
                    <div className="p-3 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-xs sm:text-sm text-foreground/90 leading-relaxed">
                      {parsed.intro}
                    </div>
                  )}

                  {parsed.points.length > 0 && (
                    <div className="space-y-2">
                      {parsed.points.map((pt, pIdx) => (
                        <div
                          key={pIdx}
                          className="flex items-start gap-3 p-3 rounded-xl bg-card border border-border/70"
                        >
                          <span className="w-5 h-5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                            {pIdx + 1}
                          </span>
                          <p className="text-xs sm:text-sm leading-relaxed text-foreground/90">
                            {pt.heading && (
                              <strong className="text-foreground mr-1.5">{pt.heading}:</strong>
                            )}
                            <span className="text-muted-foreground">{pt.text}</span>
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}

            {/* Optional Static Curated Guidance (if page had curated instructions) */}
            {staticInstructions && (
              <div className="space-y-3">{staticInstructions}</div>
            )}

            {/* Empty State */}
            {uploadedInstructions.length === 0 && !staticInstructions && !showAddForm && (
              <div className="text-center py-10 px-4 border border-dashed border-border rounded-2xl bg-muted/20 space-y-3">
                <BookOpen className="h-10 w-10 text-muted-foreground mx-auto opacity-50" />
                <div>
                  <p className="text-sm font-bold text-foreground">
                    No instructions added for {branchLabel} yet
                  </p>
                  <p className="text-xs text-muted-foreground max-w-md mx-auto mt-1">
                    Follow your official syllabus PDF, solve at least 2–3 years of PYQs, and review class notes unit-wise.
                  </p>
                </div>
                {canManage && (
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => {
                      setTitle(`${branchLabel} — Study Strategy & Subject Guide`);
                      setShowAddForm(true);
                    }}
                    className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold gap-1.5"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Point-wise Instructions
                  </Button>
                )}
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-border flex justify-end">
            <Button
              type="button"
              onClick={() => setOpen(false)}
              className="bg-slate-900 hover:bg-slate-800 text-white dark:bg-slate-100 dark:text-slate-900 font-bold text-xs px-6 rounded-xl"
            >
              Close
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};
