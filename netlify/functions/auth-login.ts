import type { Handler } from '@netlify/functions';
import { getSession } from './_session';
import { withDb } from './_db';
import bcrypt from 'bcryptjs';

export const handler: Handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: JSON.stringify({ error: 'method_not_allowed' }) };
  }
  const { session, setCookie } = await getSession(event);
  const input = (() => { try { return JSON.parse(event.body || '{}'); } catch { return {}; } })() as any;
  const email = typeof input.email === 'string' ? input.email.toLowerCase() : '';
  const password = input.password || '';
  if (!email || !password) {
    return { statusCode: 400, headers: setCookie? { 'Set-Cookie': setCookie }: undefined, body: JSON.stringify({ error: 'invalid_input' }) };
  }

  try {
    const ok = await withDb(async (db) => {
      const users = db.collection('users');
      const u = await users.findOne({ email });
      if (!u || !u.passwordHash) return { ok: false, error: 'invalid_credentials' } as const;
      if (!u.emailVerified) return { ok: false, error: 'email_unverified' } as const;
      const match = await bcrypt.compare(password, u.passwordHash);
      if (!match) return { ok: false, error: 'invalid_credentials' } as const;
      // bind current session to this user by moving sid
      await users.updateOne({ _id: u._id }, { $set: { sid: session.sid, updatedAt: new Date(), type: u.type || 'local' } });
      // Optionally: remove previous guest doc that had this sid if different _id
      await users.deleteMany({ sid: session.sid, _id: { $ne: u._id } }).catch(() => {});
      return { ok: true } as const;
    });

    if (!ok.ok) {
      const status = ok.error === 'email_unverified' ? 403 : 401;
      return { statusCode: status, headers: setCookie? { 'Set-Cookie': setCookie }: undefined, body: JSON.stringify({ error: ok.error }) };
    }

    return { statusCode: 200, headers: setCookie? { 'Set-Cookie': setCookie }: undefined, body: JSON.stringify({ ok: true }) };
  } catch (e: any) {
    return { statusCode: 500, body: JSON.stringify({ error: 'internal', details: e.message || String(e) }) };
  }
};
