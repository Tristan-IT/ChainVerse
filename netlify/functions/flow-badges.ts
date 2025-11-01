import type { Handler } from '@netlify/functions';
import { ObjectId } from 'mongodb';
import { getSession, type Session } from './_session';
import { withDb } from './_db';
import { ensureFlowConfigured, executeScript, readBadgeCadence, ensure0xAddress, getFlowNetwork } from './_flow';
import { inferUserType, isDisposableGuest, promoteGuestIfNeeded } from './_user-utils';

ensureFlowConfigured();

interface FlowActionUser {
  _id: ObjectId;
  sid: string;
  type?: string;
  email?: string;
  username?: string;
  flow?: {
    address?: string | null;
  } | null;
}

interface BadgeMetadata {
  id: string;
  name: string;
  description: string;
  thumbnail: string;
  schemaKey?: string;
  serial?: string;
  issuedAt?: string;
  streak?: number | null;
}

function parseNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return null;
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function extractStreakRequirement(schemaKey: string | undefined, name: string | undefined, rawStreak: unknown): number | null {
  const direct = parseNumber(rawStreak);
  if (direct !== null) {
    return direct;
  }
  const sources = [schemaKey, name];
  for (const source of sources) {
    if (!source) continue;
    const match = source.match(/(\d+)/);
    if (match) {
      const parsed = Number(match[1]);
      if (Number.isFinite(parsed)) {
        return parsed;
      }
    }
  }
  return null;
}

async function loadUser(session: Session): Promise<FlowActionUser | null> {
  return withDb(async (db) => {
    const users = db.collection<FlowActionUser>('users');
    const accounts = db.collection('accounts');
    let user: FlowActionUser | null = null;
    if (session.userId) {
      try {
        user = await users.findOne({ _id: new ObjectId(session.userId) });
      } catch {
        user = null;
      }
    }
    if (!user) {
      user = await users.findOne({ sid: session.sid }) as FlowActionUser | null;
    }
    if (!user) return null;
    const effectiveType = await promoteGuestIfNeeded(users, user, accounts) || inferUserType(user);
    if (isDisposableGuest(user)) {
      await users.deleteOne({ _id: user._id }).catch(() => {});
      return null;
    }
    (user as any).type = effectiveType;
    return user;
  });
}

function normaliseBadgeResponse(raw: unknown): BadgeMetadata[] {
  if (!raw || typeof raw !== 'object') {
    return [];
  }
  const entries: [string, any][] = Object.entries(raw as Record<string, unknown>);
  return entries.map(([id, meta]) => {
    const data = (meta ?? {}) as Record<string, unknown>;
    const schemaKey = typeof data.schemaKey === 'string' && data.schemaKey ? data.schemaKey : undefined;
    const serial = typeof data.serial === 'string' && data.serial ? data.serial : undefined;
    const issuedAt = typeof data.issuedAt === 'string' && data.issuedAt ? data.issuedAt : undefined;
    const streak = extractStreakRequirement(schemaKey, typeof data.name === 'string' ? data.name : undefined, data.streak);
    return {
      id,
      name: typeof data.name === 'string' && data.name ? data.name : 'Unknown Badge',
      description: typeof data.description === 'string' ? data.description : '',
      thumbnail: typeof data.thumbnail === 'string' ? data.thumbnail : '',
      schemaKey,
      serial,
      issuedAt,
      streak,
    };
  }).sort((a, b) => Number(a.id) - Number(b.id));
}

export const handler: Handler = async (event) => {
  const { session, setCookie } = await getSession(event);
  const user = await loadUser(session);
  const userType = user ? inferUserType(user) : 'guest';

  if (!user || userType === 'guest') {
    return {
      statusCode: 401,
      headers: setCookie ? { 'Set-Cookie': setCookie } : undefined,
      body: JSON.stringify({ error: 'unauthorized' }),
    };
  }

  const queryAddressRaw = event.queryStringParameters?.address || null;
  const userAddress = user.flow?.address ?? null;
  const isAdmin = user.type === 'admin';

  if (queryAddressRaw && !isAdmin) {
    if (!userAddress || ensure0xAddress(queryAddressRaw) !== ensure0xAddress(userAddress)) {
      return {
        statusCode: 403,
        headers: setCookie ? { 'Set-Cookie': setCookie } : undefined,
        body: JSON.stringify({ error: 'forbidden' }),
      };
    }
  }

  const resolvedAddress = queryAddressRaw || userAddress;
  if (!resolvedAddress) {
    return {
      statusCode: 400,
      headers: setCookie ? { 'Set-Cookie': setCookie } : undefined,
      body: JSON.stringify({ error: 'flow_address_missing' }),
    };
  }

  let cadence: string;
  try {
    cadence = readBadgeCadence('scripts/get_wallet_badges.cdc');
  } catch (error: any) {
    const detail = error?.message || String(error);
    if (detail.includes('FLOW_BADGE_CONTRACT_ADDRESS')) {
      return {
        statusCode: 503,
        headers: setCookie ? { 'Set-Cookie': setCookie } : undefined,
        body: JSON.stringify({ error: 'flow_badges_unconfigured', detail }),
      };
    }
    return {
      statusCode: 500,
      headers: setCookie ? { 'Set-Cookie': setCookie } : undefined,
      body: JSON.stringify({ error: 'flow_badges_failed', detail: `Failed to load badge script: ${detail}` }),
    };
  }

  try {
    const normalisedAddress = ensure0xAddress(resolvedAddress);
    const result = await executeScript<Record<string, Record<string, string>>>(cadence, (arg, types) => [
      arg(normalisedAddress, types.Address),
    ]);

    const badges = normaliseBadgeResponse(result);

    return {
      statusCode: 200,
      headers: setCookie ? { 'Set-Cookie': setCookie } : undefined,
      body: JSON.stringify({
        data: badges,
        meta: {
          address: normalisedAddress,
          flowNetwork: getFlowNetwork(),
        },
      }),
    };
  } catch (error: any) {
    return {
      statusCode: 500,
      headers: setCookie ? { 'Set-Cookie': setCookie } : undefined,
      body: JSON.stringify({ error: 'flow_badges_failed', detail: error?.message || String(error) }),
    };
  }
};
