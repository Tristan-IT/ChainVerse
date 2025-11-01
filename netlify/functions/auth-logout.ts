import type { Handler } from '@netlify/functions';
import { serialize } from 'cookie';
import { nanoid } from 'nanoid';

const COOKIE_NAME = 'cv.sid';
const ONE_YEAR = 365 * 24 * 60 * 60; // seconds

export const handler: Handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: JSON.stringify({ error: 'method_not_allowed' }) };
  }
  // rotate to a fresh guest sid
  const sid = 'g_' + nanoid(24);
  const setCookie = serialize(COOKIE_NAME, sid, {
    httpOnly: true,
    sameSite: 'lax',
    secure: (process.env.NODE_ENV === 'production'),
    path: '/',
    maxAge: ONE_YEAR,
  });
  return { statusCode: 200, headers: { 'Set-Cookie': setCookie }, body: JSON.stringify({ ok: true }) };
};
