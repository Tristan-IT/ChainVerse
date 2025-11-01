import type { Handler } from '@netlify/functions';
import { getSession } from './_session';
import { withDb } from './_db';
import fetch from 'node-fetch';
import { URLSearchParams } from 'url';

function getBase(event: any) {
  // Prefer explicit env, fallback to Origin header
  const base = process.env.OAUTH_REDIRECT_BASE || event.headers?.origin || '';
  return base.replace(/\/$/, '');
}

export const handler: Handler = async (event) => {
  const { session, setCookie } = await getSession(event);
  const headers = setCookie ? { 'Set-Cookie': setCookie } : undefined;
  const base = getBase(event);

  const clientId = process.env.GOOGLE_CLIENT_ID || '';
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET || '';
  const redirectUri = `${base}/.netlify/functions/oauth-google/callback`;

  if (!clientId || !clientSecret) {
    return { statusCode: 500, body: JSON.stringify({ error: 'missing_google_oauth_env' }) };
  }

  const path = event.path || '';

  if (path.endsWith('/callback')) {
    const q = event.queryStringParameters || {};
    const code = q.code;
    const state = q.state;
    if (!code) return { statusCode: 400, headers, body: JSON.stringify({ error: 'missing_code' }) };

    try {
      // Exchange code
      const body = new URLSearchParams({
        code: String(code),
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      });
      const tokenRes = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body });
      const tokens: any = await tokenRes.json();
      if (!tokens.access_token) throw new Error('token_exchange_failed');

      // Fetch profile
      const uRes = await fetch('https://openidconnect.googleapis.com/v1/userinfo', { headers: { Authorization: `Bearer ${tokens.access_token}` } });
      const profile: any = await uRes.json();
      if (!profile || !profile.sub) throw new Error('profile_fetch_failed');

      await withDb(async (db) => {
        const users = db.collection('users');
        const accounts = db.collection('accounts');
        // Does account exist?
        const acc = await accounts.findOne({ provider: 'google', providerAccountId: String(profile.sub) });
        if (acc) {
          // Re-bind that user to current sid
          await users.updateOne({ _id: acc.userId }, {
            $set: {
              sid: session.sid,
              updatedAt: new Date(),
              email: profile.email || undefined,
              username: profile.name || profile.given_name || undefined,
              avatar: profile.picture || undefined,
              type: 'oauth',
              emailVerified: true,
              emailVerifiedAt: new Date(),
            },
            $unset: { emailVerificationTokenHash: '', emailVerificationExpires: '' },
          });
          const user = await users.findOne({ _id: acc.userId });
          if (user?._id) {
            await users.deleteMany({ sid: session.sid, _id: { $ne: user._id } }).catch(() => {});
          }
        } else {
          // Link current session user (guest) -> google account
          const patch: any = {
            email: (profile.email || '').toLowerCase() || undefined,
            username: profile.name || profile.given_name || 'user',
            avatar: profile.picture || undefined,
            type: 'oauth',
            updatedAt: new Date(),
            emailVerified: true,
            emailVerifiedAt: new Date(),
          };
          await users.updateOne({ sid: session.sid }, { $set: patch, $setOnInsert: { createdAt: new Date() } }, { upsert: true });
          const user = await users.findOne({ sid: session.sid });
          if (user) {
            await accounts.updateOne(
              { provider: 'google', providerAccountId: String(profile.sub) },
              { $set: { provider: 'google', providerAccountId: String(profile.sub), userId: user._id, email: (profile.email || '').toLowerCase(), profile: { name: profile.name, picture: profile.picture } } },
              { upsert: true }
            );
            await users.deleteMany({ sid: session.sid, _id: { $ne: user._id } }).catch(() => {});
          }
        }
      });

      // Redirect to profile
      return { statusCode: 302, headers: { ...(headers||{}), Location: '/profile' } } as any;
    } catch (e: any) {
      return { statusCode: 302, headers: { ...(headers||{}), Location: `/login?error=${encodeURIComponent(e.message||'oauth_error')}` } } as any;
    }
  }

  // Start
  const state = Math.random().toString(36).slice(2);
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    state,
    access_type: 'offline',
    prompt: 'consent',
  });
  const url = `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
  return { statusCode: 302, headers: { ...(headers||{}), Location: url } } as any;
};
