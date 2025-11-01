import { useQuery } from '@tanstack/react-query';

export interface FlowBadgeSummary {
  id: string;
  name: string;
  description: string;
  thumbnail: string;
  schemaKey?: string;
  serial?: string;
  issuedAt?: string;
  streak?: number | null;
}

interface FlowBadgeResponse {
  data: FlowBadgeSummary[];
  meta: {
    address: string;
    flowNetwork: string;
  };
}

async function fetchFlowBadges(address?: string): Promise<FlowBadgeResponse> {
  const url = address ? `/api/flow-badges?address=${encodeURIComponent(address)}` : '/api/flow-badges';
  const res = await fetch(url, { credentials: 'include' });
  if (res.status === 401) {
    throw new Error('unauthorized');
  }
  if (res.status === 400) {
    throw new Error('flow address missing');
  }
  if (!res.ok) {
    const raw = await res.text();
    try {
      const parsed = JSON.parse(raw);
      const { error, detail } = parsed as { error?: string; detail?: string };
      if (error === 'flow_badges_unconfigured') {
        throw new Error('Flow badge service is not configured. Contact the Chainverse team.');
      }
      if (typeof detail === 'string' && detail.trim()) {
        throw new Error(detail);
      }
      if (typeof error === 'string' && error.trim()) {
        throw new Error(error);
      }
    } catch (jsonError) {
      if (jsonError instanceof Error && jsonError.message.includes('Flow badge service is not configured')) {
        throw jsonError;
      }
    }
    throw new Error(raw || 'Failed to load Flow badges');
  }
  return res.json();
}

export function useFlowBadges(address?: string | null, enabled = true) {
  const targetAddress = address || undefined;
  const query = useQuery({
    queryKey: ['flow-badges', targetAddress ?? 'self'],
    queryFn: () => fetchFlowBadges(targetAddress),
    enabled: enabled && !!targetAddress,
    refetchInterval: enabled && !!targetAddress ? 60000 : false,
  });

  return {
    badges: query.data?.data ?? [],
    meta: query.data?.meta,
    isLoading: query.isInitialLoading,
    isFetching: query.isFetching,
    error: query.error as Error | null,
    refresh: query.refetch,
  };
}
