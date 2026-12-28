/**
 * Unified StudyHub Note Deletion & Rejection Cleanup Utility
 *
 * Ensures that deleting OR rejecting a PDF/note removes its physical file from:
 * 1. Cloudflare R2 (when hosted on R2) via DeleteObjectCommand
 * 2. Supabase Storage (when hosted on Supabase Storage) using the exact decoded path
 * 3. `public.notes` database table (on delete) or marks `status='rejected'` + `file_url='deleted://rejected'` (on reject)
 * 4. Client caches & live views (OwnerDashboard, MySubmissions, notes pages)
 *
 * IMPORTANT: NEVER decrements `contributors.coins` — accepted counts only increase on approval.
 */
import { supabase } from '@/integrations/supabase/client';
import { clearCachePrefix } from '@/lib/cacheUtils';
import { deleteFileFromR2, isCloudflareR2Url } from '@/lib/r2Sync';

export const REJECTED_FILE_PLACEHOLDER = 'deleted://rejected';

export interface DeleteNoteParams {
  id: string;
  fileUrl?: string | null;
  fileName?: string | null;
  bucket?: string;
}

export interface StorageCleanupResult {
  fileUrl: string | null;
  fileName: string | null;
  hadCloudFile: boolean;
  deletedFromR2: boolean;
  deletedFromSupabaseStorage: boolean;
  storageWarning?: string;
}

export interface DeleteNoteResult {
  deletedFromDb: boolean;
  deletedFromR2: boolean;
  deletedFromSupabaseStorage: boolean;
  storageWarning?: string;
}

export interface RejectNoteResult {
  rejectedInDb: boolean;
  deletedFromR2: boolean;
  deletedFromSupabaseStorage: boolean;
  filePurged: boolean;
  storageWarning?: string;
}

/** Returns true if the URL points to a real file that still exists (not a purged/placeholder sentinel). */
export function isPurgedFileUrl(fileUrl?: string | null): boolean {
  if (!fileUrl) return true;
  return fileUrl.startsWith('deleted://') || fileUrl === '#';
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

/**
 * Physically removes a note's underlying file from Cloudflare R2 or Supabase Storage.
 * Looks up `file_url` / `file_name` from `public.notes` if missing so storage is never orphaned.
 */
export async function deleteNoteStorageFile({
  id,
  fileUrl: initialUrl,
  fileName: initialFileName,
  bucket = 'study-materials',
}: DeleteNoteParams): Promise<StorageCleanupResult> {
  let fileUrl = initialUrl || null;
  let fileName = initialFileName || null;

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
      console.warn('[deleteNoteStorageFile] Lookup failed:', lookupErr);
    }
  }

  let hadCloudFile = false;
  let deletedFromR2 = false;
  let deletedFromSupabaseStorage = false;
  let storageWarning: string | undefined;

  if (isPurgedFileUrl(fileUrl) || fileUrl?.startsWith('instruction://')) {
    return {
      fileUrl,
      fileName,
      hadCloudFile: false,
      deletedFromR2: false,
      deletedFromSupabaseStorage: false,
    };
  }

  // Delete physical file from Cloudflare R2 if hosted there
  if (fileUrl && isCloudflareR2Url(fileUrl)) {
    hadCloudFile = true;
    const r2Res = await deleteFileFromR2(fileUrl);
    deletedFromR2 = r2Res.deleted;
    if (!r2Res.deleted && r2Res.error) {
      storageWarning = `R2 cleanup warning: ${r2Res.error}`;
      console.warn('[deleteNoteStorageFile]', storageWarning);
    }
  } else {
    // Delete physical file from Supabase Storage using exact path from URL
    const supaTarget = extractSupabaseStorageTarget(fileUrl);
    if (supaTarget) {
      hadCloudFile = true;
      try {
        const { error: removeErr } = await supabase.storage
          .from(supaTarget.bucket)
          .remove([supaTarget.path]);
        if (removeErr) {
          storageWarning = `Storage cleanup warning: ${removeErr.message}`;
          console.warn('[deleteNoteStorageFile]', storageWarning);
        } else {
          deletedFromSupabaseStorage = true;
        }
      } catch (err: any) {
        storageWarning = `Storage cleanup warning: ${err?.message || 'unknown'}`;
        console.warn('[deleteNoteStorageFile]', storageWarning);
      }
    } else if (fileName && !fileUrl?.startsWith('http')) {
      hadCloudFile = true;
      try {
        const { error: removeErr } = await supabase.storage.from(bucket).remove([fileName]);
        if (!removeErr) {
          deletedFromSupabaseStorage = true;
        } else {
          storageWarning = `Storage cleanup warning: ${removeErr.message}`;
        }
      } catch (err: any) {
        storageWarning = `Storage cleanup warning: ${err?.message || 'unknown'}`;
      }
    }
  }

  return {
    fileUrl,
    fileName,
    hadCloudFile,
    deletedFromR2,
    deletedFromSupabaseStorage,
    storageWarning,
  };
}

export async function deleteNoteCompletely({
  id,
  fileUrl,
  fileName,
  bucket = 'study-materials',
}: DeleteNoteParams): Promise<DeleteNoteResult> {
  const cleanup = await deleteNoteStorageFile({ id, fileUrl, fileName, bucket });

  // Delete database row from public.notes (does NOT decrement contributors.coins!)
  const { error: dbError } = await supabase.from('notes').delete().eq('id', id);
  if (dbError) {
    throw dbError;
  }

  // Clear caches and broadcast live update across all views (notes pages, OwnerDashboard, MySubmissions)
  clearCachePrefix('notes');
  clearCachePrefix('comm_mat_');
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('studyhub_notes_updated'));
  }

  return {
    deletedFromDb: true,
    deletedFromR2: cleanup.deletedFromR2,
    deletedFromSupabaseStorage: cleanup.deletedFromSupabaseStorage,
    storageWarning: cleanup.storageWarning,
  };
}

/**
 * Rejects a pending note AND permanently deletes its uploaded file from Cloudflare R2 / Supabase Storage
 * so rejected PDFs never accumulate as orphaned garbage.
 * Keeps the `public.notes` metadata row with `status = 'rejected'` so admins see rejection history in My Submissions.
 * If cloud storage deletion fails, keeps the original `file_url` intact so the owner can retry cleanup.
 */
export async function rejectNoteAndPurgeStorage({
  id,
  fileUrl,
  fileName,
  bucket = 'study-materials',
}: DeleteNoteParams): Promise<RejectNoteResult> {
  const cleanup = await deleteNoteStorageFile({ id, fileUrl, fileName, bucket });

  const storageDeleted = cleanup.deletedFromR2 || cleanup.deletedFromSupabaseStorage;
  const shouldClearUrl = !cleanup.hadCloudFile || storageDeleted;

  const updatePayload: Record<string, any> = {
    status: 'rejected',
    approved: false,
    approved_at: null,
    approved_by: null,
  };
  if (shouldClearUrl) {
    updatePayload.file_url = REJECTED_FILE_PLACEHOLDER;
  }

  const { error: dbError } = await supabase
    .from('notes')
    .update(updatePayload)
    .eq('id', id);

  if (dbError) {
    throw dbError;
  }

  clearCachePrefix('notes');
  clearCachePrefix('comm_mat_');
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('studyhub_notes_updated'));
  }

  return {
    rejectedInDb: true,
    deletedFromR2: cleanup.deletedFromR2,
    deletedFromSupabaseStorage: cleanup.deletedFromSupabaseStorage,
    filePurged: shouldClearUrl,
    storageWarning: cleanup.storageWarning,
  };
}
