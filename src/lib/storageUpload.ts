import { supabase, SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from '@/integrations/supabase/client';
import { uploadFileDirectlyToR2 } from '@/lib/r2Sync';

export interface UploadProgressOptions {
  bucket?: string;
  filePath: string;
  file: File;
  onProgress?: (percent: number) => void;
  maxRetries?: number;
}

function encodeStoragePath(path: string): string {
  return path
    .replace(/^\/+|\/+$/g, '')
    .split('/')
    .map(encodeURIComponent)
    .join('/');
}

async function uploadOnceViaXHR(
  bucket: string,
  filePath: string,
  file: File,
  accessToken: string,
  onProgress?: (percent: number) => void
): Promise<void> {
  const cleanPath = encodeStoragePath(filePath);
  const url = `${SUPABASE_URL}/storage/v1/object/${bucket}/${cleanPath}`;

  const formData = new FormData();
  formData.append('cacheControl', '31536000');
  formData.append('', file);

  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url, true);
    xhr.setRequestHeader('apikey', SUPABASE_PUBLISHABLE_KEY);
    xhr.setRequestHeader('Authorization', `Bearer ${accessToken}`);
    xhr.setRequestHeader('x-upsert', 'true');

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        const pct = Math.min(95, Math.max(1, Math.round((event.loaded / event.total) * 95)));
        onProgress?.(pct);
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress?.(95);
        resolve();
        return;
      }
      let msg = `Upload failed with status ${xhr.status}`;
      try {
        const parsed = JSON.parse(xhr.responseText || '{}');
        if (parsed?.message || parsed?.error) {
          msg = parsed.message || parsed.error;
        }
      } catch {}
      const err: any = new Error(msg);
      err.statusCode = String(xhr.status);
      reject(err);
    };

    xhr.onerror = () => {
      reject(new Error('Network error while uploading file. Please check your connection.'));
    };

    xhr.ontimeout = () => {
      reject(new Error('Upload timed out. Please retry.'));
    };

    xhr.send(formData);
  });
}

export async function uploadFileWithProgress({
  bucket = 'study-materials',
  filePath,
  file,
  onProgress,
  maxRetries = 3,
}: UploadProgressOptions): Promise<{ filePath: string; publicUrl?: string; storage?: 'r2' | 'supabase' }> {
  // Primary path for study-materials: Upload directly to Cloudflare R2 so no Supabase Storage is used
  // and no manual "Cloudflare Sync" click is needed! Pending notes remain hidden until Owner approves.
  // Supabase Free tier caps single objects at 50 MB, so never fall back to Supabase for files > 49 MB.
  const SUPABASE_FALLBACK_MAX_BYTES = 49 * 1024 * 1024;
  if (bucket === 'study-materials') {
    try {
      const r2Result = await uploadFileDirectlyToR2({ filePath, file, onProgress });
      return {
        filePath: r2Result.key,
        publicUrl: r2Result.publicUrl,
        storage: 'r2',
      };
    } catch (r2Err: any) {
      if (file.size > SUPABASE_FALLBACK_MAX_BYTES) {
        const reason = r2Err?.message || 'Cloudflare R2 upload failed';
        throw new Error(
          `Cloudflare R2 upload failed after retries (${reason}). Files over 50 MB cannot fall back to Supabase Storage — please retry.`
        );
      }
      console.warn('[uploadFileWithProgress] Direct R2 upload unavailable, falling back to Supabase Storage:', r2Err);
    }
  }

  const { data: sessionData } = await supabase.auth.getSession();
  const accessToken = sessionData?.session?.access_token;
  if (!accessToken) {
    throw new Error('Session expired. Please sign in again as an active Admin to upload files.');
  }

  let currentPath = filePath;
  let attempt = 0;

  while (attempt < maxRetries) {
    attempt++;
    try {
      await uploadOnceViaXHR(bucket, currentPath, file, accessToken, onProgress);
      const { data: urlData } = supabase.storage.from(bucket).getPublicUrl(currentPath);
      return { filePath: currentPath, publicUrl: urlData?.publicUrl, storage: 'supabase' };
    } catch (err: any) {
      if (
        (err?.message?.includes('already exists') || err?.statusCode === '409') &&
        attempt < maxRetries
      ) {
        const fileExt = (file.name.split('.').pop() || 'pdf').toLowerCase();
        currentPath = currentPath.replace(/\.[^/.]+$/, `-${Date.now()}.${fileExt}`);
        continue;
      }
      if (attempt >= maxRetries) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 1000 * attempt));
    }
  }

  throw new Error('Upload failed after multiple retries.');
}
