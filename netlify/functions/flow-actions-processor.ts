import type { Handler } from '@netlify/functions';
import { ObjectId } from 'mongodb';
import { withDb } from './_db';
import { ensureFlowConfigured, ensureServiceAccountConfig, submitTransaction, readBadgeCadence, getFlowNetwork, ensure0xAddress } from './_flow';

ensureFlowConfigured();

const DEFAULT_BATCH_LIMIT = 5;
const MAX_ATTEMPTS = Number(process.env.FLOW_ACTIONS_MAX_ATTEMPTS || '5');

const ANALYTICS_BADGE_SCHEMA_MAP: Record<string, string> = {
  'volatility-scout': 'analytics_volatility_scout',
  'liquidity-ranger': 'analytics_liquidity_ranger',
  'momentum-pro': 'analytics_momentum_pro',
  'risk-hedger': 'analytics_risk_hedger',
};

interface FlowActionDocument {
  _id: ObjectId;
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

function deriveStreakSchemaKey(streak: number): string {
  if (streak >= 30) return 'quiz_streak_30';
  if (streak >= 14) return 'quiz_streak_14';
  if (streak >= 7) return 'quiz_streak_7';
  if (streak >= 3) return 'quiz_streak_3';
  if (streak >= 1) return 'quiz_streak_1';
  return 'quiz_streak_0';
}

function normaliseDictionaryPayload(payload: Record<string, unknown>) {
  return Object.entries(payload).map(([key, value]) => ({
    key,
    value: value === null || value === undefined ? '' : String(value),
  }));
}

function getAnalyticsSchemaKey(badge: string): string {
  const normalized = badge.toLowerCase();
  const schema = ANALYTICS_BADGE_SCHEMA_MAP[normalized];
  if (!schema) {
    throw new Error(`Unsupported analytics badge slug: ${badge}`);
  }
  return schema;
}

function normaliseTargets(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== 'object') return {};
  const entries = Object.entries(raw as Record<string, unknown>).map(([symbol, weight]) => {
    const ratio = Number(weight);
    if (!Number.isFinite(ratio) || ratio <= 0) return null;
    return [symbol, ratio] as const;
  }).filter((entry): entry is [string, number] => Array.isArray(entry));
  if (entries.length === 0) return {};
  const total = entries.reduce((acc, [, weight]) => acc + weight, 0);
  if (!total) return {};
  return entries.reduce<Record<string, number>>((acc, [symbol, weight]) => {
    acc[symbol] = weight / total;
    return acc;
  }, {});
}

function round(value: number, decimals = 6) {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

async function claimNextAction(): Promise<FlowActionDocument | null> {
  const result = await withDb(async (db) => {
    const now = new Date();
    const entry = await db.collection<FlowActionDocument>('flowActions').findOneAndUpdate(
      {
        status: 'pending',
        flowNetwork: getFlowNetwork(),
        attempts: { $lt: MAX_ATTEMPTS },
      },
      {
        $set: {
          status: 'processing',
          processingStartedAt: now,
          updatedAt: now,
        },
        $inc: { attempts: 1 },
      },
      {
        sort: { createdAt: 1 },
        returnDocument: 'after',
      }
    );
    return entry ?? null;
  });
  return result;
}

async function markCompleted(action: FlowActionDocument, events: unknown[]) {
  const now = new Date();
  await withDb(async (db) => {
    await db.collection<FlowActionDocument>('flowActions').updateOne(
      { _id: action._id },
      {
        $set: {
          status: 'completed',
          updatedAt: now,
          completedAt: now,
          lastError: null,
        },
      }
    );
    await db.collection('flowActionEvents').insertOne({
      flowActionId: action._id,
      events,
      createdAt: now,
    });
  });
}

async function recordAnalyticsBadgeMint(action: FlowActionDocument) {
  const payload = action.payload || {};
  const badgeRaw = typeof payload.badge === 'string' ? payload.badge.trim().toLowerCase() : '';
  const awardPeriod = typeof payload.awardPeriod === 'string' ? payload.awardPeriod : '';
  if (!badgeRaw || !awardPeriod) {
    return;
  }

  const flowNetwork = action.flowNetwork || getFlowNetwork();
  const now = new Date();

  await withDb(async (db) => {
    const awardsCollection = db.collection('analytics_badge_awards');
    const filter = { badge: badgeRaw, awardPeriod, flowNetwork } as Record<string, unknown>;

    const existing = await awardsCollection.findOne(filter, { projection: { queuedRecipientIds: 1, mintedRecipientIds: 1 } });

    const normalizeId = (value: unknown): string | null => {
      if (!value) return null;
      if (value instanceof ObjectId) return value.toHexString();
      if (typeof value === 'string') return value;
      try {
        return String(value);
      } catch {
        return null;
      }
    };

    const queuedSet = new Set<string>();
    const mintedSet = new Set<string>();

    if (existing) {
      const queued = Array.isArray((existing as any).queuedRecipientIds) ? (existing as any).queuedRecipientIds : [];
      queued.forEach((entry: unknown) => {
        const id = normalizeId(entry);
        if (id) queuedSet.add(id);
      });
      const minted = Array.isArray((existing as any).mintedRecipientIds) ? (existing as any).mintedRecipientIds : [];
      minted.forEach((entry: unknown) => {
        const id = normalizeId(entry);
        if (id) mintedSet.add(id);
      });
    }

    if (action.userId instanceof ObjectId) {
      mintedSet.add(action.userId.toHexString());
    }

    // Remove any newly minted recipients from the queued set.
    mintedSet.forEach((id) => queuedSet.delete(id));

    const toObjectIds = (values: Set<string>) => Array.from(values)
      .map((id) => (ObjectId.isValid(id) ? new ObjectId(id) : null))
      .filter((value): value is ObjectId => value !== null);

    const mintedObjectIds = toObjectIds(mintedSet);
    const queuedObjectIds = toObjectIds(queuedSet);

    const recipientCount = new Set<string>([...queuedSet, ...mintedSet]).size;

    const updateDoc: Record<string, unknown> = {
      $setOnInsert: {
        createdAt: now,
        queuedRecipientIds: [],
        mintedRecipientIds: [],
        mintedCount: 0,
      },
      $set: {
        lastMintedAt: now,
        updatedAt: now,
        mintedCount: mintedObjectIds.length,
        mintedRecipientIds: mintedObjectIds,
        queuedRecipientIds: queuedObjectIds,
        recipientCount,
      },
    };

    await awardsCollection.updateOne(filter, updateDoc as any, { upsert: true });
  });
}

async function markFailed(action: FlowActionDocument, error: Error) {
  const now = new Date();
  await withDb(async (db) => {
    await db.collection<FlowActionDocument>('flowActions').updateOne(
      { _id: action._id },
      {
        $set: {
          status: 'failed',
          updatedAt: now,
          lastError: error.message || String(error),
        },
      }
    );
    await db.collection('flowActionFailures').insertOne({
      flowActionId: action._id,
      sid: action.sid,
      userId: action.userId,
      action: action.action,
      payload: action.payload,
      meta: action.meta ?? null,
      error: error.message || String(error),
      stack: (error as any)?.stack || null,
      occurredAt: now,
    });
  });
}

async function processMintQuizBadge(action: FlowActionDocument, cadence: string) {
  const payload = action.payload || {};
  const addressRaw = typeof payload.address === 'string' ? payload.address : action.requestedBy.flowAddress;
  if (!addressRaw) {
    throw new Error('No Flow address provided for badge mint');
  }
  const streakValue = Number(payload.streak || 0);
  const schemaKey = deriveStreakSchemaKey(streakValue);
  const metadata = normaliseDictionaryPayload({
    streak: streakValue,
    queuedBy: action.requestedBy.username || action.requestedBy.email || 'unknown',
    queuedAt: action.createdAt.toISOString(),
    automation: action.action,
    source: action.meta?.source || (typeof payload.source === 'string' ? payload.source : undefined),
    category: action.meta?.category,
  });

  const txResult = await submitTransaction({
    cadence,
    argsBuilder: (arg, types) => [
      arg(ensure0xAddress(addressRaw), types.Address),
      arg(schemaKey, types.String),
      arg(
        metadata.map((item) => ({
          key: item.key,
          value: item.value,
        })),
        types.Dictionary({ key: types.String, value: types.String })
      ),
    ],
    limit: 200,
  });

  if (txResult.status !== 4) {
    throw new Error(`Transaction did not seal successfully: ${txResult.statusString}`);
  }

  await markCompleted(action, txResult.events ?? []);
}

function buildRebalanceTrades(
  balance: number,
  positions: Record<string, { qty?: number; avg?: number }> | undefined,
  targets: Record<string, number>
) {
  const now = new Date();
  const positionEntries = Object.entries(positions ?? {})
    .map(([symbol, data]) => {
      const qty = Number(data?.qty ?? 0);
      const avg = Number(data?.avg ?? 0);
      const value = qty * avg;
      return {
        symbol,
        qty,
        avg,
        value,
      };
    })
    .filter((entry) => Number.isFinite(entry.qty) && entry.qty !== 0 && Number.isFinite(entry.avg) && entry.avg > 0);

  const investedValue = positionEntries.reduce((acc, entry) => acc + entry.value, 0);
  const totalEquity = balance + investedValue;
  const trades: Array<Record<string, unknown>> = [];

  const targetSymbols = Object.keys(targets);
  for (const symbol of targetSymbols) {
    const weight = targets[symbol];
    const targetValue = totalEquity * weight;
    const existing = positionEntries.find((entry) => entry.symbol === symbol);
    const currentValue = existing?.value ?? 0;
    const deltaValue = targetValue - currentValue;
    const price = existing?.avg || (targetValue > 0 ? targetValue / Math.max(existing?.qty ?? 1, 1) : 0);
    if (!price || !Number.isFinite(price)) continue;
    const qtyDelta = deltaValue / price;
    if (Math.abs(deltaValue) < totalEquity * 0.01) {
      continue;
    }
    trades.push({
      symbol,
      side: deltaValue >= 0 ? 'BUY' : 'SELL',
      quantity: round(Math.abs(qtyDelta)),
      valueDifference: round(deltaValue, 2),
      targetValue: round(targetValue, 2),
      currentValue: round(currentValue, 2),
    });
  }

  // Suggest exiting positions not part of targets.
  for (const entry of positionEntries) {
    if (targetSymbols.includes(entry.symbol)) continue;
    trades.push({
      symbol: entry.symbol,
      side: 'SELL',
      quantity: round(entry.qty),
      valueDifference: round(-entry.value, 2),
      targetValue: 0,
      currentValue: round(entry.value, 2),
      note: 'Reduce non-target asset exposure to zero',
    });
  }

  const netValueChange = trades.reduce((acc, trade) => acc + (typeof trade.valueDifference === 'number' ? trade.valueDifference : 0), 0);

  return {
    generatedAt: now.toISOString(),
    totalEquity: round(totalEquity, 2),
    cashBalance: round(balance, 2),
    targets,
    trades,
    netValueChange: round(netValueChange, 2),
  };
}

async function processRebalancePortfolio(action: FlowActionDocument) {
  const payload = action.payload || {};
  const portfolioIdRaw = typeof payload.portfolioId === 'string' ? payload.portfolioId : null;
  if (!portfolioIdRaw) {
    throw new Error('portfolioId missing in rebalance payload');
  }

  let portfolioObjectId: ObjectId;
  try {
    portfolioObjectId = new ObjectId(portfolioIdRaw);
  } catch {
    throw new Error('invalid portfolioId provided');
  }

  const portfolio = await withDb(async (db) => db.collection('portfolios').findOne({ _id: portfolioObjectId }));
  if (!portfolio) {
    throw new Error('Portfolio not found for rebalance signal');
  }

  const state = (portfolio as any)?.state ?? {};
  const balance = Number(state.balance ?? 0);
  const positions = state.positions as Record<string, { qty?: number; avg?: number }> | undefined;
  let targets = normaliseTargets(payload.symbolTargets);
  if (Object.keys(targets).length === 0) {
    targets = { BTCUSDT: 0.6, ETHUSDT: 0.4 };
  }

  const signal = buildRebalanceTrades(balance, positions, targets);

  await withDb(async (db) => {
    await db.collection('portfolioRebalanceSignals').insertOne({
      flowActionId: action._id,
      userId: action.userId,
      sid: action.sid,
      portfolioId: portfolioObjectId,
      signal,
      createdAt: new Date(signal.generatedAt),
      meta: action.meta ?? null,
    });
    await db.collection('portfolios').updateOne(
      { _id: portfolioObjectId },
      {
        $set: {
          lastRebalanceSignalAt: new Date(signal.generatedAt),
          lastRebalanceSignal: signal,
        },
      }
    );
  });

  await markCompleted(action, [{ type: 'rebalance_signal', detail: signal }]);
}

async function processAnalyticsBadge(action: FlowActionDocument, cadence: string) {
  const payload = action.payload || {};
  const badge = typeof payload.badge === 'string' ? payload.badge.trim() : '';
  if (!badge) {
    throw new Error('analytics badge payload missing badge slug');
  }
  const addressRaw = typeof payload.address === 'string' ? payload.address : action.requestedBy.flowAddress;
  if (!addressRaw) {
    throw new Error('No Flow address provided for analytics badge mint');
  }

  const schemaKey = getAnalyticsSchemaKey(badge);
  const metadata = normaliseDictionaryPayload({
    badge,
    recommendedSymbol: typeof payload.symbol === 'string' ? payload.symbol : undefined,
    severity: typeof payload.severity === 'string' ? payload.severity : undefined,
    triggerCount: typeof payload.triggerCount === 'number' ? payload.triggerCount : undefined,
    snapshot: typeof payload.snapshot === 'string' ? payload.snapshot : undefined,
    reason: typeof payload.reason === 'string' ? payload.reason : undefined,
    topReasons: Array.isArray(payload.reasons) ? payload.reasons.filter((entry): entry is string => typeof entry === 'string').slice(0, 5).join(' | ') : undefined,
    awardPeriod: typeof payload.awardPeriod === 'string' ? payload.awardPeriod : undefined,
    automation: 'analytics_badge_award',
    source: action.meta?.source,
    category: action.meta?.category,
  });

  const txResult = await submitTransaction({
    cadence,
    argsBuilder: (arg, types) => [
      arg(ensure0xAddress(addressRaw), types.Address),
      arg(schemaKey, types.String),
      arg(
        metadata.map((item) => ({ key: item.key, value: item.value })),
        types.Dictionary({ key: types.String, value: types.String })
      ),
    ],
    limit: 200,
  });

  if (txResult.status !== 4) {
    throw new Error(`Analytics badge transaction did not seal successfully: ${txResult.statusString}`);
  }

  try {
    await recordAnalyticsBadgeMint(action);
  } catch (error) {
    console.warn('[flow-actions-processor] failed to record analytics badge mint', error);
  }

  await markCompleted(action, txResult.events ?? []);
}

async function dispatchAction(action: FlowActionDocument, cadence: string) {
  switch (action.action) {
    case 'mint_quiz_streak_badge':
      await processMintQuizBadge(action, cadence);
      return;
    case 'rebalance_simulator_portfolio':
      await processRebalancePortfolio(action);
      return;
    case 'mint_analytics_badge':
      await processAnalyticsBadge(action, cadence);
      return;
    default:
      throw new Error(`Unsupported flow action: ${action.action}`);
  }
}

export const handler: Handler = async (event) => {
  try {
    ensureServiceAccountConfig();
  } catch (error: any) {
    return {
      statusCode: 500,
      body: JSON.stringify({ error: 'service_account_missing', detail: error?.message || String(error) }),
    };
  }

  const cadence = (() => {
    try {
      return readBadgeCadence('transactions/mint_badge.cdc');
    } catch (error: any) {
      throw new Error(`Failed to load Cadence templates: ${error?.message || String(error)}`);
    }
  })();

  const batchLimit = Number(process.env.FLOW_ACTIONS_BATCH_SIZE || DEFAULT_BATCH_LIMIT);
  const processed: Array<{ id: string; status: string }> = [];
  const errors: Array<{ id: string; error: string }> = [];

  for (let i = 0; i < batchLimit; i += 1) {
    const action = await claimNextAction();
    if (!action) {
      break;
    }
    try {
      await dispatchAction(action, cadence);
      processed.push({ id: String(action._id), status: 'completed' });
    } catch (error: any) {
      await markFailed(action, error);
      errors.push({ id: String(action._id), error: error?.message || String(error) });
    }
  }

  return {
    statusCode: 200,
    body: JSON.stringify({
      data: {
        processed,
        errors,
        network: getFlowNetwork(),
        batchLimit,
      },
      meta: {
        timestamp: new Date().toISOString(),
        remaining: processed.length === batchLimit ? 'more_pending_possible' : 'no_remaining_or_under_limit',
      },
    }),
  };
};
