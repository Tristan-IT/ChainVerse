import 'dotenv/config';
import { MongoClient } from 'mongodb';

const uri = process.env.MONGODB_URI;
const dbName = process.env.MONGODB_DB;

if (!uri || !dbName) {
  console.error('Missing MONGODB_URI or MONGODB_DB');
  process.exit(1);
}

(async () => {
  const allowInvalid = process.env.MONGODB_TLS_ALLOW_INVALID === 'true';
  const client = new MongoClient(uri, {
    maxPoolSize: 1,
    serverSelectionTimeoutMS: 5000,
    tls: true,
    tlsAllowInvalidCertificates: allowInvalid,
  });
  try {
    await client.connect();
    const db = client.db(dbName);

    console.log('Creating indexes...');

    await db.collection('users').createIndex({ email: 1 }, { unique: true, sparse: true }).catch(() => {});
    await db.collection('users').createIndex({ emailVerificationTokenHash: 1 }, { sparse: true }).catch(() => {});
    await db.collection('accounts').createIndex({ provider: 1, providerAccountId: 1 }, { unique: true }).catch(() => {});
    await db.collection('sessions').createIndex({ sessionToken: 1 }, { unique: true }).catch(() => {});
    await db.collection('sessions').createIndex({ expires: 1 }, { expireAfterSeconds: 0 }).catch(() => {});
    await db.collection('verificationTokens').createIndex({ token: 1 }, { unique: true }).catch(() => {});
    await db.collection('verificationTokens').createIndex({ expires: 1 }, { expireAfterSeconds: 0 }).catch(() => {});

    await db.collection('news').createIndex({ slug: 1 }, { unique: true }).catch(() => {});
    await db.collection('news').createIndex({ publishedAt: -1 }).catch(() => {});

    await db.collection('flowActions').createIndex({ status: 1, flowNetwork: 1, createdAt: 1 }).catch(() => {});
    await db.collection('flowActionIntents').createIndex({ status: 1, flowNetwork: 1, createdAt: 1 }).catch(() => {});
    await db.collection('flowActionIntents').createIndex({ userId: 1, intent: 1, fingerprint: 1 }, { unique: true }).catch(() => {});
    await db.collection('portfolioRebalanceSignals').createIndex({ userId: 1, createdAt: -1 }).catch(() => {});
  await db.collection('analytics_snapshots').createIndex({ generatedAt: 1 }, { unique: true }).catch(() => {});
  await db.collection('analytics_snapshots').createIndex({ createdAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 3 }).catch(() => {});
  await db.collection('analytics_badge_awards').createIndex({ badge: 1, awardPeriod: 1, flowNetwork: 1 }, { unique: true }).catch(() => {});
  await db.collection('analytics_badge_awards').createIndex({ updatedAt: -1 }).catch(() => {});

    console.log('Done.');
  } catch (e) {
    console.error(e);
    process.exitCode = 1;
  } finally {
    await client.close();
  }
})();
