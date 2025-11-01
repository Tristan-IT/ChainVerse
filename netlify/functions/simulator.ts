import type { Handler } from '@netlify/functions';
import { getSession } from './_session';
import { withDb } from './_db';

/*
  GET /api/simulator -> { data: { balance, positions, orders } }
  PUT /api/simulator { balance?, positions?, orders? } -> { ok: true }
*/
export const handler: Handler = async (event) => {
  try {
    const { session, setCookie } = await getSession(event);
    const headers = setCookie ? { 'Set-Cookie': setCookie } : undefined;

    if (event.httpMethod === 'GET') {
      const doc = await withDb(async (db) => db.collection('portfolios').findOne({ sid: session.sid }));
      const data = doc?.state || { balance: 100000, positions: {}, orders: [] };
      return { statusCode: 200, headers, body: JSON.stringify({ data }) };
    }

    if (event.httpMethod === 'PUT' || event.httpMethod === 'POST') {
      const input = (() => { try { return JSON.parse(event.body || '{}'); } catch { return {}; } })();
      if (typeof input !== 'object' || !input) {
        return { statusCode: 400, headers, body: JSON.stringify({ error: 'invalid_body' }) };
      }
      await withDb(async (db) => db.collection('portfolios').updateOne(
        { sid: session.sid },
        {
          $set: {
            sid: session.sid,
            userId: session.userId ?? null,
            state: input,
            updatedAt: new Date(),
          },
        },
        { upsert: true }
      ));
      return { statusCode: 200, headers, body: JSON.stringify({ ok: true }) };
    }

    return { statusCode: 405, headers, body: JSON.stringify({ error: 'method_not_allowed' }) };
  } catch (e: any) {
    return { statusCode: 500, body: JSON.stringify({ error: 'internal', details: e.message || String(e) }) };
  }
};
