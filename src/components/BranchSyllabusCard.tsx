import { useState, useRef, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  FileText, Download, Eye, Plus, Upload, Loader2, CheckCircle2, Trash2, Sparkles
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { deleteNoteCompletely } from '@/lib/noteDeletion';
import { deleteFileFromR2 } from '@/lib/r2Sync';
import { uploadFileWithProgress } from '@/lib/storageUpload';
import { smartDownload, viewInBrowser } from '@/lib/downloadUtils';
import { clearCachePrefix } from '@/lib/cacheUtils';
import { isStaticItemDeleted, deleteStaticItem } from '@/lib/customSubjects';
import { filterGeneralSyllabi } from '@/lib/subjectSyllabus';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface BranchSyllabusCardProps {
  title: string;
  subtitle?: string;
  staticUrl?: string;
  uploadedSyllabi?: any[];
  deletedStaticItems?: any[];
  dbSemester: string;
  category?: string;
  year?: string;
  subjectName?: string;
  onRefresh?: () => void;
}

export const BranchSyllabusCard = ({
  title,
  subtitle = 'Official HBTU curriculum & syllabus PDF',
  staticUrl,
  uploadedSyllabi = [],
  deletedStaticItems,
  dbSemester,
  category = 'btech',
  year,
  subjectName,
  onRefresh,
}: BranchSyllabusCardProps) => {
  const { user, isOwner, isAdmin } = useAuth();
  const { toast } = useToast();
  const canManage = isOwner || isAdmin;

  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploadTitle, setUploadTitle] = useState(title);
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [locallyDeletedStatic, setLocallyDeletedStatic] = useState(false);
  const [remoteDeletedStaticRows, setRemoteDeletedStaticRows] = useState<any[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const rawStaticUrl = staticUrl && staticUrl !== '#' && staticUrl.trim() !== '' ? staticUrl : null;

  useEffect(() => {
    if (!rawStaticUrl || deletedStaticItems !== undefined || !dbSemester) return;
    let active = true;
    supabase
      .from('notes')
      .select('id, file_url, semester, material_type')
      .eq('semester', dbSemester)
      .eq('material_type', 'static_syllabus_deleted')
      .eq('status', 'approved')
      .then(({ data }) => {
        if (active && Array.isArray(data)) {
          setRemoteDeletedStaticRows(data);
        }
      });
    return () => {
      active = false;
    };
  }, [rawStaticUrl, deletedStaticItems, dbSemester]);

  const effectiveDeletedItems = deletedStaticItems !== undefined ? deletedStaticItems : remoteDeletedStaticRows;
  const isStaticRemoved =
    locallyDeletedStatic ||
    (rawStaticUrl ? isStaticItemDeleted('syllabus', dbSemester, rawStaticUrl, effectiveDeletedItems) : false);
  const validStaticUrl = rawStaticUrl && !isStaticRemoved ? rawStaticUrl : null;
  // Exclude subject-specific syllabi from overall semester/year cards so they only show inside their own subject header.
  const effectiveUploadedSyllabi = subjectName
    ? uploadedSyllabi
    : filterGeneralSyllabi(uploadedSyllabi, category);
  const latestUploaded = effectiveUploadedSyllabi.length > 0 ? effectiveUploadedSyllabi[0] : null;
  const primaryUrl = latestUploaded?.file_url || validStaticUrl;
  const primaryTitle = latestUploaded?.title || title;

  const handleUploadSyllabus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !canManage) return;
    if (!file) {
      toast({ title: 'PDF required', description: 'Please choose a syllabus PDF file.', variant: 'destructive' });
      return;
    }
    if (file.type !== 'application/pdf') {
      toast({ title: 'Invalid file', description: 'Only PDF files are accepted.', variant: 'destructive' });
      return;
    }
    if (!isOwner && file.size > 30 * 1024 * 1024) {
      toast({ title: 'File too large', description: 'Maximum file size is 30MB.', variant: 'destructive' });
      return;
    }

    setUploading(true);
    setUploadProgress(5);
    try {
      const rand = Math.random().toString(36).slice(2, 10);
      const safeSem = dbSemester.replace(/[^a-zA-Z0-9_-]/g, '_');
      const filePath = `${category}/syllabus/${safeSem}/${Date.now()}-${rand}.pdf`;

      const { filePath: uploadedPath, publicUrl: uploadedPublicUrl, storage: uploadedStorage } = await uploadFileWithProgress({
        bucket: 'study-materials',
        filePath,
        file,
        onProgress: (pct) => setUploadProgress(pct),
      });

      const resolvedFileUrl = uploadedPublicUrl || supabase.storage
        .from('study-materials')
        .getPublicUrl(uploadedPath).data.publicUrl;

      setUploadProgress(98);
      const finalTitle = (uploadTitle || title).trim() || title;

      const { error: insertErr } = await supabase.from('notes').insert({
        title: finalTitle,
        subject: subjectName || 'Syllabus',
        semester: dbSemester,
        material_type: 'syllabus',
        year: year || null,
        description: subjectName ? `Official Syllabus for ${subjectName} (${dbSemester})` : `Official Syllabus for ${dbSemester}`,
        file_url: resolvedFileUrl,
        file_name: file.name,
        uploaded_by: user.id,
        user_email: user.email || 'admin@studyhub.com',
        user_name: user.user_metadata?.first_name || user.email?.split('@')[0] || 'Admin',
        status: isOwner ? 'approved' : 'pending',
        approved: isOwner ? true : false,
        approved_at: isOwner ? new Date().toISOString() : null,
        approved_by: isOwner ? user.id : null,
      });

      if (insertErr) {
        if (uploadedStorage === 'r2') {
          await deleteFileFromR2(resolvedFileUrl).catch(() => {});
        } else {
          await supabase.storage.from('study-materials').remove([uploadedPath]).catch(() => {});
        }
        throw insertErr;
      }

      setUploadProgress(100);

      clearCachePrefix('notes');
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('studyhub_notes_updated'));
      }

      toast({
        title: isOwner ? 'Syllabus Published! 📜' : 'Syllabus Submitted for Approval!',
        description: isOwner
          ? `${finalTitle} is now live at the top of this page.`
          : 'Your syllabus PDF has been submitted for owner approval.',
      });

      setFile(null);
      setShowUploadModal(false);
      onRefresh?.();
    } catch (err: any) {
      toast({ title: 'Upload failed', description: err?.message || 'Could not upload syllabus.', variant: 'destructive' });
    } finally {
      setUploading(false);
      setUploadProgress(0);
    }
  };

  const handleDeleteSyllabus = async (id: string) => {
    if (!isOwner) return;
    if (!window.confirm('Delete this uploaded syllabus from storage & database?')) return;
    try {
      const target = effectiveUploadedSyllabi.find((s: any) => s.id === id);
      await deleteNoteCompletely({
        id,
        fileUrl: target?.file_url,
        fileName: target?.file_name,
      });
      toast({ title: 'Deleted', description: 'Syllabus removed successfully.' });
      onRefresh?.();
    } catch (err: any) {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    }
  };

  const handleDeleteStaticSyllabus = async () => {
    if (!isOwner || !rawStaticUrl) return;
    if (!window.confirm('Remove this pre-existing official syllabus from this page?')) return;
    try {
      await deleteStaticItem('syllabus', dbSemester, rawStaticUrl, title, subjectName || 'Syllabus', user);
      setLocallyDeletedStatic(true);
      toast({ title: 'Deleted', description: 'Pre-existing syllabus removed successfully.' });
      onRefresh?.();
    } catch (err: any) {
      toast({ title: 'Error', description: err?.message || 'Could not remove syllabus.', variant: 'destructive' });
    }
  };

  return (
    <>
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.05, duration: 0.3 }}
        className="border border-border rounded-2xl p-4 sm:p-5 bg-card flex flex-col gap-3 shadow-xs"
      >
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-foreground/10 flex items-center justify-center shrink-0">
              <FileText className="h-5 w-5 text-foreground" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <p className="font-bold text-foreground text-sm truncate">{primaryTitle}</p>
                {latestUploaded && (
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                    Updated
                  </span>
                )}
              </div>
              <p className="text-xs text-muted-foreground">{subtitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {primaryUrl ? (
              <>
                <button
                  onClick={() => viewInBrowser(primaryUrl, primaryTitle)}
                  className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wider uppercase py-2.5 px-4 rounded-xl border border-border bg-background hover:bg-muted text-foreground transition-colors cursor-pointer"
                >
                  <Eye className="h-3.5 w-3.5" /> View
                </button>
                <button
                  onClick={() => smartDownload(primaryUrl, `${primaryTitle}.pdf`)}
                  className="inline-flex items-center gap-2 text-xs font-bold tracking-wider uppercase py-2.5 px-5 rounded-xl bg-foreground text-background hover:opacity-85 transition-opacity cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" /> Download Syllabus
                </button>
                {isOwner && latestUploaded?.id && (
                  <button
                    onClick={() => handleDeleteSyllabus(latestUploaded.id)}
                    className="p-2.5 rounded-xl border border-red-200 dark:border-red-900/40 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer"
                    title="Delete uploaded syllabus"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
                {isOwner && !latestUploaded && validStaticUrl && (
                  <button
                    onClick={handleDeleteStaticSyllabus}
                    className="p-2.5 rounded-xl border border-red-200 dark:border-red-900/40 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer"
                    title="Delete pre-existing syllabus"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
                {isOwner && (
                  <button
                    onClick={() => {
                      setUploadTitle(title);
                      setShowUploadModal(true);
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wider uppercase py-2.5 px-3.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20 transition-colors cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Syllabus
                  </button>
                )}
              </>
            ) : isOwner ? (
              <button
                onClick={() => {
                  setUploadTitle(title);
                  setShowUploadModal(true);
                }}
                className="inline-flex items-center gap-2 text-xs font-bold tracking-wider uppercase py-2.5 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm transition-all cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" /> Add Syllabus
              </button>
            ) : (
              <button
                disabled
                className="inline-flex items-center gap-2 text-xs font-bold tracking-wider uppercase py-2.5 px-5 rounded-xl bg-muted/60 text-muted-foreground border border-border/50 cursor-not-allowed opacity-60"
              >
                <FileText className="h-3.5 w-3.5" /> Not Uploaded Yet
              </button>
            )}
          </div>
        </div>

        {/* If both uploaded syllabi and static URL exist, or multiple uploaded syllabi exist, list extra links */}
        {(effectiveUploadedSyllabi.length > 1 || (latestUploaded && validStaticUrl)) && (
          <div className="pt-2.5 border-t border-border/70 flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-semibold text-muted-foreground">Additional Syllabus Files:</span>
            {effectiveUploadedSyllabi.slice(1).map((syl) => (
              <div key={syl.id} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-muted/60 border border-border text-xs">
                <button
                  onClick={() => viewInBrowser(syl.file_url, syl.title)}
                  className="font-semibold hover:text-primary cursor-pointer"
                >
                  {syl.title}
                </button>
                <button
                  onClick={() => smartDownload(syl.file_url, `${syl.title}.pdf`)}
                  className="text-muted-foreground hover:text-foreground cursor-pointer"
                  title="Download"
                >
                  <Download className="h-3 w-3" />
                </button>
                {isOwner && (
                  <button
                    onClick={() => handleDeleteSyllabus(syl.id)}
                    className="text-red-500 hover:text-red-600 cursor-pointer"
                    title="Delete"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                )}
              </div>
            ))}
            {latestUploaded && validStaticUrl && (
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-muted/60 border border-border text-xs">
                <button
                  onClick={() => viewInBrowser(validStaticUrl, title)}
                  className="font-semibold hover:text-primary cursor-pointer"
                >
                  Official Archive Syllabus
                </button>
                <button
                  onClick={() => smartDownload(validStaticUrl, `${title}.pdf`)}
                  className="text-muted-foreground hover:text-foreground cursor-pointer"
                  title="Download"
                >
                  <Download className="h-3 w-3" />
                </button>
                {isOwner && (
                  <button
                    onClick={handleDeleteStaticSyllabus}
                    className="text-red-500 hover:text-red-600 cursor-pointer"
                    title="Delete pre-existing syllabus"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </motion.div>

      {/* Quick Upload Syllabus Modal (Admin / Owner) */}
      <Dialog open={showUploadModal} onOpenChange={setShowUploadModal}>
        <DialogContent className="max-w-md w-[95vw] bg-card text-foreground border border-border rounded-2xl p-6">
          <DialogHeader>
            <DialogTitle className="text-lg font-extrabold flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-emerald-500" />
              Upload Syllabus PDF
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              This syllabus PDF will appear at the top of <strong>{dbSemester}</strong>.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleUploadSyllabus} className="space-y-4 mt-2">
            <div className="space-y-1.5">
              <Label className="text-xs font-bold">Syllabus Title *</Label>
              <Input
                value={uploadTitle}
                onChange={e => setUploadTitle(e.target.value)}
                placeholder={title}
                required
                className="text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-bold">Syllabus PDF ({isOwner ? 'No size limit' : 'Max 30MB'}) *</Label>
              <div
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-border hover:border-primary/60 rounded-xl p-5 text-center cursor-pointer transition-colors bg-background"
              >
                {file ? (
                  <div className="flex items-center justify-center gap-2 text-emerald-600 dark:text-emerald-400">
                    <CheckCircle2 className="h-5 w-5" />
                    <span className="text-xs font-bold truncate max-w-[220px]">{file.name}</span>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <Upload className="h-6 w-6 mx-auto text-primary" />
                    <p className="text-xs text-muted-foreground">Click to select Syllabus PDF</p>
                  </div>
                )}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf"
                  onChange={e => setFile(e.target.files?.[0] || null)}
                  className="hidden"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-border">
              <Button type="button" variant="outline" size="sm" onClick={() => setShowUploadModal(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={uploading}
                className={`relative overflow-hidden font-bold transition-colors ${
                  uploading
                    ? 'bg-emerald-600/25 text-emerald-950 dark:text-white border border-emerald-500/40'
                    : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                }`}
              >
                {uploading && (
                  <span
                    className="absolute inset-y-0 left-0 bg-emerald-600 transition-all duration-200 ease-out"
                    style={{ width: `${Math.max(4, uploadProgress)}%` }}
                  />
                )}
                <span className="relative z-10 flex items-center">
                  {uploading ? (
                    <><Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" /> Uploading {uploadProgress}%</>
                  ) : (
                    <><Upload className="h-3.5 w-3.5 mr-1.5" /> {isOwner ? 'Publish Syllabus' : 'Submit Syllabus'}</>
                  )}
                </span>
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
};
