import { MongoClient, Db } from 'mongodb';

// Reuse a single MongoClient across Lambda/Netlify invocations
// to reduce connection overhead on warm starts.
let cachedClient: MongoClient | null = null;
let cachedDb: Db | null = null;

const uri = process.env.MONGODB_URI as string | undefined;
const dbName = process.env.MONGODB_DB as string | undefined;

if (!uri) {
  console.warn('[mongo] MONGODB_URI is not set');
}
if (!dbName) {
  console.warn('[mongo] MONGODB_DB is not set');
}

export async function getDb(): Promise<Db> {
  if (cachedDb && cachedClient) return cachedDb;
  if (!uri || !dbName) throw new Error('Missing MongoDB env vars');

  const client = new MongoClient(uri, {
    // Tweak for serverless environments
    maxPoolSize: 5,
    minPoolSize: 0,
    serverSelectionTimeoutMS: 5000,
    connectTimeoutMS: 10000,
    retryWrites: true,
    // For Atlas we require TLS. Allow a developer opt-in to relax cert checks
    // when running locally (NOT for production). Set MONGODB_TLS_ALLOW_INVALID=true
    // in your local .env to enable -- this can help on Windows/OpenSSL mismatches
    // or when testing across restrictive networks.
    tls: true,
    tlsAllowInvalidCertificates: process.env.MONGODB_TLS_ALLOW_INVALID === 'true',
  });
  try {
    await client.connect();
  } catch (err: any) {
    // Provide a clearer, actionable error message for common TLS/connectivity issues.
    const hintParts: string[] = [];
    hintParts.push('Check your MONGODB_URI, network/Atlas IP access list, and Node/OpenSSL version.');
    hintParts.push('For local debugging only you can set MONGODB_TLS_ALLOW_INVALID=true in .env to bypass cert validation.');
    hintParts.push('If you use a mongodb+srv:// URI make sure your system DNS can resolve SRV records.');

    const wrapped = new Error(`MongoDB connect error: ${err?.message || err}. ${hintParts.join(' ')}`);
    // preserve original stack where possible
    if (err && err.stack) wrapped.stack = `${wrapped.stack}\nCaused by: ${err.stack}`;
    throw wrapped;
  }
  cachedClient = client;
  cachedDb = client.db(dbName);
  return cachedDb;
}

export async function withDb<T>(fn: (db: Db) => Promise<T>): Promise<T> {
  const db = await getDb();
  return fn(db);
}
