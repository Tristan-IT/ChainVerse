import { useQuery } from "@tanstack/react-query";

export interface AnalyticsAsset {
  symbol: string;
  change: number;
  price: number;
  volume: number;
  high: number;
  low: number;
}

export interface TrendingAsset {
  name: string;
  symbol: string;
  rank?: number;
  score?: number;
  thumb?: string;
  marketCap?: number;
}

export interface FlowNetworkStats {
  sealedHeight: number;
  sealedTimestamp: string;
  finalizedHeight?: number;
  finalizationLag?: number;
  avgBlockTimeSeconds?: number;
  sealedAgeSeconds?: number;
}

export type AutomationAction = "watch" | "rebalance" | "hedge" | "badge";
export type AutomationSeverity = "low" | "medium" | "high";

export interface AutomationMetadata {
  symbol: string;
  change: number;
  price: number;
  volume: number;
  suggestedAction: AutomationAction;
  severity: AutomationSeverity;
  recommendedBadge: string;
  reason: string;
}

export interface AnalyticsSnapshotResponse {
  snapshot: {
    generatedAt: string;
    totalSymbols: number;
    feedSource: string;
  };
  topGainers: AnalyticsAsset[];
  topLosers: AnalyticsAsset[];
  volumeLeaders: AnalyticsAsset[];
  alertCandidates: AnalyticsAsset[];
  trending: TrendingAsset[];
  flowNetwork?: FlowNetworkStats;
  automationMetadata: AutomationMetadata[];
  _cache?: "hit" | "miss";
}

const ENDPOINT_CANDIDATES = [
  "/api/analytics-dashboard",
  "/.netlify/functions/analytics-dashboard",
];

const fetchAnalyticsDashboard = async (): Promise<AnalyticsSnapshotResponse> => {
  let lastError: Error | null = null;

  for (const endpoint of ENDPOINT_CANDIDATES) {
    try {
      const res = await fetch(endpoint, {
        headers: {
          "cache-control": "no-cache",
        },
      });

      const contentType = res.headers.get("content-type") || "";
      if (!res.ok) {
        throw new Error(`Failed with status ${res.status}`);
      }
      if (!contentType.includes("application/json")) {
        throw new Error(`Unexpected content-type: ${contentType}`);
      }

      return (await res.json()) as AnalyticsSnapshotResponse;
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
      continue;
    }
  }

  throw lastError ?? new Error("Failed to load analytics snapshot (no endpoints available)");
};

export const useAnalyticsDashboard = () => {
  return useQuery({
    queryKey: ["analytics-dashboard"],
    queryFn: fetchAnalyticsDashboard,
    staleTime: 30_000,
    refetchInterval: 30_000,
  });
};
