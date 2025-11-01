import type { Handler } from '@netlify/functions';
import { getSession } from './_session';
import { withDb } from './_db';
import { createVerificationToken, sendVerificationEmail } from './_email';
import { inferUserType, isDisposableGuest, promoteGuestIfNeeded } from './_user-utils';

export const handler: Handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: JSON.stringify({ error: 'method_not_allowed' }) };
  }
  try {
    const { session, setCookie } = await getSession(event);
    const userResult = await withDb(async (db) => {
      const users = db.collection('users');
      const accounts = db.collection('accounts');
      const doc = await users.findOne({ sid: session.sid });
      if (!doc) return null;
      const effectiveType = await promoteGuestIfNeeded(users, doc, accounts);
      if (isDisposableGuest(doc)) {
        await users.deleteOne({ _id: doc._id }).catch(() => {});
        return null;
      }
      if (!effectiveType || effectiveType === 'guest') {
        return null;
      }
      return { user: doc, type: effectiveType };
    });
    const user = userResult?.user || null;
    const effectiveType = userResult?.type || (user ? inferUserType(user) : 'guest');
    if (!user || effectiveType === 'guest' || !user.email) {
      return { statusCode: 400, headers: setCookie ? { 'Set-Cookie': setCookie } : undefined, body: JSON.stringify({ error: 'no_user_email' }) };
    }
    if (user.emailVerified) {
      return { statusCode: 400, headers: setCookie ? { 'Set-Cookie': setCookie } : undefined, body: JSON.stringify({ error: 'already_verified' }) };
    }

    const verification = createVerificationToken();
    await withDb(async (db) => db.collection('users').updateOne({ _id: user._id }, {
      $set: {
        emailVerificationTokenHash: verification.hash,
        emailVerificationExpires: verification.expiresAt,
        updatedAt: new Date(),
      },
    }));

    let mailResult: { link: string; delivered: boolean } | null = null;
    try {
      mailResult = await sendVerificationEmail({ email: user.email, username: user.username || null, token: verification.token, eventHeaders: event.headers as Record<string, string | undefined> });
    } catch (mailErr: any) {
      console.error('[auth-resend-verification] failed to send email', mailErr);
      const payload: any = { error: 'email_send_failed' };
      if (process.env.NODE_ENV !== 'production') {
        const detail = mailErr?.message ? String(mailErr.message) : String(mailErr);
        payload.detail = detail;
      }
      return {
        statusCode: 500,
        headers: setCookie ? { 'Set-Cookie': setCookie } : undefined,
        body: JSON.stringify(payload)
      };
    }

    return {
      statusCode: 200,
      headers: setCookie ? { 'Set-Cookie': setCookie } : undefined,
      body: JSON.stringify({ ok: true, debugVerificationLink: mailResult && !mailResult.delivered && process.env.NODE_ENV !== 'production' ? mailResult.link : undefined }),
    };
  } catch (err: any) {
    return { statusCode: 500, body: JSON.stringify({ error: 'internal', details: err.message || String(err) }) };
  }
};
