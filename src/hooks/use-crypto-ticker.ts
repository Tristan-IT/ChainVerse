import { useEffect, useRef, useState } from 'react';

type Stat = { price: number; changePercent: number; volume: number };

export default function useCryptoTicker(opts?: { pollInterval?: number }) {
  const [symbolStats, setSymbolStats] = useState<Record<string, Stat>>({});
  const [prices, setPrices] = useState<Record<string, string>>({});
  const [allCoins, setAllCoins] = useState<any[]>([]);
  const [coinsBySymbol, setCoinsBySymbol] = useState<Record<string, any>>({});
  const [topGainersList, setTopGainersList] = useState<any[]>([]);
  const [topLosersList, setTopLosersList] = useState<any[]>([]);
  const [popularList, setPopularList] = useState<any[]>([]);
  const [topMarketCapList, setTopMarketCapList] = useState<any[]>([]);
  const [recentlyAddedList, setRecentlyAddedList] = useState<any[]>([]);
  const [gainers, setGainers] = useState<any[]>([]);
  const [losers, setLosers] = useState<any[]>([]);
  const [connected, setConnected] = useState(false);
  const [feedSource, setFeedSource] = useState<string | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);
  const [lastRaw, setLastRaw] = useState<string | null>(null);
  const [proxyMeta, setProxyMeta] = useState<any>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const pollRef = useRef<number | null>(null);
  
  const pollInterval = opts?.pollInterval || 60_000;
  const RECENT_TTL = 5 * 60 * 1000; 
  const COINCAP_ID_TO_SYMBOL: Record<string,string> = {
  bitcoin: 'BTCUSDT',
  ethereum: 'ETHUSDT',
  solana: 'SOLUSDT',
  cardano: 'ADAUSDT',
  dogecoin: 'DOGEUSDT',
  ripple: 'XRPUSDT',
  polygon: 'MATICUSDT',
  'matic-network': 'MATICUSDT',
  chainlink: 'LINKUSDT',
  'binance-coin': 'BNBUSDT',
  binancecoin: 'BNBUSDT',
  litecoin: 'LTCUSDT',
  tether: 'USDTUSDT'
  };
  const STABLE_IDS = new Set(['tether', 'usdt', 'usd-coin', 'binance-usd', 'busd', 'dai']);

  
  const fetchAllCoinGeckoMarkets = async (perPage = 250, maxPages = 8) => {
    try {
      const cached = sessionStorage.getItem('coingecko_markets_cache');
      if (cached) {
        const parsed = JSON.parse(cached);
        const age = Date.now() - (parsed.ts || 0);
        if (age < 1000 * 60 * 5 && Array.isArray(parsed.data) && parsed.data.length > 0) {
          setAllCoins(parsed.data);
          const map: Record<string, any> = {};
          parsed.data.forEach((it: any) => { if (it && it.symbol) map[(it.symbol || '').toUpperCase() + 'USDT'] = it; });
          setCoinsBySymbol(map);
          return parsed.data;
        }
      }

      const results: any[] = [];
      for (let page = 1; page <= maxPages; page++) {
        const url = `https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=${perPage}&page=${page}&sparkline=false`;
        const res = await fetch(url);
        if (!res.ok) break;
        const list = await res.json();
        if (!Array.isArray(list) || list.length === 0) break;
        results.push(...list);
        
        if (list.length < perPage) break;
        
        await new Promise(r => setTimeout(r, 350));
      }
      if (results.length) {
        try { sessionStorage.setItem('coingecko_markets_cache', JSON.stringify({ ts: Date.now(), data: results })); } catch (e) {}
        setAllCoins(results);
        const map: Record<string, any> = {};
        results.forEach((it: any) => { if (it && it.symbol) map[(it.symbol || '').toUpperCase() + 'USDT'] = it; });
        setCoinsBySymbol(map);
        
        try {
          const filtered = results.filter((it:any) => it && typeof it.current_price === 'number');
          const byChange = filtered.slice().sort((a:any,b:any) => (b.price_change_percentage_24h || 0) - (a.price_change_percentage_24h || 0));
          const byVol = filtered.slice().sort((a:any,b:any) => (b.total_volume || 0) - (a.total_volume || 0));
          const byMarketCap = filtered.slice().sort((a:any,b:any) => (b.market_cap || 0) - (a.market_cap || 0));
          setTopGainersList(byChange.slice(0,12));
          setTopLosersList(byChange.slice(-12).reverse());
          setPopularList(byVol.slice(0,12));
          setTopMarketCapList(byMarketCap.slice(0,12));
          
          setConnected(true);
        } catch (e) {
          
        }
      }
      return results;
    } catch (e) {
      
      return [];
    }
  };

  
  
  const PROXY_BASE = (() => {
    try {
      const fromEnv = (import.meta as any)?.env?.VITE_PROXY_BASE || (window as any)?.__PROXY_BASE__ || '';
      return typeof fromEnv === 'string' ? fromEnv : '';
    } catch { return ''; }
  })();
  const IS_PROD_HOST = typeof window !== 'undefined' && !/^(localhost|127\.0\.0\.1)$/i.test(window.location.hostname);
  try { console.debug('[useCryptoTicker] PROXY_BASE=', PROXY_BASE || '(same-origin)'); } catch {}
  const buildApi = (p: string) => `${PROXY_BASE}${p}`; 
  const buildWs = () => {
    try {
      const wsProto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      if (!PROXY_BASE) return `${wsProto}//${window.location.host}/live`;
      return PROXY_BASE.replace(/^http(s?):/i, wsProto) + '/live';
    } catch { return 'ws://localhost:5050/live'; }
  };

  const refetchRecentlyAdded = async () => {
    try {
      const cachedRaw = sessionStorage.getItem('recently_added_cache');
      if (cachedRaw) {
        const parsed = JSON.parse(cachedRaw);
        if (parsed && parsed.ts && (Date.now() - parsed.ts) < RECENT_TTL && Array.isArray(parsed.data)) {
          setRecentlyAddedList(parsed.data);
          return parsed.data;
        }
      }
      let res: Response | null = null;
      try { res = await fetch(buildApi('/api/recently-added')); } catch (e) {
        try { console.warn('[useCryptoTicker] first attempt /api/recently-added failed', e); } catch {}
      }
      if (!res || !res.ok) {
        if (typeof window !== 'undefined') {
          try { res = await fetch(`${window.location.origin}/api/recently-added`); } catch {}
        }
      }
      if (!res || !res.ok) return [];
      const body = await res.json();
      const data = Array.isArray(body && body.data ? body.data : body) ? (body.data || body) : [];
      if (Array.isArray(data) && data.length) {
        try { sessionStorage.setItem('recently_added_cache', JSON.stringify({ ts: Date.now(), data })); } catch (e) {}
        setRecentlyAddedList(data);
      }
      return data;
    } catch (e) {
      return [];
    }
  };

  useEffect(() => {
    let cancelled = false;
    let socket: WebSocket | null = null;
    let buffer: Record<string, Stat> = {};
    let applyTimer: number | null = null;
    const applyBuffered = () => {
      if (!Object.keys(buffer).length) return;
      setSymbolStats(prev => ({ ...prev, ...buffer }));
      const pmap: Record<string,string> = {};
      for (const k of Object.keys(buffer)) pmap[k] = Number(buffer[k].price).toLocaleString(undefined, { maximumFractionDigits: 8 });
      setPrices(prev => ({ ...prev, ...pmap }));
      buffer = {};
      if (applyTimer) { clearTimeout(applyTimer); applyTimer = null; }
    };

  const connectProxyWS = () => {
      if (IS_PROD_HOST) return; 
      try {
    socket = new WebSocket(buildWs());
        socket.addEventListener('open', () => {
          setFeedSource('local-proxy-ws');
          setConnected(true);
          
          try { if (socket) { socket.send(JSON.stringify({ type: 'sub', symbols: ['ALL'] })); } } catch (e) {}
        });
        socket.addEventListener('message', (ev) => {
          try {
            const msg = JSON.parse(ev.data.toString());
            if (msg && Array.isArray(msg.data)) {
              for (const it of msg.data) {
                if (!it || !it.s) continue;
                const sym = it.s.toUpperCase();
                if (!sym.endsWith('USDT')) continue;
                buffer[sym] = { price: parseFloat(it.p || it.c || '0'), changePercent: parseFloat(it.P || '0'), volume: parseFloat(it.v || '0') };
              }
              
              if (!applyTimer) applyTimer = window.setTimeout(() => applyBuffered(), 300) as unknown as number;
            }
          } catch (e) {
            
          }
        });
        socket.addEventListener('close', () => {
          setConnected(false);
          setFeedSource(null);
          
          if (!cancelled) setTimeout(() => { if (!cancelled) startPoll().catch(() => {}); }, 1000);
        });
        socket.addEventListener('error', (e) => {
          setLastError('ws error');
          try { if (socket) { socket.close(); } } catch (e) {}
        });
      } catch (e) {
        
      }
    };

    const handleMessageArray = (arr: any[]) => {
      try { console.debug('[useCryptoTicker] handleMessageArray called, items:', arr && arr.length); } catch(e){}
      const statsMap: Record<string, Stat> = {};
      const priceMap: Record<string, string> = {};
      for (const t of arr) {
        if (!t || typeof t.symbol !== 'string') continue;
        if (!t.symbol.endsWith('USDT')) continue;
        statsMap[t.symbol] = { price: parseFloat(t.lastPrice), changePercent: parseFloat(t.priceChangePercent || 0), volume: parseFloat(t.quoteVolume || t.volume || 0) };
        priceMap[t.symbol] = Number(t.lastPrice).toLocaleString(undefined, { maximumFractionDigits: 8 });
      }
      if (Object.keys(statsMap).length) {
        try { console.debug('[useCryptoTicker] mapped stats count:', Object.keys(statsMap).length); } catch(e){}
        setSymbolStats(prev => ({ ...prev, ...statsMap }));
        setPrices(prev => ({ ...prev, ...priceMap }));

        
        const PRIORITY_SYMBOLS = ['BTCUSDT','ETHUSDT','SOLUSDT','ADAUSDT','DOGEUSDT','XRPUSDT','MATICUSDT','LINKUSDT','BNBUSDT','LTCUSDT'];

        const mappedAll = Object.keys(statsMap).map(k => ({ symbol: k, short: k.replace('USDT',''), price: statsMap[k].price, changePercent: statsMap[k].changePercent }));

        
        const isNotStable = (item: any) => {
          const base = item.symbol.replace('USDT','').toLowerCase();
          return !STABLE_IDS.has(base) && base !== '';
        };

        const mappedAllFiltered = mappedAll.filter(isNotStable);

        
        const candidatesPriority = PRIORITY_SYMBOLS.filter(s => statsMap[s]).map(s => ({ symbol: s, short: s.replace('USDT',''), price: statsMap[s].price, changePercent: statsMap[s].changePercent }));
        const candidatesPriorityFiltered = candidatesPriority.filter(isNotStable);

        const computeTop = (arrItems: any[], n = 4) => {
          return [...arrItems].sort((a,b) => b.changePercent - a.changePercent).slice(0,n);
        };
        const computeBottom = (arrItems: any[], n = 4) => {
          return [...arrItems].sort((a,b) => a.changePercent - b.changePercent).slice(0,n);
        };

        let g: any[] = [];
        let l: any[] = [];
        if (candidatesPriorityFiltered.length >= 4) {
          g = computeTop(candidatesPriorityFiltered);
          l = computeBottom(candidatesPriorityFiltered);
        } else {
          g = computeTop(mappedAllFiltered);
          l = computeBottom(mappedAllFiltered);
        }

        setGainers(g);
        setLosers(l);
      }
    };

    
    const ensureStartPoll = () => {
      if (pollRef.current) return;
      startPoll().catch(e => {
        try { console.error('[useCryptoTicker] startPoll failed', e); } catch(_){}
        try { setLastError((e && e.message) || String(e)); } catch(_){}
      });
    };

  
  try { connectProxyWS(); } catch(e) {}
  const startNowTimer = window.setTimeout(() => ensureStartPoll(), 2000);

    
    const fetchRecentlyAdded = async () => {
      try {
        const cachedRaw = sessionStorage.getItem('recently_added_cache');
        if (cachedRaw) {
          const parsed = JSON.parse(cachedRaw);
          if (parsed && parsed.ts && (Date.now() - parsed.ts) < RECENT_TTL && Array.isArray(parsed.data)) {
            setRecentlyAddedList(parsed.data);
            return parsed.data;
          }
        }
  const proxyBase = PROXY_BASE || '';
        let res: Response | null = null;
    try { res = await fetch(`${proxyBase}/api/recently-added`); } catch (e) { try { console.warn('[useCryptoTicker] fetchRecentlyAdded primary failed', e); } catch {} }
        if (!res || !res.ok) {
          if (typeof window !== 'undefined') {
      try { res = await fetch(`${window.location.origin}/api/recently-added`); } catch {}
          }
        }
        if (!res || !res.ok) return [];
        const body = await res.json();
        const data = Array.isArray(body && body.data ? body.data : body) ? (body.data || body) : [];
        if (Array.isArray(data) && data.length) {
          try { sessionStorage.setItem('recently_added_cache', JSON.stringify({ ts: Date.now(), data })); } catch (e) {}
          setRecentlyAddedList(data);
        }
        return data;
      } catch (e) {
        return [];
      }
    };

    
    fetchRecentlyAdded().catch(() => {});
    const recentTimer = window.setInterval(() => { fetchRecentlyAdded().catch(() => {}); }, RECENT_TTL);

    
    const startPoll = async () => {
      try {
        
        
  const proxyBase = PROXY_BASE || '';
        let used = false;
        try {
          
            let p: Response | null = null;
            try { p = await fetch(`${proxyBase}/api/assets`); } catch (e) { try { console.warn('[useCryptoTicker] primary /api/assets fetch failed', e); } catch {} }
            if ((!p || !p.ok) && typeof window !== 'undefined') {
              try { p = await fetch(`${window.location.origin}/api/assets`); } catch {}
            }
            if (p && p.ok) {
              setFeedSource('local-proxy');
              const body = await p.json();
              
              const meta = body && body._proxy ? body._proxy : null;
              if (meta) setProxyMeta({ ...meta, receivedAt: Date.now() });
              if (cancelled) return;
              
              const data = body && (body.data || body) || [];
              setLastRaw(JSON.stringify({ sample: Array.isArray(data) ? data.slice(0,6) : data }));

              
              if (Array.isArray(data) && data.length && data[0] && (data[0].current_price !== undefined || data[0].market_cap !== undefined)) {
                const markets = data as any[];
                setAllCoins(markets);
                const map: Record<string, any> = {};
                markets.forEach((it: any) => { if (it && it.symbol) map[(it.symbol || '').toUpperCase() + 'USDT'] = it; });
                setCoinsBySymbol(map);

                try {
                  const filtered = markets.filter((it:any) => it && typeof it.current_price === 'number');
                  const byChange = filtered.slice().sort((a:any,b:any) => (b.price_change_percentage_24h || 0) - (a.price_change_percentage_24h || 0));
                  const byVol = filtered.slice().sort((a:any,b:any) => (b.total_volume || 0) - (a.total_volume || 0));
                  const byMarketCap = filtered.slice().sort((a:any,b:any) => (b.market_cap || 0) - (a.market_cap || 0));
                  setTopGainersList(byChange.slice(0,12));
                  setTopLosersList(byChange.slice(-12).reverse());
                  setPopularList(byVol.slice(0,12));
                  setTopMarketCapList(byMarketCap.slice(0,12));
                } catch (e) {
                  
                }

                
                const statsArr: any[] = [];
                for (const item of markets) {
                  const sym = (item.symbol || '').toUpperCase();
                  if (!sym) continue;
                  if (STABLE_IDS.has(item.id) || STABLE_IDS.has(sym.toLowerCase())) continue;
                  const mapping = sym.endsWith('USDT') ? sym : (sym + 'USDT');
                  statsArr.push({ symbol: mapping, lastPrice: String(item.current_price), priceChangePercent: item.price_change_percentage_24h || 0, quoteVolume: item.total_volume || 0 });
                }
                if (statsArr.length) { handleMessageArray(statsArr); setConnected(true); used = true; }
              }
              
              else if (body && body._proxy) {
                setProxyMeta({ ...(body._proxy || null), receivedAt: Date.now() });
              }
              else if (body && Array.isArray(data)) {
                
                const statsArr: any[] = [];
                for (const item of data) {
                  const id = item.id || item.symbol;
                  if (!id) continue;
                  if (STABLE_IDS.has(id)) continue;
                  const mapping = COINCAP_ID_TO_SYMBOL[id] || ((item.symbol && (item.symbol.toUpperCase().endsWith('USDT') ? item.symbol.toUpperCase() : item.symbol.toUpperCase() + 'USDT')) || null);
                  if (!mapping) continue;
                  const price = item.priceUsd || item.price || item.lastPrice || item.current_price;
                  const change = item.changePercent24Hr || item.priceChangePercent || item.price_change_percentage_24h || 0;
                  const vol = item.volumeUsd24Hr || item.quoteVolume || item.total_volume || 0;
                  statsArr.push({ symbol: mapping, lastPrice: String(price), priceChangePercent: parseFloat(change) || 0, quoteVolume: parseFloat(vol) || 0 });
                }
                if (statsArr.length) { handleMessageArray(statsArr); setConnected(true); used = true; }
              }
            }
        } catch (e) {
          
        }

        if (!used) {
          try {
            
            const ccRes = await fetch('https://api.coincap.io/v2/assets?limit=200');
            if (ccRes && ccRes.ok) {
              setFeedSource('coincap-rest');
              const body = await ccRes.json();
              if (cancelled) return;
              
              setLastError(null);
              setLastRaw(JSON.stringify({ sample: body.data && body.data.slice(0,6) }));
              const statsArr: any[] = [];
              for (const item of (body.data || [])) {
                const id = item.id;
                if (STABLE_IDS.has(id)) continue;
                const mapping = COINCAP_ID_TO_SYMBOL[id] || null;
                if (!mapping) continue;
                statsArr.push({ symbol: mapping, lastPrice: item.priceUsd || item.priceUsd, priceChangePercent: parseFloat(item.changePercent24Hr) || 0, quoteVolume: parseFloat(item.volumeUsd24Hr) || 0 });
              }
              if (statsArr.length) { handleMessageArray(statsArr); setConnected(true); }
            } else {
              
                
                setFeedSource('coingecko-rest');
                const list = await fetchAllCoinGeckoMarkets(250, 8);
                if (cancelled) return;
                if (!list || list.length === 0) return;
                setLastError(null);
                setLastRaw(JSON.stringify({ sample: list.slice(0,6).map((i:any)=>({ id: i.id, symbol: i.symbol, price: i.current_price })) }));
                const statsArr: any[] = [];
                for (const item of list) {
                  const id = item.id; 
                  if (STABLE_IDS.has(id)) continue;
                  const sym = (item.symbol || '').toUpperCase();
                  if (!sym) continue;
                  
                  const mapping = COINCAP_ID_TO_SYMBOL[id] || (sym + 'USDT');
                  statsArr.push({ symbol: mapping, lastPrice: String(item.current_price), priceChangePercent: item.price_change_percentage_24h || 0, quoteVolume: item.total_volume || 0 });
                }
                if (statsArr.length) { handleMessageArray(statsArr); setConnected(true); }
            }
          } catch (e) {
            console.warn('[useCryptoTicker] polling fallbacks failed', e);
            setLastError((e && (e as Error).message) || String(e));
          }
        }
      } catch (e) {
        console.error('[useCryptoTicker] startPoll error', e);
        try { setLastError((e && (e as Error).message) || String(e)); } catch(_){}
      } finally {
        if (!cancelled) pollRef.current = window.setTimeout(startPoll, pollInterval) as unknown as number;
      }
    };

    
    const fallbackTimer = window.setTimeout(() => {
      ensureStartPoll();
    }, 60_000);

    return () => {
      cancelled = true;
      if (wsRef.current) {
        try { wsRef.current.close(); } catch (e) {}
        wsRef.current = null;
      }
      if (pollRef.current) {
        clearTimeout(pollRef.current);
        pollRef.current = null;
      }
      clearTimeout(fallbackTimer);
    };
  }, [pollInterval]);

  
  const refetchTopLists = async () => { await fetchAllCoinGeckoMarkets(); };
  const refetchGainers = async () => { await fetchAllCoinGeckoMarkets(); };
  const refetchLosers = async () => { await fetchAllCoinGeckoMarkets(); };
  const refetchPopular = async () => { await fetchAllCoinGeckoMarkets(); };
  const refetchTrending = async () => { await fetchAllCoinGeckoMarkets(); };

  return { symbolStats, prices, gainers, losers, connected, feedSource, lastError, lastRaw, allCoins, coinsBySymbol, topGainersList, topLosersList, popularList, topMarketCapList, proxyMeta, recentlyAddedList, refetchRecentlyAdded, refetchTopLists, refetchGainers, refetchLosers, refetchPopular, refetchTrending };
}
