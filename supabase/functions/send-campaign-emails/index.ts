import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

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
    "Access-Control-Allow-Headers":
      "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
    "Vary": "Origin",
    "X-Content-Type-Options": "nosniff",
  };
}

const supabaseAdmin = createClient(
  Deno.env.get("SUPABASE_URL") ?? "",
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
);

function escapeHtml(str: string): string {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function sanitizeUrl(rawUrl: string | undefined, siteUrl: string, fallback = ""): string {
  if (!rawUrl || typeof rawUrl !== "string") return fallback;
  const trimmed = rawUrl.trim();
  if (trimmed.startsWith("/")) {
    return `${siteUrl}${trimmed}`;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
  } catch {
    // invalid URL
  }
  return fallback;
}

async function verifyActiveOwner(authHeader: string | null): Promise<{ ok: boolean; email?: string }> {
  if (!authHeader || !/^Bearer\s+/i.test(authHeader)) return { ok: false };
  const token = authHeader.replace(/^Bearer\s+/i, "").trim();
  if (!token) return { ok: false };

  const { data: { user }, error } = await supabaseAdmin.auth.getUser(token).catch(() => ({
    data: { user: null },
    error: new Error("auth error"),
  }));
  if (error || !user?.email) return { ok: false };

  const email = user.email.toLowerCase().trim();
  if (email === "priyalkumar06@gmail.com") return { ok: true, email };

  const { data: roleRow } = await supabaseAdmin
    .from("admin_roles")
    .select("role")
    .ilike("user_email", email)
    .in("role", ["owner", "super_admin"])
    .maybeSingle();

  return { ok: Boolean(roleRow), email };
}

interface CampaignButton {
  text: string;
  url: string;
}

function formatMarkdownToHtml(text: string): string {
  if (!text) return "";
  let html = escapeHtml(text);
  html = html.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>");
  html = html.replace(/\*(.*?)\*/g, "<em>$1</em>");
  return html
    .split(/\n\s*\n/)
    .map((p) => {
      const trimmed = p.trim();
      if (!trimmed) return "";
      return `<p style="margin: 0 0 16px; line-height: 1.6; color: #334155; font-size: 15px;">${trimmed.replace(/\n/g, "<br>")}</p>`;
    })
    .join("");
}

function buildEmailHtml(params: {
  subject: string;
  introGreeting: string;
  formattedHtmlBody: string;
  buttonsHtml: string;
  logoUrl?: string;
  headerUrl?: string;
  bannerUrl?: string;
  SITE_URL: string;
}): string {
  const { subject, introGreeting, formattedHtmlBody, buttonsHtml, logoUrl, headerUrl, bannerUrl, SITE_URL } = params;
  const safeLogo = escapeHtml(sanitizeUrl(logoUrl, SITE_URL, "https://college-study.netlify.app/logo.png"));
  const safeHeader = headerUrl ? escapeHtml(sanitizeUrl(headerUrl, SITE_URL, "")) : "";
  const safeBanner = escapeHtml(sanitizeUrl(bannerUrl, SITE_URL, `${SITE_URL}/college_study_email_poster.png`));

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; background-color: #f0f9ff;">
  <table role="presentation" style="width: 100%; border-collapse: collapse; background-color: #f0f9ff; padding: 20px 0;">
    <tr>
      <td align="center" style="padding: 20px 10px;">
        <table role="presentation" style="max-width: 600px; width: 100%; background-color: #ffffff; border: 1px solid #e0f2fe; border-radius: 16px; overflow: hidden;">
          <tr>
            <td style="padding: 32px 32px 20px; background-color: #ffffff; text-align: center; border-bottom: 1px solid #f0f9ff;">
              <img src="${safeLogo}" alt="College Study" style="height: 50px; width: auto; margin-bottom: 8px;" />
              <p style="margin: 0; font-size: 20px; font-weight: 700; color: #0369a1;">College Study</p>
              <p style="margin: 0; font-size: 11px; color: #0284c7; text-transform: uppercase; letter-spacing: 1px; font-weight: 600;">Your Ultimate Academic Hub</p>
            </td>
          </tr>
          ${safeHeader ? `<tr><td style="padding: 0 32px 10px; background-color: #ffffff; text-align: center;"><img src="${safeHeader}" alt="College Study Banner" style="width: 100%; height: auto; border-radius: 12px; display: block; border: 0;" /></td></tr>` : ""}
          <tr>
            <td style="padding: 40px 32px 32px; background-color: #ffffff;">
              <h2 style="margin: 0 0 20px; font-size: 20px; font-weight: 700; color: #0f172a;">${escapeHtml(introGreeting)}</h2>
              ${formattedHtmlBody}
              ${buttonsHtml}
            </td>
          </tr>
          <tr>
            <td style="padding: 0 32px; background-color: #ffffff; text-align: center;">
              <a href="${escapeHtml(SITE_URL)}" target="_blank" rel="noopener noreferrer" style="display: block; border-radius: 12px; overflow: hidden; border: 1px solid #e0f2fe;">
                <img src="${safeBanner}" alt="College Study Features" style="width: 100%; height: auto; display: block; border: 0;" />
              </a>
            </td>
          </tr>
          <tr>
            <td style="padding: 32px; background-color: #f8fafc; border-top: 1px solid #f1f5f9; text-align: center;">
              <p style="margin: 0 0 8px; font-size: 13px; color: #475569; font-weight: 600;">Have questions or need help?</p>
              <p style="margin: 0 0 24px; font-size: 13px; color: #64748b;">Reach out to us at <a href="mailto:collegestudy.support@gmail.com" style="color: #0284c7; text-decoration: none;">collegestudy.support@gmail.com</a>.</p>
              <p style="margin: 0; font-size: 11px; color: #94a3b8;">© 2026 College Study. All rights reserved.</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

serve(async (req) => {
  const corsHeaders = getCorsHeaders(req);
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ success: false, error: "Method not allowed" }), {
      status: 405,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  }

  // SECURITY: Strictly require active OWNER privilege (admins cannot send mass emails!)
  const auth = await verifyActiveOwner(req.headers.get("Authorization"));
  if (!auth.ok) {
    return new Response(JSON.stringify({ success: false, error: "Forbidden: Owner access required" }), {
      status: 403,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  }

  // NEVER accept Brevo/Resend API keys from client request body!
  const BREVO_API_KEY = (Deno.env.get("BREVO_API_KEY") || "").trim();
  const RESEND_API_KEY = (Deno.env.get("RESEND_API_KEY") || "").trim();
  const SENDER_NAME = "College Study";
  const SENDER_EMAIL = (Deno.env.get("BREVO_SENDER_EMAIL") || "collegestudy.support@gmail.com").trim();

  try {
    let body: any;
    try {
      body = await req.json();
    } catch {
      return new Response(JSON.stringify({ success: false, error: "Invalid JSON request body" }), {
        status: 400,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    const { action, siteUrl } = body || {};
    const SITE_URL = sanitizeUrl(
      siteUrl && !String(siteUrl).includes("localhost") && !String(siteUrl).includes("127.0.0.1")
        ? siteUrl
        : Deno.env.get("SITE_URL"),
      "https://college-study.netlify.app",
      "https://college-study.netlify.app"
    ).replace(/\/+$/, "");

    if (action === "send") {
      const { recipients, subject, bodyText, logoUrl, headerUrl, bannerUrl, buttons } = body;

      if (!Array.isArray(recipients) || recipients.length === 0 || recipients.length > 500) {
        return new Response(
          JSON.stringify({ success: false, error: "Recipients array must contain 1 to 500 entries" }),
          { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders } }
        );
      }
      if (!subject || typeof subject !== "string" || !bodyText || typeof bodyText !== "string") {
        return new Response(
          JSON.stringify({ success: false, error: "Subject and bodyText are required" }),
          { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders } }
        );
      }

      if (!BREVO_API_KEY && !RESEND_API_KEY) {
        return new Response(
          JSON.stringify({ success: false, error: "Server email providers are not configured" }),
          { status: 503, headers: { "Content-Type": "application/json", ...corsHeaders } }
        );
      }

      const buttonsHtml = Array.isArray(buttons) && buttons.length > 0
        ? `<div style="margin: 24px 0; text-align: center;"><table role="presentation" border="0" cellpadding="0" cellspacing="0" style="margin: 0 auto;"><tr>` +
          buttons
            .slice(0, 5)
            .map((btn: CampaignButton) => {
              const btnUrl = sanitizeUrl(btn?.url, SITE_URL, SITE_URL);
              const cleanText = escapeHtml(String(btn?.text || "Open").replace(/🌐|💻/g, "").trim());
              return `<td style="padding: 0 8px 12px 8px;"><a href="${escapeHtml(btnUrl)}" target="_blank" rel="noopener noreferrer" style="background-color:#0284c7;color:#ffffff;padding:12px 20px;font-weight:600;font-size:14px;text-decoration:none;border-radius:8px;display:inline-block;">${cleanText}</a></td>`;
            })
            .join("") +
          `</tr></table></div>`
        : "";

      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      const results: Array<{ success: boolean; recipientEmail: string; brevoMessageId?: string; error?: string }> = [];

      for (const recipient of recipients) {
        const email = String(recipient?.email || "").trim().toLowerCase();
        if (!emailRegex.test(email)) {
          results.push({ success: false, recipientEmail: email, error: "Invalid email address" });
          continue;
        }
        const name = String(recipient?.name || "Student").slice(0, 80);
        const introGreeting = recipient?.isGoogleAuthFail ? `Dear ${name},` : `Hi ${name}! 👋`;
        const processedBody = recipient?.isGoogleAuthFail
          ? `We noticed you encountered an authentication issue while trying to sign up using your Google Account.\n\nPlease wait a few minutes and try again.\n\n${bodyText}`
          : bodyText;

        const emailHtml = buildEmailHtml({
          subject: subject.slice(0, 200),
          introGreeting,
          formattedHtmlBody: formatMarkdownToHtml(processedBody.slice(0, 15000)),
          buttonsHtml,
          logoUrl,
          headerUrl,
          bannerUrl,
          SITE_URL,
        });

        let sentSuccess = false;
        let messageId = "";
        let lastErr = "";

        if (BREVO_API_KEY) {
          try {
            const brevoResponse = await fetch("https://api.brevo.com/v3/smtp/email", {
              method: "POST",
              headers: {
                "api-key": BREVO_API_KEY,
                "Content-Type": "application/json",
                Accept: "application/json",
              },
              body: JSON.stringify({
                sender: { name: SENDER_NAME, email: SENDER_EMAIL },
                to: [{ email, name }],
                replyTo: { email: "collegestudy.support@gmail.com", name: "College Study Support" },
                subject: subject.slice(0, 200),
                htmlContent: emailHtml,
              }),
            });
            const brevoData = await brevoResponse.json();
            if (brevoResponse.ok && (brevoData.messageId || brevoData.id)) {
              sentSuccess = true;
              messageId = brevoData.messageId || brevoData.id;
            } else {
              lastErr = `Brevo HTTP ${brevoResponse.status}`;
            }
          } catch {
            lastErr = "Brevo request error";
          }
        }

        if (!sentSuccess && RESEND_API_KEY) {
          try {
            const resendFrom = !SENDER_EMAIL.includes("gmail.com")
              ? `${SENDER_NAME} <${SENDER_EMAIL}>`
              : "College Study <onboarding@resend.dev>";
            const resendResponse = await fetch("https://api.resend.com/emails", {
              method: "POST",
              headers: {
                Authorization: `Bearer ${RESEND_API_KEY}`,
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                from: resendFrom,
                to: [email],
                reply_to: "collegestudy.support@gmail.com",
                subject: subject.slice(0, 200),
                html: emailHtml,
              }),
            });
            const resendData = await resendResponse.json();
            if (resendResponse.ok && resendData.id) {
              sentSuccess = true;
              messageId = resendData.id;
            } else {
              lastErr = `Resend HTTP ${resendResponse.status}`;
            }
          } catch {
            lastErr = "Resend request error";
          }
        }

        results.push(
          sentSuccess
            ? { success: true, recipientEmail: email, brevoMessageId: messageId }
            : { success: false, recipientEmail: email, error: lastErr || "Dispatch failed" }
        );
      }

      const totalSent = results.filter((r) => r.success).length;
      const totalFailed = results.filter((r) => !r.success).length;
      return new Response(
        JSON.stringify({ success: totalSent > 0, results, totalSent, totalFailed }),
        { status: totalSent > 0 ? 200 : 502, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    if (action === "sync") {
      return new Response(
        JSON.stringify({ success: true, statuses: [], message: "Status sync completed." }),
        { status: 200, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    return new Response(
      JSON.stringify({ success: false, error: "Invalid action" }),
      { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  } catch (error: any) {
    console.error("Campaign Function Error:", error?.message || error);
    return new Response(
      JSON.stringify({ success: false, error: "Internal campaign dispatch error" }),
      { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  }
});
