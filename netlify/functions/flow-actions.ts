import type { Handler } from '@netlify/functions';
import { ObjectId } from 'mongodb';
import { getSession, type Session } from './_session';
import { withDb } from './_db';
import { ensureFlowConfigured, ensureServiceAccountConfig, getFlowNetwork } from './_flow';
import { inferUserType, isDisposableGuest, promoteGuestIfNeeded } from './_user-utils';

ensureFlowConfigured();

const MAX_ACTIONS = 50;

async function loadUser(session: Session) {
  return withDb(async (db) => {
    const users = db.collection('users');
    const accounts = db.collection('accounts');
    let user = null as any;
    if (session.userId) {
      try {
        user = await users.findOne({ _id: new ObjectId(session.userId) });
      } catch {
        user = null;
      }
    }
    if (!user) {
      user = await users.findOne({ sid: session.sid });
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

type FlowActionDocument = {
  _id?: ObjectId;
  sid: string;
  userId: ObjectId;
  action: string;
  payload: Record<string, unknown>;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  flowNetwork: string;
  requestedBy: {
    email: string | null;
    username: string | null;
    flowAddress: string | null;
  };
  createdAt: Date;
  updatedAt: Date;
  notes?: string | null;
  attempts?: number;
  processingStartedAt?: Date | null;
  completedAt?: Date | null;
  lastError?: string | null;
  meta?: {
    source?: string;
    category?: string;
  } | null;
};

function parseBody(raw: string | null): Record<string, unknown> {
  if (!raw) {
    return {};
  }
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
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

  let serviceAccountReady = true;
  try {
    ensureServiceAccountConfig();
  } catch (err: any) {
    serviceAccountReady = false;
  }

  if (event.httpMethod === 'GET') {
    const statusFilter = event.queryStringParameters?.status;
    const actions = await withDb(async (db) => {
      const criteria: Record<string, unknown> = { userId: user._id };
      if (statusFilter && typeof statusFilter === 'string') {
        criteria.status = statusFilter;
      }
      const docs = await db
        .collection<FlowActionDocument>('flowActions')
        .find(criteria)
        .sort({ createdAt: -1 })
        .limit(MAX_ACTIONS)
        .toArray();
      return docs.map((doc) => ({
        id: String(doc._id),
        action: doc.action,
        payload: doc.payload,
        status: doc.status,
        flowNetwork: doc.flowNetwork,
        requestedBy: doc.requestedBy,
        createdAt: doc.createdAt,
        updatedAt: doc.updatedAt,
        notes: doc.notes ?? null,
        attempts: doc.attempts ?? 0,
        processingStartedAt: doc.processingStartedAt ?? null,
        completedAt: doc.completedAt ?? null,
        lastError: doc.lastError ?? null,
        meta: doc.meta ?? null,
      }));
    });

    return {
      statusCode: 200,
      headers: setCookie ? { 'Set-Cookie': setCookie } : undefined,
      body: JSON.stringify({
        data: actions,
        meta: {
          flowNetwork: getFlowNetwork(),
          serviceAccountReady,
        },
      }),
    };
  }

  if (event.httpMethod === 'POST') {
    const body = parseBody(event.body || null);
    const action = typeof body.action === 'string' ? body.action.trim() : '';
    const payload = typeof body.payload === 'object' && body.payload !== null ? (body.payload as Record<string, unknown>) : {};
    const notes = typeof body.notes === 'string' ? body.notes : null;
    const meta = typeof body.meta === 'object' && body.meta !== null ? (body.meta as Record<string, unknown>) : undefined;
    const sanitizeMetaValue = (value: unknown) => {
      if (typeof value !== 'string') return undefined;
      const trimmed = value.trim();
      if (!trimmed) return undefined;
      return trimmed.slice(0, 64);
    };
    const metaSource = sanitizeMetaValue(meta?.source);
    const metaCategory = sanitizeMetaValue(meta?.category);
    const sanitizedMeta = metaSource || metaCategory ? {
      ...(metaSource ? { source: metaSource } : {}),
      ...(metaCategory ? { category: metaCategory } : {}),
    } : null;

    if (!action) {
      return {
        statusCode: 400,
        headers: setCookie ? { 'Set-Cookie': setCookie } : undefined,
        body: JSON.stringify({ error: 'invalid_action' }),
      };
    }

    const now = new Date();
    const document: FlowActionDocument = {
      sid: session.sid,
      userId: user._id,
      action,
      payload,
      status: 'pending',
      flowNetwork: getFlowNetwork(),
      requestedBy: {
        email: user.email ?? null,
        username: user.username ?? null,
        flowAddress: user.flow?.address ?? null,
      },
      createdAt: now,
      updatedAt: now,
      notes,
      attempts: 0,
      processingStartedAt: null,
      completedAt: null,
      lastError: null,
  meta: sanitizedMeta,
    };

    const inserted = await withDb(async (db) => {
      const { insertedId } = await db.collection<FlowActionDocument>('flowActions').insertOne(document);
      return { ...document, _id: insertedId };
    });

    return {
      statusCode: 201,
      headers: setCookie ? { 'Set-Cookie': setCookie } : undefined,
      body: JSON.stringify({
        data: {
          id: String(inserted._id),
          action: inserted.action,
          payload: inserted.payload,
          status: inserted.status,
          flowNetwork: inserted.flowNetwork,
          requestedBy: inserted.requestedBy,
          createdAt: inserted.createdAt,
          updatedAt: inserted.updatedAt,
          notes: inserted.notes ?? null,
          attempts: inserted.attempts ?? 0,
          processingStartedAt: inserted.processingStartedAt ?? null,
          completedAt: inserted.completedAt ?? null,
          lastError: inserted.lastError ?? null,
          meta: inserted.meta ?? sanitizedMeta,
        },
        meta: {
          serviceAccountReady,
        },
      }),
    };
  }

  return {
    statusCode: 405,
    headers: setCookie ? { 'Set-Cookie': setCookie } : undefined,
    body: JSON.stringify({ error: 'method_not_allowed' }),
  };
};
