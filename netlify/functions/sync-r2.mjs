import { S3Client, PutObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { createClient } from '@supabase/supabase-js';

// Allowed browser origins for CORS (never use '*' on privileged storage operations)
const ALLOWED_ORIGINS = new Set([
  'https://college-study.netlify.app',
  'https://www.college-study.netlify.app',
  'http://localhost:8080',
  'http://127.0.0.1:8080',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
]);

const ALLOWED_SUPABASE_HOSTS = [
  'axalbmmjqdezbkpffore.supabase.co',
  'xjxdauvimiflzbozycki.supabase.co',
];

const ALLOWED_UPLOAD_CONTENT_TYPES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
]);

const MAX_BASE64_LENGTH = 7 * 1024 * 1024; // ~5.25 MB decoded

function getR2Config() {
  const endpoint = process.env.R2_ENDPOINT;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
  const bucketName = process.env.R2_BUCKET_NAME || 'college-study-notes';
  const publicUrl = (process.env.R2_PUBLIC_URL || process.env.VITE_R2_PUBLIC_URL || '').replace(/\/+$/, '');

  if (!endpoint || !accessKeyId || !secretAccessKey || !publicUrl) {
    throw new Error('R2 server environment variables are not configured.');
  }

  return { endpoint, accessKeyId, secretAccessKey, bucketName, publicUrl };
}

function getCorsHeaders(event) {
  const reqOrigin = event?.headers?.origin || event?.headers?.Origin || '';
  const allowOrigin = ALLOWED_ORIGINS.has(reqOrigin)
    ? reqOrigin
    : 'https://college-study.netlify.app';
  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Vary': 'Origin',
    'Content-Type': 'application/json',
    'X-Content-Type-Options': 'nosniff',
  };
}

function jsonResponse(event, statusCode, payload) {
  return {
    statusCode,
    headers: getCorsHeaders(event),
    body: JSON.stringify(payload),
  };
}

function sanitizeObjectKey(rawKey) {
  const cleaned = String(rawKey || '').trim().replace(/^\/+/, '');
  if (
    !cleaned ||
    cleaned.length > 512 ||
    cleaned.includes('..') ||
    cleaned.includes('\\') ||
    cleaned.includes('\0') ||
    !/^[a-zA-Z0-9._\-\/ ()]+$/.test(cleaned)
  ) {
    throw new Error('Invalid R2 object key');
  }
  return cleaned;
}

function getSupabaseAdmin() {
  const url = process.env.SUPABASE_URL || 'https://axalbmmjqdezbkpffore.supabase.co';
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const anonKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;
  const key = serviceKey || anonKey;
  if (!key) {
    throw new Error('SUPABASE_SERVICE_ROLE_KEY or SUPABASE_ANON_KEY is not configured on server.');
  }
  return { client: createClient(url, key), hasServiceRole: Boolean(serviceKey) };
}

async function verifyCallerRole(event, requireOwner = false) {
  const authHeader = event?.headers?.authorization || event?.headers?.Authorization || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match || !match[1]) {
    return { ok: false, status: 401, error: 'Missing Authorization bearer token' };
  }
  const token = match[1].trim();
  const { client } = getSupabaseAdmin();

  const { data: userData, error: userErr } = await client.auth.getUser(token);
  if (userErr || !userData?.user?.email) {
    return { ok: false, status: 401, error: 'Invalid or expired session token' };
  }

  const email = userData.user.email.toLowerCase().trim();
  const ownerEmail = (process.env.OWNER_EMAIL || 'priyalkumar06@gmail.com').toLowerCase().trim();
  if (email === ownerEmail) {
    return { ok: true, email, role: 'owner' };
  }

  const { data: roleRow } = await client
    .from('admin_roles')
    .select('role')
    .ilike('user_email', email)
    .neq('role', 'removed')
    .maybeSingle();

  const role = roleRow?.role;
  const isOwner = role === 'owner' || role === 'super_admin';
  const isAdmin = isOwner || role === 'admin';

  if (requireOwner && !isOwner) {
    return { ok: false, status: 403, error: 'Owner privilege required for this action' };
  }
  if (!isAdmin) {
    return { ok: false, status: 403, error: 'Admin privilege required for this action' };
  }

  return { ok: true, email, role };
}

let s3Client = null;
function getS3(config) {
  if (s3Client) return s3Client;
  s3Client = new S3Client({
    region: 'auto',
    endpoint: config.endpoint,
    // Cloudflare R2 rejects AWS SDK v3 default CRC32 checksum headers on browser presigned PUT URLs
    requestChecksumCalculation: 'WHEN_REQUIRED',
    responseChecksumValidation: 'WHEN_REQUIRED',
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
  });
  return s3Client;
}

export async function syncSingleFileToR2(fileUrl) {
  if (!fileUrl || typeof fileUrl !== 'string') {
    throw new Error('Missing fileUrl');
  }

  let parsed;
  try {
    parsed = new URL(fileUrl);
  } catch {
    throw new Error('Invalid fileUrl');
  }

  if (parsed.protocol !== 'https:' || !ALLOWED_SUPABASE_HOSTS.includes(parsed.hostname)) {
    throw new Error('Unsupported source host');
  }

  const match = parsed.pathname.match(/\/storage\/v1\/object\/public\/(.*)/);
  if (!match || !match[1]) {
    throw new Error('Not a valid Supabase public storage URL');
  }

  const key = sanitizeObjectKey(decodeURIComponent(match[1]));
  const config = getR2Config();
  const encodedKey = key.split('/').map((part) => encodeURIComponent(part)).join('/');
  const newPublicUrl = `${config.publicUrl}/${encodedKey}`;

  // 1. Check if already uploaded & accessible on R2
  try {
    const [r2Head, supaHead] = await Promise.all([
      fetch(newPublicUrl, { method: 'HEAD' }).catch(() => null),
      fetch(fileUrl, { method: 'HEAD' }).catch(() => null),
    ]);

    if (r2Head && r2Head.ok) {
      const r2Len = parseInt(r2Head.headers.get('content-length') || '0', 10);
      const supaLen = supaHead && supaHead.ok ? parseInt(supaHead.headers.get('content-length') || '0', 10) : 0;

      if (r2Len > 0 && (supaLen === 0 || r2Len === supaLen)) {
        return {
          success: true,
          alreadyOnR2: true,
          newPublicUrl,
          bytes: r2Len,
          key,
        };
      }
    }
  } catch {
    // Proceed with full download + upload
  }

  // 2. Download PDF from Supabase Storage
  let buffer = null;
  let contentType = 'application/pdf';
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const resp = await fetch(fileUrl);
      if (resp.ok) {
        const ab = await resp.arrayBuffer();
        buffer = Buffer.from(ab);
        const respType = (resp.headers.get('content-type') || 'application/pdf').split(';')[0].trim();
        contentType = ALLOWED_UPLOAD_CONTENT_TYPES.has(respType) ? respType : 'application/pdf';
        break;
      }
    } catch {
      // retry
    }
    if (attempt < 3) {
      await new Promise((r) => setTimeout(r, 600 * attempt));
    }
  }

  if (!buffer || buffer.length === 0) {
    throw new Error('Failed to download file from Supabase Storage');
  }

  // 3. Upload to Cloudflare R2
  const s3 = getS3(config);
  await s3.send(
    new PutObjectCommand({
      Bucket: config.bucketName,
      Key: key,
      Body: buffer,
      ContentType: contentType,
      CacheControl: 'public, max-age=31536000, immutable',
    })
  );

  // 4. Verify uploaded object on R2 public URL
  const verifyResp = await fetch(newPublicUrl, { method: 'HEAD' }).catch(() => null);
  if (verifyResp && !verifyResp.ok && verifyResp.status !== 405) {
    throw new Error(`R2 verification failed with status ${verifyResp.status}`);
  }

  return {
    success: true,
    alreadyOnR2: false,
    newPublicUrl,
    bytes: buffer.length,
    key,
  };
}

export async function deleteSingleFileFromR2({ fileUrl, key: rawKey }) {
  const config = getR2Config();
  let key = '';

  if (rawKey) {
    key = sanitizeObjectKey(rawKey);
  } else if (fileUrl && typeof fileUrl === 'string') {
    let parsed;
    try {
      parsed = new URL(fileUrl);
    } catch {
      throw new Error('Invalid fileUrl for deletion');
    }

    const publicHost = new URL(config.publicUrl).hostname;
    const endpointHost = new URL(config.endpoint).hostname;
    if (parsed.hostname !== publicHost && parsed.hostname !== endpointHost) {
      throw new Error('Unsupported R2 host for deletion');
    }

    let extracted = decodeURIComponent(parsed.pathname.replace(/^\/+/, ''));
    if (extracted.startsWith(`${config.bucketName}/`)) {
      extracted = extracted.slice(config.bucketName.length + 1);
    }
    key = sanitizeObjectKey(extracted);
  } else {
    throw new Error('Missing R2 object key');
  }

  const s3 = getS3(config);
  await s3.send(
    new DeleteObjectCommand({
      Bucket: config.bucketName,
      Key: key,
    })
  );

  return {
    success: true,
    deleted: true,
    key,
  };
}

export async function createR2PresignedUpload({ key: rawKey, contentType = 'application/pdf' }) {
  const config = getR2Config();
  const cleanKey = sanitizeObjectKey(rawKey);
  const safeContentType = ALLOWED_UPLOAD_CONTENT_TYPES.has(contentType) ? contentType : 'application/pdf';
  const key = cleanKey.startsWith('study-materials/') ? cleanKey : `study-materials/${cleanKey}`;
  const encodedKey = key.split('/').map((part) => encodeURIComponent(part)).join('/');
  const publicUrl = `${config.publicUrl}/${encodedKey}`;
  const s3 = getS3(config);

  const uploadUrl = await getSignedUrl(
    s3,
    new PutObjectCommand({
      Bucket: config.bucketName,
      Key: key,
      ContentType: safeContentType,
      CacheControl: 'public, max-age=31536000, immutable',
    }),
    { expiresIn: 1800 }
  );

  return {
    success: true,
    uploadUrl,
    publicUrl,
    key,
    contentType: safeContentType,
  };
}

export async function uploadBase64ToR2({ key: rawKey, contentType = 'application/pdf', fileBase64 }) {
  const config = getR2Config();
  const cleanKey = sanitizeObjectKey(rawKey);
  const safeContentType = ALLOWED_UPLOAD_CONTENT_TYPES.has(contentType) ? contentType : 'application/pdf';

  if (!fileBase64 || typeof fileBase64 !== 'string') {
    throw new Error('Missing fileBase64 payload');
  }
  if (fileBase64.length > MAX_BASE64_LENGTH) {
    throw new Error('Payload exceeds maximum upload limit (5 MB)');
  }

  const key = cleanKey.startsWith('study-materials/') ? cleanKey : `study-materials/${cleanKey}`;
  const buffer = Buffer.from(fileBase64, 'base64');
  if (buffer.length === 0) {
    throw new Error('Empty upload buffer');
  }

  const s3 = getS3(config);
  await s3.send(
    new PutObjectCommand({
      Bucket: config.bucketName,
      Key: key,
      Body: buffer,
      ContentType: safeContentType,
      CacheControl: 'public, max-age=31536000, immutable',
    })
  );

  const encodedKey = key.split('/').map((part) => encodeURIComponent(part)).join('/');
  return {
    success: true,
    publicUrl: `${config.publicUrl}/${encodedKey}`,
    key,
    bytes: buffer.length,
  };
}

export const handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 204, headers: getCorsHeaders(event), body: '' };
  }

  if (event.httpMethod !== 'POST') {
    return jsonResponse(event, 405, { success: false, error: 'Method Not Allowed' });
  }

  try {
    let body;
    try {
      body = JSON.parse(event.body || '{}');
    } catch {
      return jsonResponse(event, 400, { success: false, error: 'Invalid JSON body' });
    }

    const action = body.action || 'sync';
    const requireOwner = action === 'delete';

    const auth = await verifyCallerRole(event, requireOwner);
    if (!auth.ok) {
      return jsonResponse(event, auth.status, { success: false, error: auth.error });
    }

    if (action === 'delete') {
      const result = await deleteSingleFileFromR2({ fileUrl: body.fileUrl, key: body.key });
      return jsonResponse(event, 200, result);
    }
    if (action === 'presign') {
      const result = await createR2PresignedUpload({ key: body.key, contentType: body.contentType });
      return jsonResponse(event, 200, result);
    }
    if (action === 'upload') {
      const result = await uploadBase64ToR2({
        key: body.key,
        contentType: body.contentType,
        fileBase64: body.fileBase64,
      });
      return jsonResponse(event, 200, result);
    }
    if (action === 'sync') {
      const result = await syncSingleFileToR2(body.fileUrl);
      return jsonResponse(event, 200, result);
    }

    return jsonResponse(event, 400, { success: false, error: 'Unsupported action' });
  } catch (err) {
    console.error('sync-r2 error:', err?.message || err);
    return jsonResponse(event, 500, {
      success: false,
      error: 'Internal server error during R2 operation',
    });
  }
};
