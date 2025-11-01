import type { Handler } from '@netlify/functions';

// Static mock data (could be replaced with CMS / external API)
const articles = [
  {
    slug: 'bitcoin-etf-approval-market-surge',
    title: 'Bitcoin ETF Approval Drives Market Surge',
    category: 'Regulation',
    readTime: '3 min read',
    trending: true,
    gradient: 'gradient-primary',
    excerpt: 'Major institutional adoption signals as Bitcoin ETF gets regulatory approval, marking a historic milestone...',
    publishedAt: '2025-08-21',
  updatedAt: '2025-08-22',
    author: 'ChainVerse Research',
  tags: ['bitcoin','etf','markets'],
    content: [
      'The long-anticipated approval of a spot Bitcoin ETF has triggered a decisive wave of institutional inflows.',
      'Analysts expect continued allocation rotation as traditional wealth platforms enable access.'
    ]
  },
  {
    slug: 'ethereum-2-staking-new-heights',
    title: 'Ethereum 2.0 Staking Reaches New Heights',
    category: 'Technology',
    readTime: '4 min read',
    trending: true,
    gradient: 'gradient-secondary',
    excerpt: 'Over 18 million ETH now staked as the network prepares for major scalability improvements...',
    publishedAt: '2025-08-19',
  updatedAt: '2025-08-20',
    author: 'Elena Metrics',
  tags: ['ethereum','staking'],
    content: [
      'Ethereum staking participation has crossed new thresholds, reinforcing validator decentralization metrics.',
      'Research focuses on MEV dynamics and execution layer improvements.'
    ]
  },
  {
    slug: 'defi-protocol-revolutionary-yield-farming',
    title: 'DeFi Protocol Launches Revolutionary Yield Farming',
    category: 'DeFi',
    readTime: '5 min read',
    trending: false,
    gradient: 'gradient-accent',
    excerpt: 'New automated market maker promises 20% APY while maintaining security through innovative smart contracts...',
    publishedAt: '2025-08-17',
  updatedAt: '2025-08-18',
    author: 'DeFi Desk',
  tags: ['defi','yield','amm'],
    content: [
      'A new AMM design leveraging dynamic fee curves and oracle-secured rebalancing has launched.',
      'Early LP incentives follow a declining emissions curve to soften TVL shocks.'
    ]
  },
  {
    slug: 'cbdc-pilot-programs-global-momentum',
    title: 'Central Bank Digital Currencies Gain Momentum',
    category: 'CBDC',
    readTime: '6 min read',
    trending: false,
    gradient: 'gradient-crypto',
    excerpt: 'Multiple countries announce pilot programs for CBDCs as digital currency adoption accelerates globally...',
    publishedAt: '2025-08-15',
  updatedAt: '2025-08-16',
    author: 'Macro Chain Team',
  tags: ['cbdc','policy'],
    content: [
      'Central banks have accelerated CBDC experimentation focusing on interoperability.',
      'Privacy preserving compliance layers are a key theme.'
    ]
  }
];

let cache: any = null; let cacheTime = 0; const TTL = 2 * 60 * 1000;

export const handler: Handler = async (event) => {
  const now = Date.now();
  if (cache && (now - cacheTime) < TTL) {
    return { statusCode: 200, body: JSON.stringify(cache) };
  }
  // Support single article via path param: /news?slug=...
  const url = new URL(event.rawUrl);
  const slug = url.searchParams.get('slug');
  if (slug) {
    const article = articles.find(a => a.slug === slug);
    if (!article) return { statusCode: 404, body: JSON.stringify({ error: 'not_found' }) };
    return { statusCode: 200, body: JSON.stringify({ data: article }) };
  }
  const payload = { data: articles };
  cache = payload; cacheTime = now;
  return { statusCode: 200, body: JSON.stringify(payload) };
};
