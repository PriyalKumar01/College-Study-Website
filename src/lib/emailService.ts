// Infrastructure: secure server-side email dispatch via Supabase Edge Function
// SECURITY: Never bundle Brevo/Resend API keys in frontend code or send emails directly from the browser.
import { supabase } from '@/integrations/supabase/client';

export interface Recipient {
  email: string;
  name?: string;
  isGoogleAuthFail?: boolean;
}

export interface CampaignButton {
  text: string;
  url: string;
}

export interface SendCampaignOptions {
  recipients: Recipient[];
  subject: string;
  bodyText: string;
  logoUrl?: string;
  headerUrl?: string;
  bannerUrl?: string;
  buttons?: CampaignButton[];
  fromAddress?: string;
  sendAsBcc?: boolean;
  siteUrl?: string;
  onLog?: (msg: string) => void;
}

export interface EmailDispatchResult {
  success: boolean;
  recipientEmail: string;
  brevoMessageId?: string;
  resendEmailId?: string;
  error?: string;
}

export interface BatchDispatchResponse {
  success: boolean;
  results: EmailDispatchResult[];
  error?: string;
  usedFallback?: boolean;
}

function escapeHtml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatMarkdownToHtml(text: string): string {
  if (!text) return '';
  let html = escapeHtml(text);
  html = html.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
  html = html.replace(/\*(.*?)\*/g, '<em>$1</em>');
  return html
    .split(/\n\s*\n/)
    .map((p) => {
      const trimmed = p.trim();
      if (!trimmed) return '';
      return `<p style="margin: 0 0 16px; line-height: 1.6; color: #334155; font-size: 15px;">${trimmed.replace(/\n/g, '<br>')}</p>`;
    })
    .join('');
}

function sanitizeHref(rawUrl: string, siteUrl: string): string {
  const trimmed = (rawUrl || '').trim();
  if (trimmed.startsWith('/')) return `${siteUrl}${trimmed}`;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    // invalid URL
  }
  return siteUrl;
}

export function buildButtonsHtml(buttons?: CampaignButton[], siteUrl = 'https://college-study.netlify.app'): string {
  if (!buttons || buttons.length === 0) return '';
  const cleanSiteUrl = siteUrl.endsWith('/') ? siteUrl.slice(0, -1) : siteUrl;
  let html = `<div style="margin: 24px 0; text-align: center;"><table role="presentation" border="0" cellpadding="0" cellspacing="0" style="margin: 0 auto; border-collapse: collapse;"><tr>`;

  buttons.forEach((btn) => {
    if (!btn.text?.trim()) return;
    const btnUrl = sanitizeHref(btn.url, cleanSiteUrl);
    const cleanText = escapeHtml(btn.text.replace(/🌐|💻/g, '').trim());
    const buttonStyle = 'background-color: #0284c7; color: #ffffff; border: 1px solid #0284c7; padding: 12px 20px; font-weight: 600; font-size: 14px; text-decoration: none; border-radius: 8px; display: inline-block;';
    html += `<td style="padding: 0 8px 12px 8px;"><a href="${escapeHtml(btnUrl)}" target="_blank" rel="noopener noreferrer" style="${buttonStyle}"><span style="vertical-align: middle;">${cleanText}</span></a></td>`;
  });

  html += `</tr></table></div>`;
  return html;
}

/**
 * Sends a batch of campaign emails strictly via the authenticated admin-only Supabase Edge Function.
 */
export async function sendCampaignBatch(options: SendCampaignOptions): Promise<BatchDispatchResponse> {
  const {
    recipients,
    subject,
    bodyText,
    logoUrl,
    headerUrl,
    bannerUrl,
    buttons,
    sendAsBcc = false,
    siteUrl = 'https://college-study.netlify.app',
    onLog,
  } = options;

  if (!recipients || recipients.length === 0) {
    return { success: true, results: [] };
  }

  try {
    const { data: result, error: invokeError } = await supabase.functions.invoke('send-campaign-emails', {
      body: {
        action: 'send',
        recipients,
        subject,
        bodyText,
        logoUrl,
        headerUrl,
        bannerUrl,
        buttons,
        sendAsBcc,
        siteUrl,
      },
    });

    if (invokeError) {
      onLog?.(`[Error] Email dispatch failed: ${invokeError.message}`);
      return {
        success: false,
        results: recipients.map((r) => ({
          success: false,
          recipientEmail: r.email,
          error: invokeError.message,
        })),
        error: invokeError.message,
      };
    }

    if (result && Array.isArray(result.results)) {
      return {
        success: Boolean(result.success),
        results: result.results,
        error: result.error,
      };
    }

    return {
      success: false,
      results: [],
      error: result?.error || 'Unexpected response from email service',
    };
  } catch (err: any) {
    const msg = err?.message || 'Network error calling email service';
    onLog?.(`[Error] ${msg}`);
    return {
      success: false,
      results: recipients.map((r) => ({ success: false, recipientEmail: r.email, error: msg })),
      error: msg,
    };
  }
}
