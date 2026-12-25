import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import JSZip from "https://esm.sh/jszip@3.10.1";
import { extractText, getDocumentProxy } from "https://esm.sh/unpdf@0.12.1";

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

const MAX_EXTRACTED_CHARS = 14000;
const MAX_BASE64_LENGTH = 14 * 1024 * 1024; // ~10.5 MB decoded
const MAX_DECOMPRESSED_XML_BYTES = 8 * 1024 * 1024; // ZIP bomb guard

function cleanText(text: string): string {
  return text
    .replace(/\r\n/g, "\n")
    .replace(/(\b[A-Za-z]{2,})-\n([A-Za-z]{2,}\b)/g, "$1$2")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

async function hashToken(token: string): Promise<string> {
  const msgUint8 = new TextEncoder().encode(token);
  const hashBuffer = await crypto.subtle.digest("SHA-256", msgUint8);
  return Array.from(new Uint8Array(hashBuffer)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function verifyCaller(req: Request, sessionToken?: string): Promise<boolean> {
  // 1. Check valid Supabase JWT
  const authHeader = req.headers.get("Authorization") || "";
  if (/^Bearer\s+/i.test(authHeader)) {
    const jwt = authHeader.replace(/^Bearer\s+/i, "").trim();
    if (jwt && jwt.split(".").length === 3) {
      const { data: { user } } = await supabaseAdmin.auth.getUser(jwt).catch(() => ({ data: { user: null } }));
      if (user?.id) return true;
    }
  }
  // 2. Check DB-backed ai_sessions token
  if (typeof sessionToken === "string" && sessionToken.length >= 32 && sessionToken.length <= 256) {
    const tokenHash = await hashToken(sessionToken);
    const { data } = await supabaseAdmin
      .from("ai_sessions")
      .select("token_hash")
      .eq("token_hash", tokenHash)
      .gt("expires_at", new Date().toISOString())
      .maybeSingle();
    if (data) return true;
  }
  return false;
}

serve(async (req) => {
  const corsHeaders = getCorsHeaders(req);
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const body = await req.json();
    const { fileBase64, fileName = "file.pdf", mimeType, sessionToken } = body || {};

    const authorized = await verifyCaller(req, sessionToken);
    if (!authorized) {
      return new Response(
        JSON.stringify({ success: false, error: "Authentication required" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!fileBase64 || typeof fileBase64 !== "string") {
      return new Response(
        JSON.stringify({ error: "fileBase64 is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Check payload size BEFORE decoding into memory (prevents OOM DoS)
    if (fileBase64.length > MAX_BASE64_LENGTH) {
      return new Response(
        JSON.stringify({ error: "File exceeds 10MB limit" }),
        { status: 413, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const binaryStr = atob(fileBase64);
    const bytes = new Uint8Array(binaryStr.length);
    for (let i = 0; i < binaryStr.length; i++) {
      bytes[i] = binaryStr.charCodeAt(i);
    }

    if (bytes.length > 10 * 1024 * 1024) {
      return new Response(
        JSON.stringify({ error: "File exceeds 10MB limit" }),
        { status: 413, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const geminiKey = Deno.env.get("GEMINI_API_KEY");
    const lowerName = String(fileName).toLowerCase();
    let extractedText = "";
    let pageCount = 1;
    let usedOcr = false;

    if (lowerName.endsWith(".pdf") || mimeType === "application/pdf") {
      let pages: string[] = [];
      try {
        const pdf = await getDocumentProxy(bytes);
        const res = await extractText(pdf, { mergePages: false });
        pageCount = res.totalPages;
        pages = res.text.map((t) => cleanText(t || ""));
      } catch (pdfErr) {
        console.warn("Direct PDF extract warning in rag-extract:", pdfErr);
      }

      const totalChars = pages.join("").length;
      if (totalChars < 60 && geminiKey) {
        usedOcr = true;
        try {
          const resp = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent?key=${geminiKey}`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                contents: [{
                  role: "user",
                  parts: [
                    { inlineData: { mimeType: "application/pdf", data: fileBase64 } },
                    { text: "Transcribe all text from this document accurately, preserving headings, questions, and formulas. No commentary." },
                  ],
                }],
                generationConfig: { maxOutputTokens: 3000, temperature: 0.1 },
              }),
            }
          );
          if (resp.ok) {
            const data = await resp.json();
            extractedText = data.candidates?.[0]?.content?.parts?.[0]?.text || "";
          }
        } catch (ocrErr) {
          console.error("Gemini OCR error in rag-extract:", ocrErr);
        }
      } else {
        extractedText = pages.map((p, idx) => `[Page ${idx + 1}]\n${p}`).join("\n\n");
      }
    } else if (lowerName.endsWith(".docx")) {
      try {
        const zip = await JSZip.loadAsync(bytes);
        const entry = zip.file("word/document.xml");
        if (entry) {
          const xmlBytes = await entry.async("uint8array");
          if (xmlBytes.byteLength > MAX_DECOMPRESSED_XML_BYTES) {
            return new Response(
              JSON.stringify({ success: false, error: "DOCX content exceeds safety limit" }),
              { status: 413, headers: { ...corsHeaders, "Content-Type": "application/json" } }
            );
          }
          const docXml = new TextDecoder("utf-8").decode(xmlBytes);
          const raw = docXml.replace(/<\/w:p>/gi, "\n\n").replace(/<[^>]+>/g, " ");
          extractedText = cleanText(raw);
        }
      } catch (docxErr) {
        console.error("DOCX extraction error in rag-extract:", docxErr);
      }
    } else if (
      lowerName.endsWith(".png") ||
      lowerName.endsWith(".jpg") ||
      lowerName.endsWith(".jpeg") ||
      lowerName.endsWith(".webp") ||
      (typeof mimeType === "string" && mimeType.startsWith("image/"))
    ) {
      if (geminiKey) {
        usedOcr = true;
        const imgMime = mimeType || (lowerName.endsWith(".png") ? "image/png" : "image/jpeg");
        const resp = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent?key=${geminiKey}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [{
                role: "user",
                parts: [
                  { inlineData: { mimeType: imgMime, data: fileBase64 } },
                  { text: "Transcribe all text, notes, equations, and tables in this image accurately." },
                ],
              }],
              generationConfig: { maxOutputTokens: 2500, temperature: 0.1 },
            }),
          }
        );
        if (resp.ok) {
          const data = await resp.json();
          extractedText = data.candidates?.[0]?.content?.parts?.[0]?.text || "";
        }
      }
    } else {
      extractedText = cleanText(new TextDecoder("utf-8").decode(bytes));
    }

    if (!extractedText.trim()) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Could not extract readable text from the attached file.",
        }),
        { status: 422, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const safeText = extractedText.slice(0, MAX_EXTRACTED_CHARS);
    return new Response(
      JSON.stringify({
        success: true,
        fileName: String(fileName).slice(0, 120),
        pageCount,
        usedOcr,
        text: safeText,
        characterCount: safeText.length,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err: unknown) {
    console.error("rag-extract exception:", err instanceof Error ? err.message : err);
    return new Response(
      JSON.stringify({ success: false, error: "File extraction failed" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
