import { S3Client, PutObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

function getR2Config() {
  const endpoint =
    process.env.R2_ENDPOINT ||
    process.env.VITE_R2_ENDPOINT ||
    'https://0e29ff67bb5ea79e31b85e677e5de3eb.r2.cloudflarestorage.com';
  const accessKeyId =
    process.env.R2_ACCESS_KEY_ID ||
    process.env.VITE_R2_ACCESS_KEY_ID ||
    '05edaddd4549070d37c45b2f058a5abf';
  const secretAccessKey =
    process.env.R2_SECRET_ACCESS_KEY ||
    process.env.VITE_R2_SECRET_ACCESS_KEY ||
    '905b2538315146f46266f8c616108a4a33bd97dff01669b4f35cae1c8c6d6465';
  const bucketName =
    process.env.R2_BUCKET_NAME ||
    process.env.VITE_R2_BUCKET_NAME ||
    'college-study-notes';
  const publicUrl = (
    process.env.VITE_R2_PUBLIC_URL ||
    process.env.R2_PUBLIC_URL ||
    'https://pub-a7a8e9cce7e14983a69b9c28a6487e28.r2.dev'
  ).replace(/\/+$/, '');

  return { endpoint, accessKeyId, secretAccessKey, bucketName, publicUrl };
}

let s3Client = null;
function getS3(config) {
  if (s3Client) return s3Client;
  s3Client = new S3Client({
    region: 'auto',
    endpoint: config.endpoint,
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
  });
  return s3Client;
}

const ALLOWED_SUPABASE_HOSTS = [
  'axalbmmjqdezbkpffore.supabase.co',
  'xjxdauvimiflzbozycki.supabase.co',
];

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Content-Type': 'application/json',
};

function jsonResponse(statusCode, payload) {
  return {
    statusCode,
    headers: CORS_HEADERS,
    body: JSON.stringify(payload),
  };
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

  if (!ALLOWED_SUPABASE_HOSTS.includes(parsed.hostname)) {
    throw new Error(`Unsupported source host: ${parsed.hostname}`);
  }

  const match = parsed.pathname.match(/\/storage\/v1\/object\/public\/(.*)/);
  if (!match || !match[1]) {
    throw new Error('Not a valid Supabase public storage URL');
  }

  const key = decodeURIComponent(match[1]);
  const config = getR2Config();
  const encodedKey = key.split('/').map((part) => encodeURIComponent(part)).join('/');
  const newPublicUrl = `${config.publicUrl}/${encodedKey}`;

  // 1. Check if already uploaded & accessible on R2 (server-side HEAD, zero browser CORS issue)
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
        contentType = resp.headers.get('content-type') || 'application/pdf';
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
    throw new Error('Failed to download PDF from Supabase Storage');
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
  let key = typeof rawKey === 'string' ? rawKey.trim().replace(/^\/+/, '') : '';

  if (!key && fileUrl && typeof fileUrl === 'string') {
    let parsed;
    try {
      parsed = new URL(fileUrl);
    } catch {
      throw new Error('Invalid fileUrl for deletion');
    }

    const publicHost = new URL(config.publicUrl).hostname;
    const endpointHost = new URL(config.endpoint).hostname;
    const isAllowedHost =
      parsed.hostname === publicHost ||
      parsed.hostname === endpointHost ||
      parsed.hostname.endsWith('.r2.dev') ||
      parsed.hostname.endsWith('.r2.cloudflarestorage.com');

    if (!isAllowedHost) {
      throw new Error(`Unsupported R2 host for deletion: ${parsed.hostname}`);
    }

    key = decodeURIComponent(parsed.pathname.replace(/^\/+/, ''));
    // Strip bucket prefix if URL came from r2.cloudflarestorage.com/<bucket>/<key>
    if (key.startsWith(`${config.bucketName}/`)) {
      key = key.slice(config.bucketName.length + 1);
    }
  }

  if (!key || key.includes('..')) {
    throw new Error('Missing or invalid R2 object key');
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
  const cleanKey = String(rawKey || '').trim().replace(/^\/+/, '');
  if (!cleanKey || cleanKey.includes('..')) {
    throw new Error('Invalid R2 upload key');
  }
  const key = cleanKey.startsWith('study-materials/') ? cleanKey : `study-materials/${cleanKey}`;
  const encodedKey = key.split('/').map((part) => encodeURIComponent(part)).join('/');
  const publicUrl = `${config.publicUrl}/${encodedKey}`;
  const s3 = getS3(config);

  const uploadUrl = await getSignedUrl(
    s3,
    new PutObjectCommand({
      Bucket: config.bucketName,
      Key: key,
      ContentType: contentType || 'application/pdf',
      CacheControl: 'public, max-age=31536000, immutable',
    }),
    { expiresIn: 900 }
  );

  return {
    success: true,
    uploadUrl,
    publicUrl,
    key,
  };
}

export async function uploadBase64ToR2({ key: rawKey, contentType = 'application/pdf', fileBase64 }) {
  const config = getR2Config();
  const cleanKey = String(rawKey || '').trim().replace(/^\/+/, '');
  if (!cleanKey || cleanKey.includes('..')) {
    throw new Error('Invalid R2 upload key');
  }
  if (!fileBase64 || typeof fileBase64 !== 'string') {
    throw new Error('Missing fileBase64 payload');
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
      ContentType: contentType || 'application/pdf',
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
    return { statusCode: 204, headers: CORS_HEADERS, body: '' };
  }

  if (event.httpMethod !== 'POST') {
    return jsonResponse(405, { success: false, error: 'Method Not Allowed' });
  }

  try {
    const body = JSON.parse(event.body || '{}');
    if (body.action === 'delete') {
      const result = await deleteSingleFileFromR2({ fileUrl: body.fileUrl, key: body.key });
      return jsonResponse(200, result);
    }
    if (body.action === 'presign') {
      const result = await createR2PresignedUpload({ key: body.key, contentType: body.contentType });
      return jsonResponse(200, result);
    }
    if (body.action === 'upload') {
      const result = await uploadBase64ToR2({
        key: body.key,
        contentType: body.contentType,
        fileBase64: body.fileBase64,
      });
      return jsonResponse(200, result);
    }
    const result = await syncSingleFileToR2(body.fileUrl);
    return jsonResponse(200, result);
  } catch (err) {
    console.error('sync-r2 error:', err);
    return jsonResponse(500, {
      success: false,
      error: err?.message || 'Internal server error during R2 operation',
    });
  }
};
