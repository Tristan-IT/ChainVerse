import 'dotenv/config';
import { MongoClient } from 'mongodb';

const uri = process.env.MONGODB_URI;
const dbName = process.env.MONGODB_DB || 'chainverse';

if (!uri) {
  console.error('Missing MONGODB_URI');
  process.exit(1);
}

const now = new Date();

const seed = {
  news: [
    {
      slug: 'bitcoin-etf-approval-market-surge',
      title: 'Bitcoin ETF Approval Drives Market Surge',
      excerpt: 'Institutional inflows spark renewed momentum across majors.',
      content: [
        'The long-anticipated approval of a spot Bitcoin ETF has triggered sizable inflows from traditional platforms.',
        'Analysts expect sustained allocation rotation as access widens.'
      ],
      tags: ['bitcoin','etf','markets'],
      publishedAt: now,
      updatedAt: now,
    },
    {
      slug: 'ethereum-2-staking-new-heights',
      title: 'Ethereum 2.0 Staking Reaches New Heights',
      excerpt: 'Validator participation continues to grow ahead of scaling upgrades.',
      content: [
        'Staked ETH crossed fresh highs, reinforcing validator decentralization.',
        'Research focuses on MEV dynamics and execution layer improvements.'
      ],
      tags: ['ethereum','staking'],
      publishedAt: now,
      updatedAt: now,
    }
  ]
};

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

    console.log('Ensuring indexes...');
    await db.collection('news').createIndex({ slug: 1 }, { unique: true }).catch(() => {});
    await db.collection('news').createIndex({ publishedAt: -1 }).catch(() => {});

    console.log('Seeding news...');
    for (const doc of seed.news) {
      await db.collection('news').updateOne(
        { slug: doc.slug },
        { $setOnInsert: doc },
        { upsert: true }
      );
    }

    console.log('Done.');
  } catch (e) {
    console.error(e);
    process.exitCode = 1;
  } finally {
    await client.close();
  }
})();
