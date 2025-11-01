import type { Handler } from '@netlify/functions';
import { getSession } from './_session';
import { withDb } from './_db';
import { ObjectId } from 'mongodb';
import { inferUserType, isDisposableGuest, promoteGuestIfNeeded } from './_user-utils';

export const handler: Handler = async (event) => {
  try {
    const { session, setCookie } = await getSession(event);
    const lookup = await withDb(async (db) => {
      const users = db.collection('users');
      const accounts = db.collection('accounts');
      let u: any = null;
      if (session.userId) {
        try {
          u = await users.findOne({ _id: new ObjectId(session.userId) });
        } catch {
          u = null;
        }
      }
      if (!u) {
        u = await users.findOne({ sid: session.sid });
      }
      if (!u) return null;
      const effectiveType = await promoteGuestIfNeeded(users, u, accounts) || inferUserType(u);
      if (isDisposableGuest(u)) {
        await users.deleteOne({ _id: u._id }).catch(() => {});
        return null;
      }
      return { user: u, type: effectiveType };
    });
    const user = lookup?.user || null;
    const effectiveType = lookup?.type || (user ? inferUserType(user) : 'guest');
    const resp = { data: user ? {
      id: String(user._id),
      email: user.email || null,
      username: user.username || null,
      createdAt: user.createdAt || null,
      type: effectiveType,
      emailVerified: !!user.emailVerified,
      emailVerificationPending: !!user.emailVerificationTokenHash && !user.emailVerified,
      flow: {
        address: user.flow?.address || null,
        network: user.flow?.network === 'mainnet' ? 'mainnet' : 'testnet',
        providerName: user.flow?.providerName || null,
        providerIcon: user.flow?.providerIcon || null,
        linkedAt: user.flow?.linkedAt ? new Date(user.flow.linkedAt).toISOString() : null,
      },
      trading: {
        kycStatus: user.trading?.kycStatus === 'verified' || user.trading?.kycStatus === 'rejected' || user.trading?.kycStatus === 'submitted'
          ? user.trading.kycStatus
          : 'pending',
        manualReviewRequired: !!user.trading?.manualReviewRequired,
        tradingEnabled: !!user.trading?.tradingEnabled,
        lastUpdatedAt: user.trading?.lastUpdatedAt ? new Date(user.trading.lastUpdatedAt).toISOString() : null,
      }
    } : null };
    return { statusCode: 200, headers: setCookie ? { 'Set-Cookie': setCookie } : undefined, body: JSON.stringify(resp) };
  } catch (e: any) {
    return { statusCode: 500, body: JSON.stringify({ error: 'internal', details: e.message || String(e) }) };
  }
};
