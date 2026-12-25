import { serve } from "https://deno.land/std@0.190.0/http/server.ts";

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

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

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

interface OTPEmailRequest {
  email: string;
  otp: string;
  firstName: string;
  isPasswordReset?: boolean;
}

const handler = async (req: Request): Promise<Response> => {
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

  // SECURITY: Prevent open email relay! Require service_role key or INTERNAL_FUNCTION_SECRET.
  const serviceKey = (Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "").trim();
  const internalSecret = (Deno.env.get("INTERNAL_FUNCTION_SECRET") || "").trim();
  const authHeader = req.headers.get("Authorization") || "";
  const token = authHeader.replace(/^Bearer\s+/i, "").trim();

  const isAuthorized =
    (serviceKey && token && timingSafeEqual(token, serviceKey)) ||
    (internalSecret && token && timingSafeEqual(token, internalSecret));

  if (!isAuthorized) {
    return new Response(JSON.stringify({ success: false, error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  }

  const RESEND_API_KEY = (Deno.env.get("RESEND_API_KEY") || "").trim();
  if (!RESEND_API_KEY) {
    console.error("RESEND_API_KEY secret is not configured");
    return new Response(JSON.stringify({ success: false, error: "Email service not configured" }), {
      status: 503,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  }

  try {
    const body = await req.json();
    const { email, otp, firstName, isPasswordReset }: OTPEmailRequest = body || {};

    if (!email || typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return new Response(JSON.stringify({ success: false, error: "Valid email address is required" }), {
        status: 400,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    if (!otp || typeof otp !== "string" || !/^\d{4,8}$/.test(otp.trim())) {
      return new Response(JSON.stringify({ success: false, error: "Valid OTP code is required" }), {
        status: 400,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    // Never log plaintext OTP codes!
    console.log("Sending OTP email | isPasswordReset:", Boolean(isPasswordReset));

    const safeUserName = escapeHtml(String(firstName || "Student").slice(0, 80));
    const safeOtp = escapeHtml(otp.trim());
    const subject = isPasswordReset
      ? "Reset Your Password - College Study"
      : "Your Verification Code - College Study";
    const heading = isPasswordReset ? "Reset Your Password" : "Verify Your Email";
    const message = isPasswordReset
      ? "Use the code below to reset your password. This code expires in 2 minutes."
      : "Use the code below to verify your email and complete your registration. This code expires in 2 minutes.";
    const fromAddress = Deno.env.get("RESEND_FROM") || "College Study <onboarding@resend.dev>";

    const emailHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(heading)}</title>
</head>
<body style="margin:0;padding:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;background-color:#f5f5f5;">
  <table role="presentation" style="width:100%;border-collapse:collapse;">
    <tr>
      <td align="center" style="padding:40px 20px;">
        <table role="presentation" style="max-width:440px;width:100%;background-color:#ffffff;border:1px solid #e5e5e5;">
          <tr>
            <td style="padding:32px;border-bottom:1px solid #e5e5e5;">
              <p style="margin:0;font-size:18px;font-weight:600;color:#1a1a1a;">College Study</p>
              <p style="margin:0;font-size:11px;color:#666666;text-transform:uppercase;letter-spacing:0.5px;">Your Study Hub</p>
            </td>
          </tr>
          <tr>
            <td style="padding:32px;">
              <h1 style="margin:0 0 16px;font-size:22px;font-weight:600;color:#1a1a1a;text-align:center;">${escapeHtml(heading)}</h1>
              <p style="margin:0 0 24px;font-size:14px;color:#4a4a4a;line-height:1.6;text-align:center;">
                Hi ${safeUserName}! 👋<br><br>${escapeHtml(message)}
              </p>
              <div style="background-color:#f9f9f9;border:1px solid #e5e5e5;padding:24px;text-align:center;margin-bottom:24px;">
                <p style="margin:0 0 8px;font-size:11px;color:#666666;text-transform:uppercase;letter-spacing:1px;font-weight:600;">Your Verification Code</p>
                <p style="margin:0;font-size:32px;font-weight:700;color:#1a1a1a;letter-spacing:6px;font-family:'Courier New',monospace;">${safeOtp}</p>
              </div>
              <p style="margin:0 0 24px;font-size:12px;color:#888888;text-align:center;">Please don't share this code with anyone.</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

    const resendResponse = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: fromAddress,
        to: [email.trim()],
        reply_to: "collegestudy.support@gmail.com",
        subject,
        html: emailHtml,
      }),
    });

    const resendData = await resendResponse.json();
    if (!resendResponse.ok || resendData.error) {
      return new Response(
        JSON.stringify({ success: false, error: "Failed to deliver verification email" }),
        { status: 502, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    return new Response(
      JSON.stringify({ success: true, id: resendData.id, message: "OTP email dispatched" }),
      { status: 200, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  } catch (error: any) {
    console.error("send-otp-email error:", error?.message || error);
    return new Response(
      JSON.stringify({ success: false, error: "Failed to send verification email" }),
      { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  }
};

serve(handler);
