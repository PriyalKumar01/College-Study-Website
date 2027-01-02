/**
 * StudyHub Cloudflare R2 Sync Utility (Secure Server-Proxied)
 * SECURITY: All R2 S3 credentials live strictly on the server (Netlify Function env vars).
 * Browser code NEVER embeds AWS S3 SDK or R2 access/secret keys.
 */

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

function getR2PublicConfig() {
  const envMeta = (import.meta as any).env || {};
  const bucketName = envMeta.VITE_R2_BUCKET_NAME || 'college-study-notes';
  const publicUrl = (
    envMeta.VITE_R2_PUBLIC_URL || 'https://pub-a7a8e9cce7e14983a69b9c28a6487e28.r2.dev'
  ).replace(/\/+$/, '');
  return { bucketName, publicUrl };
}

async function getAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const { data } = await supabase.auth.getSession();
  const token = data?.session?.access_token;
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}

interface ServerSyncResponse {
  supported: boolean;
  newPublicUrl?: string;
  bytes?: number;
  alreadyOnR2?: boolean;
  error?: string;
}

async function syncFileViaServerEndpoint(fileUrl: string): Promise<ServerSyncResponse> {
  const endpoints = ['/.netlify/functions/sync-r2', '/api/sync-r2'];
  const headers = await getAuthHeaders();

  for (const endpoint of endpoints) {
    try {
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify({ action: 'sync', fileUrl }),
      });

      const contentType = resp.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) continue;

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
      // Try next endpoint
    }
  }

  return { supported: false };
}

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

    return (data || []).filter((n) => n.file_url && n.file_url.includes('supabase.co'));
  } catch (err) {
    console.error('getPendingR2SyncNotes error:', err);
    return [];
  }
}

export async function syncRecentNotesToCloudflareR2(
  onProgress?: (progress: R2SyncProgress) => void
): Promise<R2SyncResult> {
  const pendingNotes = await getPendingR2SyncNotes();
  const total = pendingNotes.length;
  const result: R2SyncResult = { total, synced: 0, failed: 0, skipped: 0, details: [] };
  if (total === 0) return result;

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
      onProgress?.({ current: currentIndex, total, noteTitle: note.title, status: 'uploading' });

      const serverRes = await syncFileViaServerEndpoint(note.file_url);
      if (!serverRes.supported) {
        throw new Error('Server R2 sync endpoint is unavailable.');
      }
      if (serverRes.error || !serverRes.newPublicUrl) {
        throw new Error(serverRes.error || 'Server R2 sync failed.');
      }

      const newPublicUrl = serverRes.newPublicUrl;
      const fileBytes = serverRes.bytes || 0;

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

      if (dbErr) throw new Error(`Database update failed: ${dbErr.message}`);
      if (!updatedRows || updatedRows.length === 0) {
        throw new Error('Permission denied updating note URL in database (0 rows updated).');
      }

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
      result.details.push({ id: note.id, title: note.title, status: 'success', newUrl: newPublicUrl });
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
      result.details.push({ id: note.id, title: note.title, status: 'failed', error: err.message });
    }
  }

  return result;
}

export function isCloudflareR2Url(url?: string | null): boolean {
  if (!url || typeof url !== 'string') return false;
  const lower = url.toLowerCase();
  const { publicUrl } = getR2PublicConfig();
  const publicHost = (() => {
    try {
      return new URL(publicUrl).hostname.toLowerCase();
    } catch {
      return '';
    }
  })();
  return (
    Boolean(publicHost && lower.includes(publicHost)) ||
    lower.includes('.r2.dev') ||
    lower.includes('.r2.cloudflarestorage.com')
  );
}

export function extractR2ObjectKey(fileUrl?: string | null): string | null {
  if (!fileUrl || !isCloudflareR2Url(fileUrl)) return null;
  try {
    const parsed = new URL(fileUrl);
    const { bucketName } = getR2PublicConfig();
    let key = decodeURIComponent(parsed.pathname.replace(/^\/+/, ''));
    if (key.startsWith(`${bucketName}/`)) {
      key = key.slice(bucketName.length + 1);
    }
    return key && !key.includes('..') ? key : null;
  } catch {
    return null;
  }
}

export async function deleteFileFromR2(fileUrl?: string | null): Promise<{ deleted: boolean; key?: string; error?: string }> {
  const key = extractR2ObjectKey(fileUrl);
  if (!key) {
    return { deleted: false, error: 'Not a valid Cloudflare R2 URL' };
  }

  const headers = await getAuthHeaders();
  const endpoints = ['/.netlify/functions/sync-r2', '/api/sync-r2'];
  for (const endpoint of endpoints) {
    try {
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify({ action: 'delete', fileUrl, key }),
      });
      const contentType = resp.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) continue;
      const data = await resp.json();
      if (resp.ok && data?.success) {
        return { deleted: true, key: data.key || key };
      }
      return { deleted: false, key, error: data?.error || `Server delete failed (${resp.status})` };
    } catch {
      // Try next endpoint
    }
  }

  return { deleted: false, key, error: 'R2 delete endpoint unavailable' };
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

async function requestR2Presign({
  key,
  contentType,
  endpoints,
}: {
  key: string;
  contentType: string;
  endpoints: string[];
}): Promise<{
  activeEndpoint: string;
  presignData: { uploadUrl: string; publicUrl: string; key: string; contentType?: string };
}> {
  let headers = await getAuthHeaders();
  let lastErr = 'R2 presign endpoint unavailable or unauthorized';
  let refreshedSession = false;

  for (let attempt = 1; attempt <= 2; attempt++) {
    for (const endpoint of endpoints) {
      try {
        const resp = await fetch(endpoint, {
          method: 'POST',
          headers,
          body: JSON.stringify({ action: 'presign', key, contentType }),
        });
        const respType = resp.headers.get('content-type') || '';
        if (!respType.includes('application/json')) continue;
        const data = await resp.json();
        if (resp.ok && data?.success && data?.uploadUrl && data?.publicUrl) {
          return { activeEndpoint: endpoint, presignData: data };
        }
        if (resp.status === 401 && !refreshedSession) {
          refreshedSession = true;
          const { data: refreshData } = await supabase.auth.refreshSession().catch(() => ({ data: null }));
          if (refreshData?.session?.access_token) {
            headers = {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${refreshData.session.access_token}`,
            };
          }
        }
        lastErr = data?.error || `R2 presign failed (${resp.status})`;
      } catch (err: any) {
        lastErr = err?.message || 'R2 presign network error';
      }
    }
    if (attempt < 2) {
      await new Promise((r) => setTimeout(r, 800 * attempt));
    }
  }

  throw new Error(lastErr);
}

export async function uploadFileDirectlyToR2({
  filePath,
  file,
  onProgress,
  maxRetries = 3,
}: {
  filePath: string;
  file: File;
  onProgress?: (percent: number) => void;
  maxRetries?: number;
}): Promise<{ publicUrl: string; key: string }> {
  const cleanPath = filePath.replace(/^\/+/, '');
  const key = cleanPath.startsWith('study-materials/') ? cleanPath : `study-materials/${cleanPath}`;
  const contentType = file.type || 'application/pdf';
  const endpoints = ['/.netlify/functions/sync-r2', '/api/sync-r2'];

  let lastDirectErr: Error = new Error('R2 direct PUT failed');
  let activeEndpoint: string | null = null;
  let finalPublicUrl = '';
  let finalKey = key;
  let finalContentType = contentType;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const presigned = await requestR2Presign({ key, contentType, endpoints });
      activeEndpoint = presigned.activeEndpoint;
      finalPublicUrl = presigned.presignData.publicUrl;
      finalKey = presigned.presignData.key;
      finalContentType = presigned.presignData.contentType || contentType;

      await new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('PUT', presigned.presignData.uploadUrl, true);
        xhr.timeout = 30 * 60 * 1000; // 30 minutes for very large owner PDFs
        xhr.setRequestHeader('Content-Type', finalContentType);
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
            const detail = (xhr.responseText || '').slice(0, 160).replace(/\s+/g, ' ').trim();
            reject(new Error(`R2 direct PUT failed (${xhr.status})${detail ? `: ${detail}` : ''}`));
          }
        };
        xhr.onerror = () => reject(new Error('R2 direct PUT blocked by CORS or network error'));
        xhr.ontimeout = () => reject(new Error('R2 direct PUT timed out'));
        xhr.send(file);
      });

      return { publicUrl: finalPublicUrl, key: finalKey };
    } catch (directErr: any) {
      lastDirectErr = directErr instanceof Error ? directErr : new Error(String(directErr));
      console.warn(`[uploadFileDirectlyToR2] Attempt ${attempt}/${maxRetries} failed:`, lastDirectErr.message);
      if (attempt < maxRetries) {
        onProgress?.(2);
        await new Promise((r) => setTimeout(r, 1500 * attempt));
      }
    }
  }

  const MAX_SERVER_UPLOAD_BYTES = 4.5 * 1024 * 1024;
  if (activeEndpoint && file.size <= MAX_SERVER_UPLOAD_BYTES) {
    const headers = await getAuthHeaders();
    onProgress?.(35);
    const buffer = await file.arrayBuffer();
    const fileBase64 = arrayBufferToBase64(buffer);
    onProgress?.(65);
    const resp = await fetch(activeEndpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify({ action: 'upload', key: finalKey, contentType: finalContentType, fileBase64 }),
    });
    const respType = resp.headers.get('content-type') || '';
    if (respType.includes('application/json')) {
      const data = await resp.json();
      if (resp.ok && data?.success && data?.publicUrl) {
        onProgress?.(95);
        return { publicUrl: data.publicUrl, key: data.key || finalKey };
      }
    }
  }

  throw lastDirectErr;
}
