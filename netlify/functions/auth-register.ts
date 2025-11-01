import type { Handler } from '@netlify/functions';
import { getSession } from './_session';
import { withDb } from './_db';
import bcrypt from 'bcryptjs';
import { createVerificationToken, emailDomainLooksValid, sendVerificationEmail } from './_email';

function isEmail(v: any) { return typeof v === 'string' && /[^@\s]+@[^@\s]+\.[^@\s]+/.test(v); }
function isUsername(v: any) { return typeof v === 'string' && v.trim().length >= 3; }
function isPassword(v: any) { return typeof v === 'string' && v.length >= 6; }

export const handler: Handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: JSON.stringify({ error: 'method_not_allowed' }) };
  }
  const { session, setCookie } = await getSession(event);
  const input = (() => { try { return JSON.parse(event.body || '{}'); } catch { return {}; } })() as any;
  const email = input.email; const username = input.username; const password = input.password;

  if (!isEmail(email) || !isUsername(username) || !isPassword(password)) {
    return { statusCode: 400, headers: setCookie? { 'Set-Cookie': setCookie }: undefined, body: JSON.stringify({ error: 'invalid_input' }) };
  }

  try {
    const domainOk = await emailDomainLooksValid(email);
    if (!domainOk) {
      return { statusCode: 400, headers: setCookie? { 'Set-Cookie': setCookie }: undefined, body: JSON.stringify({ error: 'email_domain_invalid' }) };
    }

    const now = new Date();
    const normalizedEmail = email.toLowerCase();
    const passwordHash = await bcrypt.hash(password, 10);
    const verification = createVerificationToken();

    const result = await withDb(async (db) => {
      const users = db.collection('users');
      // Ensure email unique
      const existing = await users.findOne({ email: normalizedEmail });
      if (existing && existing.sid !== session.sid) {
        return { ok: false, code: 409 } as const;
      }
      const current = existing && existing.sid === session.sid ? existing : await users.findOne({ sid: session.sid });

      // Update current session user doc (guest) to registered local user
      const patch: any = {
        email: normalizedEmail,
        username: String(username).trim(),
        passwordHash,
        type: 'local',
        updatedAt: now,
        emailVerified: false,
        emailVerificationTokenHash: verification.hash,
        emailVerificationExpires: verification.expiresAt,
      };
      await users.updateOne({ sid: session.sid }, { $set: patch, $setOnInsert: { createdAt: now } }, { upsert: true });
      return { ok: true, previous: current || null } as const;
    });

    if (!result.ok) {
      return { statusCode: result.code === 409 ? 409 : 400, headers: setCookie? { 'Set-Cookie': setCookie }: undefined, body: JSON.stringify({ error: result.code === 409 ? 'email_in_use' : 'failed' }) };
    }

    let mailResult: { link: string; delivered: boolean } | null = null;
    try {
      mailResult = await sendVerificationEmail({ email, username: String(username).trim(), token: verification.token, eventHeaders: event.headers as Record<string, string | undefined> });
    } catch (mailErr: any) {
      console.error('[auth-register] failed to send verification email', mailErr);
      const previous = result.previous;
      await withDb(async (db) => {
        const users = db.collection('users');
        const set: any = { updatedAt: new Date(), type: previous?.type ?? 'guest' };
        const unset: any = {};
        const restoreField = (field: string, value: any) => {
          if (typeof value !== 'undefined' && value !== null) {
            set[field] = value;
          } else {
            unset[field] = '';
          }
        };
        restoreField('email', previous?.email);
        restoreField('username', previous?.username);
        restoreField('passwordHash', previous?.passwordHash);
        restoreField('emailVerified', previous?.emailVerified);
        restoreField('emailVerificationTokenHash', previous?.emailVerificationTokenHash);
        restoreField('emailVerificationExpires', previous?.emailVerificationExpires);

        const update: any = { $set: set };
        if (Object.keys(unset).length) update.$unset = unset;
        await users.updateOne({ sid: session.sid }, update);
      }).catch((rollbackErr) => {
        console.error('[auth-register] failed to rollback user document after email error', rollbackErr);
      });
      const payload: any = { error: 'email_send_failed' };
      if (process.env.NODE_ENV !== 'production') {
        const detail = mailErr?.message ? String(mailErr.message) : String(mailErr);
        payload.detail = detail;
      }
      return { statusCode: 500, headers: setCookie? { 'Set-Cookie': setCookie }: undefined, body: JSON.stringify(payload) };
    }

    const responseBody: any = { ok: true, needsVerification: true };
    if (mailResult && !mailResult.delivered && process.env.NODE_ENV !== 'production') {
      responseBody.debugVerificationLink = mailResult.link;
    }

    return { statusCode: 200, headers: setCookie? { 'Set-Cookie': setCookie }: undefined, body: JSON.stringify(responseBody) };
  } catch (e: any) {
    return { statusCode: 500, body: JSON.stringify({ error: 'internal', details: e.message || String(e) }) };
  }
};
