import { TrendingUp, TrendingDown, ArrowUpRight, ArrowDownRight, ExternalLink, Star, Search, ArrowUpDown, ArrowUp, ArrowDown, RefreshCw, X, Download, ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useRef, useState, useMemo, useCallback } from "react";
import useCryptoTicker from '../../hooks/use-crypto-ticker';
import { createChart, CrosshairMode, IChartApi } from 'lightweight-charts';
import { useI18n } from '@/context/i18n-context';

const MarketSnapshot = () => {
  const [tvFailed, setTvFailed] = useState(false);
  const [selectedSymbol, setSelectedSymbol] = useState('BTCUSDT');
  const [timeframe, setTimeframe] = useState('1m'); // internal (TradingView already shows its own timeframe UI)

  // Live market data (moved near top so we can build dynamic symbol universe early)
  const { symbolStats: liveStats, prices: livePrices, gainers: liveGainers, losers: liveLosers, connected, feedSource, lastError, lastRaw, allCoins, coinsBySymbol, topGainersList, topLosersList, popularList, topMarketCapList, proxyMeta, recentlyAddedList: recentFromHook, refetchRecentlyAdded, refetchTrending, refetchGainers, refetchLosers, refetchPopular } = useCryptoTicker({ pollInterval: 15_000 });

  // TradingView widget ref so we can recreate/change symbol programmatically
  const tvWidgetRef = useRef<any>(null);
  const currentExchangeRef = useRef<string | null>(null);

  // Exchange pair availability caches
  const [binancePairs, setBinancePairs] = useState<Set<string>>(new Set());
  const [kucoinPairs, setKucoinPairs] = useState<Set<string>>(new Set());
  const exchangeReadyRef = useRef(false);

  // Fetch exchange symbols (Binance + KuCoin) once
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        // Binance pairs
        const bRes = await fetch('https://api.binance.com/api/v3/ticker/price');
        if (bRes.ok) {
          const data = await bRes.json();
          if (!cancelled) setBinancePairs(new Set(data.map((d: any) => d.symbol)));
        }
      } catch (e) {}
      try {
        // KuCoin pairs
        const kRes = await fetch('https://api.kucoin.com/api/v1/symbols');
        if (kRes.ok) {
          const data = await kRes.json();
          if (data && data.data && Array.isArray(data.data)) {
            const set = new Set<string>();
            data.data.forEach((p: any) => {
              // KuCoin symbol format baseQuote with dash in API (e.g., BTC-USDT)
              if (p.baseCurrency && p.quoteCurrency) {
                set.add((p.baseCurrency + p.quoteCurrency).toUpperCase());
              } else if (p.symbol) {
                set.add(String(p.symbol).replace('-', '').toUpperCase());
              }
            });
            if (!cancelled) setKucoinPairs(set);
          }
        }
      } catch (e) {}
      exchangeReadyRef.current = true;
    })();
    return () => { cancelled = true; };
  }, []);

  // Resolve which exchange to use for a USDT pair
  // Remember last working exchange per symbol to avoid flicker
  const lastWorkingExchangeRef = useRef<Record<string,string>>({});
  const resolveExchangeFor = useCallback((sym: string) => {
    const s = sym.toUpperCase();
    // If we already succeeded with an exchange, reuse it first
    const remembered = lastWorkingExchangeRef.current[s];
    if (remembered) {
      return { exchange: remembered, tvSymbol: s, source: remembered.toLowerCase() as 'binance'|'kucoin'|'coingecko' };
    }
    if (binancePairs.has(s)) return { exchange: 'BINANCE', tvSymbol: s, source: 'binance' as const };
    if (kucoinPairs.has(s)) return { exchange: 'KUCOIN', tvSymbol: s, source: 'kucoin' as const };
    return { exchange: 'BINANCE', tvSymbol: s, source: 'coingecko' as const };
  }, [binancePairs, kucoinPairs]);

  // helper to create TradingView widget for a given symbol/interval using resolved exchange
  const createTVWidget = (symbol: string, interval: string) => {
    try {
      const chartContainer = document.getElementById('tradingview_chart');
      if (!chartContainer) return false;
      // ensure container height matches current setting so widgets render consistently
      if (!chartHeight) {
        // compute inline available height
        const card = cryptoCardRef.current;
        let h = Math.max(minChartHeight, 640);
        if (card) {
          const style = getComputedStyle(card);
          const paddingTop = parseFloat(style.paddingTop || '0');
          const paddingBottom = parseFloat(style.paddingBottom || '0');
          const controlsEl = controlsRef.current;
          const controlsH = controlsEl ? controlsEl.offsetHeight : 0;
          const resizerH = resizerRef.current ? resizerRef.current.offsetHeight : 24;
          h = Math.max(minChartHeight, Math.round(card.clientHeight - controlsH - paddingTop - paddingBottom - resizerH - 8));
        }
        setChartHeight(h);
        chartContainer.style.height = `${h}px`;
      } else {
        chartContainer.style.height = `${chartHeight}px`;
      }
      // clear previous
      chartContainer.innerHTML = '';
      // @ts-ignore
      const TV = (window as any).TradingView;
      if (!TV || typeof TV.widget !== 'function') return false;

      // map timeframe to TradingView interval if needed (we pass numeric interval where appropriate)
      const intervalMap: Record<string,string> = { '1m':'60','5m':'5','15m':'15','1h':'60','4h':'240','1d':'D' };
      const tvInterval = intervalMap[interval] || interval;

      // create widget
      // @ts-ignore
      let { exchange, tvSymbol } = resolveExchangeFor(symbol);
      let w = new TV.widget({
        width: '100%',
        height: '100%',
        symbol: `${exchange}:${tvSymbol}`,
        interval: String(tvInterval),
        timezone: 'Etc/UTC',
        theme: 'dark',
        style: '1',
        locale: 'en',
        toolbar_bg: '#0b1220',
        enable_publishing: false,
        allow_symbol_change: true,
        container_id: 'tradingview_chart'
      });

  tvWidgetRef.current = w;
  currentExchangeRef.current = exchange;

      // Attach error listener to attempt secondary exchange if first fails to load
      const attemptAlt = (tried: string) => {
        const alt = tried === 'BINANCE' && kucoinPairs.has(tvSymbol) ? 'KUCOIN' : (tried === 'KUCOIN' && binancePairs.has(tvSymbol) ? 'BINANCE' : null);
        if (!alt) return;
        const container = document.getElementById('tradingview_chart');
        if (!container) return;
        container.innerHTML = '';
        try {
          const altWidget = new TV.widget({
            width: '100%', height: '100%', symbol: `${alt}:${tvSymbol}`, interval: String(tvInterval), timezone: 'Etc/UTC', theme: 'dark', style: '1', locale: 'en', toolbar_bg: '#0b1220', enable_publishing: false, allow_symbol_change: true, container_id: 'tradingview_chart'
          });
          tvWidgetRef.current = altWidget;
          currentExchangeRef.current = alt;
          altWidget.onChartReady?.(() => {
            setTimeout(() => {
              const cont = document.getElementById('tradingview_chart');
              const txt = (cont?.innerText || '').toLowerCase();
              if (txt.includes('invalid symbol')) {
                // both failed; do not cache success
              } else {
                lastWorkingExchangeRef.current[tvSymbol] = alt;
              }
            }, 300);
          });
        } catch (e) {}
      };

      try {
        w.onChartReady?.(() => {
          setTimeout(() => {
            const container = document.getElementById('tradingview_chart');
            const txt = (container?.innerText || '').toLowerCase();
            if (txt.includes('invalid symbol')) {
              // don't cache; try alternative if available
              attemptAlt(exchange);
            } else {
              lastWorkingExchangeRef.current[tvSymbol] = exchange;
            }
          }, 300);
        });
      } catch (e) {}

      // Fallback attempt after short timeout if no container content (simple heuristic)
    setTimeout(() => {
        try {
          const container = document.getElementById('tradingview_chart');
          if (!container) return;
      const hasInvalid = (container.innerText || '').toLowerCase().includes('invalid symbol');
      const empty = container.querySelectorAll('canvas, iframe').length === 0 || hasInvalid;
      if (empty) attemptAlt(exchange);
        } catch (e) {}
      }, 1200);

      // Sometimes the external widget measures before styles fully applied; force a resize event shortly after creation
      setTimeout(() => {
        try {
          // dispatch a global resize to prompt TradingView to recalculate layout
          window.dispatchEvent(new Event('resize'));
        } catch (e) {
          // ignore
        }
      }, 300);

      return true;
    } catch (err) {
      console.warn('createTVWidget failed', err);
      return false;
    }
  };

  // load Google Material Symbols (used for category icons)
  useEffect(() => {
    const id = 'material-symbols-stylesheet';
    if (document.getElementById(id)) return;
    const l = document.createElement('link');
    l.id = id;
    l.rel = 'stylesheet';
    l.href = 'https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined';
    l.crossOrigin = 'anonymous';
    document.head.appendChild(l);
    return () => { try { const el = document.getElementById(id); if (el) el.remove(); } catch (e) {} };
  }, []);

  useEffect(() => {
    let attempts = 0;
    const maxAttempts = 12; // try for ~6 seconds
    const existing = document.getElementById('tradingview-widget-script');

  const createWidgets = () => createTVWidget(selectedSymbol, timeframe);

    const tryInit = () => {
      attempts++;
      if ((window as any).TradingView) {
        const ok = createWidgets();
        if (ok) return;
      }
      if (attempts >= maxAttempts) {
        setTvFailed(true);
        return;
      }
      setTimeout(tryInit, 500);
    };

    if (!existing) {
      const s = document.createElement('script');
      s.id = 'tradingview-widget-script';
      s.src = 'https://s3.tradingview.com/tv.js';
      s.async = true;
      s.onload = () => setTimeout(tryInit, 200);
      s.onerror = () => setTvFailed(true);
      document.body.appendChild(s);
    } else {
      tryInit();
    }

    return () => {
      // cleanup: remove widget DOM if present
      const t = document.getElementById('tradingview_ticker');
      const c = document.getElementById('tradingview_chart');
      if (t) t.innerHTML = '';
      if (c) c.innerHTML = '';
    };
  }, []);

  // Self-hosted fallback: lightweight-charts with Binance REST snapshot (public)
  const [useFallback, setUseFallback] = useState(false);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [showSymbolModal, setShowSymbolModal] = useState(false);
  const [symbolSearch, setSymbolSearch] = useState('');

  // Dynamic symbol universe derived from liveStats (preferred) or allCoins list; falls back to a core static set.
  const availableSymbols = useMemo(() => {
    try {
      let syms: string[] = [];
      if (liveStats && Object.keys(liveStats).length) {
        syms = Object.keys(liveStats).filter(s => s.endsWith('USDT'));
      } else if (Array.isArray(allCoins) && allCoins.length) {
        syms = Array.from(new Set(allCoins.map((c: any) => ((c.symbol || '') + 'USDT').toUpperCase())));
      } else {
        syms = ['BTCUSDT','ETHUSDT','SOLUSDT','ADAUSDT','DOGEUSDT','XRPUSDT','MATICUSDT','LINKUSDT','BNBUSDT','LTCUSDT'];
      }
      const core = ['BTCUSDT','ETHUSDT','BNBUSDT','SOLUSDT','XRPUSDT'];
      // Ensure core majors appear first while preserving order of the rest
      const set = new Set<string>();
      core.concat(syms).forEach(s => { if (s && s.endsWith('USDT')) set.add(s); });
      const finalList = Array.from(set);
      // Hard safety cap to avoid overwhelming modal (can be expanded with virtualisation later)
      return finalList.slice(0, 1000);
    } catch (e) {
      return ['BTCUSDT','ETHUSDT','SOLUSDT','ADAUSDT','DOGEUSDT','XRPUSDT','MATICUSDT','LINKUSDT','BNBUSDT','LTCUSDT'];
    }
  }, [liveStats, allCoins]);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const formatSymbolLabel = (s: string) => `${s.replace('USDT','')}/USDT`;

  const filteredSymbols = useMemo(() => {
    return availableSymbols
      .slice()
      .sort((a,b) => {
        const aFav = favorites.includes(a) ? -1 : 1;
        const bFav = favorites.includes(b) ? -1 : 1;
        return aFav - bFav;
      })
      .filter(s => s.toLowerCase().includes(symbolSearch.toLowerCase()));
  }, [availableSymbols, favorites, symbolSearch]);

  // Derive categories map (category -> set of USDT symbols) from allCoins if category info present
  const [symbolCategory, categoryOptions] = useMemo(() => {
    const map: Record<string, Set<string>> = {};
    const catOrder: string[] = [];
    const add = (cat: string, sym: string) => {
      if (!cat) return;
      if (!map[cat]) { map[cat] = new Set(); catOrder.push(cat); }
      map[cat].add(sym);
    };
    const availableSet = new Set(availableSymbols);
    try {
      if (Array.isArray(allCoins)) {
        allCoins.forEach((c: any) => {
          const sym = ((c.symbol || '') + 'USDT').toUpperCase();
          if (!sym.endsWith('USDT')) return;
          // Only categorize symbols that are actually present in the selectable universe
          if (!availableSet.has(sym)) return;
          // Existing categories from API
          const cats: string[] = Array.isArray(c.categories) ? c.categories.slice(0,6) : (c.category ? [c.category] : []);
          cats.forEach(cat => add(cat, sym));
          // Heuristic categories by base symbol classification
          const base = sym.replace(/USDT$/,'');
          const lower = base.toLowerCase();
          // Stablecoins
          const stableSet = new Set(['usdt','usdc','busd','dai','tusd','fdusd','usdd','gusd','lusd','frax','eusd','susd','pyusd']);
            if (stableSet.has(lower) && lower !== 'usdt') add('Stablecoin', sym); // skip USDT/USDT phantom
          // Meme coins
          const memeSet = new Set(['doge','shib','pepe','floki','bonk','wif','babydoge','pig','hosky','elon','akita','samoyed','memecoin','popcat']);
            if (memeSet.has(lower)) add('Meme', sym);
          // AI
          const aiSet = new Set(['fet','agix','ocean','grt','inj','rndr','tau','tao','nmr','akt','ai','gpt','multiai','xai']);
            if (aiSet.has(lower)) add('AI', sym);
          // Layer1
          const l1 = new Set(['btc','eth','sol','ada','avax','atom','near','algo','dot','ltc','xtz','bnb','eos','bch','fil','etc','hbar','icp','kas','sei','sui','apt']);
            if (l1.has(lower)) add('Layer1', sym);
          // Layer2 / Scaling
          const l2 = new Set(['matic','op','arb','imx','strk','zks','zk','metis','loom']);
            if (l2.has(lower)) add('Layer2', sym);
          // DeFi
          const defi = new Set(['uni','aave','mkr','crv','sushi','cake','comp','snx','yfi','lido','ldo','bal','cvx','1inch']);
            if (defi.has(lower)) add('DeFi', sym);
          // Gaming / Metaverse
          const gaming = new Set(['mana','sand','axs','gala','enj','ilv','tlm','cqt','pyth','beam','ron','strk']);
            if (gaming.has(lower)) add('Gaming', sym);
          // Oracle
          const oracle = new Set(['link','band','dia','api3','trb']);
            if (oracle.has(lower)) add('Oracle', sym);
          // Privacy
          const privacy = new Set(['xmr','zec','scrt','rose']);
            if (privacy.has(lower)) add('Privacy', sym);
          // NFT / Collectibles
          const nft = new Set(['ape','blur','imx']);
            if (nft.has(lower)) add('NFT', sym);
          // Exchange
          const exch = new Set(['bnb','okb','ht','leo','cro','gt']);
            if (exch.has(lower)) add('Exchange', sym);
          // RWA (tokenized real world assets) simple placeholder
          const rwa = new Set(['ond','token','stbt','polyx']);
            if (rwa.has(lower)) add('RWA', sym);
          // Alt (generic catch-all non-stable major excluding stablecoins & BTC/ETH)
          if (!stableSet.has(lower) && !['btc','eth'].includes(lower)) add('Alt', sym);
        });
      }
    } catch (e) {}
    // Pinned category ordering
    const pinned = ['Stablecoin','Meme','AI','Layer1','Layer2','DeFi','Gaming','Oracle','Privacy','NFT','Exchange','RWA','Alt'];
    const ordered = [...new Set([...pinned.filter(p=>map[p]), ...catOrder.filter(c=>!pinned.includes(c)), ...Object.keys(map).filter(k=>!catOrder.includes(k) && !pinned.includes(k))])];
    return [map, ordered] as const;
  }, [allCoins, availableSymbols]);

  const [activeCategory, setActiveCategory] = useState<string | null>(null);

  const categoryFilteredSymbols = useMemo(() => {
    if (!activeCategory || !symbolCategory[activeCategory]) return filteredSymbols;
    const allowed = symbolCategory[activeCategory];
    return filteredSymbols.filter(s => allowed.has(s));
  }, [activeCategory, filteredSymbols, symbolCategory]);

  // Resolve CoinGecko coin id for a base symbol (without USDT) using allCoins list.
  const resolveCoinGeckoId = (base: string): string | null => {
    try {
      const lower = base.toLowerCase();
      if (Array.isArray(allCoins)) {
        const found = allCoins.find((c: any) => (c.symbol || '').toLowerCase() === lower);
        return found ? found.id : null;
      }
    } catch (e) { /* ignore */ }
    return null;
  };

  const selectSymbol = (s: string) => {
    setSelectedSymbol(s);
    setShowSymbolModal(false);
    setSymbolSearch('');
  };

  useEffect(() => {
    if (showSymbolModal && searchInputRef.current) {
      // small timeout to ensure modal is visible before focusing
      setTimeout(() => searchInputRef.current && searchInputRef.current.focus(), 60);
    }
  }, [showSymbolModal]);

  const buildSparklinePath = (data: number[], w = 56, h = 24) => {
    if (!data || data.length === 0) return '';
    const min = Math.min(...data);
    const max = Math.max(...data);
    const range = max - min || 1;
    return data.map((v, i) => {
      const x = (i / (data.length - 1)) * w;
      const y = h - ((v - min) / range) * h;
      return `${i===0 ? 'M' : 'L'} ${x.toFixed(2)} ${y.toFixed(2)}`;
    }).join(' ');
  };

  // mini price previews for modal
  const [symbolPrices, setSymbolPrices] = useState<Record<string,string>>({});
  const [pricesLoading, setPricesLoading] = useState(false);
  // Local modal-only stats (legacy); liveStats from hook is preferred for prices/change/volume when present.
  const [symbolStats, setSymbolStats] = useState<Record<string, { price: number; changePercent: number; volume: number }>>({});
  const prevSymbolStatsRef = useRef<Record<string, { price: number; changePercent: number; volume: number }>>({});
  const [highlightedSymbols, setHighlightedSymbols] = useState<string[]>([]);
  const [symbolSparklines, setSymbolSparklines] = useState<Record<string, number[]>>({});

  useEffect(() => {
    let cancelled = false;
    const loadPrices = async () => {
      try {
        setPricesLoading(true);
        // if we already have symbolStats populated (from fetchStats), prefer that
        // We avoid fetching prices for the entire universe (could be hundreds). We prioritise:
        // 1. Favorites
        // 2. First 50 filtered symbols (search results) as a preview
        const previewSymbols = Array.from(new Set([
          ...favorites,
          ...filteredSymbols.slice(0, 50)
        ])).filter(s => availableSymbols.includes(s));

        const haveStats = Object.keys(symbolStats).length > 0 && previewSymbols.every(s => !!symbolStats[s]);
        if (haveStats) {
          const map: Record<string,string> = {};
          for (const s of previewSymbols) {
            if (symbolStats[s]) map[s] = symbolStats[s].price.toLocaleString(undefined, { maximumFractionDigits: 8 });
          }
          setSymbolPrices(map);
          return;
        }

        // fallback: try session cache for prices
        const cached = sessionStorage.getItem('symbolStatsCache');
        if (cached) {
          try {
            const parsed = JSON.parse(cached);
            const age = Date.now() - (parsed.ts || 0);
            if (age < 20_000 && parsed.data) {
              const map: Record<string,string> = {};
              for (const s of previewSymbols) {
                if (parsed.data[s]) map[s] = Number(parsed.data[s].price).toLocaleString(undefined, { maximumFractionDigits: 8 });
              }
              setSymbolPrices(map);
              return;
            }
          } catch (e) {
            // ignore parse errors
          }
        }

        const res = await fetch('https://api.binance.com/api/v3/ticker/price');
        if (!res.ok) throw new Error('price fetch failed');
        const list = await res.json();
        if (cancelled) return;
        const map: Record<string,string> = {};
        for (const item of list) {
          if (previewSymbols.includes(item.symbol)) {
            map[item.symbol] = parseFloat(item.price).toLocaleString(undefined, { maximumFractionDigits: 8 });
          }
        }
        setSymbolPrices(map);

        // Fetch small klines for sparklines (limit 20) in parallel, but respect cancellation
        try {
          const klinesPromises = previewSymbols.map(s => fetch(`https://api.binance.com/api/v3/klines?symbol=${s}&interval=1m&limit=20`).then(r => r.ok ? r.json() : null).catch(() => null));
          const klinesResults = await Promise.all(klinesPromises);
          if (cancelled) return;
          const sparkMap: Record<string, number[]> = {};
          klinesResults.forEach((resJson, idx) => {
            const sym = previewSymbols[idx];
            if (resJson && Array.isArray(resJson)) {
              const closes = resJson.map((row: any) => parseFloat(row[4]));
              sparkMap[sym] = closes;
            }
          });
          if (Object.keys(sparkMap).length) {
            setSymbolSparklines(sparkMap);
            try { sessionStorage.setItem('symbolSparklines', JSON.stringify({ ts: Date.now(), data: sparkMap })); } catch (e) {}
          }
        } catch (e) {
          // ignore sparkline errors
        }
      } catch (e) {
        // ignore
      } finally {
        if (!cancelled) setPricesLoading(false);
      }
    };

    if (showSymbolModal) loadPrices();
    return () => { cancelled = true; };
  }, [showSymbolModal]);
  const lwChartRef = useRef<HTMLDivElement | null>(null);
  const lwInstanceRef = useRef<IChartApi | null>(null);
  const [stats, setStats] = useState<{ price?: string; change?: string; volume?: string }|null>(null);
  const [statsLoading, setStatsLoading] = useState(false);
  const [dynamicGainers, setDynamicGainers] = useState<any[] | null>(null);
  const [dynamicLosers, setDynamicLosers] = useState<any[] | null>(null);
  // Dev-only debug payloads for easier diagnostics (temporary)
  // removed verbose debug panel states; keep lean UI for end users
  // (If needed later, a dev-only panel can be reintroduced behind an env flag)
  const [lastPayload] = useState<string>('');
  const [lastPayloadTs] = useState<number | null>(null);
  // Chart visual style toggle kept only for fallback usage
  const [chartStyle, setChartStyle] = useState<'candles'|'area'>('candles');

  // Resizable chart container state
  const cryptoCardRef = useRef<HTMLDivElement | null>(null);
  const [chartHeight, setChartHeight] = useState<number | null>(null);
  const minChartHeight = 260; // minimum allowed height
  const [maxChartHeight, setMaxChartHeight] = useState<number | null>(null);
  const resizingRef = useRef(false);
  // drag state refs for smoother resize
  const dragStartYRef = useRef<number | null>(null);
  const dragStartHeightRef = useRef<number | null>(null);
  const resizeRafRef = useRef<number | null>(null);
  const lastAppliedHeightRef = useRef<number | null>(null);
  const pendingHeightRef = useRef<number | null>(null);
  const resizeEventTimeoutRef = useRef<number | null>(null);
  const controlsRef = useRef<HTMLDivElement | null>(null);
  const resizerRef = useRef<HTMLDivElement | null>(null);
  const instructionRef = useRef<HTMLDivElement | null>(null);
  const instructionTimeoutRef = useRef<number | null>(null);
  const [showInstruction, setShowInstruction] = useState(true);

  const computeAvailableChartHeight = (): number => {
    const card = cryptoCardRef.current;
    if (!card) return Math.max(minChartHeight, 640);
    const controlsEl = controlsRef.current;
    const resizerEl = resizerRef.current;
    const style = getComputedStyle(card);
    const paddingTop = parseFloat(style.paddingTop || '0');
    const paddingBottom = parseFloat(style.paddingBottom || '0');
    const controlsH = controlsEl ? controlsEl.offsetHeight : 0;
    const resizerH = resizerEl ? resizerEl.offsetHeight : 24;
    const available = card.clientHeight - controlsH - paddingTop - paddingBottom - resizerH - 8;
    return Math.max(minChartHeight, Math.round(available));
  };

  // favorites persistence
  useEffect(() => {
    try {
      const raw = localStorage.getItem('favSymbols');
      if (raw) setFavorites(JSON.parse(raw));
    } catch (e) {
      // ignore
    }
  }, []);

  const toggleFavorite = (sym?: string) => {
    const s = sym || selectedSymbol;
    setFavorites(prev => {
      const exists = prev.includes(s);
      const next = exists ? prev.filter(x => x !== s) : [...prev, s];
      try { localStorage.setItem('favSymbols', JSON.stringify(next)); } catch (e) {}
      return next;
    });
  };

  // modal for "view all" per category
  const [modalOpen, setModalOpen] = useState(false);
  const [modalCategory, setModalCategory] = useState<string | null>(null);
  const [modalData, setModalData] = useState<any[]>([]);
  const [modalSearch, setModalSearch] = useState('');
  const [modalPage, setModalPage] = useState(0);
  const [modalSort, setModalSort] = useState<string | null>(null); // field: 'change' | 'marketcap'
  const [modalSortDir, setModalSortDir] = useState<'asc'|'desc'>('desc');
  const [modalLoading, setModalLoading] = useState(false);
  // Custom confirmation dialog state (for clicking coin inside modal)
  const [confirmState, setConfirmState] = useState<{ symbol: string | null; name?: string | null } | null>(null);
  // Keyboard shortcuts for confirmation dialog (placed after state declaration)
  useEffect(() => {
    if (!confirmState?.symbol) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setConfirmState(null); }
      if (e.key === 'Enter') {
        const sym = confirmState.symbol!;
        setSelectedSymbol(sym);
        setConfirmState(null);
        setModalOpen(false);
        setTimeout(() => { try { document.getElementById('tradingview_chart')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch(e){} }, 75);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [confirmState]);
  const MODAL_PAGE_SIZE = 20;
  const openModal = (category: string, data: any[]) => {
    setModalCategory(category);
    setModalSearch('');
    setModalPage(0);
    // attempt to enrich data using allCoins/coinsBySymbol or refetch recently added when needed
    (async () => {
      setModalLoading(true);
      try {
        let items = Array.isArray(data) ? data.slice() : [];
        // If category is recently added, prefer to refresh from hook/cache so we get latest full entries
        if ((category || '').toLowerCase().includes('recent')) {
          try {
            if (typeof refetchRecentlyAdded === 'function') await refetchRecentlyAdded();
            const cached = sessionStorage.getItem('recently_added_cache');
            if (cached) {
              const parsed = JSON.parse(cached);
              if (parsed && Array.isArray(parsed.data)) items = parsed.data.slice();
            }
          } catch (e) {}
        }

        // If we have CoinGecko 'allCoins' or coinsBySymbol mapping, try to enrich each item by symbol
        if (allCoins && allCoins.length) {
          const map = coinsBySymbol || {};
          items = items.map(it => {
            try {
              const sym = ((it && (it.symbol || it.s || it.symbol)) || '').toString().toUpperCase();
              const key = sym && !sym.endsWith('USDT') ? (sym + 'USDT') : sym;
              const seed = map[key] || it;
              // merge but keep original fields when present
              return { ...seed, ...it };
            } catch (e) { return it; }
          });
        }

        setModalData(items);
      } finally { setModalLoading(false); setModalOpen(true); }
    })();
  };
  const closeModal = () => {
    setModalOpen(false);
    setModalCategory(null);
    setModalData([]);
  };

  const [refreshingRecent, setRefreshingRecent] = useState(false);

  // start a drag resize (mouse or touch)
  const startResize = (e: React.MouseEvent | React.TouchEvent) => {
    // unify clientY
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    e.preventDefault();
    setShowInstruction(false);
    if (instructionTimeoutRef.current) window.clearTimeout(instructionTimeoutRef.current);
    // capture starting values
    resizingRef.current = true;
    dragStartYRef.current = clientY;
    // if height not yet set, compute now via container
    const current = chartHeight || computeAvailableChartHeight();
    setChartHeight(current);
    dragStartHeightRef.current = current;
    lastAppliedHeightRef.current = current;
    pendingHeightRef.current = null;
    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', stopResize);
    document.addEventListener('touchmove', onTouchMove, { passive: false });
    document.addEventListener('touchend', stopResize);
  };

  const stopResize = () => {
    if (!resizingRef.current) return;
    resizingRef.current = false;
    document.removeEventListener('mousemove', onMouseMove);
    document.removeEventListener('mouseup', stopResize);
    document.removeEventListener('touchmove', onTouchMove);
    document.removeEventListener('touchend', stopResize);
    dragStartYRef.current = null;
    dragStartHeightRef.current = null;
    if (resizeRafRef.current) cancelAnimationFrame(resizeRafRef.current);
    resizeRafRef.current = null;
    // re-show instruction after short delay
    if (instructionTimeoutRef.current) window.clearTimeout(instructionTimeoutRef.current);
    instructionTimeoutRef.current = window.setTimeout(() => setShowInstruction(true), 900);
  };

  const applyPendingHeight = () => {
    resizeRafRef.current = null;
    if (pendingHeightRef.current == null) return;
    const h = pendingHeightRef.current;
    pendingHeightRef.current = null;
    // skip if unchanged
    if (lastAppliedHeightRef.current === h) return;
    lastAppliedHeightRef.current = h;
    setChartHeight(h);
    // lightweight chart resize
    if (lwInstanceRef.current) {
      try { lwInstanceRef.current.applyOptions({ width: lwInstanceRef.current.options().width, height: h }); } catch {}
    }
    // dispatch resize (debounced) so TradingView widget can reflow if present
    if (resizeEventTimeoutRef.current) window.clearTimeout(resizeEventTimeoutRef.current);
    resizeEventTimeoutRef.current = window.setTimeout(() => {
      try { window.dispatchEvent(new Event('resize')); } catch {}
    }, 90);
  };

  const onMouseMove = (ev: MouseEvent) => {
    if (!resizingRef.current) return;
    const startY = dragStartYRef.current;
    const baseH = dragStartHeightRef.current;
    if (startY == null || baseH == null) return;
    const delta = ev.clientY - startY;
    const cap = maxChartHeight || 10_000;
    const target = Math.max(minChartHeight, Math.min(cap, baseH + delta));
    pendingHeightRef.current = target;
    if (resizeRafRef.current == null) resizeRafRef.current = requestAnimationFrame(applyPendingHeight);
  };

  const onTouchMove = (ev: TouchEvent) => {
    if (!resizingRef.current) return;
    if (ev.cancelable) ev.preventDefault();
    const t = ev.touches[0];
    onMouseMove({ clientX: t.clientX, clientY: t.clientY } as unknown as MouseEvent);
  };

  const adjustHeight = (delta: number) => {
    setChartHeight(prev => {
      const cap = maxChartHeight || 10000;
      const next = (prev || 320) + delta;
      return Math.max(minChartHeight, Math.min(cap, next));
    });
  };

  // initialize default and max heights after mount
  useEffect(() => {
    const el = cryptoCardRef.current;
    if (!el) return;
    const cardH = el.clientHeight;
    setMaxChartHeight(cardH);
  // choose a taller default: at least 640px but no larger than the card height
  const defaultH = Math.min(cardH, Math.max(640, cardH - 16));
  // start slightly smaller to allow a smooth entrance expand
  const startH = Math.max(minChartHeight, defaultH - 24);
  setChartHeight(startH);
  // expand to default after small delay to create smooth entrance
  setTimeout(() => setChartHeight(defaultH), 120);

    const onResize = () => {
      const e = cryptoCardRef.current;
      if (!e) return;
      const h = e.clientHeight;
      setMaxChartHeight(h);
      setChartHeight(prev => prev ? Math.min(prev, h) : Math.max(minChartHeight, h - 64));
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // animate small bump on symbol change so user sees chart refresh
  const symbolBumpRef = useRef(false);
  useEffect(() => {
    if (!symbolBumpRef.current) {
      // skip the first run if it's the initial mount
      symbolBumpRef.current = true;
      return;
    }
    const current = chartHeight || computeAvailableChartHeight();
    const bumped = current + 24;
    setChartHeight(bumped);
    const t = setTimeout(() => setChartHeight(current), 200);
    return () => clearTimeout(t);
  }, [selectedSymbol]);

  // bump when section becomes visible (e.g., landing at #market or scrolling back to it)
  const sectionRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    let last = 0;
    const io = new IntersectionObserver((entries) => {
      const entry = entries[0];
      if (entry && entry.isIntersecting && entry.intersectionRatio > 0.4) {
        const now = Date.now();
        if (now - last < 800) return; // debounce
        last = now;
        const base = chartHeight || computeAvailableChartHeight();
        const target = Math.min((maxChartHeight || base + 80), base + 32);
        setChartHeight(target);
        setTimeout(() => setChartHeight(base), 260);
      }
    }, { threshold: [0, 0.25, 0.4, 0.6, 1] });
    io.observe(el);
    return () => io.disconnect();
  }, [chartHeight, computeAvailableChartHeight, maxChartHeight]);

  // gentle auto-enlarge when user returns to Home (tab focus/visibility/pageshow)
  useEffect(() => {
    let last = 0;
    const bump = () => {
      const now = Date.now();
      if (now - last < 600) return; // debounce
      last = now;
      const base = chartHeight || computeAvailableChartHeight();
      const target = Math.min((maxChartHeight || base + 80), base + 32);
      setChartHeight(target);
      setTimeout(() => setChartHeight(base), 260);
    };
    const onFocus = () => bump();
    const onVisible = () => { if (document.visibilityState === 'visible') bump(); };
    const onPageShow = () => bump();
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('pageshow', onPageShow);
    return () => {
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('pageshow', onPageShow);
    };
  }, [chartHeight, computeAvailableChartHeight, maxChartHeight]);

  // synchronize DOM container heights when chartHeight changes
  useEffect(() => {
    const tvEl = document.getElementById('tradingview_chart');
    if (tvEl && chartHeight) tvEl.style.height = `${chartHeight}px`;
    if (lwChartRef.current && chartHeight) {
      lwChartRef.current.style.height = `${chartHeight}px`;
      if (lwInstanceRef.current) lwInstanceRef.current.applyOptions({ width: lwChartRef.current.clientWidth, height: lwChartRef.current.clientHeight });
    }
    // nudge external widgets (TradingView) to recalc layout
    if (chartHeight) {
      setTimeout(() => window.dispatchEvent(new Event('resize')), 120);
    }
  }, [chartHeight]);

  // Recreate TradingView widget when user changes symbol or timeframe
  useEffect(() => {
    if (tvFailed) return;
    // if TradingView script loaded, recreate widget with chosen symbol/interval
    const TV = (window as any).TradingView;
    if (TV && typeof TV.widget === 'function') {
      const ok = createTVWidget(selectedSymbol, timeframe);
      if (!ok) {
        // switch to fallback if recreation failed
        setTvFailed(true);
      } else {
        setUseFallback(false);
      }
    }
  }, [selectedSymbol, timeframe, tvFailed, resolveExchangeFor]);

  // Re-evaluate exchange once pairs lists finish loading (so symbols chosen before data loaded can switch)
  useEffect(() => {
    if (!tvWidgetRef.current) return;
    if (!selectedSymbol) return;
    // if current exchange is null or mismatches new resolution, recreate
    const { exchange } = resolveExchangeFor(selectedSymbol);
    if (exchange && exchange !== currentExchangeRef.current) {
      createTVWidget(selectedSymbol, timeframe);
    } else if (!exchange && currentExchangeRef.current) {
      // attempt to rebuild anyway
      createTVWidget(selectedSymbol, timeframe);
    }
  }, [binancePairs, kucoinPairs]);

  useEffect(() => {
    if (!tvFailed) return; // only initialize fallback if TradingView failed
    setUseFallback(true);

    let cancelled = false;

    const intervalMap: Record<string, string> = {
      '1m': '1m',
      '5m': '5m',
      '15m': '15m',
      '1h': '1h',
      '4h': '4h',
      '1d': '1d'
    };

  const initFallback = async () => {
      try {
        const el = lwChartRef.current;
        if (!el) return;

  // ensure fallback container uses configured height
  if (chartHeight) el.style.height = `${chartHeight}px`;

        // cleanup previous instance if present
        if (lwInstanceRef.current) {
          lwInstanceRef.current.remove();
          lwInstanceRef.current = null;
        }

        // create chart
        const chart = createChart(el, {
          width: el.clientWidth,
          height: el.clientHeight,
          layout: { background: { color: 'transparent' }, textColor: '#d1d5db' },
          rightPriceScale: { borderVisible: false },
          timeScale: { borderVisible: false },
          crosshair: { mode: CrosshairMode.Normal }
        });
        lwInstanceRef.current = chart;

        const series = chart.addCandlestickSeries({ upColor: '#16a34a', downColor: '#dc2626', borderVisible: false });

        // Simplified fallback OHLC: try Binance then KuCoin then CoinGecko
        const intervalMap2: Record<string,string> = { '1m':'1m','5m':'5m','15m':'15m','1h':'1h','4h':'4h','1d':'1d' };
        const interval2 = intervalMap2[timeframe] || '1m';
        let dataSet: any[] | null = null;
        // Binance
        try {
          const r = await fetch(`https://api.binance.com/api/v3/klines?symbol=${selectedSymbol}&interval=${interval2}&limit=500`);
          if (r.ok) {
            const j = await r.json();
            dataSet = j.map((d: any) => ({ time: Math.floor(d[0]/1000), open:+d[1], high:+d[2], low:+d[3], close:+d[4] }));
          }
        } catch(e){}
        // KuCoin if empty
        if (!dataSet || !dataSet.length) {
          try {
            const base = selectedSymbol.replace(/USDT$/,'');
            const pairDash = `${base}-USDT`;
            const kuMap: Record<string,string> = { '1m':'1min','5m':'5min','15m':'15min','1h':'1hour','4h':'4hour','1d':'1day' };
            const kType = kuMap[timeframe] || '1min';
            const r2 = await fetch(`https://api.kucoin.com/api/v1/market/candles?type=${kType}&symbol=${pairDash}`);
            if (r2.ok) {
              const j2 = await r2.json();
              if (j2 && Array.isArray(j2.data)) {
                dataSet = j2.data.slice().reverse().map((d:any) => ({ time: Math.floor(new Date(d[0]).getTime()/1000), open:+d[1], close:+d[2], high:+d[3], low:+d[4] }));
              }
            }
          } catch(e){}
        }
        // CoinGecko daily fallback
        if (!dataSet || !dataSet.length) {
          try {
            const base = selectedSymbol.replace('USDT','');
            const cgId = resolveCoinGeckoId(base);
            if (cgId) {
              const r3 = await fetch(`https://api.coingecko.com/api/v3/coins/${cgId}/ohlc?vs_currency=usd&days=30`);
              if (r3.ok) {
                const j3 = await r3.json();
                if (Array.isArray(j3)) {
                  dataSet = j3.map((d:any) => ({ time: Math.floor(d[0]/1000), open:d[1], high:d[2], low:d[3], close:d[4] }));
                }
              }
            }
          } catch(e){}
        }
        if (dataSet && dataSet.length) series.setData(dataSet as any);
      } catch (e) {
        console.warn('fallback init failed', e);
      }
    };

    initFallback();

    // apply chartHeight updates to fallback if chartHeight changes
    if (chartHeight && lwChartRef.current && lwInstanceRef.current) {
      const el2 = lwChartRef.current;
      el2.style.height = `${chartHeight}px`;
      lwInstanceRef.current.applyOptions({ width: el2.clientWidth, height: el2.clientHeight });
    }
    return () => { cancelled = true; if (lwInstanceRef.current) lwInstanceRef.current.remove(); };
  }, [tvFailed, timeframe, selectedSymbol, resolveExchangeFor, resolveCoinGeckoId]);

  // Use live ticker hook for real-time data (WebSocket or fallback polling)
  // (hook moved to top)


  // sync live data into local state containers used by UI
  useEffect(() => {
    if (!liveStats) return;
    // detect changes for animation
    const prev = prevSymbolStatsRef.current || {};
    const changed: string[] = [];
    for (const k of Object.keys(liveStats)) {
      const p = prev[k];
      if (p && Math.abs((liveStats[k].price - p.price) / Math.max(1, p.price)) > 0.0005) changed.push(k);
    }
    if (changed.length) {
      setHighlightedSymbols(changed);
      setTimeout(() => setHighlightedSymbols([]), 700);
    }
    prevSymbolStatsRef.current = liveStats;
    setSymbolStats(liveStats);
    // update prices map for modal fallback
    const priceMap: Record<string,string> = {};
    for (const k of Object.keys(livePrices)) priceMap[k] = livePrices[k];
    setSymbolPrices(priceMap);
    // update top movers
  if (liveGainers) setDynamicGainers(liveGainers);
  if (liveLosers) setDynamicLosers(liveLosers);
    // also cache to sessionStorage
    try { sessionStorage.setItem('symbolStatsCache', JSON.stringify({ ts: Date.now(), data: liveStats })); } catch (e) {}
    // capture a small, compact payload for on-screen diagnostics
  // compact payload previously stored for debug panel (panel removed)
  // kept here as a no-op placeholder in case future lightweight telemetry is desired
  try { /* no-op */ } catch (e) { /* ignore */ }
  }, [liveStats, livePrices, liveGainers, liveLosers]);

  // update top stats (price/change/volume) for currently selected symbol
  useEffect(() => {
    const key = (selectedSymbol || '').toUpperCase();
    let price: string | undefined;
    let change: string | undefined;
    let volume: string | undefined;

    // prefer live stats
    if (liveStats && liveStats[key]) {
      const s = liveStats[key];
      price = `$${s.price.toLocaleString(undefined, { maximumFractionDigits: 8 })}`;
      change = `${s.changePercent >= 0 ? '+' : ''}${s.changePercent.toFixed(2)}%`;
      volume = `${Number(s.volume || 0).toLocaleString()}`;
    } else {
      // fallback to CoinGecko metadata
      const meta = coinsBySymbol && coinsBySymbol[key];
      if (meta) {
        price = meta.current_price ? `$${Number(meta.current_price).toLocaleString()}` : undefined;
        change = (meta.price_change_percentage_24h !== undefined) ? `${meta.price_change_percentage_24h >= 0 ? '+' : ''}${Number(meta.price_change_percentage_24h).toFixed(2)}%` : undefined;
        volume = meta.total_volume ? `${Number(meta.total_volume).toLocaleString()}` : undefined;
      }
    }
    setStats({ price: price || '—', change: change || '—', volume: volume || '—' });
  }, [selectedSymbol, liveStats, coinsBySymbol]);
  const topGainers = [
    { symbol: "BTC", name: "Bitcoin", price: "$65,420", change: "+5.2%", isGainer: true },
    { symbol: "ETH", name: "Ethereum", price: "$3,245", change: "+3.8%", isGainer: true },
    { symbol: "ADA", name: "Cardano", price: "$0.48", change: "+12.5%", isGainer: true },
    { symbol: "SOL", name: "Solana", price: "$98.32", change: "+8.1%", isGainer: true }
  ];

  const topLosers = [
    { symbol: "DOGE", name: "Dogecoin", price: "$0.08", change: "-2.3%", isGainer: false },
    { symbol: "XRP", name: "Ripple", price: "$0.52", change: "-1.8%", isGainer: false },
    { symbol: "MATIC", name: "Polygon", price: "$0.89", change: "-4.1%", isGainer: false },
    { symbol: "LINK", name: "Chainlink", price: "$14.65", change: "-3.2%", isGainer: false }
  ];

  // Additional placeholder lists for a richer Market Snapshot layout (design-only)
  const trendingList = [
    { rank: 1, symbol: 'PYTH', name: 'Pyth Network', price: '$0.2194', change: '+87.03%' },
    { rank: 68, symbol: 'LINK', name: 'Chainlink', price: '$23.32', change: '-1.68%' },
    { rank: 132, symbol: 'W', name: 'Wormhole', price: '$0.00081', change: '+19.40%' },
    { rank: 254, symbol: 'SPCE', name: 'SPACED', price: '$0.1734', change: '+1.02%' }
  ];

  const mostVisited = [
    { id: 463, symbol: 'EPIC', name: 'Epic Chain', price: '$2.39', change: '-1.10%' },
    { id: 4243, symbol: 'POUCH', name: 'CoinPouch', price: '$0.00000213', change: '-13.38%' },
    { id: 713, symbol: 'LYX', name: 'LUKSO', price: '$1.10', change: '' }
  ];

  const recentlyAdded = [
    { id: 3913, symbol: 'PEG', name: 'PEPEGOLD', price: '$109.61', added: '14 minutes ago' },
    { id: 2934, symbol: 'SNT', name: 'SomeToken', price: '$0.0012', added: '1 hour ago' },
    { id: 4299, symbol: 'USDC', name: 'usdcoin (wrapped)', price: '$1.00', added: '6 hours ago' }
  ];

  const communitySentiment = [
    { symbol: 'KAS', name: 'Kaspa', metric: '91.5%' },
    { symbol: 'CRO', name: 'Cronos', metric: '87.3%' },
    { symbol: 'HBAR', name: 'Hedera', metric: '87.0%' }
  ];

  // use hook-provided recently added if available, otherwise fall back to a derived list from allCoins
  const displayedRecentlyAdded = ((Array.isArray(recentFromHook) && recentFromHook.length) ? recentFromHook : (allCoins || []).slice().filter((c:any) => c && c.last_updated).sort((a:any,b:any) => {
    return (Date.parse(b.last_updated || '') || 0) - (Date.parse(a.last_updated || '') || 0);
  }).slice(0,6));

  const timeAgo = (iso?: string) => {
    if (!iso) return '';
    const diff = Date.now() - (Date.parse(iso) || 0);
    if (diff < 60_000) return t('time.justNow');
    const mins = Math.floor(diff / 60_000);
    if (mins < 60) return t('time.mAgo', { n: String(mins) });
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return t('time.hAgo', { n: String(hrs) });
    const days = Math.floor(hrs / 24);
    return t('time.dAgo', { n: String(days) });
  };

  const marketTotals = useMemo(() => {
    try {
      const list = (allCoins || []).filter((c:any) => c && (c.market_cap || c.current_price));
      if (!list.length) return null;
      let totalMarketCap = 0;
      let totalVolume = 0;
      let weightedChangeSum = 0;
      for (const it of list) {
        const mc = Number(it.market_cap || 0);
        const vol = Number(it.total_volume || it.volume || 0);
        const change = Number(it.price_change_percentage_24h || 0);
        totalMarketCap += mc;
        totalVolume += vol;
        weightedChangeSum += (change * (mc || 0));
      }
      const changePercent = totalMarketCap ? (weightedChangeSum / totalMarketCap) : 0;
      return { totalMarketCap, totalVolume, changePercent };
    } catch (e) {
      return null;
    }
  }, [allCoins]);

  const changeClass = (isGainer: boolean) => isGainer ? 'text-secondary' : 'text-destructive';

  // Derive extra meta for selected symbol (24h high/low, market cap) from CoinGecko data when available
  const selectedMeta = useMemo(() => {
    try {
      return coinsBySymbol && coinsBySymbol[selectedSymbol] ? coinsBySymbol[selectedSymbol] : null;
    } catch { return null; }
  }, [coinsBySymbol, selectedSymbol]);

  const high24 = selectedMeta?.high_24h ?? null;
  const low24 = selectedMeta?.low_24h ?? null;
  const marketCapSel = selectedMeta?.market_cap ?? null;
  const rankSel = selectedMeta?.market_cap_rank ?? null;
  const currentPriceNumeric = (() => {
    const rawLive = liveStats?.[selectedSymbol]?.price;
    if (typeof rawLive === 'number') return rawLive;
    if (selectedMeta?.current_price) return Number(selectedMeta.current_price);
    return null;
  })();
  const rangePct = (high24 && low24 && currentPriceNumeric && high24 !== low24)
    ? Math.min(100, Math.max(0, ((currentPriceNumeric - low24) / (high24 - low24)) * 100))
    : null;
  const symbolsTracked = Object.keys(symbolStats || {}).length;
  const feedLatencySec = proxyMeta && proxyMeta.receivedAt ? Math.round((Date.now() - proxyMeta.receivedAt)/1000) : null;

  // ================= Community Sentiment (CoinGecko per-coin fetch) =================
  // We'll fetch detailed coin data for a small subset (top 10) and extract sentiment votes.
  // Cache in sessionStorage for 10 minutes to reduce API calls and stay within rate limits.
  type SentimentEntry = { up: number; down: number; ts: number };
  const [sentimentMap, setSentimentMap] = useState<Record<string, SentimentEntry>>({}); // key: coin id
  const [sentimentLoading, setSentimentLoading] = useState(false);
  const SENTIMENT_TTL = 10 * 60 * 1000; // 10 minutes

  // Load cache on mount
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem('sentiment_cache_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') setSentimentMap(parsed);
      }
    } catch (e) { /* ignore */ }
  }, []);

  const persistSentimentCache = (next: Record<string, SentimentEntry>) => {
    try { sessionStorage.setItem('sentiment_cache_v1', JSON.stringify(next)); } catch (e) { /* ignore */ }
  };

  const fetchSentimentFor = async (coinId: string) => {
    try {
      const url = `https://api.coingecko.com/api/v3/coins/${coinId}?localization=false&tickers=false&market_data=false&community_data=true&developer_data=false&sparkline=false`;
      const res = await fetch(url);
      if (!res.ok) return null;
      const body = await res.json();
      if (!body || !body.sentiment_votes_up_percentage) return null;
      const up = Number(body.sentiment_votes_up_percentage) || 0;
      const down = Number(body.sentiment_votes_down_percentage) || 0;
      return { up, down, ts: Date.now() } as SentimentEntry;
    } catch (e) { return null; }
  };

  const refreshSentiments = async (force = false) => {
    if (sentimentLoading) return;
    const list: any[] = (topMarketCapList || []).slice(0, 10); // limit
    if (!list.length) return;
    setSentimentLoading(true);
    const next: Record<string, SentimentEntry> = { ...sentimentMap };
    for (let i = 0; i < list.length; i++) {
      const coin = list[i];
      const id = coin && coin.id;
      if (!id) continue;
      const existing = next[id];
      const freshNeeded = force || !existing || (Date.now() - existing.ts) > SENTIMENT_TTL;
      if (!freshNeeded) continue;
      // sequential with gentle delay to respect rate limit
      const data = await fetchSentimentFor(id);
      if (data) {
        next[id] = data;
        setSentimentMap(current => ({ ...current, [id]: data }));
      }
      await new Promise(r => setTimeout(r, 400));
    }
    persistSentimentCache({ ...sentimentMap, ...next });
    setSentimentLoading(false);
  };

  // Auto-refresh when topMarketCapList first arrives
  useEffect(() => {
    if ((topMarketCapList || []).length) {
      refreshSentiments(false).catch(() => {});
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [topMarketCapList && topMarketCapList.length]);

  const resolveMarketValues = (maybeCoin: any) => {
    // maybeCoin can be a CoinGecko item (has current_price) or a stat object (symbol)
    try {
      let sym = (maybeCoin && (maybeCoin.symbol || maybeCoin.s || maybeCoin.symbol)) || '';
      if (typeof sym === 'string') sym = sym.toUpperCase();
      if (sym && !sym.endsWith('USDT')) sym = sym + 'USDT';
      // prefer liveStats
      if (liveStats && liveStats[sym]) {
        const s = liveStats[sym];
        return { price: `$${s.price.toLocaleString()}`, change: `${s.changePercent>=0?'+':''}${s.changePercent.toFixed(2)}%`, volume: Number(s.volume || 0).toLocaleString() };
      }
      // CoinPaprika-style payloads include quote.USD with price/volume/change
      if (maybeCoin && maybeCoin.quote && maybeCoin.quote.USD) {
        const q = maybeCoin.quote.USD;
        const priceNum = Number(q.price || q.price_usd || 0);
        const changeNum = Number(q.percent_change_24h || q.percent_change || 0);
        const vol = Number(q.volume_24h || q.volume || q.volume_24h || 0);
        return { price: priceNum ? `$${priceNum.toLocaleString()}` : '—', change: (changeNum !== undefined ? `${changeNum>=0?'+':''}${Number(changeNum).toFixed(2)}%` : '—'), volume: vol ? vol.toLocaleString() : '—' };
      }
      // coinGecko style
      if (maybeCoin && maybeCoin.current_price !== undefined) {
        return { price: `$${Number(maybeCoin.current_price).toLocaleString()}`, change: `${(maybeCoin.price_change_percentage_24h >=0?'+':'')}${Number(maybeCoin.price_change_percentage_24h || 0).toFixed(2)}%`, volume: Number(maybeCoin.total_volume || 0).toLocaleString(), marketCap: Number(maybeCoin.market_cap || 0) };
      }
      // fallback fields
      const priceVal = maybeCoin && (maybeCoin.price || maybeCoin.lastPrice || maybeCoin.p || maybeCoin.current_price);
      const changeVal = maybeCoin && (maybeCoin.priceChangePercent || maybeCoin.changePercent || maybeCoin.P || maybeCoin.price_change_percentage_24h);
      const volVal = maybeCoin && (maybeCoin.quoteVolume || maybeCoin.v || maybeCoin.total_volume || maybeCoin.volumeUsd24Hr);
  return { price: priceVal ? (typeof priceVal === 'number' ? `$${priceVal.toLocaleString()}` : `$${priceVal}`) : '—', change: (changeVal !== undefined ? `${changeVal>=0?'+':''}${Number(changeVal).toFixed(2)}%` : '—'), volume: volVal ? Number(volVal).toLocaleString() : '—', marketCap: maybeCoin && (maybeCoin.market_cap || (maybeCoin.quote && maybeCoin.quote.USD && maybeCoin.quote.USD.market_cap)) || 0 };
    } catch (e) {
      return { price: '—', change: '—', volume: '—' };
    }
  };

  // copySymbol removed (functionality deemed unclear)

  const openOnBinance = () => {
    const base = selectedSymbol.replace('USDT','');
    window.open(`https://www.binance.com/en/trade/${base}_USDT`, '_blank', 'noopener');
  };

  // Allow clicking any leaderboard coin row to jump chart to that symbol
  const handleLeaderboardClick = (coin: any) => {
    try {
      if (!coin) return;
      let sym = (coin.symbol || coin.s || '').toString().toUpperCase().trim();
      if (!sym) return;
      // normalize common wrapped prefixes / pairs (remove trailing pair if already present)
      // If symbol already ends with USDT leave it, else append USDT for consistency with live stats keys
      if (!sym.endsWith('USDT')) sym = sym + 'USDT';
      setSelectedSymbol(sym);
      // close any open modal (optional UX) so user sees chart immediately
      setModalOpen(false);
      // smooth scroll to chart container
      setTimeout(() => {
        const chartEl = document.getElementById('tradingview_chart');
        if (chartEl) {
          chartEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
          // brief highlight pulse effect
          chartEl.classList.add('ring-2','ring-secondary/60','transition');
          setTimeout(() => chartEl.classList.remove('ring-2','ring-secondary/60'), 800);
        }
      }, 40);
    } catch (e) { /* ignore */ }
  };

  const { t } = useI18n();
  return (
    <section ref={sectionRef} className="py-24 px-6 bg-card/20" aria-labelledby="market-snapshot-heading">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-16">
          <h2 className="text-4xl md:text-5xl font-bold mb-6">
            <span className="text-gradient-secondary">{t('market.heading').split(' ').slice(0,2).join(' ')}</span> {t('market.heading').split(' ').slice(2).join(' ')}
          </h2>
          <p className="text-xl text-muted-foreground">
            {t('market.tagline')}
          </p>
        </div>

  {/* Live TradingView widget (single chart) */}
  <div ref={cryptoCardRef} className="crypto-card mb-8 lg:mb-12 h-[460px] lg:h-[560px] relative overflow-visible rounded-2xl px-4 pt-4 pb-20">
          <div className="gradient-crypto opacity-6 rounded-2xl pointer-events-none absolute inset-0" />

          {/* Top controls: placed above chart to avoid overlapping the chart canvas and native widgets */}
          <div ref={controlsRef} className="w-full z-40 relative mb-4">
            <div className="flex flex-col gap-3">
              <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-r from-violet-600/45 via-indigo-500/30 to-emerald-600/45 backdrop-blur-sm shadow-md">
                {/* soft dark veil to ensure text readability on bright gradient areas */}
                <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(10,16,28,0.55),rgba(10,16,28,0.35),rgba(10,16,28,0.55))] pointer-events-none" />
                <div className="absolute inset-0 opacity-25 bg-[radial-gradient(circle_at_15%_25%,rgba(255,255,255,0.35),transparent_65%)] mix-blend-overlay pointer-events-none" />
                <div className="relative flex flex-col lg:flex-row items-stretch divide-y lg:divide-y-0 lg:divide-x divide-white/10">
                  {/* Symbol selector segment */}
                  <div className="flex items-center gap-4 px-6 py-4 min-w-[260px]">
                    <div className="text-sm font-medium text-white/70 drop-shadow">{t('market.symbol')}</div>
                    <div className="flex items-center bg-black/35 border border-white/10 rounded-xl px-4 py-2 gap-3 shadow-inner/30">
                      <button onClick={() => setShowSymbolModal(true)} aria-label={t('market.changeSymbol')} className="text-sm font-semibold tracking-wide flex flex-col leading-tight">
                        <span className="drop-shadow-sm">{formatSymbolLabel(selectedSymbol)}</span>
                        <span className="text-[11px] text-white/55 font-normal">{t('market.change')}</span>
                      </button>
                      <button onClick={() => toggleFavorite()} title={t('market.toggleFavorite')} className="p-1.5 rounded-md hover:bg-white/10 transition">
                        <Star className={`w-4 h-4 ${favorites.includes(selectedSymbol) ? 'text-yellow-300 fill-yellow-300/30' : 'text-white/50'}`} />
                      </button>
                      <button onClick={openOnBinance} title={t('market.openOnBinance')} className="p-1.5 rounded-md hover:bg-white/10 transition">
                        <ExternalLink className="w-4 h-4 text-white/60" />
                      </button>
                    </div>
                  </div>
                  {/* 24h Change */}
          <div className="flex items-center px-6 py-4 gap-4 min-w-[140px]">
                    <div className="flex flex-col">
            <span className="text-[11px] font-medium uppercase tracking-wide text-white/70 drop-shadow-sm">{t('market.change24h')}</span>
            <span className={`mt-1 text-sm font-semibold tabular-nums drop-shadow ${stats?.change && stats.change.startsWith('+') ? 'text-secondary' : 'text-destructive'}`}>{stats?.change || '—'}</span>
                    </div>
                  </div>
                  {/* 24h Volume */}
          <div className="flex items-center px-6 py-4 gap-4 min-w-[160px]">
                    <div className="flex flex-col">
            <span className="text-[11px] font-medium uppercase tracking-wide text-white/70 drop-shadow-sm">{t('market.volume24h')}</span>
            <span className="mt-1 text-sm font-semibold tabular-nums truncate drop-shadow" title={stats?.volume}>{stats?.volume || '—'}</span>
                    </div>
                  </div>
                  {/* 24h Range */}
                  <div className="flex items-center px-6 py-4 gap-6 flex-1 min-w-[260px]">
                    <div className="w-full flex flex-col">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-[11px] font-medium uppercase tracking-wide text-white/70 drop-shadow-sm">{t('market.range24h')}</span>
                        <span className="text-[11px] text-white/70 tabular-nums drop-shadow-sm">{low24?`$${Number(low24).toLocaleString()}`:'—'}<span className="mx-1 text-white/40">→</span>{high24?`$${Number(high24).toLocaleString()}`:'—'}</span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-white/15 overflow-hidden">
                        {rangePct !== null ? (
                          <div className="h-full bg-gradient-to-r from-teal-400/90 to-emerald-400/80 relative transition-all" style={{ width: `${rangePct}%` }}>
                            <div className="absolute right-0 top-0 bottom-0 w-[2px] bg-white/90 shadow-[0_0_6px_rgba(255,255,255,0.85)]" />
                          </div>
                        ) : <div className="h-full bg-white/5" />}
                      </div>
                    </div>
                  </div>
                  {/* Market Cap */}
          <div className="flex items-center px-6 py-4 gap-4 min-w-[180px]">
                    <div className="flex flex-col">
            <span className="text-[11px] font-medium uppercase tracking-wide text-white/70 drop-shadow-sm">{t('market.marketCap')}</span>
            <span className="mt-1 text-sm font-semibold tabular-nums truncate max-w-[160px] drop-shadow" title={marketCapSel ? `$${Number(marketCapSel).toLocaleString()}` : undefined}>{marketCapSel ? `$${Number(marketCapSel).toLocaleString()}` : '—'}</span>
                    </div>
                  </div>
                  {/* Rank */}
          <div className="flex items-center px-6 py-4 gap-4 min-w-[100px]">
                    <div className="flex flex-col">
            <span className="text-[11px] font-medium uppercase tracking-wide text-white/70 drop-shadow-sm">{t('market.rank')}</span>
            <span className="mt-1 text-sm font-semibold tabular-nums drop-shadow">{rankSel ? `#${rankSel}` : '—'}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Main chart container (fills card). Keep chart container as a sibling below controls and give it adjustable height so user can resize within min/max. */}
          <div
            id="tradingview_chart"
            className={`relative z-30 rounded-xl overflow-hidden ${tvFailed ? 'hidden' : ''}`}
            style={{ background: 'transparent', padding: 0, minHeight: minChartHeight, height: chartHeight ? `${chartHeight}px` : undefined, display: 'block', transition: 'height 220ms ease' }}
          />

          {/* Lightweight-charts fallback visible when TradingView failed */}
          {useFallback && (
            <div
              ref={lwChartRef}
              role="img"
              aria-label={`Fallback chart for ${selectedSymbol} ${timeframe}`}
              className="relative z-20 rounded-xl overflow-hidden"
              style={{ padding: '0.75rem', minHeight: minChartHeight, height: chartHeight ? `${chartHeight}px` : 'auto', display: 'block', transition: 'height 220ms ease' }}
            />
          )}

          {/* Resizer handle (bottom) */}
      <div ref={resizerRef} className="absolute inset-x-0 bottom-0 z-40 flex items-center justify-center pointer-events-auto select-none">
            <div
              onMouseDown={(e) => startResize(e)}
              onTouchStart={(e) => startResize(e)}
        className="w-full max-w-md cursor-row-resize p-4 pt-5 flex items-center justify-center touch-none"
            >
        <div className="w-28 h-1.5 rounded-full bg-border/40 hover:bg-border/60 transition-colors" />
            </div>
          </div>

          {/* Instruction text: placed near the resizer line inside the gradient area, made more subtle */}
          <div className="absolute left-0 right-0 bottom-5 sm:bottom-6 z-30 flex items-center justify-center pointer-events-none transition-all">
            <div
              ref={instructionRef}
              aria-hidden={!showInstruction}
              className={`inline-flex items-center gap-2 bg-black/30 backdrop-blur-sm text-xs text-white/60 px-2 py-1 rounded-full border border-white/5 transform transition-all duration-200 ease-out ${showInstruction ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-1'}`}
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="w-3 h-3 opacity-60" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                <path strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" d="M12 5v14M5 12h14" />
              </svg>
              <span className="leading-none">{t('market.dragHint')}</span>
            </div>
          </div>

          {/* (Removed bottom-left metrics overlay; metrics moved to top controls) */}

          {/* quick resize buttons removed — drag handle is available below */}

          {tvFailed && (
            <div className="absolute inset-4 z-40 rounded-lg flex items-center justify-center bg-card/60">
              <div className="text-center">
                <div className="text-lg font-semibold mb-2">{t('market.chartUnavailable')}</div>
                <div className="text-sm text-muted-foreground">{t('market.chartUnavailableDesc')}</div>
              </div>
            </div>
          )}
        </div>

  {/* Debug panel removed for production-focused UI */}
        {/* spacer to separate chart from lists */}
        <div className="h-8" />

        {/* Market totals strip below chart (aggregated across all coins) */}
        <div className="max-w-7xl mx-auto mt-4 mb-10 px-4">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="grid grid-cols-2 gap-4 sm:flex sm:items-center sm:gap-10 w-full max-w-3xl">
              <div className="space-y-1">
                <div className="text-[11px] sm:text-xs font-medium tracking-wide text-muted-foreground">{t('market.totalMarketCap')}</div>
                <div className="font-semibold text-base sm:text-lg tabular-nums leading-none">{(marketTotals && marketTotals.totalMarketCap) ? `$${Number(marketTotals.totalMarketCap).toLocaleString()}` : '—'}</div>
              </div>
              <div className="space-y-1">
                <div className="text-[11px] sm:text-xs font-medium tracking-wide text-muted-foreground">{t('market.totalMarketCapChange')}</div>
                <div className={`font-semibold text-sm sm:text-base leading-none tabular-nums ${marketTotals && marketTotals.changePercent >= 0 ? 'text-secondary' : 'text-destructive'}`}>{(marketTotals && marketTotals.changePercent !== undefined) ? `${marketTotals.changePercent>=0?'+':''}${marketTotals.changePercent.toFixed(2)}%` : '—'}</div>
              </div>
              <div className="space-y-1 col-span-2 sm:col-span-1">
                <div className="text-[11px] sm:text-xs font-medium tracking-wide text-muted-foreground">{t('market.totalVolume')}</div>
                <div className="font-semibold text-base sm:text-lg tabular-nums leading-none">{(marketTotals && marketTotals.totalVolume) ? `$${Number(marketTotals.totalVolume).toLocaleString()}` : '—'}</div>
              </div>
            </div>
            <div className="text-[11px] sm:text-sm text-muted-foreground leading-relaxed sm:max-w-xs">{t('market.topNote')}</div>
          </div>
        </div>

          {/* Symbol selector modal */}
          {showSymbolModal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center">
              <div className="absolute inset-0 bg-black/40" onClick={() => setShowSymbolModal(false)} />
              <div className="relative z-60 w-full max-w-2xl mx-4">
                <div className="bg-card/90 backdrop-blur rounded-xl shadow-xl border border-border/30 overflow-hidden">
                  <div className="flex items-center gap-3 p-4 border-b border-border/20">
                    <div className="flex items-center gap-2 w-full">
                      <Search className="w-5 h-5 text-muted-foreground" />
                      <input ref={searchInputRef} value={symbolSearch} onChange={(e) => setSymbolSearch(e.target.value)} placeholder={t('market.searchSymbolPlaceholder')} className="w-full bg-transparent outline-none text-sm placeholder:text-muted-foreground" />
                    </div>
                    <button onClick={() => setShowSymbolModal(false)} className="text-sm text-muted-foreground">{t('generic.close')}</button>
                  </div>
                  <div className="px-4 pt-3 flex flex-nowrap whitespace-nowrap gap-2 border-b border-border/10 overflow-x-auto overflow-y-hidden [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
                    <button onClick={()=> setActiveCategory(null)} className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition border ${!activeCategory ? 'bg-primary/20 border-primary/40 text-primary-foreground/90' : 'bg-card/20 border-border/30 hover:bg-card/30 text-muted-foreground'}`}>{t('market.all')}</button>
                    {categoryOptions.slice(0,60).map(cat => (
                      <button key={cat} onClick={()=> setActiveCategory(cat)} className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition border ${activeCategory===cat ? 'bg-primary/20 border-primary/40 text-primary-foreground/90' : 'bg-card/20 border-border/30 hover:bg-card/30 text-muted-foreground'}`}>{t(`market.cat.${cat}`) || (cat.length>22?cat.slice(0,22)+'…':cat)}{symbolCategory[cat]?<span className="ml-1 opacity-60">{symbolCategory[cat].size}</span>:null}</button>
                    ))}
                  </div>
                  <div className="p-4 grid grid-cols-2 md:grid-cols-4 gap-3 max-h-80 overflow-auto">
                    {categoryFilteredSymbols.map(s => (
                      <button key={s} onClick={() => selectSymbol(s)} className={`text-left p-3 rounded-lg border ${s === selectedSymbol ? 'border-secondary bg-secondary/10' : 'border-border/10 bg-card/10'} hover:scale-[1.01] transition-transform ${highlightedSymbols.includes(s) ? 'scale-105 ring-2 ring-secondary/30' : ''}`}> 
                        <div className="flex items-center justify-between">
                          <div>
                            <div className="font-semibold">{formatSymbolLabel(s)}</div>
                            <div className="text-xs text-muted-foreground">{s}</div>
                          </div>
                          <div className="flex flex-col items-end gap-1">
                            <div className={`text-sm ${favorites.includes(s) ? 'text-yellow-400' : 'text-muted-foreground'}`}>{favorites.includes(s) ? '★' : '☆'}</div>
                            <div className="text-sm font-semibold flex items-center gap-2">
                              {symbolStats[s] ? `$${symbolStats[s].price.toLocaleString(undefined, { maximumFractionDigits: 8 })}` : (pricesLoading ? <span className="text-xs text-muted-foreground">...</span> : (symbolPrices[s] ? `$${symbolPrices[s]}` : '—'))}
                              {symbolSparklines[s] ? (
                                <svg width="56" height="24" viewBox="0 0 56 24" className="inline-block">
                                  <path d={buildSparklinePath(symbolSparklines[s], 56, 24)} fill="none" stroke="#9ca3af" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" />
                                </svg>
                              ) : null}
                            </div>
                            <div className={`text-xs ${symbolStats[s] ? (symbolStats[s].changePercent >= 0 ? 'text-secondary' : 'text-destructive') : 'text-muted-foreground'}`}>
                              {symbolStats[s] ? `${symbolStats[s].changePercent >= 0 ? '+' : ''}${symbolStats[s].changePercent.toFixed(2)}%` : ''}
                            </div>
                            <button onClick={(e) => { e.stopPropagation(); toggleFavorite(s); }} className="text-xs text-muted-foreground">{t('market.fav')}</button>
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

        {/* Six-panel Market Snapshot */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Trending */}
          <div className="crypto-card p-6">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-yellow-600/20 to-yellow-400/10 flex items-center justify-center">
                <span className="material-symbols-outlined text-yellow-400 text-2xl">trending_up</span>
              </div>
              <h3 className="text-2xl font-semibold text-foreground">{t('market.trending')}</h3>
              {/* Refresh removed per request */}
            </div>
            <div className="space-y-3">
              {(topMarketCapList || []).slice(0,6).map((c:any) => (
                <div key={c.id} onClick={() => handleLeaderboardClick(c)} className="group flex items-center justify-between p-3 rounded-lg bg-card/15 hover:bg-card/25 transition cursor-pointer relative overflow-hidden">
                  <div className="absolute inset-0 opacity-0 group-hover:opacity-100 bg-gradient-to-r from-white/5 to-transparent pointer-events-none transition-opacity" />
                  <div className="flex items-center gap-3">
                    <img src={c.image} alt={c.name} className="w-10 h-10 rounded-full transition-transform duration-300 group-hover:scale-105" />
                    <div>
                      <div className="font-semibold">{c.symbol.toUpperCase()}</div>
                      <div className="text-xs text-muted-foreground">{c.name}</div>
                    </div>
                  </div>
                  <div className="text-right">
                    {(() => { const vals = resolveMarketValues(c); return (<><div className="font-semibold">{vals.price}</div><div className={`text-sm ${vals.change && vals.change.startsWith('+') ? 'text-secondary' : 'text-destructive'}`}>{vals.change}</div><div className="text-xs text-muted-foreground">{t('market.volAbbrev')} {vals.volume}</div></>); })()}
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-4 text-right">
              <button
                onClick={() => openModal(t('market.trending'), topMarketCapList || [])}
                aria-label={`${t('generic.viewAll')} ${t('market.trending')}`}
                className="group relative overflow-hidden text-xs font-medium px-3 py-1.5 rounded-md border border-border/30 bg-card/20 backdrop-blur-sm flex items-center gap-1 hover:border-primary/40 hover:bg-primary/10 focus:outline-none focus:ring-2 focus:ring-primary/40 transition">
                <span className="relative z-10">{t('generic.viewAll')}</span>
                <ChevronRight className="h-3 w-3 text-muted-foreground group-hover:translate-x-0.5 group-hover:text-primary transition" />
                <span className="absolute inset-0 opacity-0 group-hover:opacity-100 bg-gradient-to-r from-primary/10 via-primary/5 to-transparent transition" />
              </button>
            </div>
          </div>

          {/* Biggest Gainers */}
          <div className="crypto-card p-6">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-emerald-600/20 to-emerald-400/10 flex items-center justify-center">
                <span className="material-symbols-outlined text-emerald-400 text-2xl">arrow_upward</span>
              </div>
              <h3 className="text-2xl font-semibold text-emerald-300">{t('market.topGainers')}</h3>
              {/* Refresh removed per request */}
            </div>

            <div className="space-y-3">
              {(topGainersList.length? topGainersList : (dynamicGainers || topGainers)).slice(0,6).map((coin: any, idx:number) => {
                const isCoinGecko = !!coin.current_price || !!coin.image || !!coin.market_cap;
                // derive display symbol and USDT key for price lookup
                const displaySym = (coin.symbol || coin.symbol || '').toString().toUpperCase().replace('USDT','');
                const usdtKey = coin.symbol && coin.symbol.toUpperCase().endsWith('USDT') ? coin.symbol.toUpperCase() : (displaySym ? (displaySym + 'USDT') : null);
                const meta = isCoinGecko ? coin : (coinsBySymbol?.[usdtKey] || coinsBySymbol?.[displaySym + 'USDT']);
                const img = (coin.image || meta?.image || meta?.thumb || meta?.small) || null;
                const name = coin.name || coin.id || meta?.name || displaySym;
                const priceVal = symbolStats[usdtKey] ? symbolStats[usdtKey].price : (coin.current_price || coin.price || coin.lastPrice || null);
                const priceStr = priceVal ? `$${(typeof priceVal === 'number' ? priceVal.toLocaleString() : priceVal)}` : '$—';
                const changeVal = coin.price_change_percentage_24h || coin.changePercent || coin.changePercent || coin.priceChangePercent || coin.price_change_percentage_24h || 0;
                return (
                <div key={coin.symbol || coin.id || idx} onClick={() => handleLeaderboardClick(coin)} className="group flex items-center justify-between p-4 rounded-lg bg-card/15 hover:bg-card/30 transition-colors duration-200 cursor-pointer relative overflow-hidden">
                  <div className="absolute inset-0 opacity-0 group-hover:opacity-100 bg-gradient-to-r from-emerald-400/5 to-transparent pointer-events-none transition-opacity" />
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-full overflow-hidden bg-emerald-600/10 flex items-center justify-center transition-transform duration-300 group-hover:scale-105">
                      {img ? <img src={img} alt={name} loading="lazy" className="w-12 h-12 object-cover" /> : <div className="w-full h-full flex items-center justify-center text-emerald-200 font-bold text-sm">{(displaySym || '?').charAt(0)}</div>}
                    </div>
                    <div>
                      <div className="font-semibold text-lg text-foreground">{displaySym}</div>
                      <div className="text-sm text-muted-foreground">{name}</div>
                    </div>
                  </div>

                    <div className="text-right">
                    {(() => { const vals = resolveMarketValues(coin); return (<><div className="font-semibold">{vals.price}</div><div className={`font-medium ${vals.change && vals.change.startsWith('+') ? 'text-secondary' : 'text-destructive'}`}>{vals.change}</div></>); })()}
                  </div>
                </div>
                );
              })}
            </div>
            <div className="mt-4 text-right">
              <button
                onClick={() => openModal(t('market.topGainers'), topGainersList.length? topGainersList : (dynamicGainers || topGainers))}
                aria-label={`${t('generic.viewAll')} ${t('market.topGainers')}`}
                className="group relative overflow-hidden text-xs font-medium px-3 py-1.5 rounded-md border border-border/30 bg-card/20 flex items-center gap-1 hover:border-primary/40 hover:bg-primary/10 focus:outline-none focus:ring-2 focus:ring-primary/40 transition">
                <span className="relative z-10">{t('generic.viewAll')}</span>
                <ChevronRight className="h-3 w-3 text-muted-foreground group-hover:translate-x-0.5 group-hover:text-primary transition" />
                <span className="absolute inset-0 opacity-0 group-hover:opacity-100 bg-gradient-to-r from-primary/10 via-primary/5 to-transparent transition" />
              </button>
            </div>
          </div>

      {/* Biggest Losers */}
      <div className="crypto-card p-6 relative ring-1 ring-violet-700/10">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-red-700/20 to-red-500/10 flex items-center justify-center">
                <span className="material-symbols-outlined text-destructive text-2xl">arrow_downward</span>
              </div>
              <h3 className="text-2xl font-semibold text-destructive">{t('market.topLosers')}</h3>
              {/* Refresh removed per request */}
            </div>

            <div className="space-y-3">
              {(topLosersList.length? topLosersList : (dynamicLosers || topLosers)).slice(0,6).map((coin: any, idx:number) => {
                const isCoinGecko = !!coin.current_price || !!coin.image || !!coin.market_cap;
                const displaySym = (coin.symbol || coin.symbol || '').toString().toUpperCase().replace('USDT','');
                const usdtKey = coin.symbol && coin.symbol.toUpperCase().endsWith('USDT') ? coin.symbol.toUpperCase() : (displaySym ? (displaySym + 'USDT') : null);
                const meta = isCoinGecko ? coin : (coinsBySymbol?.[usdtKey] || coinsBySymbol?.[displaySym + 'USDT']);
                const img = (coin.image || meta?.image || meta?.thumb || meta?.small) || null;
                const name = coin.name || coin.id || meta?.name || displaySym;
                const priceVal = symbolStats[usdtKey] ? symbolStats[usdtKey].price : (coin.current_price || coin.price || coin.lastPrice || null);
                const priceStr = priceVal ? `$${(typeof priceVal === 'number' ? priceVal.toLocaleString() : priceVal)}` : '$—';
                const changeVal = coin.price_change_percentage_24h || coin.changePercent || coin.changePercent || coin.priceChangePercent || coin.price_change_percentage_24h || 0;
                return (
                <div key={coin.symbol || coin.id || idx} onClick={() => handleLeaderboardClick(coin)} className="group flex items-center justify-between p-4 rounded-lg bg-card/15 hover:bg-card/30 transition-colors duration-200 cursor-pointer relative overflow-hidden">
                  <div className="absolute inset-0 opacity-0 group-hover:opacity-100 bg-gradient-to-r from-red-500/5 to-transparent pointer-events-none transition-opacity" />
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-full overflow-hidden bg-red-600/10 flex items-center justify-center transition-transform duration-300 group-hover:scale-105">
                      {img ? <img src={img} alt={name} loading="lazy" className="w-12 h-12 object-cover" /> : <div className="w-full h-full flex items-center justify-center text-white font-bold text-sm">{(displaySym || '?').charAt(0)}</div>}
                    </div>
                    <div>
                      <div className="font-semibold text-lg text-foreground">{displaySym}</div>
                      <div className="text-sm text-muted-foreground">{name}</div>
                    </div>
                  </div>

                  <div className="text-right">
                    {(() => { const vals = resolveMarketValues(coin); return (<><div className="font-semibold">{vals.price}</div><div className={`font-medium ${vals.change && vals.change.startsWith('+') ? 'text-secondary' : 'text-destructive'}`}>{vals.change}</div></>); })()}
                  </div>
                </div>
                );
              })}
            </div>
            <div className="mt-4 text-right">
              <button
                onClick={() => openModal(t('market.topLosers'), topLosersList.length? topLosersList : (dynamicLosers || topLosers))}
                aria-label={`${t('generic.viewAll')} ${t('market.topLosers')}`}
                className="group relative overflow-hidden text-xs font-medium px-3 py-1.5 rounded-md border border-border/30 bg-card/20 flex items-center gap-1 hover:border-primary/40 hover:bg-primary/10 focus:outline-none focus:ring-2 focus:ring-primary/40 transition">
                <span className="relative z-10">{t('generic.viewAll')}</span>
                <ChevronRight className="h-3 w-3 text-muted-foreground group-hover:translate-x-0.5 group-hover:text-primary transition" />
                <span className="absolute inset-0 opacity-0 group-hover:opacity-100 bg-gradient-to-r from-primary/10 via-primary/5 to-transparent transition" />
              </button>
            </div>
          </div>
        </div>

        {/* Second row: Most Visited, Recently Added, Community Sentiment */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mt-6">
          <div className="crypto-card p-6">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-sky-600/20 to-sky-400/10 flex items-center justify-center">
                <span className="material-symbols-outlined text-sky-400 text-2xl">visibility</span>
              </div>
              <h3 className="text-2xl font-semibold">{t('market.mostVisited')}</h3>
              {/* Refresh removed per request */}
            </div>
            <div className="space-y-3">
              {(popularList || topMarketCapList || []).slice(0,6).map((c:any) => (
                <div key={c.id} onClick={() => handleLeaderboardClick(c)} className="group flex items-center justify-between p-3 rounded-lg bg-card/15 hover:bg-card/25 cursor-pointer transition relative overflow-hidden">
                  <div className="absolute inset-0 opacity-0 group-hover:opacity-100 bg-gradient-to-r from-sky-400/5 to-transparent pointer-events-none transition-opacity" />
                  <div className="flex items-center gap-3">
                    <img src={c.image} alt={c.name} className="w-10 h-10 rounded-full transition-transform duration-300 group-hover:scale-105" />
                    <div>
                      <div className="font-semibold">{c.symbol.toUpperCase()}</div>
                      <div className="text-xs text-muted-foreground">{c.name}</div>
                    </div>
                  </div>
                  <div className="text-right">
                    {(() => { const vals = resolveMarketValues(c); return (<><div className="font-semibold">{vals.price}</div><div className={`text-sm ${vals.change && vals.change.startsWith('+') ? 'text-secondary' : 'text-destructive'}`}>{vals.change}</div><div className="text-xs text-muted-foreground">{t('market.volAbbrev')} {vals.volume}</div></>); })()}
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-4 text-right">
              <button
                onClick={() => openModal(t('market.mostVisited'), (popularList || topMarketCapList || []))}
                aria-label={`${t('generic.viewAll')} ${t('market.mostVisited')}`}
                className="group relative overflow-hidden text-xs font-medium px-3 py-1.5 rounded-md border border-border/30 bg-card/20 flex items-center gap-1 hover:border-primary/40 hover:bg-primary/10 focus:outline-none focus:ring-2 focus:ring-primary/40 transition">
                <span className="relative z-10">{t('generic.viewAll')}</span>
                <ChevronRight className="h-3 w-3 text-muted-foreground group-hover:translate-x-0.5 group-hover:text-primary transition" />
                <span className="absolute inset-0 opacity-0 group-hover:opacity-100 bg-gradient-to-r from-primary/10 via-primary/5 to-transparent transition" />
              </button>
            </div>
          </div>

          <div className="crypto-card p-6">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-violet-600/20 to-violet-400/10 flex items-center justify-center">
                <span className="material-symbols-outlined text-violet-400 text-2xl">new_releases</span>
              </div>
              <h3 className="text-2xl font-semibold">{t('market.recentlyAdded')}</h3>
              {/* Source badge removed per request */}
              {/* Refresh removed per request */}
            </div>
            <div className="space-y-3">
              {displayedRecentlyAdded.slice(0,6).map((c:any) => (
                <div key={c.id || c.symbol || c.slug} onClick={() => handleLeaderboardClick(c)} className="group flex items-center justify-between p-3 rounded-lg bg-card/15 hover:bg-card/25 cursor-pointer transition relative overflow-hidden">
                  <div className="absolute inset-0 opacity-0 group-hover:opacity-100 bg-gradient-to-r from-violet-400/5 to-transparent pointer-events-none transition-opacity" />
                  <div className="flex items-center gap-3">
                    <img src={c.image || (coinsBySymbol && coinsBySymbol[((c.symbol||'').toUpperCase() + 'USDT')] && coinsBySymbol[((c.symbol||'').toUpperCase() + 'USDT')].image) || '/placeholder.svg'} alt={c.name} loading="lazy" className="w-10 h-10 rounded-full transition-transform duration-300 group-hover:scale-105" />
                    <div>
                      <div className="font-semibold">{(c.symbol || '').toUpperCase()}</div>
                      <div className="text-xs text-muted-foreground">{c.name} • <span className="text-[11px]">{t('market.added', { time: timeAgo(c.date_added || c.first_data_at || c.last_updated) })}</span></div>
                    </div>
                  </div>
                  <div className="text-right">
                    {(() => { const vals = resolveMarketValues(c); return (<><div className="font-semibold">{vals.price}</div><div className={`text-sm ${vals.change && vals.change.startsWith('+') ? 'text-secondary' : 'text-destructive'}`}>{vals.change}</div><div className="text-xs text-muted-foreground">{t('market.volAbbrev')} {vals.volume}</div></>); })()}
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-4 text-right">
              <button
                onClick={() => openModal(t('market.recentlyAdded'), displayedRecentlyAdded)}
                aria-label={`${t('generic.viewAll')} ${t('market.recentlyAdded')}`}
                className="group relative overflow-hidden text-xs font-medium px-3 py-1.5 rounded-md border border-border/30 bg-card/20 flex items-center gap-1 hover:border-primary/40 hover:bg-primary/10 focus:outline-none focus:ring-2 focus:ring-primary/40 transition">
                <span className="relative z-10">{t('generic.viewAll')}</span>
                <ChevronRight className="h-3 w-3 text-muted-foreground group-hover:translate-x-0.5 group-hover:text-primary transition" />
                <span className="absolute inset-0 opacity-0 group-hover:opacity-100 bg-gradient-to-r from-primary/10 via-primary/5 to-transparent transition" />
              </button>
            </div>
          </div>

          <div className="crypto-card p-6">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-emerald-600/20 to-emerald-400/10 flex items-center justify-center">
                <span className="material-symbols-outlined text-emerald-400 text-2xl">thumb_up</span>
              </div>
              <h3 className="text-2xl font-semibold">{t('market.communitySentiment')}</h3>
              <div className="ml-auto flex items-center gap-2">
                <button onClick={() => refreshSentiments(true)} disabled={sentimentLoading} className="text-xs px-2 py-1 rounded-md border border-border/30 bg-card/20 hover:bg-card/30 disabled:opacity-50 flex items-center gap-1">
                  {sentimentLoading ? <RefreshCw className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3" />}
                  {sentimentLoading ? t('market.updating') : t('market.refresh')}
                </button>
              </div>
            </div>
            <div className="space-y-3">
        {(topMarketCapList || []).slice(0,6).map((c:any) => {
                const s = sentimentMap[c.id];
                const up = s ? s.up : null;
                const down = s ? s.down : null;
                const total = (up ?? 0) + (down ?? 0);
                const barUp = total ? (up || 0) / total * 100 : 0;
                const barDown = total ? (down || 0) / total * 100 : 0;
                return (
                  <div key={c.id} onClick={() => handleLeaderboardClick(c)} className="group p-3 rounded-lg bg-card/15 hover:bg-card/25 transition cursor-pointer relative overflow-hidden">
                    <div className="absolute inset-0 opacity-0 group-hover:opacity-100 bg-gradient-to-r from-emerald-400/5 to-transparent pointer-events-none transition-opacity" />
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-3">
                        <img src={c.image} alt={c.name} className="w-10 h-10 rounded-full transition-transform duration-300 group-hover:scale-105" />
                        <div>
                          <div className="font-semibold leading-tight">{c.symbol.toUpperCase()}</div>
                          <div className="text-xs text-muted-foreground leading-tight">{c.name}</div>
                        </div>
                      </div>
                      <div className="text-right min-w-[70px]">
                        {up !== null ? (
                          <>
                            <div className="font-semibold text-sm tabular-nums">{up.toFixed(1)}%</div>
                            <div className="text-[11px] text-muted-foreground">{t('market.bullish')}</div>
                          </>
                        ) : (
                          <div className="text-xs text-muted-foreground flex items-center gap-1"><span className="w-3 h-3 border-2 border-border/40 border-t-transparent rounded-full animate-spin" /> {sentimentLoading ? t('generic.loading') : '—'}</div>
                        )}
                      </div>
                    </div>
                    <div className="h-2 w-full rounded-md bg-white/5 overflow-hidden flex">
                      <div className="h-full bg-secondary/70 transition-all" style={{ width: barUp + '%' }} />
                      <div className="h-full bg-destructive/60 transition-all" style={{ width: barDown + '%' }} />
                    </div>
                    <div className="flex items-center justify-between mt-1 text-[10px] text-muted-foreground tabular-nums">
                      <span>{t('market.bullishPct')} {up!==null? up.toFixed(1)+'%':'—'}</span>
                      <span>{t('market.bearishPct')} {down!==null? down.toFixed(1)+'%':'—'}</span>
                    </div>
                  </div>
                );
              })}
              {!(topMarketCapList||[]).length && (
                <div className="text-xs text-muted-foreground">{t('market.loadingCoins')}</div>
              )}
              {!(Object.keys(sentimentMap||{}).length) && !sentimentLoading && (topMarketCapList||[]).length > 0 && (
                <div className="text-[11px] text-muted-foreground">{t('market.sentimentLoading')}</div>
              )}
            </div>
            <div className="mt-4 flex items-center justify-between text-[10px] text-muted-foreground">
              <span>{t('market.sourceVotes')}</span>
              <button
                onClick={() => { openModal(t('market.sentiment'), (topMarketCapList || [])); refreshSentiments(false); }}
                aria-label={`${t('generic.viewAll')} ${t('market.sentiment')}`}
                className="group relative overflow-hidden text-[11px] font-medium px-3 py-1.5 rounded-md border border-border/30 bg-card/20 flex items-center gap-1 hover:border-primary/40 hover:bg-primary/10 focus:outline-none focus:ring-2 focus:ring-primary/40 transition">
                <span className="relative z-10">{t('generic.viewAll')}</span>
                <ChevronRight className="h-3 w-3 text-muted-foreground group-hover:translate-x-0.5 group-hover:text-primary transition" />
                <span className="absolute inset-0 opacity-0 group-hover:opacity-100 bg-gradient-to-r from-primary/10 via-primary/5 to-transparent transition" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Modal for "Lihat selengkapnya" */}
      {modalOpen && (
        <div className="fixed inset-0 z-[999] flex items-end sm:items-center justify-center">
          <button className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={closeModal} aria-label={t('market.close')} />
          <div className="relative z-[1000] w-full sm:max-w-4xl sm:mx-4 bg-card/95 backdrop-blur-xl rounded-t-2xl sm:rounded-xl shadow-2xl border border-border/30 overflow-hidden">
            <div className="p-3 sm:p-4 border-b border-border/20">
              <div className="flex flex-col gap-2 sm:gap-3 md:flex-row md:items-center">
                <div className="text-lg font-semibold flex items-center gap-2">
                  <span>{t(`market.modalCat.${modalCategory}`) || modalCategory}</span>
                  {modalLoading && <span className="inline-flex items-center text-xs text-muted-foreground gap-1"><span className="w-3 h-3 border-2 border-border border-t-transparent rounded-full animate-spin" /> {t('generic.loading')}</span>}
                </div>
                <div className="flex-1 flex flex-col sm:flex-row gap-2 md:ml-auto">
                  <div className="relative flex-1 min-w-[200px]">
                    <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <input
                      type="search"
                      placeholder={t('market.searchSymbolPlaceholder')}
                      value={modalSearch}
                      onChange={(e) => { setModalSearch(e.target.value); setModalPage(0); }}
                      className="w-full pl-8 pr-3 py-2 text-sm rounded-md border border-border/30 bg-card/20 focus:outline-none focus:ring-2 focus:ring-primary/40 placeholder:text-muted-foreground/60"
                    />
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <button onClick={() => {
                      if (modalSort === 'change') { setModalSortDir(d => d==='asc'?'desc':'asc'); }
                      else { setModalSort('change'); setModalSortDir('desc'); }
                    }} className={`px-3 py-2 rounded-md text-xs border flex items-center gap-1 transition ${modalSort==='change' ? 'bg-primary/10 border-primary/40 text-primary shadow-inner' : 'bg-card/10 border-border/30 hover:bg-card/20'}`}>
                      <span>Change %</span>
                      {modalSort==='change' ? (modalSortDir==='desc' ? <ArrowDown className="h-3 w-3" /> : <ArrowUp className="h-3 w-3" />) : <ArrowUpDown className="h-3 w-3 opacity-60" />}
                    </button>
                    <button onClick={() => {
                      if (modalSort === 'marketcap') { setModalSortDir(d => d==='asc'?'desc':'asc'); }
                      else { setModalSort('marketcap'); setModalSortDir('desc'); }
                    }} className={`px-3 py-2 rounded-md text-xs border flex items-center gap-1 transition ${modalSort==='marketcap' ? 'bg-primary/10 border-primary/40 text-primary shadow-inner' : 'bg-card/10 border-border/30 hover:bg-card/20'}`}>
                      <span>M.Cap</span>
                      {modalSort==='marketcap' ? (modalSortDir==='desc' ? <ArrowDown className="h-3 w-3" /> : <ArrowUp className="h-3 w-3" />) : <ArrowUpDown className="h-3 w-3 opacity-60" />}
                    </button>
                    <button onClick={() => {
                      // export current filtered list
                      try {
                        const q = (modalSearch||'').toLowerCase();
                        const filtered = modalData.filter((it:any) => !q || (((it.name||'')+' '+(it.symbol||'')).toLowerCase().includes(q)) );
                        const rows = filtered.map((it:any) => { const v = resolveMarketValues(it); return { symbol: (it.symbol||'').toUpperCase(), name: it.name, price: v.price, change: v.change, volume: v.volume, marketCap: v.marketCap || it.market_cap || '' }; });
                        const header = 'symbol,name,price,change,volume,marketCap';
                        const csv = [header, ...rows.map(r => `${r.symbol},"${(r.name||'').replace(/"/g,'""')}",${r.price},${r.change},${r.volume},${r.marketCap}`)].join('\n');
                        const blob = new Blob([csv], { type: 'text/csv' });
                        const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = `${(modalCategory||'export').replace(/\s+/g,'_').toLowerCase()}.csv`; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
                      } catch(e){}
                    }} className="px-3 py-2 rounded-md text-xs border flex items-center gap-1 bg-card/10 border-border/30 hover:bg-card/20 transition"><Download className="h-3 w-3" /> {t('market.exportCsv') || 'CSV'}</button>
                    <button onClick={async () => {
                      if ((modalCategory||'').toLowerCase().includes('recent') && typeof refetchRecentlyAdded==='function') {
                        try { setRefreshingRecent(true); await refetchRecentlyAdded(); const cached = sessionStorage.getItem('recently_added_cache'); if (cached) { const parsed = JSON.parse(cached); if (parsed && parsed.data) setModalData(parsed.data.slice()); } } finally { setRefreshingRecent(false); }
                      }
                    }} className="px-3 py-2 rounded-md text-xs border flex items-center gap-1 bg-card/10 border-border/30 hover:bg-card/20 transition">{refreshingRecent ? <><RefreshCw className="h-3 w-3 animate-spin" /> {t('market.updating')}</> : <><RefreshCw className="h-3 w-3" /> {t('market.refresh')}</>}</button>
                    <button onClick={closeModal} className="px-3 py-2 rounded-md text-xs border flex items-center gap-1 bg-destructive/20 border-destructive/40 text-destructive hover:bg-destructive/30 transition"><X className="h-3 w-3" /> {t('market.close')}</button>
                  </div>
                </div>
              </div>
            </div>
            <div className="p-3 sm:p-4">
              {/* list area */}
              <div className="max-h-[70vh] sm:max-h-[60vh] overflow-auto">
                {modalLoading ? (
                  <div className="py-10 flex flex-col items-center gap-4">
                    <div className="w-10 h-10 border-4 border-border/60 rounded-full border-t-primary animate-spin" />
                    <div className="text-xs uppercase tracking-wider text-muted-foreground">Loading data…</div>
                  </div>
                ) : (!modalData || modalData.length === 0) ? (
                  <div className="text-center text-sm text-muted-foreground py-8">{t('market.noItems')}</div>
                ) : (
                  (() => {
                    const q = (modalSearch||'').toLowerCase();
                    let filtered = modalData.filter((it:any) => {
                      return !q || (((it.name||'') + ' ' + (it.symbol||'')).toLowerCase().includes(q));
                    });
                    // sorting with separate direction state
                    if (modalSort) {
                      const field = modalSort;
                      const dir = modalSortDir === 'desc' ? -1 : 1;
                      filtered = filtered.slice().sort((a:any,b:any) => {
                        if (field === 'change') {
                          const ca = parseFloat((resolveMarketValues(a).change||'0').replace(/[^0-9.-]/g,'')) || 0;
                          const cb = parseFloat((resolveMarketValues(b).change||'0').replace(/[^0-9.-]/g,'')) || 0;
                          if (ca === cb) return 0; return ca > cb ? dir : -dir;
                        } else { // marketcap
                          const ma = Number(a.market_cap || resolveMarketValues(a).marketCap || 0);
                          const mb = Number(b.market_cap || resolveMarketValues(b).marketCap || 0);
                          if (ma === mb) return 0; return ma > mb ? dir : -dir;
                        }
                      });
                    }
                    const totalPages = Math.max(1, Math.ceil(filtered.length / MODAL_PAGE_SIZE));
                    const start = Math.max(0, Math.min(modalPage, totalPages - 1)) * MODAL_PAGE_SIZE;
                    const pageItems = filtered.slice(start, start + MODAL_PAGE_SIZE);
                    return pageItems.length === 0 ? (<div className="text-center text-sm text-muted-foreground py-8">{t('market.noResults', { search: modalSearch })}</div>) : (
                      <div className="space-y-4">
                        {((modalCategory||'').toLowerCase().includes('community sentiment')) ? (
          <table className="w-full text-sm border-collapse">
                            <thead className="sticky top-0 bg-card/95 backdrop-blur z-10">
                              <tr className="text-xs text-muted-foreground border-b border-border/20 select-none">
                                <th className="py-2 px-2 text-left font-medium">{t('market.asset')}</th>
                                <th className="py-2 px-2 text-right font-medium">{t('market.price')}</th>
                                <th className="py-2 px-2 text-right font-medium">24h</th>
                                <th className="py-2 px-2 text-right font-medium">{t('market.bullishPct')}</th>
                                <th className="py-2 px-2 text-right font-medium">{t('market.bearishPct')}</th>
            <th className="py-2 px-2 text-left font-medium w-[140px] sm:w-[180px]">{t('market.sentiment')}</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-border/10">
                              {pageItems.map((c:any, idx:number) => {
                                const vals = resolveMarketValues(c);
                                const s = sentimentMap[c.id];
                                const up = s ? s.up : null;
                                const down = s ? s.down : null;
                                const total = (up ?? 0) + (down ?? 0);
                                const upW = total ? (up||0)/total*100 : 0;
                                const downW = total ? (down||0)/total*100 : 0;
                                return (
                                  <tr
                                    key={c.id || c.symbol || idx}
                                    className="group align-middle cursor-pointer relative transition-all duration-200 hover:bg-gradient-to-r hover:from-primary/15 hover:via-primary/5 hover:to-transparent hover:shadow-[0_0_0_1px_rgba(255,255,255,0.06)] hover:translate-x-[1px]"
                                    onClick={() => {
                                      const base = (c.symbol || '').toUpperCase();
                                      if (!base) return;
                                      const sym = base.endsWith('USDT') ? base : base + 'USDT';
                                      setConfirmState({ symbol: sym, name: c.name || base });
                                    }}
                                  >
                                    <td className="py-2 px-2">
                                      <div className="flex items-center gap-3">
                                        <img src={c.image || '/placeholder.svg'} alt={c.name} className="w-8 h-8 rounded-full object-cover" />
                                        <div>
                                          <div className="font-medium leading-tight">{(c.symbol || '').toUpperCase()}</div>
                                          <div className="text-[11px] text-muted-foreground leading-tight">{c.name}</div>
                                        </div>
                                      </div>
                                    </td>
                                    <td className="py-2 px-2 text-right font-medium tabular-nums">{vals.price}</td>
                                    <td className={`py-2 px-2 text-right tabular-nums font-medium ${vals.change && vals.change.startsWith('+') ? 'text-secondary' : 'text-destructive'}`}>{vals.change}</td>
                                    <td className="py-2 px-2 text-right tabular-nums font-medium">{up!==null? up.toFixed(1)+'%': <span className="text-muted-foreground">—</span>}</td>
                                    <td className="py-2 px-2 text-right tabular-nums font-medium">{down!==null? down.toFixed(1)+'%': <span className="text-muted-foreground">—</span>}</td>
                                    <td className="py-2 px-2">
                                      <div className="flex flex-col gap-1">
                                        <div className="h-2 w-full bg-white/5 rounded-full overflow-hidden flex">
                                          <div className="h-full bg-secondary/70 transition-all" style={{width: upW+'%'}} />
                                          <div className="h-full bg-destructive/60 transition-all" style={{width: downW+'%'}} />
                                        </div>
                                        <div className="flex justify-between text-[10px] text-muted-foreground tabular-nums">
                                          <span>{t('market.bullishPct')} {up!==null? up.toFixed(1)+'%':'—'}</span>
                                          <span>{t('market.bearishPct')} {down!==null? down.toFixed(1)+'%':'—'}</span>
                                        </div>
                                      </div>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        ) : (
          <table className="w-full text-sm border-collapse">
                            <thead className="sticky top-0 bg-card/95 backdrop-blur z-10">
                              <tr className="text-xs text-muted-foreground border-b border-border/20 select-none">
                                <th className="py-2 px-2 text-left font-medium">{t('market.asset')}</th>
                                <th className="py-2 px-2 text-right font-medium">{t('market.price')}</th>
                                <th className="py-2 px-2 text-right font-medium">24h {modalSort==='change' && (modalSortDir==='desc'? <ArrowDown className="inline h-3 w-3 ml-1" /> : <ArrowUp className="inline h-3 w-3 ml-1" />)}</th>
                                <th className="py-2 px-2 text-right font-medium">{t('market.volume')}</th>
            <th className="py-2 px-2 text-right font-medium">{t('market.marketCap')} {modalSort==='marketcap' && (modalSortDir==='desc'? <ArrowDown className="inline h-3 w-3 ml-1" /> : <ArrowUp className="inline h-3 w-3 ml-1" />)}</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-border/10">
                              {pageItems.map((c:any, idx:number) => {
                                const vals = resolveMarketValues(c);
                                return (
                                  <tr
                                    key={c.id || c.symbol || idx}
                                    className="group cursor-pointer relative transition-all duration-200 hover:bg-gradient-to-r hover:from-primary/15 hover:via-primary/5 hover:to-transparent hover:shadow-[0_0_0_1px_rgba(255,255,255,0.06)] hover:translate-x-[1px]"
                                    onClick={() => {
                                      const base = (c.symbol || '').toUpperCase();
                                      if (!base) return;
                                      const sym = base.endsWith('USDT') ? base : base + 'USDT';
                                      setConfirmState({ symbol: sym, name: c.name || base });
                                    }}
                                  >
                                    <td className="py-2 px-2">
                                      <div className="flex items-center gap-3">
                                        <img src={c.image || (coinsBySymbol && coinsBySymbol[((c.symbol||'').toUpperCase() + 'USDT')] && coinsBySymbol[((c.symbol||'').toUpperCase() + 'USDT')].image) || '/placeholder.svg'} alt={c.name} className="w-8 h-8 rounded-full object-cover" />
                                        <div>
                                          <div className="font-medium leading-tight">{(c.symbol || '').toUpperCase()}</div>
                                          <div className="text-[11px] text-muted-foreground leading-tight">{c.name} {c.date_added || c.first_data_at ? <span className="opacity-70">• {t('market.added', { time: timeAgo(c.date_added || c.first_data_at) })}</span> : null}</div>
                                        </div>
                                      </div>
                                    </td>
                                    <td className="py-2 px-2 text-right font-medium tabular-nums">{vals.price}</td>
                                    <td className={`py-2 px-2 text-right tabular-nums font-medium ${vals.change && vals.change.startsWith('+') ? 'text-secondary' : 'text-destructive'}`}>{vals.change}</td>
                                    <td className="py-2 px-2 text-right tabular-nums text-muted-foreground">{vals.volume}</td>
                                    <td className="py-2 px-2 text-right tabular-nums text-muted-foreground">{(c.market_cap || vals.marketCap) ? `$${Number(c.market_cap || vals.marketCap).toLocaleString()}` : '—'}</td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        )}
                          <div className="flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
                          <div className="text-xs text-muted-foreground">{t('market.showing', { from: String(start + 1), to: String(Math.min(start + MODAL_PAGE_SIZE, filtered.length)), total: String(filtered.length), page: String(Math.max(1, modalPage + 1)), pages: String(totalPages) })}</div>
                          <div className="flex items-center gap-3 self-end">
                            <div className="flex items-center gap-1">
                              <button
                                aria-label="Previous page"
                                disabled={modalPage===0}
                                onClick={() => setModalPage(p => Math.max(0, p - 1))}
                                className="h-8 w-8 inline-flex items-center justify-center rounded-md border bg-card/10 border-border/30 hover:bg-card/20 disabled:opacity-40 disabled:cursor-not-allowed transition"
                              >
                                <ChevronLeft className="h-4 w-4" />
                              </button>
                              <div className="relative group">
                                <input
                                  type="text"
                                  inputMode="numeric"
                                  pattern="[0-9]*"
                                  aria-label="Current page"
                                  value={Math.min(totalPages, modalPage + 1)}
                                  onChange={(e)=>{ const raw = e.target.value.replace(/[^0-9]/g,''); const v = Number(raw||'1'); if (!raw) return; setModalPage(Math.max(0, Math.min(totalPages-1, v-1))); }}
                                  onFocus={(e)=> e.target.select()}
                                  className="w-14 text-center px-2 py-1 rounded-md text-xs border bg-card/10 border-border/30 focus:outline-none focus:ring-2 focus:ring-primary/40 tracking-wide font-medium placeholder:text-muted-foreground/50"
                                />
                                <div className="absolute -inset-0.5 rounded-md bg-gradient-to-r from-primary/20 to-primary/5 opacity-0 group-hover:opacity-100 pointer-events-none transition" />
                              </div>
                              <button
                                aria-label="Next page"
                                disabled={modalPage >= totalPages - 1}
                                onClick={() => setModalPage(p => Math.min(totalPages - 1, p + 1))}
                                className="h-8 w-8 inline-flex items-center justify-center rounded-md border bg-card/10 border-border/30 hover:bg-card/20 disabled:opacity-40 disabled:cursor-not-allowed transition"
                              >
                                <ChevronRight className="h-4 w-4" />
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })()
                )}
              </div>
            </div>
          </div>
        </div>
      )}
      {confirmState?.symbol && (
        <div className="fixed inset-0 z-[1100] flex items-center justify-center pointer-events-none">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm pointer-events-auto" onClick={() => setConfirmState(null)} />
          <div
            role="dialog"
            aria-modal="true"
            className="relative z-[1110] pointer-events-auto w-full max-w-sm mx-4 rounded-xl border border-border/40 bg-gradient-to-br from-card/95 via-card/90 to-card/95 backdrop-blur-xl shadow-[0_8px_32px_-4px_rgba(0,0,0,0.5)] p-5 flex flex-col gap-4 animate-in fade-in zoom-in"
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-lg bg-primary/15 border border-primary/30 flex items-center justify-center text-primary font-semibold text-sm shadow-inner">
                {(confirmState.name || confirmState.symbol || '?').slice(0,3).toUpperCase()}
              </div>
              <div className="flex-1">
                <h3 className="text-sm font-semibold tracking-wide">{t('market.openChart')}</h3>
                <p className="text-xs text-muted-foreground leading-relaxed mt-0.5">{t('market.openChartDesc', { asset: confirmState.name || confirmState.symbol || '' })}</p>
              </div>
              <button
                onClick={() => setConfirmState(null)}
                className="p-1.5 rounded-md hover:bg-white/5 text-muted-foreground hover:text-foreground transition"
                aria-label={t('generic.close')}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex items-center justify-end gap-2 mt-2">
              <button
                onClick={() => setConfirmState(null)}
                className="px-4 py-2 rounded-md text-xs font-medium border border-border/40 bg-card/30 hover:bg-card/50 transition"
              >{t('market.no')}</button>
              <button
                onClick={() => {
                  const sym = confirmState.symbol!;
                  setSelectedSymbol(sym);
                  setConfirmState(null);
                  setModalOpen(false);
                  setTimeout(() => {
                    try { document.getElementById('tradingview_chart')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch(e){}
                  }, 75);
                }}
                className="px-4 py-2 rounded-md text-xs font-semibold bg-primary/80 hover:bg-primary text-primary-foreground shadow ring-1 ring-primary/40 transition"
              >{t('market.yesOpen')}</button>
            </div>
            <div className="pt-1 flex items-center justify-between text-[10px] text-muted-foreground/70">
              <span>{t('market.pressEsc')}</span>
              <span>{t('market.pressEnter')}</span>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

export default MarketSnapshot;