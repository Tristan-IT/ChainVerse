import crypto from 'crypto';
import dns from 'dns/promises';
import { Resend } from 'resend';

interface VerificationTokenPayload {
  token: string;
  hash: string;
  expiresAt: Date;
}

const EMAIL_TOKEN_BYTES = 32;
const EMAIL_TOKEN_TTL_HOURS = Number(process.env.EMAIL_VERIFICATION_TTL_HOURS || 24);
const BRAND_NAME = process.env.EMAIL_BRAND_NAME || 'Chainverse';
const FALLBACK_LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><defs><linearGradient id="g" x1="12%" y1="8%" x2="88%" y2="92%"><stop offset="0%" stop-color="#6366f1"/><stop offset="50%" stop-color="#8b5cf6"/><stop offset="100%" stop-color="#22d3ee"/></linearGradient></defs><rect width="120" height="120" rx="24" fill="url(#g)"/><path fill="#fff" d="M80.9 82.7c-4.6 4.6-10.7 7.3-17.3 7.3-13.5 0-24.5-11-24.5-24.5S50.1 41 63.6 41c6.5 0 12.7 2.7 17.3 7.3l7.6-7.6C82.1 33 73.2 29 63.6 29 44.9 29 29.6 44.3 29.6 63s15.3 34 34 34c9.6 0 18.5-3.9 24.9-10.1l-7.6-7.6z"/></svg>`;
const FALLBACK_LOGO_DATA_URI = `data:image/svg+xml;base64,${Buffer.from(FALLBACK_LOGO_SVG).toString('base64')}`;

function resolveBrandLogoUrl(eventHeaders?: Record<string, string | undefined>): string {
  const configuredUrl = process.env.EMAIL_BRAND_LOGO_URL?.trim();
  if (configuredUrl) {
    return configuredUrl;
  }

  const configuredDataUri = process.env.EMAIL_BRAND_LOGO_DATA_URI?.trim();
  if (configuredDataUri && configuredDataUri.startsWith('data:')) {
    return configuredDataUri;
  }

  const baseCandidates = [
    process.env.EMAIL_VERIFICATION_BASE_URL,
    process.env.URL,
    process.env.DEPLOY_PRIME_URL,
    process.env.SITE_URL,
    resolveVerificationBaseUrl(eventHeaders),
  ].filter(Boolean) as string[];

  for (const candidate of baseCandidates) {
    try {
      const assetUrl = new URL('/ChainVerse-logo.png', candidate);
      const host = assetUrl.hostname.toLowerCase();
      if (host === 'localhost' || host === '127.0.0.1' || host.endsWith('.localhost')) {
        continue;
      }
      return assetUrl.toString();
    } catch (error) {
      console.warn('[email] Unable to resolve brand logo URL from base candidate', candidate, error);
    }
  }

  return FALLBACK_LOGO_DATA_URI;
}

export function createVerificationToken(): VerificationTokenPayload {
  const token = crypto.randomBytes(EMAIL_TOKEN_BYTES).toString('hex');
  const hash = crypto.createHash('sha256').update(token).digest('hex');
  const expiresAt = new Date(Date.now() + EMAIL_TOKEN_TTL_HOURS * 60 * 60 * 1000);
  return { token, hash, expiresAt };
}

export async function emailDomainLooksValid(email: string): Promise<boolean> {
  const parts = email.split('@');
  if (parts.length !== 2) return false;
  const domain = parts[1].toLowerCase();
  if (!domain) return false;
  try {
    const mx = await dns.resolveMx(domain);
    if (Array.isArray(mx) && mx.length > 0) {
      return true;
    }
  } catch (_) {
    // fall through to A/AAAA lookup
  }
  try {
    await dns.resolve(domain);
    return true;
  } catch (_) {
    return false;
  }
}

interface SendEmailOptions {
  to: string;
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
}

const DEFAULT_RESEND_FROM = 'Chainverse Support <support@chainverse.dedyn.io>';

let resendClient: Resend | null = null;
let resendClientKey: string | null = null;

function getResendClient(apiKey: string): Resend {
  if (!resendClient || resendClientKey !== apiKey) {
    resendClient = new Resend(apiKey);
    resendClientKey = apiKey;
  }
  return resendClient;
}

function getMailFrom(): string {
  const sender = process.env.EMAIL_FROM || process.env.RESEND_FROM;
  if (sender) {
    return sender;
  }
  if (process.env.RESEND_API_KEY) {
    console.warn('[email] EMAIL_FROM not set. Falling back to Resend default domain.');
    return DEFAULT_RESEND_FROM;
  }
  throw new Error('EMAIL_SENDER_NOT_CONFIGURED');
}

export async function sendEmail(opts: SendEmailOptions): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    if (process.env.NODE_ENV !== 'production') {
      console.warn('[email] RESEND_API_KEY not set. Skipping send and logging payload (dev fallback).');
      console.warn('[email] To:', opts.to);
      console.warn('[email] Subject:', opts.subject);
      console.warn('[email] Text:', opts.text);
      return false;
    }
    throw new Error('RESEND_API_KEY_NOT_SET');
  }
  const from = getMailFrom();
  const client = getResendClient(apiKey);
  if (process.env.NODE_ENV !== 'production') {
    console.log(`[email] sending via Resend as ${from} (key prefix ${apiKey.slice(0, 8)})`);
  }
  const payload: Parameters<Resend['emails']['send']>[0] = {
    from,
    to: [opts.to],
    subject: opts.subject,
    html: opts.html,
    text: opts.text,
  };
  if (opts.replyTo) {
    Object.assign(payload as any, { reply_to: opts.replyTo, replyTo: opts.replyTo });
  }
  const logContext = {
    from,
    to: [opts.to],
    subject: opts.subject,
    htmlBytes: Buffer.byteLength(opts.html, 'utf8'),
    textBytes: Buffer.byteLength(opts.text, 'utf8'),
    replyTo: opts.replyTo || null,
  };
  let data: { id?: string } | null = null;
  try {
    const response = await client.emails.send(payload);
    data = response?.data ?? null;
    const error = response?.error ?? null;
    if (error) {
      const status = (error as any)?.statusCode || (error as any)?.status || 'unknown';
      const plainError: Record<string, unknown> = {};
      for (const key of Object.getOwnPropertyNames(error)) {
        (plainError as any)[key] = (error as any)[key];
      }
      console.error('[email] Resend rejected message payload:', {
        status,
        error: plainError,
        context: logContext,
      });
      throw new Error(`SEND_EMAIL_FAILED:${status}:${error.name || 'Error'}:${error.message}`);
    }
  } catch (err: any) {
    const plain: Record<string, unknown> = { message: err?.message || String(err) };
    if (err && typeof err === 'object') {
      for (const key of Object.getOwnPropertyNames(err)) {
        if (!(key in plain)) {
          (plain as any)[key] = (err as any)[key];
        }
      }
    }
    console.error('[email] Resend send() threw error', {
      error: plain,
      context: logContext,
    });
    throw err;
  }
  if (!data || !data.id) {
    console.error('[email] Resend response missing message id');
    throw new Error('SEND_EMAIL_FAILED:no-id');
  }
  if (process.env.NODE_ENV !== 'production') {
    console.log(`[email] Resend accepted message ${data.id} for ${opts.to}`);
  }
  console.info('[email] Resend accepted message', {
    id: data.id,
    context: logContext,
  });
  return true;
}

function resolveVerificationBaseUrl(eventHeaders?: Record<string, string | undefined>): string {
  if (process.env.EMAIL_VERIFICATION_BASE_URL) {
    return process.env.EMAIL_VERIFICATION_BASE_URL;
  }
  if (process.env.OAUTH_REDIRECT_BASE) {
    return process.env.OAUTH_REDIRECT_BASE;
  }
  if (!eventHeaders) {
    return 'http://localhost:8888';
  }
  const host = eventHeaders['x-forwarded-host'] || eventHeaders['host'];
  if (!host) {
    return 'http://localhost:8888';
  }
  const proto = eventHeaders['x-forwarded-proto'] || (host.startsWith('localhost') ? 'http' : 'https');
  return `${proto}://${host}`;
}

export function buildVerificationLink(token: string, eventHeaders?: Record<string, string | undefined>): string {
  const base = resolveVerificationBaseUrl(eventHeaders);
  const url = new URL('/.netlify/functions/auth-verify-email', base);
  url.searchParams.set('token', token);
  return url.toString();
}

export async function sendVerificationEmail(options: { email: string; username?: string | null; token: string; eventHeaders?: Record<string, string | undefined>; }): Promise<{ link: string; delivered: boolean }> {
  const link = buildVerificationLink(options.token, options.eventHeaders);
  const displayName = options.username || options.email;
  const escapedName = displayName.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char] || char));
  const subject = `Verify your ${BRAND_NAME} account email`;
  const text = `Hi ${displayName},\n\nWelcome to ${BRAND_NAME}! Please verify your email address by clicking the link below.\n${link}\n\nIf you did not request this, you can safely ignore the message.\n\n— The ${BRAND_NAME} team`;
  const logoUrl = resolveBrandLogoUrl(options.eventHeaders);
  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta http-equiv="Content-Type" content="text/html; charset=UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${BRAND_NAME} Email Verification</title>
  </head>
  <body style="margin:0;padding:0;background-color:#0f172a;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="background:#0f172a;">
      <tr>
        <td align="center" style="padding:48px 16px;backdrop-filter:blur(6px);background-color:rgba(15,23,42,0.85);">
          <table role="presentation" cellpadding="0" cellspacing="0" width="560" style="max-width:560px;background:#0b1220;border-radius:24px;overflow:hidden;border:1px solid rgba(148,163,184,0.12);">
            <tr>
              <td style="padding:32px 32px 8px;background:linear-gradient(135deg,rgba(99,102,241,0.25),rgba(8,47,73,0.35));">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                  <tr>
                    <td style="text-align:left;">
                      <img src="${logoUrl}" alt="${BRAND_NAME} logo" style="display:inline-block;height:40px;width:40px;border-radius:12px;" />
                    </td>
                    <td style="text-align:right;font-size:12px;text-transform:uppercase;letter-spacing:0.18em;color:#cbd5f5;font-weight:600;">Security Notice</td>
                  </tr>
                </table>
                <h1 style="margin:24px 0 8px;font-size:24px;line-height:1.3;color:#f8fafc;">Confirm your email to unlock ${BRAND_NAME}</h1>
                <p style="margin:0;font-size:15px;line-height:1.6;color:#cbd5f5;max-width:460px;">Hi ${escapedName}, thanks for joining ${BRAND_NAME}. Use the secure button below within the next ${EMAIL_TOKEN_TTL_HOURS} hours to activate your account and sync your Web3 progress.</p>
              </td>
            </tr>
            <tr>
              <td style="padding:32px 32px 8px;background-color:#0b1220;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                  <tr>
                    <td align="center" style="padding:12px 0 28px;">
                      <a href="${link}" style="display:inline-block;padding:14px 28px;border-radius:999px;background:linear-gradient(135deg,#6366f1,#8b5cf6,#22d3ee);color:#0b1220;font-size:15px;font-weight:700;text-decoration:none;letter-spacing:0.05em;text-transform:uppercase;">Verify Email</a>
                    </td>
                  </tr>
                  <tr>
                    <td style="background:#0f172a;border-radius:20px;padding:20px 24px;color:#94a3b8;font-size:13px;line-height:1.6;">
                      <strong style="display:block;color:#e2e8f0;font-weight:600;margin-bottom:6px;">Why verify?</strong>
                      <ul style="margin:0;padding-left:18px;">
                        <li style="padding:4px 0;">Secure your account and enable Flow wallet automations.</li>
                        <li style="padding:4px 0;">Preserve progress across learning paths, streaks, and badges.</li>
                        <li style="padding:4px 0;">Unlock community drops, trading simulators, and future beta invites.</li>
                      </ul>
                    </td>
                  </tr>
                  <tr>
                    <td style="padding-top:28px;font-size:13px;color:#94a3b8;line-height:1.6;">
                      <p style="margin:0 0 12px 0;">Having trouble with the button? Paste this secure link into your browser:</p>
                      <p style="word-break:break-all;margin:0 0 24px 0;"><a href="${link}" style="color:#38bdf8;text-decoration:none;">${link}</a></p>
                      <p style="margin:0;">If you didn’t request this email, please ignore it or contact our support team so we can help secure your account.</p>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding:20px 32px;background-color:#0f172a;border-top:1px solid rgba(148,163,184,0.12);text-align:center;">
                <p style="margin:0;font-size:12px;color:#64748b;">You’re receiving this email because you registered for ${BRAND_NAME}.<br />Need help? <a href="mailto:support@chainverse.dedyn.io" style="color:#38bdf8;text-decoration:none;">Contact support</a>.</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
  const replyTo = process.env.EMAIL_REPLY_TO?.trim();
  const delivered = await sendEmail({ to: options.email, subject, text, html, replyTo: replyTo || undefined });
  if (!delivered) {
    console.warn('[email] Verification link (dev fallback):', link);
  }
  return { link, delivered };
}
