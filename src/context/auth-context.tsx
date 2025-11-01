import React, {createContext, useContext, useState, useEffect, useCallback, useRef} from 'react';
import type { FlowNetwork } from '@/flow/config';

export interface TradingEligibility {
  kycStatus: 'pending' | 'submitted' | 'verified' | 'rejected';
  manualReviewRequired: boolean;
  tradingEnabled: boolean;
  lastUpdatedAt: string | null;
}

export interface UserProfile {
  id: string;
  email: string;
  username: string;
  createdAt: string;
  emailVerified: boolean;
  emailVerificationPending: boolean;
  flowAccount?: FlowAccountLink | null;
  trading?: TradingEligibility;
}

export interface FlowAccountLink {
  address: string | null;
  network: FlowNetwork;
  providerName: string | null;
  providerIcon: string | null;
  linkedAt: string | null;
}

interface AuthContextValue {
  user: UserProfile | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, username: string, password: string) => Promise<{ needsVerification: boolean; debugVerificationLink?: string }>; 
  resendVerification: () => Promise<{ debugVerificationLink?: string }>;
  logout: () => Promise<void>;
  refresh: () => Promise<UserProfile | null>;
}

const STORAGE_KEY = 'cv.auth.user';

const readStoredUser = (): UserProfile | null => {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.id === 'string') {
      return parsed as UserProfile;
    }
  } catch {}
  return null;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{children: React.ReactNode}> = ({children}) => {
  const storedUserRef = useRef<UserProfile | null>(readStoredUser());
  const [user, setUser] = useState<UserProfile | null>(() => storedUserRef.current);
  const [loading, setLoading] = useState(() => !storedUserRef.current);

  const persistUser = useCallback((value: UserProfile | null) => {
    if (typeof window === 'undefined') return;
    try {
      if (!value) {
        window.localStorage.removeItem(STORAGE_KEY);
      } else {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
      }
    } catch {}
  }, []);

  const fetchMe = useCallback(async (options?: { skipLoading?: boolean }) => {
    const skipLoading = options?.skipLoading ?? false;
    if (!skipLoading) setLoading(true);
    try {
      const res = await fetch('/api/me', { credentials: 'include' });
      if (!res.ok) throw new Error('failed');
      const json = await res.json();
      if (json?.data) {
        const rawTrading = json.data.trading || {};
        const mapped: UserProfile = {
          id: json.data.id,
          email: json.data.email || '',
          username: json.data.username || json.data.email || 'guest',
          createdAt: json.data.createdAt || new Date().toISOString(),
          emailVerified: !!json.data.emailVerified,
          emailVerificationPending: !!json.data.emailVerificationPending,
          flowAccount: json.data.flow ? {
            address: json.data.flow.address ?? null,
            network: json.data.flow.network === 'mainnet' ? 'mainnet' : 'testnet',
            providerName: json.data.flow.providerName ?? null,
            providerIcon: json.data.flow.providerIcon ?? null,
            linkedAt: json.data.flow.linkedAt ?? null,
          } : null,
          trading: {
            kycStatus: rawTrading.kycStatus === 'verified' || rawTrading.kycStatus === 'rejected' || rawTrading.kycStatus === 'submitted'
              ? rawTrading.kycStatus
              : 'pending',
            manualReviewRequired: !!rawTrading.manualReviewRequired,
            tradingEnabled: !!rawTrading.tradingEnabled,
            lastUpdatedAt: typeof rawTrading.lastUpdatedAt === 'string' ? rawTrading.lastUpdatedAt : null,
          },
        };
        setUser(mapped);
        persistUser(mapped);
        return mapped;
      }
      setUser(null);
      persistUser(null);
      return null;
    } catch {
      setUser(null);
      persistUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, [persistUser]);

  const initialFetchSkipRef = useRef(storedUserRef.current !== null);
  useEffect(() => {
    fetchMe({ skipLoading: initialFetchSkipRef.current });
    initialFetchSkipRef.current = false;
  }, [fetchMe]);

  const updateProfile = useCallback(async (payload: { email?: string; username?: string }) => {
    try {
      const res = await fetch('/api/profile', {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error('profile_update_failed');
  return await fetchMe();
    } catch (e) {
      console.error('profile update failed', e);
      return null;
    }
  }, [fetchMe]);

  const login = useCallback(async (email: string, password: string) => {
    const res = await fetch('/api/auth/login', { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) });
    if (!res.ok) {
      let code = 'login_failed';
      let detail = '';
      try {
        const body = await res.json();
        if (body?.error) code = body.error;
        if (body?.detail) detail = body.detail;
      } catch {}
      const message = detail ? `${code}:${detail}` : code;
      throw Object.assign(new Error(message), { detail, code });
    }
  await fetchMe();
  }, [fetchMe]);

  const register = useCallback(async (email: string, username: string, password: string) => {
    const res = await fetch('/api/auth/register', { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, username, password }) });
    if (!res.ok) {
      let code = 'register_failed';
      let detail = '';
      try {
        const body = await res.json();
        if (body?.error) code = body.error;
        if (body?.detail) detail = body.detail;
      } catch {}
      const message = detail ? `${code}:${detail}` : code;
      throw Object.assign(new Error(message), { detail, code });
    }
    const body = await res.json().catch(() => ({ ok: true }));
    if (body?.debugVerificationLink) {
      try { sessionStorage.setItem('cv_debugVerifyLink', body.debugVerificationLink); } catch {}
    }
    setUser(null);
    persistUser(null);
    return { needsVerification: !!body?.needsVerification, debugVerificationLink: body?.debugVerificationLink };
  }, [persistUser]);

  const resendVerification = useCallback(async () => {
    const res = await fetch('/api/auth/resend-verification', { method: 'POST', credentials: 'include' });
    if (!res.ok) {
      let code = 'resend_failed';
      let detail = '';
      try {
        const body = await res.json();
        if (body?.error) code = body.error;
        if (body?.detail) detail = body.detail;
      } catch {}
      const message = detail ? `${code}:${detail}` : code;
      throw Object.assign(new Error(message), { detail, code });
    }
    const body = await res.json().catch(() => ({ ok: true }));
    if (body?.debugVerificationLink) {
      try { sessionStorage.setItem('cv_debugVerifyLink', body.debugVerificationLink); } catch {}
    }
    return { debugVerificationLink: body?.debugVerificationLink };
  }, []);

  const logout = useCallback(async () => {
    try { await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' }); } catch {}
    setUser(null);
    persistUser(null);
  }, [persistUser]);

  return <AuthContext.Provider value={{user, loading, login, register, resendVerification, refresh: fetchMe, logout}}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const ctx = useContext(AuthContext); if (!ctx) throw new Error('useAuth must be used within AuthProvider'); return ctx;
};
