import type { Handler } from '@netlify/functions';
import { ObjectId } from 'mongodb';
import crypto from 'node:crypto';
import { getSession, type Session } from './_session';
import { withDb } from './_db';
import { ensureFlowConfigured, getFlowNetwork } from './_flow';
import { inferUserType, isDisposableGuest, promoteGuestIfNeeded } from './_user-utils';

ensureFlowConfigured();

const SUPPORTED_INTENTS = new Set(['mint_quiz_streak_badge', 'mint_analytics_badge']);

type FlowActionIntentDocument = {
  _id?: ObjectId;
  sid: string;
  userId: ObjectId;
  intent: string;
  payload: Record<string, unknown>;
  fingerprint: string;
  status: 'pending' | 'processing' | 'queued' | 'failed';
  flowNetwork: string;
  requestedBy: {
    email: string | null;
    username: string | null;
    flowAddress: string | null;
  };
  createdAt: Date;
  updatedAt: Date;
  processingStartedAt?: Date | null;
  processedAt?: Date | null;
  flowActionId?: ObjectId | null;
  notes?: string | null;
  meta?: {
    source?: string;
    category?: string;
  } | null;
  lastError?: string | null;
};

type FlowActionUser = {
  _id: ObjectId;
  sid: string;
  email?: string;
  username?: string;
  flow?: {
    address?: string | null;
  } | null;
  type?: string;
};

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
    user.type = effectiveType;
    return user;
  });
}

function sanitizeMeta(meta: Record<string, unknown> | null | undefined) {
  if (!meta || typeof meta !== 'object') return null;
  const sanitizeValue = (value: unknown) => {
    if (typeof value !== 'string') return undefined;
    const trimmed = value.trim();
    if (!trimmed) return undefined;
    return trimmed.slice(0, 64);
  };
  const source = sanitizeValue(meta.source);
  const category = sanitizeValue(meta.category);
  if (!source && !category) return null;
  return {
    ...(source ? { source } : {}),
    ...(category ? { category } : {}),
  };
}

function sortValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sortValue);
  }
  if (value && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .map(([key, val]) => [key, sortValue(val)] as const)
      .sort(([a], [b]) => a.localeCompare(b));
    return entries.reduce<Record<string, unknown>>((acc, [key, val]) => {
      acc[key] = val;
      return acc;
    }, {});
  }
  return value;
}

function fingerprintIntent(intent: string, payload: Record<string, unknown>): string {
  const normalized = JSON.stringify(sortValue(payload));
  return crypto.createHash('sha1').update(`${intent}:${normalized}`).digest('hex');
}

export const handler: Handler = async (event) => {
  const { session, setCookie } = await getSession(event);
  const headers = setCookie ? { 'Set-Cookie': setCookie } : undefined;

  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      headers,
      body: JSON.stringify({ error: 'method_not_allowed' }),
    };
  }

  const user = await loadUser(session);
  const userType = user ? inferUserType(user) : 'guest';

  if (!user || userType === 'guest') {
    return {
      statusCode: 401,
      headers,
      body: JSON.stringify({ error: 'unauthorized' }),
    };
  }

  const body = (() => {
    try {
      return JSON.parse(event.body || '{}');
    } catch {
      return {};
    }
  })();

  const intent = typeof body.intent === 'string' ? body.intent.trim() : '';
  const payload = typeof body.payload === 'object' && body.payload !== null ? (body.payload as Record<string, unknown>) : {};
  const notes = typeof body.notes === 'string' ? body.notes.slice(0, 280) : null;
  const meta = sanitizeMeta(body.meta);

  if (!intent || !SUPPORTED_INTENTS.has(intent)) {
    return {
      statusCode: 400,
      headers,
      body: JSON.stringify({ error: 'unsupported_intent' }),
    };
  }

  if (intent === 'mint_quiz_streak_badge') {
    const streak = Number(payload.streak);
    if (!Number.isFinite(streak) || streak <= 0) {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({ error: 'invalid_streak' }),
      };
    }
  }

  if (intent === 'mint_analytics_badge') {
    const badge = typeof payload.badge === 'string' ? payload.badge.trim() : '';
    const address = typeof payload.address === 'string' ? payload.address.trim() : '';
    if (!badge) {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({ error: 'analytics_badge_missing' }),
      };
    }
    if (!address) {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({ error: 'analytics_badge_address_missing' }),
      };
    }
  }

  const fingerprint = fingerprintIntent(intent, payload);
  const flowNetwork = getFlowNetwork();
  const now = new Date();

  const existing = await withDb(async (db) => db.collection<FlowActionIntentDocument>('flowActionIntents').findOne({
    userId: user._id,
    intent,
    fingerprint,
    flowNetwork,
    status: { $in: ['pending', 'processing'] },
  }));
  if (existing) {
    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({
        data: {
          id: String(existing._id),
          intent: existing.intent,
          status: existing.status,
          queuedAt: existing.createdAt,
        },
        meta: {
          deduped: true,
        },
      }),
    };
  }

  const document: FlowActionIntentDocument = {
    sid: session.sid,
    userId: user._id,
    intent,
    payload,
    fingerprint,
    status: 'pending',
    flowNetwork,
    requestedBy: {
      email: user.email ?? null,
      username: user.username ?? null,
      flowAddress: user.flow?.address ?? null,
    },
    createdAt: now,
    updatedAt: now,
    processingStartedAt: null,
    processedAt: null,
    flowActionId: null,
    notes,
    meta,
    lastError: null,
  };

  const inserted = await withDb(async (db) => {
    const { insertedId } = await db.collection<FlowActionIntentDocument>('flowActionIntents').insertOne(document);
    return insertedId;
  });

  return {
    statusCode: 201,
    headers,
    body: JSON.stringify({
      data: {
        id: String(inserted),
        intent,
        status: 'pending',
        queuedAt: now,
      },
    }),
  };
};
