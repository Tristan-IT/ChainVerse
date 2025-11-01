const express = require('express');
const cors = require('cors');
const fetch = require('node-fetch');
const WebSocket = require('ws');
const { WebSocketServer } = WebSocket;
const https = require('https');
const path = require('path');

const app = express();
app.use(cors());

app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  next();
});
app.use(express.json());

const PORT = process.env.PORT || 5050;




const cache = new Map();
const TTL = 5 * 60 * 1000; 

async function cachedFetch(key, url) {
  const now = Date.now();
  const hit = cache.get(key);
  if (hit && (now - hit.ts) < TTL) return hit.body;
  try {
    const res = await fetch(url);
    if (!res.ok) {
      
      console.warn(`cachedFetch: upstream ${url} returned ${res.status}`);
      if (res.status === 429) {
        console.warn(`cachedFetch: upstream ${url} returned 429, returning cached value if available`);
      }
      
      if (hit && hit.body) {
        console.warn(`cachedFetch: returning cached value for ${url}`);
        return hit.body;
      }
      
      if (res.status === 429) {
        try {
          await new Promise(r => setTimeout(r, 800));
          const retry = await fetch(url);
          if (retry.ok) {
            const body = await retry.json();
            cache.set(key, { ts: now, body });
            return body;
          }
          console.warn(`cachedFetch: retry also failed with status ${retry.status}`);
        } catch (retryErr) {
          console.warn(`cachedFetch: retry failed for ${url}`, retryErr && retryErr.message);
        }
      }
      throw new Error(`upstream ${url} returned ${res.status}`);
    }
    const body = await res.json();
    cache.set(key, { ts: now, body });
    return body;
  } catch (e) {
    
    if (hit && hit.body) {
      console.warn(`cachedFetch: network error for ${url}, returning cached value`);
      return hit.body;
    }
    throw e;
  }
}

app.get('/api/assets', async (req, res) => {
  try {
  console.log('/api/assets requested, proxying to CoinGecko markets');
  
  const coingeckoUrl = 'https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=100&page=1&sparkline=false';
    try {
      const body = await cachedFetch('coingecko_markets', coingeckoUrl);
      
      if (body && body.data) return res.json(body);
      if (body) return res.json({ _proxy: { source: 'coingecko', cache: 'MISS' }, data: body });
    } catch (e) {
      console.warn('proxy /api/assets: CoinGecko failed, attempting CoinPaprika -> CoinCap fallback', e && e.message);
      
      try {
        const pap = await cachedFetch('coinpaprika_markets', 'https://api.coinpaprika.com/v1/tickers?limit=200');
        if (pap) return res.json({ _proxy: { source: 'coinpaprika', cache: 'HIT' }, data: (pap.data || pap) });
      } catch (papErr) {
        console.warn('proxy /api/assets: CoinPaprika fallback failed', papErr && papErr.message);
      }
      
      try {
        const cc = await cachedFetch('coincap_assets', 'https://api.coincap.io/v2/assets?limit=200');
        if (cc) return res.json({ _proxy: { source: 'coincap', cache: 'HIT' }, data: (cc.data || cc) });
      } catch (err) {
        console.error('proxy /api/assets: coincap fallback failed', err && err.message);
      }
      
      const cached = cache.get('coingecko_markets');
      if (cached && cached.body) {
        console.warn('proxy /api/assets: returning cached markets due to upstream failure');
        return res.json({ _proxy: { source: 'coingecko', cache: 'STALE' }, data: cached.body });
      }
      
      try {
        const sample = require('./sample-markets.json');
        console.warn('proxy /api/assets: returning bundled sample markets as last resort');
        return res.json({ _proxy: { source: 'sample', cache: 'BUNDLED' }, data: sample.default || sample });
      } catch (impErr) {
        return res.status(502).json({ error: 'upstream failed', details: String(e) });
      }
    }
  } catch (e) {
    console.error('proxy /api/assets error', e);
    const cached = cache.get('coingecko_markets');
    if (cached && cached.body) {
      console.warn('proxy /api/assets: returning cached markets due to upstream failure');
      return res.json(cached.body);
    }
    return res.status(502).json({ error: 'upstream failed', details: String(e) });
  }
});

app.get('/api/binance/ticker', async (req, res) => {
  try {
    const body = await cachedFetch('binance_ticker', 'https://api.binance.com/api/v3/ticker/24hr');
    return res.json(body);
  } catch (e) {
    console.error('proxy /api/binance/ticker error', e);
    return res.status(502).json({ error: 'upstream failed', details: String(e) });
  }
});


console.log('Registering route: GET /api/recently-added');
app.get('/api/recently-added', async (req, res) => {
  try {
    const cmcKey = process.env.CMC_API_KEY || process.env.COINMARKETCAP_API_KEY || null;
    
    if (cmcKey) {
      try {
        const cacheKey = 'cmc_recently_new';
        const now = Date.now();
        const hit = cache.get(cacheKey);
        if (hit && (now - hit.ts) < TTL) return res.json(hit.body);

        const cmcUrl = 'https://pro-api.coinmarketcap.com/v1/cryptocurrency/listings/new?limit=200';
        const r = await fetch(cmcUrl, { headers: { 'X-CMC_PRO_API_KEY': cmcKey, 'Accept': 'application/json' } });
        if (r.ok) {
          const body = await r.json();
          const data = body && body.data ? body.data : [];
          const items = (Array.isArray(data) ? data : []).map(it => ({ id: it.id, name: it.name, symbol: it.symbol, slug: it.slug, date_added: it.date_added || it.first_historical_data || null, quote: it.quote || it.quotes || null }));
          const resp = { _proxy: { source: 'coinmarketcap', cache: 'MISS' }, data: items.slice(0, 50) };
          cache.set(cacheKey, { ts: now, body: resp });
          return res.json(resp);
        } else {
          console.warn(`/api/recently-added: CoinMarketCap returned ${r.status}`);
          
        }
      } catch (cmcErr) {
        console.warn('/api/recently-added: CoinMarketCap request failed', cmcErr && cmcErr.message);
        
      }
    }

    
    try {
      const url = 'https://api.coinpaprika.com/v1/tickers?limit=5000';
      const body = await cachedFetch('coinpaprika_tickers', url);
      let items = body && body.data ? body.data : body;
      if (!Array.isArray(items)) items = [];

      const filtered = items.filter(it => it && it.first_data_at && it.symbol).map(it => ({ id: it.id, name: it.name, symbol: it.symbol, rank: it.rank, first_data_at: it.first_data_at, last_updated: it.last_updated || it.updated_at || null, quote: it.quotes || it.quote || null }));
      filtered.sort((a,b) => (Date.parse(b.first_data_at||'') || 0) - (Date.parse(a.first_data_at||'') || 0));
      const seen = new Set();
      const deduped = [];
      for (const it of filtered) {
        const sym = (it.symbol || '').toUpperCase();
        if (seen.has(sym)) continue;
        seen.add(sym);
        deduped.push(it);
        if (deduped.length >= 24) break;
      }
      return res.json({ _proxy: { source: 'coinpaprika', cache: 'HIT' }, data: deduped });
    } catch (e) {
      console.warn('/api/recently-added: CoinPaprika failed, falling back to CoinGecko-derived recently added', e && e.message);
      try {
        const cached = cache.get('coingecko_markets');
        if (cached && Array.isArray(cached.body)) {
          const list = cached.body.slice().filter(c => c && (c.last_updated || c.current_price)).sort((a,b) => (Date.parse(b.last_updated||'')||0) - (Date.parse(a.last_updated||'')||0)).slice(0,12);
          return res.json({ _proxy: { source: 'coingecko', cache: 'STALE' }, data: list });
        }
      } catch (err) {}
      try {
        const sample = require('./sample-markets.json');
        return res.json({ _proxy: { source: 'sample', cache: 'BUNDLED' }, data: (sample.default || sample).slice(0,12) });
      } catch (impErr) {
        return res.status(502).json({ error: 'upstream failed', details: String(e) });
      }
    }
  } catch (err) {
    console.error('/api/recently-added error', err);
    return res.status(500).json({ error: 'internal' });
  }
});



const wss = new WebSocketServer({ noServer: true });

let binanceWs = null;
let reconnectTimer = null;

function connectToBinance() {
  try {
    const url = 'wss://stream.binance.com:9443/ws/!ticker@arr';
    binanceWs = new WebSocket(url);

    binanceWs.on('open', () => {
      console.log('Connected to Binance all-ticker stream');
    });

    binanceWs.on('message', (msg) => {
      
      try {
        const arr = JSON.parse(msg.toString());
          const compact = arr.map((it) => ({ s: it.s, p: it.c, P: it.P, v: it.v }));
          const now = Date.now();
          
          wss.clients.forEach((client) => {
            try {
              if (client.readyState !== WebSocket.OPEN) return;
              const subs = client._subs || null;
              if (!subs) {
                
                client.send(JSON.stringify({ t: now, data: compact }));
              } else {
                const filtered = compact.filter((it) => subs.has((it.s || '').toString().toUpperCase()));
                if (filtered.length) client.send(JSON.stringify({ t: now, data: filtered }));
              }
            } catch (e) {
              
            }
          });
      } catch (e) {
        
      }
    });

    binanceWs.on('close', () => {
      console.warn('Binance WS closed, scheduling reconnect');
      scheduleReconnect();
    });
    binanceWs.on('error', (err) => {
      console.error('Binance WS error', err && err.message);
      scheduleReconnect();
    });
  } catch (e) {
    console.error('connectToBinance failed', e && e.message);
    scheduleReconnect();
  }
}

function scheduleReconnect() {
  if (reconnectTimer) return;
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    try { if (binanceWs) binanceWs.terminate(); } catch (e) {}
    connectToBinance();
  }, 5000);
}


const ENABLE_BINANCE_WS = process.env.DEV_PROXY_BINANCE_WS === '1' || process.env.DEV_PROXY_BINANCE_WS === 'true';
if (ENABLE_BINANCE_WS) {
  connectToBinance();
} else {
  console.log('Binance WS bridge disabled (set DEV_PROXY_BINANCE_WS=1 to enable)');
}


let runtimeEnableWs = ENABLE_BINANCE_WS;
app.post('/admin/enable-ws', (req, res) => {
  if (runtimeEnableWs) return res.json({ ok: true, enabled: true });
  runtimeEnableWs = true;
  try { connectToBinance(); } catch (e) {}
  return res.json({ ok: true, enabled: true });
});

app.post('/admin/disable-ws', (req, res) => {
  if (!runtimeEnableWs) return res.json({ ok: true, enabled: false });
  runtimeEnableWs = false;
  try { if (binanceWs) binanceWs.terminate(); binanceWs = null; } catch (e) {}
  return res.json({ ok: true, enabled: false });
});



const HOST = process.env.DEV_PROXY_HOST || '0.0.0.0';


console.log('Startup debug: __filename=', __filename);
console.log('Startup debug: process.cwd()=', process.cwd());



const DIST_SERVE = process.env.DIST_SERVE === '1' || process.env.DIST_SERVE === 'true';
const DIST_DIR = process.env.DIST_DIR || path.join(process.cwd(), 'dist');
if (DIST_SERVE) {
  try {
    app.use(express.static(DIST_DIR));
    
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api') || req.path.startsWith('/admin') || req.path.startsWith('/health') || req.path.startsWith('/live')) return next();
      res.sendFile(path.join(DIST_DIR, 'index.html'));
    });
    console.log('Static dist serving enabled from', DIST_DIR);
  } catch (e) {
    console.warn('Failed to enable static serving:', e && e.message);
  }
}


app.get('/health', (req, res) => {
  try {
    const routes = [];
    app._router && app._router.stack && app._router.stack.forEach((r) => {
      if (r && r.route && r.route.path) {
        const methods = Object.keys(r.route.methods || {}).join(',');
        routes.push({ path: r.route.path, methods });
      }
    });
    return res.json({ ok: true, env: { PORT, HOST }, routes });
  } catch (e) {
    return res.json({ ok: false, error: String(e) });
  }
});

const server = app.listen(PORT, HOST, () => console.log(`Dev proxy running on http://${HOST}:${PORT}`));

server.on('upgrade', (request, socket, head) => {
  const { url } = request;
  if (!url || !url.startsWith('/live')) {
    socket.destroy();
    return;
  }
  wss.handleUpgrade(request, socket, head, (ws) => {
    wss.emit('connection', ws, request);
  });
});

wss.on('connection', (ws) => {
  console.log('client connected to dev-proxy live feed, clients:', wss.clients.size);
  
      ws.send(JSON.stringify({ t: Date.now(), info: 'welcome', note: 'compact all-ticker stream from proxy' }));
      
      ws._subs = null;
      ws.on('message', (msg) => {
        try {
          const o = JSON.parse(msg.toString());
          if (o && o.type === 'sub') {
            const syms = Array.isArray(o.symbols) ? o.symbols.map(s => (s || '').toString().toUpperCase()) : [];
            if (syms.length === 0 || syms.includes('ALL')) {
              ws._subs = null; 
            } else {
              ws._subs = new Set(syms);
            }
            ws.send(JSON.stringify({ t: Date.now(), info: 'subscribed', count: ws._subs ? ws._subs.size : 'all' }));
          } else if (o && o.type === 'ping') {
            ws.send(JSON.stringify({ t: Date.now(), type: 'pong' }));
          }
        } catch (e) {
          
        }
      });
      ws.on('close', () => console.log('client disconnected from live feed, clients:', wss.clients.size));
});
