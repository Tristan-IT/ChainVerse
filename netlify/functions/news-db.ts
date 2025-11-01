import type { Handler } from '@netlify/functions';
import { withDb } from './_db';

// Basic MongoDB-backed endpoint for demo purposes
// GET /api/news-db?limit=10
// POST /api/news-db  { slug, title, content, tags }

async function ensureIndexes() {
  await withDb(async (db) => {
    const col = db.collection('news');
    await col.createIndex({ slug: 1 }, { unique: true });
    await col.createIndex({ publishedAt: -1 });
  });
}

export const handler: Handler = async (event) => {
  try {
    await ensureIndexes();

    if (event.httpMethod === 'GET') {
      const url = new URL(event.rawUrl);
      const limit = Math.min(parseInt(url.searchParams.get('limit') || '10', 10) || 10, 50);
      const slug = url.searchParams.get('slug');
      return await withDb(async (db) => {
        const col = db.collection('news');
        if (slug) {
          const doc = await col.findOne({ slug });
          if (!doc) return { statusCode: 404, body: JSON.stringify({ error: 'not_found' }) };
          return { statusCode: 200, body: JSON.stringify({ data: doc }) };
        } else {
          const docs = await col
            .find({})
            .project({ _id: 0 })
            .sort({ publishedAt: -1 })
            .limit(limit)
            .toArray();
          return { statusCode: 200, body: JSON.stringify({ data: docs }) };
        }
      });
    }

    if (event.httpMethod === 'POST') {
      // For safety, allow POST only in non-production unless you secure it
      const env = process.env.NODE_ENV || 'development';
      if (env === 'production') {
        return { statusCode: 403, body: JSON.stringify({ error: 'forbidden' }) };
      }
      const input = (() => { try { return JSON.parse(event.body || '{}'); } catch { return {}; } })();
      if (!input.slug || !input.title) {
        return { statusCode: 400, body: JSON.stringify({ error: 'slug_and_title_required' }) };
      }
      const doc = {
        slug: String(input.slug),
        title: String(input.title),
        excerpt: input.excerpt || '',
        content: Array.isArray(input.content) ? input.content : [],
        tags: Array.isArray(input.tags) ? input.tags : [],
        publishedAt: input.publishedAt ? new Date(input.publishedAt) : new Date(),
        updatedAt: new Date(),
      };
      return await withDb(async (db) => {
        const col = db.collection('news');
        await col.insertOne(doc);
        return { statusCode: 201, body: JSON.stringify({ ok: true }) };
      });
    }

    return { statusCode: 405, body: JSON.stringify({ error: 'method_not_allowed' }) };
  } catch (e: any) {
    return { statusCode: 500, body: JSON.stringify({ error: 'internal', details: e.message || String(e) }) };
  }
};
