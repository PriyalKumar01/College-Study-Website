/**
 * StudyHub Cloudflare R2 Sync Utility
 * Automates syncing PDF notes from Supabase Storage to Cloudflare R2.
 * Uses server-side Netlify Function (/api/sync-r2 -> /.netlify/functions/sync-r2)
 * to eliminate browser CORS failures, with direct S3 fallback if needed.
 */

import { S3Client, PutObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { supabase } from '@/integrations/supabase/client';

export interface R2SyncProgress {
  current: number;
  total: number;
  noteTitle: string;
  status: 'downloading' | 'uploading' | 'verifying' | 'success' | 'failed' | 'skipped';
  error?: string;
  bytes?: number;
}

export interface R2SyncResult {
  total: number;
  synced: number;
  failed: number;
  skipped: number;
  details: {
    id: string;
    title: string;
    status: 'success' | 'failed' | 'skipped';
    newUrl?: string;
    error?: string;
  }[];
}

function getR2Credentials() {
  const envMeta = (import.meta as any).env || {};
  const envProc = typeof process !== 'undefined' ? (process.env || {}) : {};

  const endpoint =
    envMeta.VITE_R2_ENDPOINT ||
    envProc.VITE_R2_ENDPOINT ||
    envProc.R2_ENDPOINT ||
    'https://0e29ff67bb5ea79e31b85e677e5de3eb.r2.cloudflarestorage.com';

  const accessKeyId =
    envMeta.VITE_R2_ACCESS_KEY_ID ||
    envProc.VITE_R2_ACCESS_KEY_ID ||
    envProc.R2_ACCESS_KEY_ID ||
    '05edaddd4549070d37c45b2f058a5abf';

  const secretAccessKey =
    envMeta.VITE_R2_SECRET_ACCESS_KEY ||
    envProc.VITE_R2_SECRET_ACCESS_KEY ||
    envProc.R2_SECRET_ACCESS_KEY ||
    '905b2538315146f46266f8c616108a4a33bd97dff01669b4f35cae1c8c6d6465';

  const bucketName =
    envMeta.VITE_R2_BUCKET_NAME ||
    envProc.VITE_R2_BUCKET_NAME ||
    envProc.R2_BUCKET_NAME ||
    'college-study-notes';

  const publicUrl = (
    envMeta.VITE_R2_PUBLIC_URL ||
    envProc.VITE_R2_PUBLIC_URL ||
    'https://pub-a7a8e9cce7e14983a69b9c28a6487e28.r2.dev'
  ).replace(/\/+$/, '');

  return { endpoint, accessKeyId, secretAccessKey, bucketName, publicUrl };
}

let s3ClientInstance: S3Client | null = null;

function getS3Client(): S3Client {
  if (s3ClientInstance) return s3ClientInstance;
  const creds = getR2Credentials();
  if (!creds.endpoint || !creds.accessKeyId || !creds.secretAccessKey) {
    throw new Error('Cloudflare R2 credentials are not configured.');
  }

  s3ClientInstance = new S3Client({
    region: 'auto',
    endpoint: creds.endpoint,
    credentials: {
      accessKeyId: creds.accessKeyId,
      secretAccessKey: creds.secretAccessKey,
    },
  });
  return s3ClientInstance;
}

interface ServerSyncResponse {
  supported: boolean;
  newPublicUrl?: string;
  bytes?: number;
  alreadyOnR2?: boolean;
  error?: string;
}

/**
 * Transfers a single Supabase PDF to R2 via the server-side function (bypasses browser CORS).
 */
async function syncFileViaServerEndpoint(fileUrl: string): Promise<ServerSyncResponse> {
  const endpoints = ['/.netlify/functions/sync-r2', '/api/sync-r2'];

  for (const endpoint of endpoints) {
    try {
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fileUrl }),
      });

      const contentType = resp.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        // Likely SPA fallback HTML or missing route on static host; try next endpoint
        continue;
      }

      const data = await resp.json();
      if (resp.ok && data?.success && data?.newPublicUrl) {
        return {
          supported: true,
          newPublicUrl: data.newPublicUrl,
          bytes: data.bytes || 0,
          alreadyOnR2: Boolean(data.alreadyOnR2),
        };
      }

      return {
        supported: true,
        error: data?.error || `Server sync failed with status ${resp.status}`,
      };
    } catch {
      // Network error reaching this endpoint; try next
    }
  }

  return { supported: false };
}

/**
 * Checks how many notes in the database are still hosted on Supabase Storage
 */
export async function getPendingR2SyncNotes(): Promise<{ id: string; title: string; file_url: string; uploaded_at?: string }[]> {
  try {
    const { data, error } = await supabase
      .from('notes')
      .select('id, title, file_url, uploaded_at')
      .like('file_url', '%supabase.co%')
      .order('uploaded_at', { ascending: false });

    if (error) {
      console.error('Error querying pending R2 notes:', error);
      return [];
    }

    return (data || []).filter(n => n.file_url && n.file_url.includes('supabase.co'));
  } catch (err) {
    console.error('getPendingR2SyncNotes error:', err);
    return [];
  }
}

/**
 * Syncs recently uploaded notes from Supabase Storage to Cloudflare R2
 */
export async function syncRecentNotesToCloudflareR2(
  onProgress?: (progress: R2SyncProgress) => void
): Promise<R2SyncResult> {
  const pendingNotes = await getPendingR2SyncNotes();
  const total = pendingNotes.length;
  const result: R2SyncResult = {
    total,
    synced: 0,
    failed: 0,
    skipped: 0,
    details: [],
  };

  if (total === 0) {
    return result;
  }

  const creds = getR2Credentials();

  for (let i = 0; i < total; i++) {
    const note = pendingNotes[i];
    const currentIndex = i + 1;

    try {
      const match = note.file_url.match(/\/storage\/v1\/object\/public\/(.*)/);
      if (!match || !match[1]) {
        onProgress?.({
          current: currentIndex,
          total,
          noteTitle: note.title,
          status: 'skipped',
          error: 'Not a valid Supabase storage URL',
        });
        result.skipped++;
        result.details.push({ id: note.id, title: note.title, status: 'skipped', error: 'Invalid URL' });
        continue;
      }

      const key = decodeURIComponent(match[1].split('?')[0]);
      const encodedKey = key.split('/').map(part => encodeURIComponent(part)).join('/');
      let newPublicUrl = `${creds.publicUrl}/${encodedKey}`;
      let fileBytes = 0;

      // Step 1: Transfer via server-side endpoint (zero CORS issues)
      onProgress?.({
        current: currentIndex,
        total,
        noteTitle: note.title,
        status: 'uploading',
      });

      const serverRes = await syncFileViaServerEndpoint(note.file_url);

      if (serverRes.supported) {
        if (serverRes.error || !serverRes.newPublicUrl) {
          throw new Error(serverRes.error || 'Server R2 sync failed');
        }
        newPublicUrl = serverRes.newPublicUrl;
        fileBytes = serverRes.bytes || 0;
      } else {
        // Fallback: Direct browser upload if server endpoint is unavailable
        onProgress?.({
          current: currentIndex,
          total,
          noteTitle: note.title,
          status: 'downloading',
        });

        let arrayBuffer: ArrayBuffer | null = null;
        for (let attempt = 1; attempt <= 3; attempt++) {
          try {
            const resp = await fetch(note.file_url);
            if (resp.ok) {
              arrayBuffer = await resp.arrayBuffer();
              break;
            }
          } catch {
            // retry
          }
          if (attempt < 3) {
            await new Promise(resolve => setTimeout(resolve, 700 * attempt));
          }
        }

        if (!arrayBuffer || arrayBuffer.byteLength === 0) {
          throw new Error('Failed to download PDF from Supabase storage');
        }

        fileBytes = arrayBuffer.byteLength;

        onProgress?.({
          current: currentIndex,
          total,
          noteTitle: note.title,
          status: 'uploading',
          bytes: fileBytes,
        });

        const s3 = getS3Client();
        try {
          await s3.send(new PutObjectCommand({
            Bucket: creds.bucketName,
            Key: key,
            Body: new Uint8Array(arrayBuffer),
            ContentType: 'application/pdf',
            CacheControl: 'public, max-age=31536000, immutable',
          }));
        } catch (uploadErr: any) {
          if (
            uploadErr.name === 'TypeError' ||
            uploadErr.message?.includes('fetch') ||
            uploadErr.message?.includes('NetworkError') ||
            uploadErr.message?.includes('CORS')
          ) {
            throw new Error(`Upload blocked by R2 CORS and server function unavailable.`);
          }
          throw uploadErr;
        }
      }

      // Step 2: Update DB record cleanly (verify row was actually updated)
      onProgress?.({
        current: currentIndex,
        total,
        noteTitle: note.title,
        status: 'verifying',
        bytes: fileBytes,
      });

      const { data: updatedRows, error: dbErr } = await supabase
        .from('notes')
        .update({ file_url: newPublicUrl })
        .eq('id', note.id)
        .select('id, file_url');

      if (dbErr) {
        throw new Error(`Database update failed: ${dbErr.message}`);
      }

      if (!updatedRows || updatedRows.length === 0) {
        throw new Error('Permission denied updating note URL in database (0 rows updated).');
      }

      // Step 3: Clean up original from Supabase Storage to free quota & prevent egress
      const storagePath = key.replace(/^study-materials\//, '');
      await supabase.storage.from('study-materials').remove([storagePath, key]).catch(() => {});

      onProgress?.({
        current: currentIndex,
        total,
        noteTitle: note.title,
        status: 'success',
        bytes: fileBytes,
      });

      result.synced++;
      result.details.push({
        id: note.id,
        title: note.title,
        status: 'success',
        newUrl: newPublicUrl,
      });
    } catch (err: any) {
      console.error(`Error syncing note ${note.id}:`, err);
      onProgress?.({
        current: currentIndex,
        total,
        noteTitle: note.title,
        status: 'failed',
        error: err.message,
      });
      result.failed++;
      result.details.push({
        id: note.id,
        title: note.title,
        status: 'failed',
        error: err.message,
      });
    }
  }

  return result;
}

/**
 * Checks whether a URL belongs to Cloudflare R2 storage.
 */
export function isCloudflareR2Url(url?: string | null): boolean {
  if (!url || typeof url !== 'string') return false;
  const lower = url.toLowerCase();
  const creds = getR2Credentials();
  const publicHost = (() => {
    try {
      return new URL(creds.publicUrl).hostname.toLowerCase();
    } catch {
      return '';
    }
  })();
  return (
    (publicHost && lower.includes(publicHost)) ||
    lower.includes('.r2.dev') ||
    lower.includes('.r2.cloudflarestorage.com') ||
    lower.includes('pub-a7a8e9cce7e14983a69b9c28a6487e28')
  );
}

/**
 * Extracts the R2 object key from a public or S3 endpoint R2 URL.
 */
export function extractR2ObjectKey(fileUrl?: string | null): string | null {
  if (!fileUrl || !isCloudflareR2Url(fileUrl)) return null;
  try {
    const parsed = new URL(fileUrl);
    const creds = getR2Credentials();
    let key = decodeURIComponent(parsed.pathname.replace(/^\/+/, ''));
    if (key.startsWith(`${creds.bucketName}/`)) {
      key = key.slice(creds.bucketName.length + 1);
    }
    return key && !key.includes('..') ? key : null;
  } catch {
    return null;
  }
}

/**
 * Deletes an object from Cloudflare R2 via the server-side Netlify Function,
 * with a direct S3 fallback when running outside Netlify functions.
 */
export async function deleteFileFromR2(fileUrl?: string | null): Promise<{ deleted: boolean; key?: string; error?: string }> {
  const key = extractR2ObjectKey(fileUrl);
  if (!key) {
    return { deleted: false, error: 'Not a valid Cloudflare R2 URL' };
  }

  const endpoints = ['/.netlify/functions/sync-r2', '/api/sync-r2'];
  for (const endpoint of endpoints) {
    try {
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'delete', fileUrl, key }),
      });
      const contentType = resp.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        continue;
      }
      const data = await resp.json();
      if (resp.ok && data?.success) {
        return { deleted: true, key: data.key || key };
      }
      return { deleted: false, key, error: data?.error || `Server delete failed (${resp.status})` };
    } catch {
      // Try next endpoint / fallback
    }
  }

  // Fallback: direct S3 DeleteObjectCommand
  try {
    const creds = getR2Credentials();
    const s3 = getS3Client();
    await s3.send(
      new DeleteObjectCommand({
        Bucket: creds.bucketName,
        Key: key,
      })
    );
    return { deleted: true, key };
  } catch (err: any) {
    console.error('[deleteFileFromR2] Failed:', err);
    return { deleted: false, key, error: err?.message || 'R2 deletion failed' };
  }
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

/**
 * Directly uploads a PDF/file to Cloudflare R2 (zero Supabase Storage usage & no manual sync needed).
 * 1. Requests a presigned PUT URL from /.netlify/functions/sync-r2 and uploads straight to R2 with progress.
 * 2. If browser PUT is blocked (e.g. R2 CORS not configured yet) and file <= 4.5 MB, falls back to
 *    server-side base64 upload via the same function (zero CORS issues).
 * Throws if neither route is available so caller can gracefully fall back to Supabase Storage.
 */
export async function uploadFileDirectlyToR2({
  filePath,
  file,
  onProgress,
}: {
  filePath: string;
  file: File;
  onProgress?: (percent: number) => void;
}): Promise<{ publicUrl: string; key: string }> {
  const cleanPath = filePath.replace(/^\/+/, '');
  const key = cleanPath.startsWith('study-materials/') ? cleanPath : `study-materials/${cleanPath}`;
  const contentType = file.type || 'application/pdf';
  const endpoints = ['/.netlify/functions/sync-r2', '/api/sync-r2'];

  let activeEndpoint: string | null = null;
  let presignData: { uploadUrl: string; publicUrl: string; key: string } | null = null;

  for (const endpoint of endpoints) {
    try {
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'presign', key, contentType }),
      });
      const respType = resp.headers.get('content-type') || '';
      if (!respType.includes('application/json')) continue;
      const data = await resp.json();
      if (resp.ok && data?.success && data?.uploadUrl && data?.publicUrl) {
        activeEndpoint = endpoint;
        presignData = data;
        break;
      }
    } catch {
      // try next endpoint
    }
  }

  if (!presignData || !activeEndpoint) {
    throw new Error('R2 presign endpoint unavailable');
  }

  // Attempt 1: Direct browser PUT to R2 presigned URL (supports large PDFs, live progress)
  try {
    await new Promise<void>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('PUT', presignData!.uploadUrl, true);
      xhr.setRequestHeader('Content-Type', contentType);
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable && event.total > 0) {
          const pct = Math.min(95, Math.max(2, Math.round((event.loaded / event.total) * 95)));
          onProgress?.(pct);
        }
      };
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          onProgress?.(95);
          resolve();
        } else {
          reject(new Error(`R2 direct PUT failed (${xhr.status})`));
        }
      };
      xhr.onerror = () => reject(new Error('R2 direct PUT blocked by CORS or network error'));
      xhr.ontimeout = () => reject(new Error('R2 direct PUT timed out'));
      xhr.send(file);
    });

    return { publicUrl: presignData.publicUrl, key: presignData.key };
  } catch (directErr) {
    // Attempt 2: Zero-CORS server-side base64 upload for PDFs <= 4.5 MB (Netlify body limit safe)
    const MAX_SERVER_UPLOAD_BYTES = 4.5 * 1024 * 1024;
    if (file.size <= MAX_SERVER_UPLOAD_BYTES) {
      onProgress?.(35);
      const buffer = await file.arrayBuffer();
      const fileBase64 = arrayBufferToBase64(buffer);
      onProgress?.(65);
      const resp = await fetch(activeEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'upload', key, contentType, fileBase64 }),
      });
      const respType = resp.headers.get('content-type') || '';
      if (respType.includes('application/json')) {
        const data = await resp.json();
        if (resp.ok && data?.success && data?.publicUrl) {
          onProgress?.(95);
          return { publicUrl: data.publicUrl, key: data.key || key };
        }
      }
    }
    throw directErr;
  }
}
