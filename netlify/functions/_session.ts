import type { HandlerEvent } from '@netlify/functions';
import { parse, serialize } from 'cookie';
import { nanoid } from 'nanoid';
import { withDb } from './_db';
import { isDisposableGuest, promoteGuestIfNeeded } from './_user-utils';

const COOKIE_NAME = 'cv.sid';
const ONE_YEAR = 365 * 24 * 60 * 60; // seconds

export type Session = { sid: string; userId?: string | null };

export async function getSession(event: HandlerEvent): Promise<{ session: Session; setCookie?: string }> {
  const hdr = event.headers || {};
  const raw = hdr.cookie || hdr.Cookie || '';
  const cookies = parse(raw || '');
  let sid = cookies[COOKIE_NAME];
  let setCookie: string | undefined;
  if (!sid) {
    sid = 'g_' + nanoid(24);
    setCookie = serialize(COOKIE_NAME, sid, {
      httpOnly: true,
      sameSite: 'lax',
      secure: (process.env.NODE_ENV === 'production'),
      path: '/',
      maxAge: ONE_YEAR,
    });
  }

  let userId: string | null = null;
  await withDb(async (db) => {
    const users = db.collection('users');
    const accounts = db.collection('accounts');
    const existing = await users.findOne({ sid });
    if (!existing) return;

    await promoteGuestIfNeeded(users, existing, accounts);

    if (isDisposableGuest(existing)) {
      await users.deleteOne({ _id: existing._id }).catch(() => {});
      return;
    }

    userId = String(existing._id);
  }).catch(() => {
    userId = null;
  });

  return { session: { sid, userId }, setCookie };
}
