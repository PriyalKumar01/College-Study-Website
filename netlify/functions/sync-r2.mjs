import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';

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

export const handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 204, headers: CORS_HEADERS, body: '' };
  }

  if (event.httpMethod !== 'POST') {
    return jsonResponse(405, { success: false, error: 'Method Not Allowed' });
  }

  try {
    const body = JSON.parse(event.body || '{}');
    const result = await syncSingleFileToR2(body.fileUrl);
    return jsonResponse(200, result);
  } catch (err) {
    console.error('sync-r2 error:', err);
    return jsonResponse(500, {
      success: false,
      error: err?.message || 'Internal server error during R2 sync',
    });
  }
};
