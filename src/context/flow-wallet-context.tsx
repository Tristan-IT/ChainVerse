import React, {createContext, useCallback, useContext, useEffect, useMemo, useRef, useState} from 'react';
import * as fcl from '@onflow/fcl';
import {initFlowConfig, getDesiredNetwork, type FlowNetwork} from '@/flow/config';
import {useAuth} from '@/context/auth-context';
import {toast} from '@/hooks/use-toast';

type FlowServiceSummary = {
  type: string;
  provider?: { name?: string | null; icon?: string | null; description?: string | null } | null;
};

type FlowAccountState = {
  address: string | null;
  cid: string | null;
  services: FlowServiceSummary[];
};

interface FlowWalletContextValue {
  account: FlowAccountState | null;
  network: FlowNetwork;
  connecting: boolean;
  syncing: boolean;
  connect: () => Promise<void>;
  disconnect: () => Promise<void>;
  switchNetwork: (next: FlowNetwork) => Promise<void>;
}

const FlowWalletContext = createContext<FlowWalletContextValue | undefined>(undefined);

const summarizeServices = (services: fcl.CurrentUser['services'] | undefined): FlowServiceSummary[] => {
  if (!Array.isArray(services)) return [];
  return services.map(service => ({
    type: service?.type ?? 'unknown',
    provider: service?.provider ? {
      name: service.provider.name ?? null,
      icon: service.provider.icon ?? null,
      description: service.provider.description ?? null,
    } : null,
  }));
};

const normaliseAddress = (addr: string | null | undefined) => {
  if (!addr) return null;
  return addr.toLowerCase();
};

export const FlowWalletProvider: React.FC<{children: React.ReactNode}> = ({children}) => {
  const {user, refresh} = useAuth();
  const [network, setNetwork] = useState<FlowNetwork>(() => user?.flowAccount?.network ?? getDesiredNetwork());
  const [account, setAccount] = useState<FlowAccountState | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const lastSyncedRef = useRef<{ address: string | null; network: FlowNetwork; providerName?: string | null } | null>(null);

  // Ensure FCL is configured for the active network.
  useEffect(() => {
    initFlowConfig(network);
    const unsubscribe = fcl.currentUser().subscribe((current) => {
      if (current?.addr) {
        setAccount({
          address: normaliseAddress(current.addr),
          cid: current.cid ?? null,
          services: summarizeServices(current.services),
        });
      } else {
        setAccount(null);
      }
    });
    return () => {
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, [network]);

  // Re-sync network preference when profile updates from backend.
  useEffect(() => {
    const preferred = user?.flowAccount?.network;
    if (preferred && preferred !== network) {
      setNetwork(preferred);
    }
  }, [user?.flowAccount?.network, network]);

  const connect = useCallback(async () => {
    setConnecting(true);
    try {
      initFlowConfig(network);
      await fcl.authenticate();
    } catch (e: any) {
      console.error('flow authenticate failed', e);
      toast({
        title: 'Flow wallet connection failed',
        description: e?.message || 'Please try again or choose a different wallet.',
      });
    } finally {
      setConnecting(false);
    }
  }, [network]);

  const disconnect = useCallback(async () => {
    try {
      await fcl.unauthenticate();
      setAccount(null);
    } catch (e: any) {
      console.error('flow unauthenticate failed', e);
      toast({
        title: 'Unable to disconnect wallet',
        description: e?.message || 'Refresh the page and try again.',
      });
    }
  }, []);

  const switchNetwork = useCallback(async (next: FlowNetwork) => {
    if (next === network) return;
    await disconnect();
    setNetwork(next);
    initFlowConfig(next);
    toast({
      title: 'Flow network updated',
      description: `Switched to ${next}. Please reconnect your wallet.`,
    });
  }, [disconnect, network]);

  const persistFlowAccount = useCallback(async (state: FlowAccountState | null, targetNetwork: FlowNetwork) => {
    if (!user) return;
    const payload = state ? {
      address: state.address,
      network: targetNetwork,
      providerName: state.services.find(s => s.type === 'authn')?.provider?.name ?? null,
      providerIcon: state.services.find(s => s.type === 'authn')?.provider?.icon ?? null,
    } : {
      address: null,
      network: targetNetwork,
      providerName: null,
      providerIcon: null,
    };

    if (lastSyncedRef.current &&
      lastSyncedRef.current.address === payload.address &&
      lastSyncedRef.current.network === payload.network &&
      lastSyncedRef.current.providerName === payload.providerName) {
      return;
    }

    setSyncing(true);
    try {
      const res = await fetch('/api/profile', {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ flow: payload }),
      });
      if (!res.ok) {
        const detail = await res.json().catch(() => ({}));
        throw new Error(detail?.error || 'Failed to update Flow account');
      }
      lastSyncedRef.current = payload;
      await refresh();
    } catch (e: any) {
      console.error('failed to persist flow account', e);
      toast({
        title: 'Flow link not saved',
        description: e?.message || 'Please retry linking your wallet.',
      });
    } finally {
      setSyncing(false);
    }
  }, [refresh, user]);

  // Sync Flow account info to backend when it changes.
  useEffect(() => {
    if (!user) return;
    const target = account;
    const backend = user.flowAccount;
    const targetAddress = normaliseAddress(target?.address ?? null);
    const backendAddress = normaliseAddress(backend?.address ?? null);
    const backendProvider = backend?.providerName ?? null;
    const authnProvider = target?.services.find(s => s.type === 'authn')?.provider?.name ?? null;

    if (targetAddress === backendAddress && backend?.network === network && backendProvider === authnProvider) {
      if (!lastSyncedRef.current) {
        lastSyncedRef.current = {
          address: backendAddress,
          network: backend?.network ?? network,
          providerName: backendProvider,
        };
      }
      return;
    }

    persistFlowAccount(target, network).catch(() => {});
  }, [account, network, persistFlowAccount, user]);

  // Clear sync cache when user logs out.
  useEffect(() => {
    if (!user) {
      lastSyncedRef.current = null;
    }
  }, [user]);

  const value = useMemo<FlowWalletContextValue>(() => ({
    account,
    network,
    connecting,
    syncing,
    connect,
    disconnect,
    switchNetwork,
  }), [account, network, connecting, syncing, connect, disconnect, switchNetwork]);

  return <FlowWalletContext.Provider value={value}>{children}</FlowWalletContext.Provider>;
};

export const useFlowWallet = () => {
  const ctx = useContext(FlowWalletContext);
  if (!ctx) throw new Error('useFlowWallet must be used within FlowWalletProvider');
  return ctx;
};
