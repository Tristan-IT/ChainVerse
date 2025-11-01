import { useQuery } from "@tanstack/react-query";

export interface AutomationTimelinePoint {
  generatedAt: string;
  automationCount: number;
  severity: {
    low: number;
    medium: number;
    high: number;
  };
  badges: Record<string, number>;
  topSymbols: string[];
  awards: TimelineAward[];
}

export interface TimelineAward {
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

interface AnalyticsHistoryResponse {
  history: AutomationTimelinePoint[];
  source: string;
}

const ENDPOINT_CANDIDATES = [
  "/api/analytics-history?limit=36",
  "/.netlify/functions/analytics-history?limit=36",
];

const fetchAnalyticsHistory = async (): Promise<AnalyticsHistoryResponse> => {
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

      return (await res.json()) as AnalyticsHistoryResponse;
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
      continue;
    }
  }

  throw lastError ?? new Error("Failed to load analytics history (no endpoints available)");
};

export const useAnalyticsHistory = () => {
  return useQuery({
    queryKey: ["analytics-history"],
    queryFn: fetchAnalyticsHistory,
    staleTime: 60_000,
    refetchInterval: 60_000,
  });
};
