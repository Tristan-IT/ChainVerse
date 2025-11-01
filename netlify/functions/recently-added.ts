import type { Handler } from '@netlify/functions';

let cache: any = null; let cacheTime = 0; const TTL = 5 * 60 * 1000;

export const handler: Handler = async () => {
  const now = Date.now();
  if (cache && (now - cacheTime) < TTL) return { statusCode: 200, body: JSON.stringify(cache) };
  try {
    
    const r = await fetch('https://api.coinpaprika.com/v1/tickers?limit=5000');
    if (r.ok) {
      const body: any = await r.json();
      let items: any[] = body && body.data ? body.data : body;
      if (!Array.isArray(items)) items = [];
      const filtered = items.filter(it => it && it.first_data_at && it.symbol).map(it => ({ id: it.id, name: it.name, symbol: it.symbol, rank: it.rank, first_data_at: it.first_data_at }));
      filtered.sort((a,b) => (Date.parse(b.first_data_at||'')||0) - (Date.parse(a.first_data_at||'')||0));
      const seen = new Set(); const deduped: any[] = [];
      for (const it of filtered) { const s=(it.symbol||'').toUpperCase(); if (seen.has(s)) continue; seen.add(s); deduped.push(it); if (deduped.length>=24) break; }
      cache = { _proxy: { source: 'coinpaprika', cache: 'MISS' }, data: deduped };
      cacheTime = now;
      return { statusCode: 200, body: JSON.stringify(cache) };
    }
    return { statusCode: 502, body: JSON.stringify({ error: 'upstream failed', status: r.status }) };
  } catch (e: any) {
    return { statusCode: 500, body: JSON.stringify({ error: 'internal', details: e.message || String(e) }) };
  }
};
