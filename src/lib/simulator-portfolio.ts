// Shared helpers to read Simulator state/history from localStorage and compute metrics
export type SimPosition = { symbol: string; qty: number; avg: number };
export type SimState = { balance: number; positions: Record<string, SimPosition>; orders: any[] };
export type HistoryEntry = { id: string; orderId?: string; ts: number; symbol: string; side: 'BUY'|'SELL'; type: 'MARKET'|'LIMIT'; qty: number; price: number; value: number };

const STORAGE_KEY = 'simulator-v1';
const HISTORY_KEY = 'simulator-history-v1';
const SIM_ENDPOINT = '/api/simulator';

export function loadSimState(): SimState {
  try { const raw = localStorage.getItem(STORAGE_KEY); if (raw) return JSON.parse(raw); } catch {}
  return { balance: 100000, positions: {}, orders: [] };
}

export function loadSimHistory(): HistoryEntry[] {
  try { const raw = localStorage.getItem(HISTORY_KEY); if (raw) return JSON.parse(raw); } catch {}
  return [];
}

export function getLastPrice(sym: string, symbolStats: any, prices: any): number {
  const last = symbolStats?.[sym]?.price || parseFloat((prices||{})[sym] || '0') || 0;
  return Number(last) || 0;
}

export function computePortfolio(symbolStats: any, prices: any, state?: SimState): { assets: number; balance: number; totalValue: number; pnl: number } {
  const st = state || loadSimState();
  const positions = Object.values(st.positions || {});
  let totalValue = st.balance || 0;
  let pnl = 0;
  for (const p of positions) {
    const last = getLastPrice(p.symbol, symbolStats, prices);
    totalValue += last * p.qty;
    pnl += (last - p.avg) * p.qty;
  }
  return { assets: positions.length, balance: st.balance || 0, totalValue, pnl };
}

export async function fetchRemoteSimState(): Promise<SimState | null> {
  if (typeof fetch === 'undefined') return null;
  try {
    const res = await fetch(SIM_ENDPOINT, { credentials: 'include' });
    if (!res.ok) return null;
    const json = await res.json();
    return json?.data || null;
  } catch {
    return null;
  }
}

export async function persistRemoteSimState(state: SimState) {
  if (typeof fetch === 'undefined') return;
  try {
    await fetch(SIM_ENDPOINT, {
      method: 'PUT',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(state),
    });
  } catch {}
}
