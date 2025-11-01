import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { FlowNetwork } from '@/flow/config';

export type FlowActionStatus = 'pending' | 'processing' | 'completed' | 'failed';

export interface FlowActionRecord {
  id: string;
  action: string;
  payload: Record<string, unknown>;
  status: FlowActionStatus;
  flowNetwork: FlowNetwork | string;
  requestedBy: {
    email: string | null;
    username: string | null;
    flowAddress: string | null;
  };
  createdAt: string;
  updatedAt: string;
  notes: string | null;
  attempts: number;
  processingStartedAt: string | null;
  completedAt: string | null;
  lastError: string | null;
  meta: {
    source?: string;
    category?: string;
  } | null;
}

interface FlowActionResponse {
  data: FlowActionRecord[];
  meta: {
    flowNetwork: FlowNetwork | string;
    serviceAccountReady: boolean;
  };
}

interface CreateFlowActionInput {
  action: string;
  payload?: Record<string, unknown>;
  notes?: string | null;
  meta?: {
    source?: string;
    category?: string;
  } | null;
}

export const FLOW_ACTIONS_QUERY_KEY = ['flow-actions'];

async function fetchFlowActions(): Promise<FlowActionResponse> {
  const res = await fetch('/api/flow-actions', { credentials: 'include' });
  if (res.status === 401) {
    return { data: [], meta: { flowNetwork: 'testnet', serviceAccountReady: false } };
  }
  if (!res.ok) {
    const detail = await res.text();
    throw new Error(detail || 'Failed to load Flow actions');
  }
  return res.json();
}

async function postFlowAction(input: CreateFlowActionInput): Promise<FlowActionResponse['data'][number]> {
  const res = await fetch('/api/flow-actions', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      action: input.action,
      payload: input.payload ?? {},
      notes: input.notes ?? null,
      meta: input.meta ?? null,
    }),
  });
  if (res.status === 401) {
    throw new Error('Unauthorized');
  }
  if (!res.ok) {
    const detail = await res.text();
    throw new Error(detail || 'Failed to queue Flow action');
  }
  const json = await res.json();
  return json.data;
}

export function useFlowActions(enabled = true) {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: FLOW_ACTIONS_QUERY_KEY,
    queryFn: fetchFlowActions,
    enabled,
    refetchInterval: enabled ? 15000 : false,
  });

  const mutation = useMutation({
    mutationFn: postFlowAction,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: FLOW_ACTIONS_QUERY_KEY }).catch(() => {});
    },
  });

  return {
    actions: query.data?.data ?? [],
    meta: query.data?.meta ?? { flowNetwork: 'testnet', serviceAccountReady: false },
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    error: query.error as Error | null,
    refresh: query.refetch,
    enqueue: mutation.mutateAsync,
    enqueueing: mutation.isPending,
    enqueueError: mutation.error as Error | null,
  };
}
