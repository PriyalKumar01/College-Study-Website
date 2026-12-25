import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const ALLOWED_ORIGINS = new Set([
  "https://college-study.netlify.app",
  "https://www.college-study.netlify.app",
  "http://localhost:8080",
  "http://127.0.0.1:8080",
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

async function verifyAdminCaller(authHeader: string | null): Promise<boolean> {
  if (!authHeader || !/^Bearer\s+/i.test(authHeader)) return false;
  const token = authHeader.replace(/^Bearer\s+/i, "").trim();
  if (!token) return false;
  const { data: { user }, error } = await supabaseAdmin.auth.getUser(token).catch(() => ({
    data: { user: null },
    error: new Error("auth error"),
  }));
  if (error || !user?.email) return false;
  const email = user.email.toLowerCase().trim();
  if (email === "priyalkumar06@gmail.com") return true;
  const { data } = await supabaseAdmin
    .from("admin_roles")
    .select("role")
    .ilike("user_email", email)
    .in("role", ["owner", "super_admin", "admin"])
    .maybeSingle();
  return Boolean(data);
}

const EMBEDDING_DIMENSION = 768;
const EMBEDDING_MODEL = "gemini-embedding-001";
const FALLBACK_EMBEDDING_MODEL = "gemini-embedding-2";

async function getGeminiEmbedding(text: string, apiKey: string): Promise<number[]> {
  const models = [EMBEDDING_MODEL, FALLBACK_EMBEDDING_MODEL];
  let lastError: unknown = null;

  for (const model of models) {
    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:embedContent?key=${apiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            model: `models/${model}`,
            content: { parts: [{ text }] },
            taskType: "RETRIEVAL_DOCUMENT",
            outputDimensionality: EMBEDDING_DIMENSION,
          }),
        }
      );

      if (response.ok) {
        const data = await response.json();
        const values = data.embedding?.values;
        if (Array.isArray(values) && values.length > 0) {
          return values.slice(0, EMBEDDING_DIMENSION);
        }
      } else {
        lastError = new Error(`Embedding error: ${response.status}`);
      }
    } catch (e) {
      lastError = e;
    }
  }
  throw lastError ?? new Error("Gemini embedding failed");
}

const SITE_KNOWLEDGE_CHUNKS = [
  {
    heading: "HBTU Kanpur University Overview & Campuses",
    subject: "HBTU Knowledge",
    content: `Harcourt Butler Technical University (HBTU Kanpur) was established in 1921 as Government Technological Institute, became HBTI in 1965, and was upgraded to a premier State Technical University in 2016 in Kanpur, Uttar Pradesh.
Campuses:
1. East Campus (Main Campus, Nawabganj): Academic departments, Central Library, CSE, IT, EE, ET, ME, CE, CHE, Administrative building, Cafeteria, and Sports Ground.
2. West Campus: Hostels (DBRA, Visvesvaraya, Raman, Ramanujan, WCH), Food Technology, Paint Technology, Plastic Technology, Leather Technology, Biochemical Engineering, and Oil Technology departments.`,
  },
  {
    heading: "Official Portals & Attendance Regulations",
    subject: "HBTU Portals",
    content: `HBTU Official Web Portals:
- Official University Website: https://hbtu.ac.in/
- Student ERP Portal: https://erp.hbtu.ac.in/NewIndex.html
- Live Attendance Portal: https://erp.hbtu.ac.in/StudentAttendance.aspx
Minimum 75% attendance is mandatory for Mid-Sem and End-Sem exams. 10-point grading: O (10), A+ (9), A (8), B+ (7), B (6), C (5), P (4), F (0).`,
  },
  {
    heading: "Scholarships (UP Scholarship, Buddy4Study, Digi Shakti)",
    subject: "Scholarships",
    content: `State & National Scholarship Schemes:
1. UP Scholarship: https://scholarship.up.gov.in/index.aspx (Post-Matric Other Than Inter).
2. Buddy4Study: https://www.buddy4study.com/scholarships
3. Digi Shakti: https://digishakti.up.gov.in/`,
  },
  {
    heading: "BTech 1st and 2nd Semester Notes (Common to All Branches)",
    subject: "BTech Foundation",
    content: `1st and 2nd Semester BTech engineering courses are common across all branches at HBTU Kanpur.
- 1st Semester (/first-semester-notes)
- 2nd Semester (/second-semester-notes)`,
  },
  {
    heading: "BTech CSE Core Semesters (3rd to 6th Sem)",
    subject: "Computer Science",
    content: `BTech CSE Curriculum at College Study Hub:
- 3rd Sem (/third-semester-cse-notes), 4th Sem (/fourth-semester-cse-notes), 5th Sem (/fifth-semester-cse-notes), 6th Sem (/sixth-semester-cse-notes).`,
  },
  {
    heading: "Academic Tools & Services",
    subject: "Platform Tools",
    content: `Core features on College Study Hub:
- CGPA & SGPA Calculator (/cgpa-calculator)
- ATS Resume Builder & Scorer (/ats-resume)
- GATE Study Hub (/gate-study)
- Opportunities Portal (/opportunities)
- Notes Contributors Hall of Fame (/notes-contributors)`,
  },
];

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

  // SECURITY: Require active Admin/Owner authentication!
  const isAdmin = await verifyAdminCaller(req.headers.get("Authorization"));
  if (!isAdmin) {
    return new Response(JSON.stringify({ success: false, error: "Forbidden: Admin access required" }), {
      status: 403,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const geminiKey = Deno.env.get("GEMINI_API_KEY");
    if (!geminiKey) {
      return new Response(
        JSON.stringify({ error: "Embedding service not configured" }),
        { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const fileHash = "csh_site_knowledge_v1";
    let { data: doc } = await supabaseAdmin
      .from("rag_documents")
      .select("id")
      .eq("file_hash", fileHash)
      .maybeSingle();

    if (!doc) {
      const { data: newDoc, error: insertDocErr } = await supabaseAdmin
        .from("rag_documents")
        .insert({
          title: "College Study Hub & HBTU Knowledge Base",
          source_type: "site",
          program: "general",
          doc_type: "site_knowledge",
          file_hash: fileHash,
          status: "processing",
          uploaded_by: "system",
        })
        .select("id")
        .single();
      if (insertDocErr) throw insertDocErr;
      doc = newDoc;
    } else {
      await supabaseAdmin.from("rag_chunks").delete().eq("document_id", doc.id);
    }

    const chunkInserts = [];
    for (let i = 0; i < SITE_KNOWLEDGE_CHUNKS.length; i++) {
      const topic = SITE_KNOWLEDGE_CHUNKS[i];
      const embedText = `Subject: ${topic.subject} | Title: College Study Hub Site Knowledge | Section: ${topic.heading}\n\n${topic.content}`;
      const embedding = await getGeminiEmbedding(embedText, geminiKey);
      chunkInserts.push({
        document_id: doc.id,
        chunk_index: i,
        page_start: 1,
        page_end: 1,
        content: topic.content,
        token_count: Math.ceil(topic.content.length / 4),
        embedding,
        metadata: {
          heading: topic.heading,
          subject: topic.subject,
          doc_type: "site_knowledge",
          source: "site_knowledge_base",
        },
      });
    }

    const { error: chunkInsertErr } = await supabaseAdmin.from("rag_chunks").insert(chunkInserts);
    if (chunkInsertErr) throw chunkInsertErr;

    await supabaseAdmin
      .from("rag_documents")
      .update({ status: "ready", page_count: 1, error: null })
      .eq("id", doc.id);

    return new Response(
      JSON.stringify({ success: true, document_id: doc.id, chunks_ingested: chunkInserts.length }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err: unknown) {
    console.error("Site Knowledge Ingestion Error:", err instanceof Error ? err.message : err);
    return new Response(
      JSON.stringify({ success: false, error: "Error ingesting site knowledge" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
