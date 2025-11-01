import type { Handler } from '@netlify/functions';
import { getSession } from './_session';
import { withDb } from './_db';
import fetch from 'node-fetch';
import { URLSearchParams } from 'url';

function getBase(event: any) {
  const base = process.env.OAUTH_REDIRECT_BASE || event.headers?.origin || '';
  return base.replace(/\/$/, '');
}

export const handler: Handler = async (event) => {
  const { session, setCookie } = await getSession(event);
  const headers = setCookie ? { 'Set-Cookie': setCookie } : undefined;
  const base = getBase(event);

  const clientId = process.env.GITHUB_CLIENT_ID || '';
  const clientSecret = process.env.GITHUB_CLIENT_SECRET || '';
  const redirectUri = `${base}/.netlify/functions/oauth-github/callback`;

  if (!clientId || !clientSecret) {
    return { statusCode: 500, body: JSON.stringify({ error: 'missing_github_oauth_env' }) };
  }

  const path = event.path || '';

  if (path.endsWith('/callback')) {
    const q = event.queryStringParameters || {};
    const code = q.code;
    if (!code) return { statusCode: 400, headers, body: JSON.stringify({ error: 'missing_code' }) };

    try {
      const body = new URLSearchParams({
        code: String(code),
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
      });
      const tokenRes = await fetch('https://github.com/login/oauth/access_token', { method: 'POST', headers: { 'Accept': 'application/json' }, body });
      const tokens: any = await tokenRes.json();
      if (!tokens.access_token) throw new Error('token_exchange_failed');

      const uRes = await fetch('https://api.github.com/user', { headers: { Authorization: `Bearer ${tokens.access_token}`, 'User-Agent': 'chainverse-app' } });
      const profile: any = await uRes.json();
      if (!profile || !profile.id) throw new Error('profile_fetch_failed');

      let email = '';
      try {
        const eRes = await fetch('https://api.github.com/user/emails', { headers: { Authorization: `Bearer ${tokens.access_token}`, 'User-Agent': 'chainverse-app', 'Accept': 'application/vnd.github+json' } });
        const emails: any[] = await eRes.json();
        const primary = emails.find(e => e.primary) || emails[0];
        email = (primary?.email || '').toLowerCase();
      } catch {}

      await withDb(async (db) => {
        const users = db.collection('users');
        const accounts = db.collection('accounts');
        const acc = await accounts.findOne({ provider: 'github', providerAccountId: String(profile.id) });
        if (acc) {
          await users.updateOne({ _id: acc.userId }, {
            $set: {
              sid: session.sid,
              updatedAt: new Date(),
              email: email || undefined,
              username: profile.name || profile.login || 'user',
              avatar: profile.avatar_url || undefined,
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
          const patch: any = {
            email: email || undefined,
            username: profile.name || profile.login || 'user',
            avatar: profile.avatar_url || undefined,
            type: 'oauth',
            updatedAt: new Date(),
            emailVerified: true,
            emailVerifiedAt: new Date(),
          };
          await users.updateOne({ sid: session.sid }, { $set: patch, $setOnInsert: { createdAt: new Date() } }, { upsert: true });
          const user = await users.findOne({ sid: session.sid });
          if (user) {
            await accounts.updateOne(
              { provider: 'github', providerAccountId: String(profile.id) },
              { $set: { provider: 'github', providerAccountId: String(profile.id), userId: user._id, email, profile: { login: profile.login, name: profile.name, avatar: profile.avatar_url } } },
              { upsert: true }
            );
            await users.deleteMany({ sid: session.sid, _id: { $ne: user._id } }).catch(() => {});
          }
        }
      });

      return { statusCode: 302, headers: { ...(headers||{}), Location: '/profile' } } as any;
    } catch (e: any) {
      return { statusCode: 302, headers: { ...(headers||{}), Location: `/login?error=${encodeURIComponent(e.message||'oauth_error')}` } } as any;
    }
  }

  const state = Math.random().toString(36).slice(2);
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    scope: 'read:user user:email',
    state,
  });
  const url = `https://github.com/login/oauth/authorize?${params.toString()}`;
  return { statusCode: 302, headers: { ...(headers||{}), Location: url } } as any;
};
