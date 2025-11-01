import type { Handler } from '@netlify/functions';


let cache: any = null; let cacheTime = 0; const TTL = 5 * 60 * 1000;

const handler: Handler = async () => {
  const now = Date.now();
  if (cache && (now - cacheTime) < TTL) {
    return { statusCode: 200, body: JSON.stringify({ _proxy: { source: cache._source, cache: 'HIT' }, data: cache.data }) };
  }
  async function attempt(url: string, source: string) {
    const r = await fetch(url);
    if (!r.ok) throw new Error(source + ' ' + r.status);
    const body = await r.json();
    cache = { _source: source, data: body.data || body };
    cacheTime = now;
    return cache;
  }
  try {
    try { await attempt('https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=100&page=1&sparkline=false', 'coingecko'); }
    catch { try { await attempt('https://api.coinpaprika.com/v1/tickers?limit=200', 'coinpaprika'); }
      catch { await attempt('https://api.coincap.io/v2/assets?limit=200', 'coincap'); } }
    return { statusCode: 200, body: JSON.stringify({ _proxy: { source: cache._source, cache: 'MISS' }, data: cache.data }) };
  } catch (e: any) {
    return { statusCode: 502, body: JSON.stringify({ error: 'upstream failed', details: e.message || String(e) }) };
  }
};

export { handler };
