import type { Handler } from '@netlify/functions';
import { ObjectId } from 'mongodb';
import { ensureFlowConfigured, getFlowNetwork } from './_flow';
import { withDb } from './_db';

ensureFlowConfigured();

const INTENT_BATCH_LIMIT = Number(process.env.FLOW_ACTIONS_SCHEDULER_INTENT_BATCH || '20');
const REBALANCE_BATCH_LIMIT = Number(process.env.FLOW_ACTIONS_SCHEDULER_REBALANCE_BATCH || '10');
const REBALANCE_INTERVAL_MINUTES = Number(process.env.FLOW_ACTIONS_REBALANCE_INTERVAL_MINUTES || (6 * 60)); // default 6 hours

interface FlowActionIntentDocument {
  _id: ObjectId;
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
}

interface FlowActionDocument {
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
}

interface PortfolioCandidate {
  _id: ObjectId;
  sid: string;
  state?: {
    balance?: number;
    positions?: Record<string, { qty?: number; avg?: number }>; // relaxed typing
  };
  updatedAt?: Date;
  lastRebalanceQueuedAt?: Date;
  lastRebalanceSignalAt?: Date;
  user: {
    _id: ObjectId;
    email?: string;
    username?: string;
    flow?: {
      address?: string | null;
    } | null;
  };
}

async function claimNextIntent(flowNetwork: string): Promise<FlowActionIntentDocument | null> {
  return withDb(async (db) => {
    const now = new Date();
    const result = await db.collection<FlowActionIntentDocument>('flowActionIntents').findOneAndUpdate(
      {
        status: 'pending',
        flowNetwork,
      },
      {
        $set: {
          status: 'processing',
          processingStartedAt: now,
          updatedAt: now,
        },
      },
      {
        sort: { createdAt: 1 },
        returnDocument: 'after',
      }
    );
    return result ?? null;
  });
}

async function queueFlowAction(document: FlowActionDocument): Promise<ObjectId> {
  return withDb(async (db) => {
    const { insertedId } = await db.collection<FlowActionDocument>('flowActions').insertOne({
      ...document,
      attempts: document.attempts ?? 0,
      processingStartedAt: null,
      completedAt: null,
      lastError: null,
    });
    return insertedId;
  });
}

async function markIntentQueued(intentId: ObjectId, flowActionId: ObjectId) {
  const now = new Date();
  await withDb(async (db) => {
    await db.collection('flowActionIntents').updateOne(
      { _id: intentId },
      {
        $set: {
          status: 'queued',
          flowActionId,
          processedAt: now,
          updatedAt: now,
          lastError: null,
        },
      }
    );
  });
}

async function markIntentFailed(intentId: ObjectId, error: Error) {
  const now = new Date();
  await withDb(async (db) => {
    await db.collection('flowActionIntents').updateOne(
      { _id: intentId },
      {
        $set: {
          status: 'failed',
          updatedAt: now,
          lastError: error.message || String(error),
        },
      }
    );
  });
}

async function markIntentSkipped(intentId: ObjectId, reason: string) {
  const now = new Date();
  await withDb(async (db) => {
    await db.collection('flowActionIntents').updateOne(
      { _id: intentId },
      {
        $set: {
          status: 'queued',
          processedAt: now,
          updatedAt: now,
          lastError: reason,
        },
      }
    );
  });
}

async function findDuplicateFlowAction(userId: ObjectId, action: string, flowNetwork: string, payloadMatcher: Record<string, unknown>) {
  return withDb(async (db) => db.collection('flowActions').findOne({
    userId,
    action,
    flowNetwork,
    status: { $in: ['pending', 'processing'] },
    ...payloadMatcher,
  }));
}

async function fetchRebalanceCandidates(flowNetwork: string, limit: number): Promise<PortfolioCandidate[]> {
  const cutoff = new Date(Date.now() - REBALANCE_INTERVAL_MINUTES * 60 * 1000);
  return withDb(async (db) => {
    const pipeline = [
      {
        $match: {
          userId: { $type: 'string', $ne: null },
          updatedAt: { $lte: cutoff },
        },
      },
      {
        $addFields: {
          userObjectId: {
            $convert: {
              input: '$userId',
              to: 'objectId',
              onError: null,
              onNull: null,
            },
          },
        },
      },
      {
        $match: {
          userObjectId: { $ne: null },
          $or: [
            { lastRebalanceQueuedAt: { $exists: false } },
            { lastRebalanceQueuedAt: { $lte: cutoff } },
          ],
        },
      },
      {
        $lookup: {
          from: 'users',
          localField: 'userObjectId',
          foreignField: '_id',
          as: 'user',
        },
      },
      { $unwind: '$user' },
      {
        $match: {
          'user.flow.address': { $exists: true, $ne: null },
        },
      },
      {
        $project: {
          _id: 1,
          sid: 1,
          state: 1,
          updatedAt: 1,
          lastRebalanceQueuedAt: 1,
          lastRebalanceSignalAt: 1,
          user: 1,
        },
      },
      { $limit: limit },
    ];

    return db.collection('portfolios').aggregate<PortfolioCandidate>(pipeline).toArray();
  });
}

function buildPayloadMatcher(action: string, payload: Record<string, unknown>): Record<string, unknown> {
  if (action === 'mint_quiz_streak_badge' && typeof payload.streak === 'number') {
    return { 'payload.streak': payload.streak };
  }
  if (action === 'mint_analytics_badge') {
    const badge = typeof payload.badge === 'string' ? payload.badge : undefined;
    const period = typeof payload.awardPeriod === 'string' ? payload.awardPeriod : undefined;
    if (badge && period) {
      return {
        'payload.badge': badge,
        'payload.awardPeriod': period,
      };
    }
    if (badge) {
      return { 'payload.badge': badge };
    }
  }
  if (action === 'rebalance_simulator_portfolio' && typeof payload.portfolioId === 'string') {
    return { 'payload.portfolioId': payload.portfolioId };
  }
  return {};
}

export const handler: Handler = async () => {
  const flowNetwork = getFlowNetwork();
  const intentResults: Array<{ id: string; status: 'queued' | 'skipped' | 'failed'; reason?: string }> = [];
  const rebalanceResults: Array<{ portfolioId: string; status: 'queued' | 'skipped'; reason?: string }> = [];

  for (let i = 0; i < INTENT_BATCH_LIMIT; i += 1) {
    const intent = await claimNextIntent(flowNetwork);
    if (!intent) break;

    try {
      const payload = intent.payload || {};
      const action = intent.intent;

      const duplicate = await findDuplicateFlowAction(intent.userId, action, flowNetwork, buildPayloadMatcher(action, payload));
      if (duplicate) {
        intentResults.push({ id: String(intent._id), status: 'skipped', reason: 'duplicate_pending_action' });
        await markIntentSkipped(intent._id, 'duplicate_pending_action');
        continue;
      }

      const document: FlowActionDocument = {
        sid: intent.sid,
        userId: intent.userId,
        action,
        payload,
        status: 'pending',
        flowNetwork,
        requestedBy: intent.requestedBy,
        createdAt: new Date(),
        updatedAt: new Date(),
        notes: intent.notes ?? null,
        attempts: 0,
        meta: intent.meta ?? null,
      };

      const insertedId = await queueFlowAction(document);
      await markIntentQueued(intent._id, insertedId);
      intentResults.push({ id: String(intent._id), status: 'queued' });
    } catch (error: any) {
      await markIntentFailed(intent._id, error);
      intentResults.push({ id: String(intent._id), status: 'failed', reason: error?.message || String(error) });
    }
  }

  const rebalanceCandidates = await fetchRebalanceCandidates(flowNetwork, REBALANCE_BATCH_LIMIT);
  for (const candidate of rebalanceCandidates) {
    const user = candidate.user;
    const portfolioId = String(candidate._id);

    const duplicate = await findDuplicateFlowAction(user._id, 'rebalance_simulator_portfolio', flowNetwork, { 'payload.portfolioId': portfolioId });
    if (duplicate) {
      rebalanceResults.push({ portfolioId, status: 'skipped', reason: 'duplicate_pending_action' });
      continue;
    }

    const payload: Record<string, unknown> = {
      portfolioId,
      symbolTargets: {
        BTCUSDT: 0.6,
        ETHUSDT: 0.4,
      },
      snapshotBalance: candidate.state?.balance ?? null,
      snapshotUpdatedAt: candidate.updatedAt ?? null,
    };

    const document: FlowActionDocument = {
      sid: candidate.sid,
      userId: user._id,
      action: 'rebalance_simulator_portfolio',
      payload,
      status: 'pending',
      flowNetwork,
      requestedBy: {
        email: user.email ?? null,
        username: user.username ?? null,
        flowAddress: user.flow?.address ?? null,
      },
      createdAt: new Date(),
      updatedAt: new Date(),
      notes: 'Queued by scheduler for automated simulator rebalance signal',
      attempts: 0,
      meta: {
        source: 'scheduler',
        category: 'portfolio_rebalance',
      },
    };

    const flowActionId = await queueFlowAction(document);
    rebalanceResults.push({ portfolioId, status: 'queued' });

    await withDb(async (db) => {
      await db.collection('portfolios').updateOne(
        { _id: candidate._id },
        {
          $set: {
            lastRebalanceQueuedAt: new Date(),
            lastRebalanceQueuedActionId: flowActionId,
          },
        }
      );
    });
  }

  return {
    statusCode: 200,
    body: JSON.stringify({
      data: {
        intents: intentResults,
        rebalances: rebalanceResults,
        flowNetwork,
        checkedAt: new Date().toISOString(),
      },
    }),
  };
};
