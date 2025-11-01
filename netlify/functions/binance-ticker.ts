import type { Handler } from '@netlify/functions';

let cache: any = null; let cacheTime = 0; const TTL = 60 * 1000;

export const handler: Handler = async () => {
  const now = Date.now();
  if (cache && (now - cacheTime) < TTL) return { statusCode: 200, body: JSON.stringify({ _proxy: { source: 'binance', cache: 'HIT' }, data: cache }) };
  try {
    const r = await fetch('https://api.binance.com/api/v3/ticker/24hr');
    if (!r.ok) return { statusCode: 502, body: JSON.stringify({ error: 'upstream', status: r.status }) };
    cache = await r.json();
    cacheTime = now;
    return { statusCode: 200, body: JSON.stringify({ _proxy: { source: 'binance', cache: 'MISS' }, data: cache }) };
  } catch (e: any) {
    return { statusCode: 500, body: JSON.stringify({ error: 'internal', details: e.message || String(e) }) };
  }
};
