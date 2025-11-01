import type { Handler, HandlerEvent } from '@netlify/functions';
import { createHash } from 'node:crypto';
import { ObjectId } from 'mongodb';
import { withDb } from './_db';
import { ensure0xAddress, getFlowNetwork } from './_flow';

interface BinanceTickerRaw {
  symbol: string;
  lastPrice?: string;
  priceChangePercent?: string;
  priceChange?: string;
  openPrice?: string;
  highPrice?: string;
  lowPrice?: string;
  volume?: string;
  quoteVolume?: string;
}

interface ProcessedAsset {
  symbol: string;
  change: number;
  price: number;
  volume: number;
  high: number;
  low: number;
}

interface CoinGeckoMarket {
  symbol: string;
  price_change_percentage_24h?: number;
  current_price?: number;
  total_volume?: number;
  high_24h?: number;
  low_24h?: number;
}

interface CoinCapAsset {
  symbol: string;
  priceUsd?: string;
  changePercent24Hr?: string;
  volumeUsd24Hr?: string;
  highPrice?: string;
  lowPrice?: string;
}

interface TrendingAsset {
  name: string;
  symbol: string;
  rank?: number;
  score?: number;
  thumb?: string;
  marketCap?: number;
}

type AutomationAction = 'watch' | 'rebalance' | 'hedge' | 'badge';
type AutomationSeverity = 'low' | 'medium' | 'high';

interface AutomationMetadata {
  symbol: string;
  change: number;
  price: number;
  volume: number;
  suggestedAction: AutomationAction;
  severity: AutomationSeverity;
  recommendedBadge: string;
  reason: string;
}

interface FlowNetworkStats {
  sealedHeight: number;
  sealedTimestamp: string;
  finalizedHeight?: number;
  finalizationLag?: number;
  avgBlockTimeSeconds?: number;
  sealedAgeSeconds?: number;
}

interface AnalyticsPayload {
  snapshot: {
    generatedAt: string;
    totalSymbols: number;
    feedSource: string;
  };
  topGainers: ProcessedAsset[];
  topLosers: ProcessedAsset[];
  volumeLeaders: ProcessedAsset[];
  alertCandidates: ProcessedAsset[];
  trending: TrendingAsset[];
  flowNetwork?: FlowNetworkStats;
  automationMetadata: AutomationMetadata[];
}

const TTL = 30 * 1000;
const STABLE_PREFIXES = new Set(['USDC', 'USDT', 'BUSD', 'DAI']);

const FLOW_REST_ENDPOINT = process.env.FLOW_REST_ENDPOINT || 'https://rest-mainnet.onflow.org';
const hasMongoConfig = Boolean(process.env.MONGODB_URI && process.env.MONGODB_DB);
const MAX_AUTOMATION_RECORDS = 12;
const KEEP_HISTORY_MS = 1000 * 60 * 60 * 24 * 3; // retain 3 days of snapshots
const COMPACT_FORMATTER = new Intl.NumberFormat('en-US', {
  notation: 'compact',
  maximumFractionDigits: 1,
});
const ANALYTICS_BADGE_HIGH_THRESHOLD = Number(process.env.ANALYTICS_BADGE_HIGH_THRESHOLD || '2');
const ANALYTICS_BADGE_TOTAL_THRESHOLD = Number(process.env.ANALYTICS_BADGE_TOTAL_THRESHOLD || '4');
const ANALYTICS_BADGE_MAX_RECIPIENTS = Number(process.env.ANALYTICS_BADGE_MAX_RECIPIENTS || '25');
const ANALYTICS_BADGE_AWARD_COOLDOWN_MS = Number(process.env.ANALYTICS_BADGE_AWARD_COOLDOWN_MS || `${1000 * 60 * 60 * 6}`);
const ANALYTICS_BADGE_MAX_PER_RUN = Number(process.env.ANALYTICS_BADGE_MAX_PER_RUN || '2');
const ANALYTICS_BADGE_INTENT = 'mint_analytics_badge';
const ANALYTICS_SEVERITY_WEIGHT: Record<AutomationSeverity, number> = {
  high: 3,
  medium: 2,
  low: 1,
};

const sortValue = (value: unknown): unknown => {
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
};

const fingerprintIntent = (intent: string, payload: Record<string, unknown>) => {
  const normalized = JSON.stringify(sortValue(payload));
  return createHash('sha1').update(`${intent}:${normalized}`).digest('hex');
};

const deriveAwardPeriod = (isoTimestamp: string) => {
  if (!isoTimestamp) return new Date().toISOString().slice(0, 10);
  if (isoTimestamp.length >= 10) {
    return isoTimestamp.slice(0, 10);
  }
  const parsed = new Date(isoTimestamp);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().slice(0, 10);
  }
  return isoTimestamp;
};

let cache: { ts: number; payload: AnalyticsPayload } | null = null;

export interface EnsureAnalyticsOptions {
  force?: boolean;
}

interface EnsureAnalyticsResult {
  payload: AnalyticsPayload;
  cached: boolean;
}

const parseNumber = (value?: string) => {
  if (value == null) return 0;
  const num = Number(value);
  return Number.isFinite(num) ? num : 0;
};

const processTicker = (ticker: BinanceTickerRaw): ProcessedAsset => {
  const symbol = ticker.symbol ?? '';
  return {
    symbol,
    change: parseNumber(ticker.priceChangePercent ?? ticker.priceChange),
    price: parseNumber(ticker.lastPrice),
    volume: parseNumber(ticker.quoteVolume ?? ticker.volume),
    high: parseNumber(ticker.highPrice),
    low: parseNumber(ticker.lowPrice),
  };
};

const processCoinGeckoMarket = (market: CoinGeckoMarket): ProcessedAsset | null => {
  const base = (market.symbol ?? '').toUpperCase();
  if (!base || STABLE_PREFIXES.has(base)) return null;
  const symbol = `${base}USDT`;
  if (!isEligibleSymbol(symbol)) return null;
  return {
    symbol,
    change: Number.isFinite(market.price_change_percentage_24h)
      ? Number(market.price_change_percentage_24h)
      : 0,
    price: Number.isFinite(market.current_price) ? Number(market.current_price) : 0,
    volume: Number.isFinite(market.total_volume) ? Number(market.total_volume) : 0,
    high: Number.isFinite(market.high_24h) ? Number(market.high_24h) : 0,
    low: Number.isFinite(market.low_24h) ? Number(market.low_24h) : 0,
  };
};

const processCoinCapAsset = (asset: CoinCapAsset): ProcessedAsset | null => {
  const base = (asset.symbol ?? '').toUpperCase();
  if (!base || STABLE_PREFIXES.has(base)) return null;
  const symbol = `${base}USDT`;
  if (!isEligibleSymbol(symbol)) return null;
  const price = parseNumber(asset.priceUsd);
  const change = parseNumber(asset.changePercent24Hr);
  const volume = parseNumber(asset.volumeUsd24Hr);
  return {
    symbol,
    change,
    price,
    volume,
    high: parseNumber(asset.highPrice),
    low: parseNumber(asset.lowPrice),
  };
};

const fetchBinanceTickers = async (): Promise<ProcessedAsset[]> => {
  const res = await fetch('https://api.binance.com/api/v3/ticker/24hr', {
    headers: { 'user-agent': 'chainverse-analytics' },
  });

  if (!res.ok) {
    const error: Error & { statusCode?: number; meta?: Record<string, unknown> } = new Error('binance_upstream_error');
    error.statusCode = res.status;
    error.meta = { error: 'binance_upstream_error', status: res.status };
    throw error;
  }

  const tickers = (await res.json()) as BinanceTickerRaw[];
  return tickers
    .filter((item) => item?.symbol && isEligibleSymbol(item.symbol))
    .map(processTicker);
};

const fetchCoinGeckoTickers = async (): Promise<ProcessedAsset[]> => {
  try {
    const res = await fetch(
      'https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=250&page=1&sparkline=false&price_change_percentage=24h',
      { headers: { 'user-agent': 'chainverse-analytics' } },
    );
    if (!res.ok) return [];
    const json = (await res.json()) as unknown;
    if (!Array.isArray(json)) return [];
    return json
      .map((entry) => processCoinGeckoMarket(entry as CoinGeckoMarket))
      .filter((asset): asset is ProcessedAsset => Boolean(asset));
  } catch (error) {
    console.warn('[analytics-dashboard] coingecko fallback failed', error);
    return [];
  }
};

const fetchCoinCapTickers = async (): Promise<ProcessedAsset[]> => {
  try {
    const res = await fetch('https://api.coincap.io/v2/assets?limit=200', {
      headers: { 'user-agent': 'chainverse-analytics' },
    });
    if (!res.ok) return [];
    const json = (await res.json()) as { data?: CoinCapAsset[] };
    const list = Array.isArray(json?.data) ? json.data : [];
    return list
      .map((entry) => processCoinCapAsset(entry))
      .filter((asset): asset is ProcessedAsset => Boolean(asset));
  } catch (error) {
    console.warn('[analytics-dashboard] coincap fallback failed', error);
    return [];
  }
};

const fetchTickerAssets = async (): Promise<{ assets: ProcessedAsset[]; feedSource: string }> => {
  try {
    const binanceAssets = await fetchBinanceTickers();
    if (binanceAssets.length) {
      return { assets: binanceAssets, feedSource: 'binance' };
    }
  } catch (error) {
    console.warn('[analytics-dashboard] binance upstream failed, trying fallbacks', error);
  }

  const geckoAssets = await fetchCoinGeckoTickers();
  if (geckoAssets.length) {
    return { assets: geckoAssets, feedSource: 'coingecko' };
  }

  const coinCapAssets = await fetchCoinCapTickers();
  if (coinCapAssets.length) {
    return { assets: coinCapAssets, feedSource: 'coincap' };
  }

  throw new Error('analytics_ticker_unavailable');
};

const isEligibleSymbol = (symbol: string) => {
  if (!symbol.endsWith('USDT')) return false;
  const base = symbol.replace(/USDT$/i, '').toUpperCase();
  return base.length > 0 && !STABLE_PREFIXES.has(base);
};

const pickTop = (assets: ProcessedAsset[], limit: number, desc = true) => {
  return assets
    .slice()
    .sort((a, b) => (desc ? b.change - a.change : a.change - b.change))
    .slice(0, limit);
};

const pickVolumeLeaders = (assets: ProcessedAsset[], limit: number) => {
  return assets
    .slice()
    .sort((a, b) => b.volume - a.volume)
    .slice(0, limit);
};

const computeAutomationMetadata = (
  alertCandidates: ProcessedAsset[],
  volumeLeaders: ProcessedAsset[],
): AutomationMetadata[] => {
  if (!alertCandidates.length) return [];

  const highVolumeSymbols = new Set(volumeLeaders.slice(0, 5).map((asset) => asset.symbol));

  return alertCandidates.slice(0, MAX_AUTOMATION_RECORDS).map((asset) => {
    const absChange = Math.abs(asset.change);
    let suggestedAction: AutomationAction = 'watch';
    let severity: AutomationSeverity = 'low';
    let recommendedBadge = 'volatility-scout';

    if (absChange >= 12) {
      severity = 'high';
      suggestedAction = asset.change >= 0 ? 'rebalance' : 'hedge';
      recommendedBadge = asset.change >= 0 ? 'momentum-pro' : 'risk-hedger';
    } else if (absChange >= 9) {
      severity = 'medium';
      recommendedBadge = 'volatility-scout';
    }

    if (highVolumeSymbols.has(asset.symbol) && asset.volume > 0) {
      recommendedBadge = 'liquidity-ranger';
      if (severity === 'low') severity = 'medium';
    }

    const reasons = [`24h change ${asset.change.toFixed(2)}%`];
    if (asset.volume > 0) {
      reasons.push(`quote vol ${COMPACT_FORMATTER.format(asset.volume)}`);
    }

    return {
      symbol: asset.symbol,
      change: asset.change,
      price: asset.price,
      volume: asset.volume,
      suggestedAction,
      severity,
      recommendedBadge,
      reason: reasons.join(', '),
    };
  });
};

const persistAnalyticsSnapshot = async (payload: AnalyticsPayload) => {
  if (!hasMongoConfig) return;

  try {
    await withDb(async (db) => {
      const collection = db.collection('analytics_snapshots');

      await Promise.all([
        collection.createIndex({ generatedAt: 1 }, { unique: true }).catch(() => undefined),
        collection.createIndex({ createdAt: 1 }, {
          expireAfterSeconds: Math.floor(KEEP_HISTORY_MS / 1000),
          name: 'analytics_snapshot_ttl',
        }).catch(() => undefined),
      ]);

      const generatedAtIso = payload.snapshot.generatedAt;
      const generatedAtDate = new Date(generatedAtIso);

      const document = {
        generatedAt: generatedAtIso,
        generatedAtDate,
        createdAt: new Date(),
        feedSource: payload.snapshot.feedSource,
        totalSymbols: payload.snapshot.totalSymbols,
        flowNetwork: payload.flowNetwork ?? null,
        automationMetadata: payload.automationMetadata,
        alertCandidates: payload.alertCandidates.slice(0, MAX_AUTOMATION_RECORDS),
        topGainers: payload.topGainers.slice(0, MAX_AUTOMATION_RECORDS),
        topLosers: payload.topLosers.slice(0, MAX_AUTOMATION_RECORDS),
        volumeLeaders: payload.volumeLeaders.slice(0, MAX_AUTOMATION_RECORDS),
        trending: payload.trending.slice(0, MAX_AUTOMATION_RECORDS),
      };

      await collection.updateOne(
        { generatedAt: generatedAtIso },
        { $set: document },
        { upsert: true },
      );
    });
  } catch (error) {
    console.warn('[analytics-dashboard] failed to persist analytics snapshot', error);
  }
};

const queueAnalyticsBadgeAwards = async (payload: AnalyticsPayload) => {
  if (!hasMongoConfig) return;
  const automation = Array.isArray(payload.automationMetadata) ? payload.automationMetadata : [];
  if (!automation.length) return;

  type BadgeStat = {
    total: number;
    high: number;
    medium: number;
    low: number;
    symbolScores: Map<string, number>;
    reasons: string[];
    maxChange: number;
    maxChangeSymbol?: string;
    maxChangeReason?: string;
  };

  const stats = new Map<string, BadgeStat>();

  for (const item of automation) {
    const badge = typeof item.recommendedBadge === 'string' ? item.recommendedBadge.trim().toLowerCase() : '';
    if (!badge) continue;
    const stat = stats.get(badge) ?? {
      total: 0,
      high: 0,
      medium: 0,
      low: 0,
      symbolScores: new Map<string, number>(),
      reasons: [],
      maxChange: 0,
      maxChangeSymbol: undefined,
      maxChangeReason: undefined,
    };

    stat.total += 1;
    if (item.severity === 'high') stat.high += 1;
    else if (item.severity === 'medium') stat.medium += 1;
    else stat.low += 1;

    const weight = ANALYTICS_SEVERITY_WEIGHT[item.severity] ?? 1;
    if (item.symbol) {
      const normalizedSymbol = item.symbol.trim().toUpperCase();
      stat.symbolScores.set(normalizedSymbol, (stat.symbolScores.get(normalizedSymbol) ?? 0) + weight);
    }

    if (item.reason && stat.reasons.length < 5 && !stat.reasons.includes(item.reason)) {
      stat.reasons.push(item.reason);
    }

    const absChange = Math.abs(item.change ?? 0);
    if (absChange > stat.maxChange) {
      stat.maxChange = absChange;
      stat.maxChangeSymbol = item.symbol?.trim()?.toUpperCase();
      stat.maxChangeReason = item.reason;
    }

    stats.set(badge, stat);
  }

  if (!stats.size) return;

  const candidates = Array.from(stats.entries())
    .map(([badge, stat]) => {
      const severity: AutomationSeverity = stat.high > 0 ? 'high' : stat.medium > 0 ? 'medium' : 'low';
      const triggerCount = stat.high + stat.medium || stat.total;
      const totalWeight = stat.high * ANALYTICS_SEVERITY_WEIGHT.high
        + stat.medium * ANALYTICS_SEVERITY_WEIGHT.medium
        + stat.low * ANALYTICS_SEVERITY_WEIGHT.low;

      let topSymbol = '';
      let topScore = -Infinity;
      stat.symbolScores.forEach((score, symbol) => {
        if (score > topScore) {
          topScore = score;
          topSymbol = symbol;
        }
      });
      if (!topSymbol && stat.maxChangeSymbol) {
        topSymbol = stat.maxChangeSymbol;
      }

      const reason = stat.reasons[0] || (topSymbol ? `Signal momentum centered on ${topSymbol}` : 'Analytics automation threshold met');

      const qualifies = stat.high >= ANALYTICS_BADGE_HIGH_THRESHOLD
        || (stat.high + stat.medium) >= ANALYTICS_BADGE_TOTAL_THRESHOLD;

      return {
        badge,
        stat,
        severity,
        triggerCount,
        totalWeight,
        topSymbol,
        reason,
        reasons: stat.reasons.slice(0, 5),
        qualifies,
      };
    })
    .filter((entry) => entry.qualifies && entry.badge)
    .sort((a, b) => {
      const severityDiff = ANALYTICS_SEVERITY_WEIGHT[b.severity] - ANALYTICS_SEVERITY_WEIGHT[a.severity];
      if (severityDiff !== 0) return severityDiff;
      if (b.triggerCount !== a.triggerCount) return b.triggerCount - a.triggerCount;
      return b.totalWeight - a.totalWeight;
    });

  if (!candidates.length) return;

  const selected = candidates.slice(0, Math.max(1, ANALYTICS_BADGE_MAX_PER_RUN));

  try {
    await withDb(async (db) => {
      const flowNetwork = getFlowNetwork();
      const usersCollection = db.collection('users');
      const intentsCollection = db.collection('flowActionIntents');
      const actionsCollection = db.collection('flowActions');
      const awardsCollection = db.collection('analytics_badge_awards');
      const now = new Date();
      const awardPeriod = deriveAwardPeriod(payload.snapshot.generatedAt);
      const cooldownBoundary = new Date(now.getTime() - ANALYTICS_BADGE_AWARD_COOLDOWN_MS);

      await Promise.all([
        awardsCollection.createIndex({ badge: 1, awardPeriod: 1, flowNetwork: 1 }, { unique: true }).catch(() => undefined),
        awardsCollection.createIndex({ updatedAt: 1 }).catch(() => undefined),
      ]);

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

      const toObjectIds = (values: Iterable<string>) => Array.from(values)
        .map((id) => (ObjectId.isValid(id) ? new ObjectId(id) : null))
        .filter((value): value is ObjectId => value !== null);

      for (const candidate of selected) {
        const filter = { badge: candidate.badge, awardPeriod, flowNetwork } as const;
        const existingAward = await awardsCollection.findOne(filter);

        if (existingAward) {
          const lastSnapshot = typeof existingAward.lastSnapshot === 'string' ? existingAward.lastSnapshot : undefined;
          const updatedAt = existingAward.updatedAt
            ? new Date(existingAward.updatedAt)
            : existingAward.createdAt
              ? new Date(existingAward.createdAt)
              : undefined;
          if (lastSnapshot === payload.snapshot.generatedAt) {
            continue;
          }
          if (updatedAt && updatedAt > cooldownBoundary) {
            continue;
          }
        }

        const queuedSet = new Set<string>();
        const mintedSet = new Set<string>();

        if (existingAward) {
          const queued = Array.isArray((existingAward as any).queuedRecipientIds) ? (existingAward as any).queuedRecipientIds : [];
          queued.forEach((entry: unknown) => {
            const id = normalizeId(entry);
            if (id) queuedSet.add(id);
          });
          const minted = Array.isArray((existingAward as any).mintedRecipientIds) ? (existingAward as any).mintedRecipientIds : [];
          minted.forEach((entry: unknown) => {
            const id = normalizeId(entry);
            if (id) mintedSet.add(id);
          });
        }

        const seenSet = new Set<string>([...queuedSet, ...mintedSet]);

        const recipients = await usersCollection
          .find({
            'flow.address': { $exists: true, $ne: null },
            $and: [
              {
                $or: [
                  { 'preferences.analytics.autoBadgeOptIn': { $exists: false } },
                  { 'preferences.analytics.autoBadgeOptIn': { $ne: false } },
                ],
              },
              {
                $or: [
                  { 'flow.network': { $exists: false } },
                  { 'flow.network': flowNetwork },
                ],
              },
            ],
          })
          .project({ _id: 1, sid: 1, email: 1, username: 1, flow: 1 })
          .sort({ 'flow.linkedAt': -1, createdAt: -1 })
          .limit(ANALYTICS_BADGE_MAX_RECIPIENTS)
          .toArray();

        const persistAwardDocument = async () => {
          const queuedObjectIds = toObjectIds(queuedSet);
          const mintedObjectIds = toObjectIds(mintedSet);
          const recipientCount = new Set<string>([...queuedSet, ...mintedSet]).size;

          const updateDoc: Record<string, unknown> = {
            $setOnInsert: {
              createdAt: now,
              queuedRecipientIds: [],
              mintedRecipientIds: [],
              mintedCount: 0,
            },
            $set: {
              badge: candidate.badge,
              awardPeriod,
              flowNetwork,
              lastSnapshot: payload.snapshot.generatedAt,
              recipientCount,
              severity: candidate.severity,
              triggerCount: candidate.triggerCount,
              topSymbol: candidate.topSymbol,
              reason: candidate.reason,
              reasons: candidate.reasons,
              updatedAt: now,
              queuedRecipientIds: queuedObjectIds,
              mintedRecipientIds: mintedObjectIds,
              mintedCount: mintedObjectIds.length,
            },
          };

          await awardsCollection.updateOne(filter, updateDoc as any, { upsert: true });
        };

        if (!recipients.length) {
          await persistAwardDocument();
          continue;
        }

        for (const recipient of recipients) {
          const recipientId = recipient._id as ObjectId;
          const idStr = normalizeId(recipientId);
          if (!idStr || seenSet.has(idStr)) {
            continue;
          }

          const sid = typeof recipient.sid === 'string' ? recipient.sid : null;
          const addressRaw = typeof recipient.flow?.address === 'string' ? recipient.flow.address : '';
          const networkMatch = !recipient.flow?.network || recipient.flow.network === flowNetwork;
          if (!sid || !addressRaw || !networkMatch) {
            seenSet.add(idStr);
            continue;
          }

          let normalizedAddress: string;
          try {
            normalizedAddress = ensure0xAddress(addressRaw);
          } catch {
            seenSet.add(idStr);
            continue;
          }

          const payloadForIntent = {
            badge: candidate.badge,
            address: normalizedAddress,
            symbol: candidate.topSymbol,
            reason: candidate.reason,
            reasons: candidate.reasons,
            triggerCount: candidate.triggerCount,
            severity: candidate.severity,
            snapshot: payload.snapshot.generatedAt,
            awardPeriod,
          } as Record<string, unknown>;

          const fingerprint = fingerprintIntent(ANALYTICS_BADGE_INTENT, {
            ...payloadForIntent,
            sid,
          });

          const existingIntent = await intentsCollection.findOne({
            userId: recipientId,
            intent: ANALYTICS_BADGE_INTENT,
            flowNetwork,
            fingerprint,
            status: { $in: ['pending', 'processing', 'queued'] },
          });
          if (existingIntent) {
            seenSet.add(idStr);
            continue;
          }

          const existingAction = await actionsCollection.findOne({
            userId: recipientId,
            action: 'mint_analytics_badge',
            flowNetwork,
            status: { $in: ['pending', 'processing'] },
            'payload.badge': candidate.badge,
            'payload.awardPeriod': awardPeriod,
          });
          if (existingAction) {
            seenSet.add(idStr);
            continue;
          }

          const document = {
            sid,
            userId: recipientId,
            intent: ANALYTICS_BADGE_INTENT,
            payload: payloadForIntent,
            fingerprint,
            status: 'pending' as const,
            flowNetwork,
            requestedBy: {
              email: typeof recipient.email === 'string' ? recipient.email : null,
              username: typeof recipient.username === 'string' ? recipient.username : null,
              flowAddress: normalizedAddress,
            },
            createdAt: now,
            updatedAt: now,
            processingStartedAt: null,
            processedAt: null,
            flowActionId: null,
            notes: 'Queued by analytics badge automation',
            meta: {
              source: 'analytics_badge_award',
              category: candidate.badge,
            },
            lastError: null,
          } satisfies {
            sid: string;
            userId: ObjectId;
            intent: string;
            payload: Record<string, unknown>;
            fingerprint: string;
            status: 'pending';
            flowNetwork: string;
            requestedBy: {
              email: string | null;
              username: string | null;
              flowAddress: string | null;
            };
            createdAt: Date;
            updatedAt: Date;
            processingStartedAt: Date | null;
            processedAt: Date | null;
            flowActionId: ObjectId | null;
            notes: string;
            meta: { source: string; category: string };
            lastError: null;
          };

          await intentsCollection.insertOne(document);
          queuedSet.add(idStr);
          seenSet.add(idStr);
        }

        await persistAwardDocument();
      }
    });
  } catch (error) {
    console.warn('[analytics-dashboard] failed to queue analytics badge awards', error);
  }
};

const buildResponse = (
  assets: ProcessedAsset[],
  trending: TrendingAsset[],
  feedSource: string,
): AnalyticsPayload => {
  const limitMovers = 8;
  const topGainers = pickTop(assets, limitMovers, true);
  const topLosers = pickTop(assets, limitMovers, false).reverse();
  const volumeLeaders = pickVolumeLeaders(assets, limitMovers);
  const alertCandidates = assets
    .filter((asset) => Math.abs(asset.change) >= 8)
    .sort((a, b) => Math.abs(b.change) - Math.abs(a.change))
    .slice(0, limitMovers);

  const automationMetadata = computeAutomationMetadata(alertCandidates, volumeLeaders);

  const payload: AnalyticsPayload = {
    snapshot: {
      generatedAt: new Date().toISOString(),
      totalSymbols: assets.length,
      feedSource,
    },
    topGainers,
    topLosers,
    volumeLeaders,
    alertCandidates,
    trending,
    automationMetadata,
  };

  return payload;
};

const fetchFlowBlock = async (height: string): Promise<any | null> => {
  try {
    const res = await fetch(`${FLOW_REST_ENDPOINT}/v1/blocks?height=${height}`, {
      headers: { 'user-agent': 'chainverse-analytics' },
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (Array.isArray(data) && data.length > 0) {
      return data[0];
    }
    return null;
  } catch {
    return null;
  }
};

const fetchFlowNetworkStats = async (): Promise<FlowNetworkStats | undefined> => {
  const sealedBlock = await fetchFlowBlock('sealed');
  if (!sealedBlock?.header) return undefined;

  const sealedHeight = Number(sealedBlock.header.height ?? 0);
  const sealedTimestamp = sealedBlock.header.timestamp ?? new Date().toISOString();
  const sealedTimeMs = Date.parse(sealedTimestamp);

  let avgBlockTimeSeconds: number | undefined;
  if (Number.isFinite(sealedHeight) && sealedHeight > 20) {
    const lookbackHeight = Math.max(0, Math.floor(sealedHeight - 20));
    const lookbackBlock = await fetchFlowBlock(String(lookbackHeight));
    const lookbackTimestamp = lookbackBlock?.header?.timestamp;
    const lookbackMs = lookbackTimestamp ? Date.parse(lookbackTimestamp) : NaN;
    if (Number.isFinite(lookbackMs) && Number.isFinite(sealedTimeMs)) {
      const deltaSeconds = (sealedTimeMs - lookbackMs) / 1000;
      if (deltaSeconds > 0) {
        avgBlockTimeSeconds = deltaSeconds / 20;
      }
    }
  }

  const finalizedBlock = await fetchFlowBlock('finalized');
  const finalizedHeightRaw = Number(finalizedBlock?.header?.height ?? 0);
  const finalizedHeight = Number.isFinite(finalizedHeightRaw) && finalizedHeightRaw > 0 ? finalizedHeightRaw : undefined;
  const finalizationLag = finalizedHeight !== undefined && Number.isFinite(sealedHeight)
    ? sealedHeight - finalizedHeight
    : undefined;

  const sealedAgeSeconds = Number.isFinite(sealedTimeMs)
    ? (Date.now() - sealedTimeMs) / 1000
    : undefined;

  return {
    sealedHeight: Number.isFinite(sealedHeight) ? sealedHeight : 0,
    sealedTimestamp,
    finalizedHeight,
    finalizationLag: finalizationLag !== undefined && finalizationLag >= 0 ? finalizationLag : undefined,
    avgBlockTimeSeconds,
    sealedAgeSeconds: sealedAgeSeconds && sealedAgeSeconds > 0 ? sealedAgeSeconds : undefined,
  };
};

const fetchTrending = async (): Promise<TrendingAsset[]> => {
  try {
    const res = await fetch('https://api.coingecko.com/api/v3/search/trending');
    if (!res.ok) return [];
    const json = await res.json();
    if (!json || !Array.isArray(json.coins)) return [];
    return json.coins.slice(0, 10).map((entry: any) => ({
      name: entry.item?.name ?? '',
      symbol: entry.item?.symbol?.toUpperCase?.() ?? '',
      rank: entry.item?.market_cap_rank,
      score: entry.item?.score,
      thumb: entry.item?.thumb,
      marketCap: entry.item?.market_cap,
    }));
  } catch {
    return [];
  }

};

const generateAnalyticsPayload = async (): Promise<AnalyticsPayload> => {
  const [{ assets, feedSource }, trending, flowNetwork] = await Promise.all([
    fetchTickerAssets(),
    fetchTrending(),
    fetchFlowNetworkStats(),
  ]);

  const payload = buildResponse(assets, trending, feedSource);
  if (flowNetwork) {
    payload.flowNetwork = flowNetwork;
  }

  await persistAnalyticsSnapshot(payload);
  await queueAnalyticsBadgeAwards(payload);

  return payload;
};

export const ensureAnalyticsSnapshot = async (
  options: EnsureAnalyticsOptions = {}
): Promise<EnsureAnalyticsResult> => {
  const { force = false } = options;
  const now = Date.now();

  if (!force && cache && now - cache.ts < TTL) {
    return { payload: cache.payload, cached: true };
  }

  const payload = await generateAnalyticsPayload();
  cache = { ts: now, payload };
  return { payload, cached: false };
};

const isScheduledInvocation = (event?: HandlerEvent | null): boolean => {
  if (!event) return false;
  const headers = event.headers ?? {};
  const headerKeys = Object.keys(headers);
  if (headerKeys.some((key) => {
    const normalized = key.toLowerCase();
    return normalized === 'x-netlify-schedule' || normalized === 'x-netlify-scheduled-event';
  })) {
    return true;
  }

  if (!event.body) return false;
  try {
    const parsed = JSON.parse(event.body);
    return Boolean(parsed && typeof parsed === 'object' && typeof parsed.cron === 'string');
  } catch {
    return false;
  }
};

const JSON_HEADERS = {
  'content-type': 'application/json',
  'access-control-allow-origin': '*',
  'cache-control': 'no-store',
} as const;

export const handler: Handler = async (event) => {
  try {
    const forceRefresh = isScheduledInvocation(event);
    const { payload, cached } = await ensureAnalyticsSnapshot({ force: forceRefresh });
    const cacheState: 'hit' | 'miss' = cached && !forceRefresh ? 'hit' : 'miss';
    return {
      statusCode: 200,
      headers: JSON_HEADERS,
      body: JSON.stringify({ ...payload, _cache: cacheState } satisfies AnalyticsPayload & { _cache: 'hit' | 'miss' }),
    };
  } catch (error: any) {
    const statusCode = error?.statusCode ?? 500;
    const responseBody = error?.meta
      ? error.meta
      : { error: 'internal_error', message: error?.message ?? String(error) };
    return {
      statusCode,
      headers: JSON_HEADERS,
      body: JSON.stringify(responseBody),
    };
  }
};
