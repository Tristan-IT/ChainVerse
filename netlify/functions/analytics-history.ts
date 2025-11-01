import type { Handler } from '@netlify/functions';
import { withDb } from './_db';

interface AutomationMetadata {
  symbol: string;
  change: number;
  price: number;
  volume: number;
  suggestedAction: 'watch' | 'rebalance' | 'hedge' | 'badge';
  severity: 'low' | 'medium' | 'high';
  recommendedBadge: string;
  reason: string;
}

interface HistoryDocument {
  generatedAt: string;
  generatedAtDate?: Date;
  totalSymbols?: number;
  feedSource?: string;
  flowNetwork?: unknown;
  automationMetadata?: AutomationMetadata[];
}

interface TimelinePoint {
  generatedAt: string;
  automationCount: number;
  severity: {
    low: number;
    medium: number;
    high: number;
  };
  badges: Record<string, number>;
  topSymbols: string[];
  awards: BadgeAwardSummary[];
}

interface BadgeAwardDocument {
  badge: string;
  awardPeriod: string;
  flowNetwork?: string;
  recipientCount?: number;
  severity?: 'low' | 'medium' | 'high';
  triggerCount?: number;
  topSymbol?: string;
  reason?: string;
  reasons?: unknown;
  updatedAt?: Date;
  lastSnapshot?: string;
  mintedCount?: number;
  mintedRecipientIds?: unknown;
  queuedRecipientIds?: unknown;
  lastMintedAt?: Date;
}

interface BadgeAwardSummary {
  badge: string;
  awardPeriod: string;
  severity: 'low' | 'medium' | 'high';
  recipientCount: number;
  triggerCount: number;
  topSymbol?: string;
  reason?: string;
  reasons?: string[];
  flowNetwork?: string;
  updatedAt?: string;
  mintedCount: number;
  lastMintedAt?: string;
}

const DEFAULT_LIMIT = 24;
const hasMongoConfig = Boolean(process.env.MONGODB_URI && process.env.MONGODB_DB);

const JSON_HEADERS = {
  'content-type': 'application/json',
  'access-control-allow-origin': '*',
  'cache-control': 'no-store',
} as const;

export const handler: Handler = async (event) => {
  if (!hasMongoConfig) {
    return {
      statusCode: 200,
      headers: JSON_HEADERS,
      body: JSON.stringify({ history: [] as TimelinePoint[], source: 'cacheless' }),
    };
  }

  const url = new URL(event.rawUrl);
  const limitParam = Number(url.searchParams.get('limit'));
  const limit = Number.isFinite(limitParam) && limitParam > 0 && limitParam <= 120 ? Math.floor(limitParam) : DEFAULT_LIMIT;

  try {
    const history = await withDb(async (db) => {
      const snapshotsCollection = db.collection<HistoryDocument>('analytics_snapshots');
      const awardsCollection = db.collection<BadgeAwardDocument>('analytics_badge_awards');

      const snapshotDocs = await snapshotsCollection
        .find({}, {
          projection: {
            generatedAt: 1,
            automationMetadata: 1,
          },
        })
        .sort({ generatedAt: -1 })
        .limit(limit)
        .toArray();

      const timeline = snapshotDocs.map((doc) => {
        const automation = Array.isArray(doc.automationMetadata) ? doc.automationMetadata : [];
        const severity = { low: 0, medium: 0, high: 0 } as TimelinePoint['severity'];
        const badges: Record<string, number> = {};

        automation.forEach((item) => {
          severity[item.severity] = (severity[item.severity] ?? 0) + 1;
          badges[item.recommendedBadge] = (badges[item.recommendedBadge] ?? 0) + 1;
        });

        const topSymbols = automation
          .slice()
          .sort((a, b) => Math.abs(b.change) - Math.abs(a.change))
          .slice(0, 3)
          .map((item) => item.symbol);

        return {
          generatedAt: doc.generatedAt,
          automationCount: automation.length,
          severity,
          badges,
          topSymbols,
          awards: [],
        } satisfies TimelinePoint;
      });

      const periodAnchor = new Map<string, TimelinePoint>();
      timeline.forEach((point) => {
        const period = point.generatedAt.slice(0, 10);
        if (!periodAnchor.has(period)) {
          periodAnchor.set(period, point);
        }
      });

      const awardDocs = await awardsCollection
        .find({}, {
          sort: { updatedAt: -1 },
          limit,
        })
        .toArray();

      const awardsByPeriod = new Map<string, BadgeAwardSummary[]>();

      const normalizeSeverity = (value: BadgeAwardDocument['severity']) => {
        if (value === 'high' || value === 'medium') return value;
        return 'low' as const;
      };

      const normalizeRecipientCount = (value: BadgeAwardDocument['recipientCount']) => {
        return Number.isFinite(value) && typeof value === 'number' ? value : 0;
      };

      const normalizeTriggerCount = (value: BadgeAwardDocument['triggerCount']) => {
        return Number.isFinite(value) && typeof value === 'number' ? value : 0;
      };

      const normalizeMintedCount = (value: BadgeAwardDocument['mintedCount']) => {
        return Number.isFinite(value) && typeof value === 'number' ? value : 0;
      };

      awardDocs.forEach((award) => {
        if (!award || typeof award.badge !== 'string' || typeof award.awardPeriod !== 'string') return;
        const reasonsArray = Array.isArray(award.reasons)
          ? award.reasons.filter((entry): entry is string => typeof entry === 'string')
          : undefined;
        const summary: BadgeAwardSummary = {
          badge: award.badge,
          awardPeriod: award.awardPeriod,
          severity: normalizeSeverity(award.severity),
          recipientCount: normalizeRecipientCount(award.recipientCount),
          triggerCount: normalizeTriggerCount(award.triggerCount),
          topSymbol: award.topSymbol,
          reason: award.reason,
          reasons: reasonsArray,
          flowNetwork: award.flowNetwork,
          updatedAt: award.updatedAt ? award.updatedAt.toISOString() : undefined,
          mintedCount: normalizeMintedCount(award.mintedCount),
          lastMintedAt: award.lastMintedAt ? award.lastMintedAt.toISOString() : undefined,
        };
        const list = awardsByPeriod.get(award.awardPeriod) ?? [];
        list.push(summary);
        awardsByPeriod.set(award.awardPeriod, list);
      });

      awardsByPeriod.forEach((list, period) => {
        const anchor = periodAnchor.get(period);
        if (anchor) {
          anchor.awards = list
            .slice()
            .sort((a, b) => {
              if (b.mintedCount !== a.mintedCount) return b.mintedCount - a.mintedCount;
              return b.recipientCount - a.recipientCount;
            });
        } else {
          const derivedDate = `${period}T00:00:00.000Z`;
          timeline.push({
            generatedAt: list[0]?.updatedAt ?? derivedDate,
            automationCount: 0,
            severity: { low: 0, medium: 0, high: 0 },
            badges: {},
            topSymbols: [],
            awards: list
              .slice()
              .sort((a, b) => {
                if (b.mintedCount !== a.mintedCount) return b.mintedCount - a.mintedCount;
                return b.recipientCount - a.recipientCount;
              }),
          });
        }
      });

      return timeline
        .sort((a, b) => new Date(b.generatedAt).getTime() - new Date(a.generatedAt).getTime())
        .filter((point) => point.automationCount > 0 || point.awards.length > 0)
        .slice(0, limit);
    });

    return {
      statusCode: 200,
      headers: JSON_HEADERS,
      body: JSON.stringify({ history, source: 'mongo' }),
    };
  } catch (error: any) {
    console.warn('[analytics-history] failed to load history', error);
    return {
      statusCode: 500,
      headers: JSON_HEADERS,
      body: JSON.stringify({ error: 'history_error', message: error?.message ?? String(error) }),
    };
  }
};
