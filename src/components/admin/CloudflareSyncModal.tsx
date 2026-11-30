import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { useToast } from '@/hooks/use-toast';
import {
  Cloud,
  CloudUpload,
  CheckCircle2,
  AlertCircle,
  Loader2,
  RefreshCw,
  FileText,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import {
  getPendingR2SyncNotes,
  syncRecentNotesToCloudflareR2,
  R2SyncProgress,
  R2SyncResult,
} from '@/lib/r2Sync';

interface CloudflareSyncModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSyncCompleted?: () => void;
}

export const CloudflareSyncModal: React.FC<CloudflareSyncModalProps> = ({
  open,
  onOpenChange,
  onSyncCompleted,
}) => {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [pendingNotes, setPendingNotes] = useState<{ id: string; title: string; file_url: string }[]>([]);
  const [progress, setProgress] = useState<R2SyncProgress | null>(null);
  const [result, setResult] = useState<R2SyncResult | null>(null);

  const fetchPending = async () => {
    setLoading(true);
    try {
      const notes = await getPendingR2SyncNotes();
      setPendingNotes(notes);
    } catch (err: any) {
      toast({
        title: 'Error checking files',
        description: err.message || 'Could not fetch storage status.',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) {
      fetchPending();
      setProgress(null);
      setResult(null);
    }
  }, [open]);

  const handleStartSync = async () => {
    if (pendingNotes.length === 0) {
      toast({
        title: 'All files synced! ⚡',
        description: 'All PDFs are already hosted on Cloudflare R2.',
      });
      return;
    }

    setIsSyncing(true);
    setProgress({
      current: 0,
      total: pendingNotes.length,
      noteTitle: 'Preparing sync...',
      status: 'downloading',
    });

    try {
      const res = await syncRecentNotesToCloudflareR2((prog) => {
        setProgress(prog);
      });

      setResult(res);

      if (res.synced > 0) {
        toast({
          title: `🎉 ${res.synced} Notes Synced to Cloudflare!`,
          description: `Successfully moved to Cloudflare R2 and freed Supabase egress storage.`,
        });
        onSyncCompleted?.();
      } else if (res.failed > 0) {
        toast({
          title: 'Sync finished with some issues',
          description: `${res.failed} files could not be synced. Check logs for details.`,
          variant: 'destructive',
        });
      }

      await fetchPending();
    } catch (err: any) {
      toast({
        title: 'Sync Error',
        description: err.message || 'Failed to sync with Cloudflare R2.',
        variant: 'destructive',
      });
    } finally {
      setIsSyncing(false);
    }
  };

  const percent = progress && progress.total > 0
    ? Math.round((progress.current / progress.total) * 100)
    : 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl w-[94vw] bg-card text-foreground border border-border p-6 rounded-2xl shadow-2xl space-y-4">
        <DialogHeader className="border-b pb-4">
          <DialogTitle className="text-lg sm:text-xl font-bold flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400 flex items-center justify-center border border-sky-500/20">
              <Cloud className="w-5 h-5" />
            </div>
            <span>Cloudflare R2 PDF Sync Center</span>
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground mt-1">
            Migrates recent PDFs from Supabase Storage to Cloudflare R2 to bypass bandwidth limits and boost download speeds.
          </DialogDescription>
        </DialogHeader>

        {/* Status Card */}
        <div className="rounded-xl border border-border p-4 bg-muted/20 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-amber-500" /> Storage Engine Status
            </span>
            <Button
              variant="ghost"
              size="sm"
              onClick={fetchPending}
              disabled={loading || isSyncing}
              className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
            >
              <RefreshCw className={`w-3.5 h-3.5 mr-1 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </div>

          <div className="flex items-center justify-between flex-wrap gap-2 pt-1">
            <div>
              <p className="text-2xl font-black text-foreground">
                {loading ? 'Checking...' : `${pendingNotes.length} Pending`}
              </p>
              <p className="text-[11px] text-muted-foreground">
                {pendingNotes.length === 0
                  ? 'All recent PDFs are 100% synced with Cloudflare R2.'
                  : 'Files currently stored on Supabase ready to be migrated to R2.'}
              </p>
            </div>
            <div className="flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Zero Data Loss</span>
            </div>
          </div>
        </div>

        {/* Sync Progress */}
        {isSyncing && progress && (
          <div className="rounded-xl border border-sky-500/30 bg-sky-500/5 p-4 space-y-2.5">
            <div className="flex items-center justify-between text-xs font-bold text-sky-700 dark:text-sky-300">
              <span className="flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin" />
                Syncing {progress.current} of {progress.total}
              </span>
              <span>{percent}%</span>
            </div>
            <Progress value={percent} className="h-2 bg-sky-500/20" />
            <p className="text-xs text-muted-foreground truncate font-mono">
              {progress.status === 'downloading' && '📥 Downloading from Supabase: '}
              {progress.status === 'uploading' && '☁️ Uploading to Cloudflare R2: '}
              {progress.status === 'verifying' && '🔍 Verifying R2 URL: '}
              {progress.status === 'success' && '✅ Completed: '}
              {progress.status === 'failed' && '❌ Failed: '}
              <span className="font-semibold text-foreground">{progress.noteTitle}</span>
              {progress.bytes ? ` (${(progress.bytes / (1024 * 1024)).toFixed(2)} MB)` : ''}
            </p>
          </div>
        )}

        {/* Results Summary */}
        {!isSyncing && result && (
          <div className="space-y-2">
            {result.synced > 0 && (
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4 space-y-1">
                <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300 font-bold text-sm">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Sync Completed ({result.synced} Files)</span>
                </div>
                <p className="text-xs text-muted-foreground">
                  {result.synced} notes moved to Cloudflare R2. Supabase storage copies safely cleaned up to prevent egress limits.
                </p>
              </div>
            )}
            {result.failed > 0 && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/5 p-4 space-y-2">
                <div className="flex items-center gap-2 text-rose-700 dark:text-rose-300 font-bold text-sm">
                  <AlertCircle className="w-4 h-4" />
                  <span>{result.failed} File(s) Failed to Sync</span>
                </div>
                <div className="max-h-28 overflow-y-auto space-y-1 text-xs text-rose-600 dark:text-rose-400">
                  {result.details.filter(d => d.status === 'failed').map(d => (
                    <div key={d.id} className="truncate">
                      • <span className="font-semibold">{d.title}:</span> {d.error || 'Sync error'}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Preview of pending files */}
        {pendingNotes.length > 0 && !isSyncing && (
          <div className="space-y-2">
            <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
              Files to be synced ({pendingNotes.length})
            </p>
            <div className="max-h-44 overflow-y-auto space-y-1.5 pr-1 text-xs">
              {pendingNotes.map((note) => (
                <div
                  key={note.id}
                  className="flex items-center justify-between gap-2 p-2 rounded-lg border border-border/60 bg-card text-foreground"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <FileText className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                    <span className="truncate font-medium">{note.title}</span>
                  </div>
                  <span className="text-[10px] uppercase font-bold text-amber-600 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20 shrink-0">
                    Supabase
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-2.5 pt-3 border-t">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isSyncing}
            className="text-xs"
          >
            Close
          </Button>
          <Button
            onClick={handleStartSync}
            disabled={isSyncing || pendingNotes.length === 0}
            className="bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs gap-1.5 shadow-md cursor-pointer"
          >
            {isSyncing ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" />
                Syncing to Cloudflare...
              </>
            ) : (
              <>
                <CloudUpload className="w-4 h-4 mr-1" />
                {pendingNotes.length === 0 ? 'All Files Synced' : `Sync ${pendingNotes.length} PDFs to Cloudflare`}
              </>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default CloudflareSyncModal;
