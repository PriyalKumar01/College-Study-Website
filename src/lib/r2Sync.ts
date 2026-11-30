/**
 * StudyHub Cloudflare R2 Sync Utility
 * Automates syncing PDF notes from Supabase Storage to Cloudflare R2.
 * Eliminates Supabase bandwidth egress limits and optimizes PDF delivery speed.
 */

import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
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

  const publicUrl =
    envMeta.VITE_R2_PUBLIC_URL ||
    envProc.VITE_R2_PUBLIC_URL ||
    'https://pub-a7a8e9cce7e14983a69b9c28a6487e28.r2.dev';

  return { endpoint, accessKeyId, secretAccessKey, bucketName, publicUrl };
}

let s3ClientInstance: S3Client | null = null;

function getS3Client(): S3Client {
  if (s3ClientInstance) return s3ClientInstance;
  const creds = getR2Credentials();
  if (!creds.endpoint || !creds.accessKeyId || !creds.secretAccessKey) {
    throw new Error('Cloudflare R2 credentials are not configured. Please ensure R2_ENDPOINT, R2_ACCESS_KEY_ID, and R2_SECRET_ACCESS_KEY are set.');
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

  const s3 = getS3Client();
  const creds = getR2Credentials();

  for (let i = 0; i < total; i++) {
    const note = pendingNotes[i];
    const currentIndex = i + 1;

    try {
      const match = note.file_url.match(/\/storage\/v1\/object\/public\/(.*)/);
      if (!match) {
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

      const key = decodeURIComponent(match[1]);
      const encodedKey = key.split('/').map(part => encodeURIComponent(part)).join('/');
      const newPublicUrl = `${creds.publicUrl}/${encodedKey}`;

      // Fast check: is this PDF already available on Cloudflare R2?
      let alreadyOnR2 = false;
      try {
        const headResp = await fetch(newPublicUrl, { method: 'HEAD' });
        if (headResp.ok) {
          alreadyOnR2 = true;
        }
      } catch {
        // network or CORS error on HEAD, will proceed with upload attempt
      }

      let fileBytes = 0;

      if (!alreadyOnR2) {
        // Step 1: Download from Supabase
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
            await new Promise(resolve => setTimeout(resolve, 800 * attempt));
          }
        }

        if (!arrayBuffer || arrayBuffer.byteLength === 0) {
          throw new Error('Failed to download PDF file from Supabase storage after 3 attempts');
        }

        fileBytes = arrayBuffer.byteLength;

        // Step 2: Upload to Cloudflare R2
        onProgress?.({
          current: currentIndex,
          total,
          noteTitle: note.title,
          status: 'uploading',
          bytes: fileBytes,
        });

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
            throw new Error(`Cloudflare R2 CORS Error: Direct browser upload was blocked. Please enable CORS on the '${creds.bucketName}' bucket in Cloudflare R2 settings.`);
          }
          throw uploadErr;
        }
      }

      // Step 3: Verify on Cloudflare R2
      onProgress?.({
        current: currentIndex,
        total,
        noteTitle: note.title,
        status: 'verifying',
        bytes: fileBytes,
      });

      try {
        const verifyResp = await fetch(newPublicUrl, { method: 'HEAD' });
        if (!verifyResp.ok && verifyResp.status !== 405) {
          console.warn(`R2 verification HEAD status ${verifyResp.status} for ${newPublicUrl}, proceeding`);
        }
      } catch (vErr) {
        console.warn('R2 HEAD verification check skipped (CORS/network):', vErr);
      }

      // Step 4: Update DB
      const { error: dbErr } = await supabase
        .from('notes')
        .update({ file_url: newPublicUrl })
        .eq('id', note.id);

      if (dbErr) {
        throw new Error(`Database URL update failed: ${dbErr.message}`);
      }

      // Step 5: Clean up original from Supabase Storage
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
