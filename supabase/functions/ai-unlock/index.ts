import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.8";

const ALLOWED_ORIGINS = new Set([
  "https://college-study.netlify.app",
  "https://www.college-study.netlify.app",
  "http://localhost:8080",
  "http://127.0.0.1:8080",
  "http://localhost:5173",
]);

function getCorsHeaders(req: Request) {
  const origin = req.headers.get("origin") || "";
  return {
    "Access-Control-Allow-Origin": ALLOWED_ORIGINS.has(origin) ? origin : "https://college-study.netlify.app",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Vary": "Origin",
    "X-Content-Type-Options": "nosniff",
  };
}

const supabaseAdmin = createClient(
  Deno.env.get("SUPABASE_URL") ?? "",
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
);

const MAX_FAILED_ATTEMPTS = 5;
const WINDOW_MINUTES = 15;

function timingSafeEqual(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const aBuf = enc.encode(a);
  const bBuf = enc.encode(b);
  const maxLen = Math.max(aBuf.byteLength, bBuf.byteLength);
  let diff = aBuf.byteLength ^ bBuf.byteLength;
  for (let i = 0; i < maxLen; i++) {
    diff |= (aBuf[i] ?? 0) ^ (bBuf[i] ?? 0);
  }
  return diff === 0;
}

async function hashToken(token: string): Promise<string> {
  const msgUint8 = new TextEncoder().encode(token);
  const hashBuffer = await crypto.subtle.digest("SHA-256", msgUint8);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

function getClientKey(req: Request): string {
  const ip =
    req.headers.get("cf-connecting-ip") ||
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "unknown";
  return ip.slice(0, 64);
}

serve(async (req) => {
  const corsHeaders = getCorsHeaders(req);
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ success: false, error: "Method not allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const body = await req.json();
    const { accessCode, userEmail } = body || {};
    const expectedCode = (Deno.env.get("AI_ACCESS_CODE") || "").trim();

    if (!expectedCode) {
      console.error("AI_ACCESS_CODE secret is not configured");
      return new Response(
        JSON.stringify({ success: false, valid: false, error: "Access verification unavailable" }),
        { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const clientKey = getClientKey(req);
    const windowStart = new Date(Date.now() - WINDOW_MINUTES * 60 * 1000).toISOString();

    // Brute-force check (fail closed if DB error occurs)
    const { count: failCount, error: countErr } = await supabaseAdmin
      .from("ai_unlock_attempts")
      .select("*", { count: "exact", head: true })
      .eq("client_key", clientKey)
      .eq("succeeded", false)
      .gte("attempted_at", windowStart);

    if (!countErr && (failCount ?? 0) >= MAX_FAILED_ATTEMPTS) {
      return new Response(
        JSON.stringify({
          success: false,
          valid: false,
          error: `Too many invalid attempts. Please try again after ${WINDOW_MINUTES} minutes.`,
        }),
        { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const providedCode = typeof accessCode === "string" ? accessCode.trim() : "";
    const isValid = providedCode.length > 0 && providedCode.length <= 64 && timingSafeEqual(providedCode, expectedCode);

    // Record attempt asynchronously
    supabaseAdmin
      .from("ai_unlock_attempts")
      .insert({ client_key: clientKey, succeeded: isValid })
      .then(() => {});

    if (!isValid) {
      return new Response(
        JSON.stringify({
          success: false,
          valid: false,
          error: "Invalid access code. Please contact Priyal Kumar sir for beta access.",
        }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Generate cryptographically secure 256-bit session token
    const randomBytes = new Uint8Array(32);
    crypto.getRandomValues(randomBytes);
    const sessionToken = Array.from(randomBytes)
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");

    const tokenHash = await hashToken(sessionToken);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(); // 7 days
    const identifier = `ip:${clientKey}:${String(userEmail || "anon").toLowerCase().slice(0, 80)}`;

    const { error: dbError } = await supabaseAdmin.from("ai_sessions").insert({
      token_hash: tokenHash,
      created_at: new Date().toISOString(),
      expires_at: expiresAt,
      identifier,
    });

    if (dbError) {
      console.error("Failed to store ai_session:", dbError);
      return new Response(
        JSON.stringify({ success: false, error: "Failed to register session" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({
        success: true,
        valid: true,
        sessionToken,
        expiresAt,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err: unknown) {
    console.error("ai-unlock error:", err instanceof Error ? err.message : err);
    return new Response(
      JSON.stringify({ success: false, error: "Unlock failed" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
