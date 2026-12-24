/**
 * Unified StudyHub Note Deletion Utility
 *
 * Ensures that deleting a PDF/note removes it from:
 * 1. Cloudflare R2 (when hosted on R2) via DeleteObjectCommand
 * 2. Supabase Storage (when hosted on Supabase Storage) using the exact decoded path
 * 3. `public.notes` database table
 * 4. Client caches & live views (OwnerDashboard, MySubmissions, notes pages)
 *
 * IMPORTANT: NEVER decrements `contributors.coins` — accepted counts only increase on approval.
 */
import { supabase } from '@/integrations/supabase/client';
import { clearCachePrefix } from '@/lib/cacheUtils';
import { deleteFileFromR2, isCloudflareR2Url } from '@/lib/r2Sync';

export interface DeleteNoteParams {
  id: string;
  fileUrl?: string | null;
  fileName?: string | null;
  bucket?: string;
}

export interface DeleteNoteResult {
  deletedFromDb: boolean;
  deletedFromR2: boolean;
  deletedFromSupabaseStorage: boolean;
  storageWarning?: string;
}

/**
 * Extracts `{ bucket, path }` from a Supabase public storage URL.
 */
export function extractSupabaseStorageTarget(fileUrl?: string | null): { bucket: string; path: string } | null {
  if (!fileUrl || typeof fileUrl !== 'string') return null;
  if (!fileUrl.includes('supabase.co') && !fileUrl.includes('/storage/v1/object/')) return null;
  try {
    const parsed = new URL(fileUrl);
    const match = parsed.pathname.match(/\/storage\/v1\/object\/(?:public|sign|authenticated)\/([^/]+)\/(.+)/);
    if (!match || !match[1] || !match[2]) return null;
    return {
      bucket: decodeURIComponent(match[1]),
      path: decodeURIComponent(match[2]),
    };
  } catch {
    return null;
  }
}

export async function deleteNoteCompletely({
  id,
  fileUrl: initialUrl,
  fileName: initialFileName,
  bucket = 'study-materials',
}: DeleteNoteParams): Promise<DeleteNoteResult> {
  let fileUrl = initialUrl || null;
  let fileName = initialFileName || null;

  // 1. Always look up actual file_url & file_name if missing so cloud storage isn't orphaned
  if (!fileUrl) {
    try {
      const { data: row } = await supabase
        .from('notes')
        .select('file_url, file_name')
        .eq('id', id)
        .maybeSingle();
      if (row) {
        fileUrl = row.file_url || null;
        if (!fileName) fileName = row.file_name || null;
      }
    } catch (lookupErr) {
      console.warn('[deleteNoteCompletely] Lookup failed:', lookupErr);
    }
  }

  let deletedFromR2 = false;
  let deletedFromSupabaseStorage = false;
  let storageWarning: string | undefined;

  // 2. Delete physical file from Cloudflare R2 if hosted there
  if (fileUrl && isCloudflareR2Url(fileUrl)) {
    const r2Res = await deleteFileFromR2(fileUrl);
    deletedFromR2 = r2Res.deleted;
    if (!r2Res.deleted && r2Res.error) {
      storageWarning = `R2 cleanup warning: ${r2Res.error}`;
      console.warn('[deleteNoteCompletely]', storageWarning);
    }
  } else {
    // 3. Delete physical file from Supabase Storage using exact path from URL
    const supaTarget = extractSupabaseStorageTarget(fileUrl);
    if (supaTarget) {
      try {
        const { error: removeErr } = await supabase.storage
          .from(supaTarget.bucket)
          .remove([supaTarget.path]);
        if (removeErr) {
          storageWarning = `Storage cleanup warning: ${removeErr.message}`;
          console.warn('[deleteNoteCompletely]', storageWarning);
        } else {
          deletedFromSupabaseStorage = true;
        }
      } catch (err: any) {
        storageWarning = `Storage cleanup warning: ${err?.message || 'unknown'}`;
        console.warn('[deleteNoteCompletely]', storageWarning);
      }
    } else if (fileName && !fileUrl?.startsWith('http') && !fileUrl?.startsWith('instruction://')) {
      try {
        const { error: removeErr } = await supabase.storage.from(bucket).remove([fileName]);
        if (!removeErr) deletedFromSupabaseStorage = true;
      } catch {
        // ignore non-storage URLs (e.g. Google Drive / YouTube)
      }
    }
  }

  // 4. Delete database row from public.notes (does NOT decrement contributors.coins!)
  const { error: dbError } = await supabase.from('notes').delete().eq('id', id);
  if (dbError) {
    throw dbError;
  }

  // 5. Clear caches and broadcast live update across all views (notes pages, OwnerDashboard, MySubmissions)
  clearCachePrefix('notes');
  clearCachePrefix('comm_mat_');
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('studyhub_notes_updated'));
  }

  return {
    deletedFromDb: true,
    deletedFromR2,
    deletedFromSupabaseStorage,
    storageWarning,
  };
}
