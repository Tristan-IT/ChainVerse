import type { Handler } from '@netlify/functions';
import { withDb } from './_db';
import crypto from 'crypto';

function resolveRedirect(status: 'success' | 'expired' | 'invalid', event: any) {
  const base = process.env.APP_BASE_URL || process.env.EMAIL_VERIFICATION_BASE_URL || process.env.OAUTH_REDIRECT_BASE;
  if (base) {
    return `${base.replace(/\/$/, '')}/verify-email?status=${status}`;
  }
  const headers = event.headers || {};
  const host = headers['x-forwarded-host'] || headers['host'];
  if (!host) return `/verify-email?status=${status}`;
  const proto = headers['x-forwarded-proto'] || (String(host).startsWith('localhost') ? 'http' : 'https');
  return `${proto}://${host}/verify-email?status=${status}`;
}

export const handler: Handler = async (event) => {
  if (event.httpMethod !== 'GET') {
    return { statusCode: 405, body: JSON.stringify({ error: 'method_not_allowed' }) };
  }
  const token = event.queryStringParameters?.token || '';
  if (!token || typeof token !== 'string' || token.length < 40) {
    const location = resolveRedirect('invalid', event);
    return { statusCode: 302, headers: { Location: location } };
  }
  const hash = crypto.createHash('sha256').update(token).digest('hex');
  const now = new Date();
  try {
    const result = await withDb(async (db) => db.collection('users').findOneAndUpdate(
      {
        emailVerificationTokenHash: hash,
        emailVerificationExpires: { $gt: now },
      },
      {
        $set: { emailVerified: true, emailVerifiedAt: now, updatedAt: now },
        $unset: { emailVerificationTokenHash: '', emailVerificationExpires: '' },
      },
      { returnDocument: 'after' },
    ));

    const updated = result && 'value' in result ? result.value : result;

    if (!updated) {
      const expired = await withDb(async (db) => db.collection('users').findOne({ emailVerificationTokenHash: hash }));
      const status: 'expired' | 'invalid' = expired ? 'expired' : 'invalid';
      const location = resolveRedirect(status, event);
      return { statusCode: 302, headers: { Location: location } };
    }

    const location = resolveRedirect('success', event);
    return { statusCode: 302, headers: { Location: location } };
  } catch (err: any) {
    return { statusCode: 500, body: JSON.stringify({ error: 'internal', details: err.message || String(err) }) };
  }
};
