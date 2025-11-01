// Centralized news & insights content used across list and detail pages.
// In a real app this could come from a CMS or API.
import btcEtfThumb from '@/assets/btc-etf-approved.jpg';
import ethereum20Thumb from '@/assets/etherium20.webp';
import aiAgentsThumb from '@/assets/ai-agents-crypto.jpg';

export type ArticleBlock =
  | string
  | { type: 'image'; src: string; alt?: string; caption?: string }
  | { type: 'quote'; text: string };

export interface NewsArticle {
  slug: string;
  title: string;
  excerpt: string;
  category: string;
  readTime: string;
  trending: boolean;
  gradient: string; // tailwind gradient utility class
  content: ArticleBlock[]; // paragraphs and optional media blocks
  publishedAt?: string; // ISO date
  author?: string;
  updatedAt?: string;
  tags?: string[];
  heroImage?: string; // optional hero/banner image URL
  keyPoints?: string[]; // optional bullet list
  locales?: {
    id?: {
      title?: string;
      excerpt?: string;
      content?: ArticleBlock[];
      // category?: string; // keep base category for filtering
      tags?: string[];
    }
  }
}

export const newsArticles: NewsArticle[] = [
  {
    slug: 'bitcoin-etf-approval-market-surge',
    title: 'Bitcoin ETF Approval Drives Market Surge',
    excerpt: 'Major institutional adoption signals as Bitcoin ETF gets regulatory approval, marking a historic milestone...',
    category: 'Regulation',
    readTime: '3 min read',
    trending: true,
    gradient: 'gradient-primary',
    author: 'ChainVerse Research',
    publishedAt: '2025-08-21',
    updatedAt: '2025-08-22',
    tags: ['bitcoin','etf','institutional','markets'],
  heroImage: btcEtfThumb,
    keyPoints: [
      'First spot Bitcoin ETF approved in major jurisdiction',
      'Immediate spike in institutional inflows and liquidity',
      'Surveillance sharing and custody standards highlighted by regulators',
      'Volatility expected as market reprices medium-term flows'
    ],
    content: [
      'The long-anticipated approval of a spot Bitcoin ETF has triggered a decisive wave of institutional inflows, pushing total crypto market capitalization higher within hours of the announcement.',
      {
        type: 'image',
        src: 'https://images.unsplash.com/photo-1639762681057-408e52192e55?q=80&w=1600&auto=format&fit=crop',
        alt: 'Bitcoin ETF announcement on a stock ticker board',
        caption: 'Institutional rails meet crypto-native liquidity after ETF approval.'
      },
      'Market analysts note that the ETF structure lowers operational frictions for traditional asset managers, enabling allocations via existing brokerage rails instead of bespoke custody setups.',
      {
        type: 'quote',
        text: 'This is the crypto market’s “gold ETF moment,” compressing operational complexity for allocators.'
      },
      'While short‑term volatility is expected as traders reposition, many view the approval as a structural inflection point similar to gold ETF launches in the early 2000s.',
      'Regulators emphasized enhanced surveillance sharing agreements and custody standards—potential templates for future digital asset products.'
    ]
    ,
    locales: {
      id: {
        title: 'Persetujuan ETF Bitcoin Mendorong Reli Pasar',
        excerpt: 'Adopsi institusional meningkat setelah ETF Bitcoin disetujui regulator, menandai tonggak sejarah baru…',
        content: [
          'Persetujuan ETF Bitcoin yang telah lama dinanti memicu gelombang arus masuk institusional, mendorong kapitalisasi pasar kripto naik dalam hitungan jam setelah pengumuman.',
          { type: 'image', src: 'https://images.unsplash.com/photo-1639762681057-408e52192e55?q=80&w=1600&auto=format&fit=crop', alt: 'Pengumuman ETF Bitcoin pada papan ticker', caption: 'Infrastruktur institusional bertemu likuiditas kripto pasca persetujuan ETF.' },
          'Analis mencatat struktur ETF menurunkan friksi operasional bagi manajer aset tradisional, memungkinkan alokasi lewat jalur broker yang sudah ada alih-alih menyiapkan kustodi khusus.',
          { type: 'quote', text: 'Ini adalah “momen ETF emas” bagi pasar kripto, menyederhanakan kompleksitas operasional bagi allocator.' },
          'Meski volatilitas jangka pendek mungkin meningkat saat pelaku pasar reposisi, banyak yang melihat ini sebagai titik belok struktural mirip peluncuran ETF emas awal 2000-an.',
          'Regulator menekankan perjanjian berbagi pengawasan dan standar kustodi—potensi template untuk produk aset digital selanjutnya.'
        ]
      }
    }
  },
  {
    slug: 'ethereum-2-staking-new-heights',
    title: 'Ethereum 2.0 Staking Reaches New Heights',
    excerpt: 'Over 18 million ETH now staked as the network prepares for major scalability improvements...',
    category: 'Technology',
    readTime: '4 min read',
    trending: true,
    gradient: 'gradient-secondary',
    author: 'Elena Metrics',
    publishedAt: '2025-08-19',
    updatedAt: '2025-08-20',
    tags: ['ethereum','staking','scalability'],
  heroImage: ethereum20Thumb,
    keyPoints: [
      'Staked ETH surpasses new milestone, boosting network security',
      'Data availability and execution improvements target lower fees',
      'Active monitoring of MEV dynamics to maintain fair incentives'
    ],
    content: [
      'Ethereum staking participation has crossed new thresholds, reinforcing validator decentralization metrics and reducing circulating supply liquidity.',
      'Upcoming data availability and execution layer optimizations aim to further cut transaction costs while sustaining security guarantees.',
      {
        type: 'image',
        src: 'https://images.unsplash.com/photo-1621416894569-0f39a2b70dfb?q=80&w=1600&auto=format&fit=crop',
        alt: 'Ethereum validators data visualization',
        caption: 'Validator set growth supports finality and liveness properties.'
      },
      'Protocol researchers are monitoring MEV dynamics post-upgrades to ensure equitable proposer and builder incentives.'
    ]
    ,
    locales: {
      id: {
        title: 'Staking Ethereum 2.0 Mencapai Rekor Baru',
        excerpt: 'Lebih dari 18 juta ETH telah di-stake saat jaringan bersiap untuk peningkatan skalabilitas besar…',
        content: [
          'Partisipasi staking Ethereum menembus level baru, memperkuat desentralisasi validator dan mengurangi likuiditas suplai beredar.',
          'Peningkatan ketersediaan data dan optimasi layer eksekusi menargetkan biaya transaksi yang lebih rendah dengan tetap menjaga keamanan.',
          { type: 'image', src: 'https://images.unsplash.com/photo-1621416894569-0f39a2b70dfb?q=80&w=1600&auto=format&fit=crop', alt: 'Visualisasi data validator Ethereum', caption: 'Pertumbuhan set validator mendukung properti finality dan liveness.' },
          'Peneliti protokol memantau dinamika MEV pasca-upgrade untuk memastikan insentif proposer dan builder tetap adil.'
        ]
      }
    }
  },
  {
    slug: 'defi-protocol-revolutionary-yield-farming',
    title: 'DeFi Protocol Launches Revolutionary Yield Farming',
    excerpt: 'New automated market maker promises 20% APY while maintaining security through innovative smart contracts...',
    category: 'DeFi',
    readTime: '5 min read',
    trending: false,
    gradient: 'gradient-accent',
    author: 'DeFi Desk',
    publishedAt: '2025-08-17',
    updatedAt: '2025-08-18',
    tags: ['defi','yield','amm','smart-contracts'],
    heroImage: 'https://images.unsplash.com/photo-1639322537228-f710d846310a?q=80&w=1600&auto=format&fit=crop',
    keyPoints: [
      'Dynamic fee curves adapt to market conditions',
      'Audited contracts with circuit breakers and upgrade safety',
      'Incentives taper over time to reduce emissions shock'
    ],
    content: [
      'A new AMM design leveraging dynamic fee curves and oracle‑secured rebalancing has entered mainnet with audited contracts.',
      'Security reviewers highlight modular upgrade paths and on‑chain circuit breakers as differentiators from prior high‑yield experiments.',
      {
        type: 'quote',
        text: 'Yield must be paired with risk controls. This protocol’s guardrails are a step forward.'
      },
      'Early liquidity providers are incentivized with a declining emissions schedule intended to mitigate sudden TVL contractions.'
    ]
    ,
    locales: {
      id: {
        title: 'Protokol DeFi Luncurkan Yield Farming Revolusioner',
        excerpt: 'AMM baru menjanjikan 20% APY dengan keamanan melalui smart contract inovatif…',
        content: [
          'Desain AMM baru yang memanfaatkan kurva biaya dinamis dan rebalancing berorientasi oracle memasuki mainnet dengan kontrak yang telah diaudit.',
          'Reviewer keamanan menyoroti jalur upgrade modular dan circuit breaker on-chain sebagai pembeda dari eksperimen high-yield sebelumnya.',
          { type: 'quote', text: 'Yield harus sejalan dengan kontrol risiko. Guardrail protokol ini adalah langkah maju.' },
          'Penyedia likuiditas awal diberi insentif dengan jadwal emisi yang menurun untuk mengurangi risiko kontraksi TVL mendadak.'
        ]
      }
    }
  },
  {
    slug: 'cbdc-pilot-programs-global-momentum',
    title: 'Central Bank Digital Currencies Gain Momentum',
    excerpt: 'Multiple countries announce pilot programs for CBDCs as digital currency adoption accelerates globally...',
    category: 'CBDC',
    readTime: '6 min read',
    trending: false,
    gradient: 'gradient-crypto',
    author: 'Macro Chain Team',
    publishedAt: '2025-08-15',
    updatedAt: '2025-08-16',
    tags: ['cbdc','adoption','policy'],
    heroImage: 'https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?q=80&w=1600&auto=format&fit=crop',
    keyPoints: [
      'Retail pilots emphasize settlement speed and cost transparency',
      'Interoperability and cross-border standards in active discussion',
      'Privacy-preserving compliance remains a central design goal'
    ],
    content: [
      'Central banks across diverse economic blocs have accelerated CBDC experimentation focusing on retail settlement efficiency and cross‑border interoperability.',
      {
        type: 'image',
        src: 'https://images.unsplash.com/photo-1554224155-3a589877462f?q=80&w=1600&auto=format&fit=crop',
        alt: 'Central bank building with digital motifs',
        caption: 'Public sector pilots explore programmable payments and privacy layers.'
      },
      'Privacy preserving compliance layers and programmable conditional payments are core themes emerging from sandbox reports.',
      'Industry observers expect selective production pilots to inform harmonized standards discussions next year.'
    ]
    ,
    locales: {
      id: {
        title: 'Mata Uang Digital Bank Sentral Kian Menguat',
        excerpt: 'Banyak negara mengumumkan program percontohan CBDC seiring percepatan adopsi mata uang digital secara global…',
        content: [
          'Bank sentral di berbagai blok ekonomi mempercepat eksperimen CBDC dengan fokus pada efisiensi penyelesaian ritel dan interoperabilitas lintas-batas.',
          { type: 'image', src: 'https://images.unsplash.com/photo-1554224155-3a589877462f?q=80&w=1600&auto=format&fit=crop', alt: 'Gedung bank sentral dengan motif digital', caption: 'Sektor publik mengeksplorasi pembayaran terprogram dan lapisan privasi.' },
          'Lapisan kepatuhan yang menjaga privasi dan pembayaran bersyarat yang dapat diprogram menjadi tema inti dari laporan sandbox.',
          'Pengamat industri memperkirakan pilot produksi terbatas akan menginformasikan diskusi standar harmonisasi tahun depan.'
        ]
      }
    }
  }
  ,
  {
    slug: 'solana-mobile-adoption-wave',
    title: 'Solana Mobile Sparks New Wave of Web3 App Adoption',
    excerpt: 'Faster on-chain UX and native crypto features drive dev interest and early user growth on mobile.',
    category: 'Ecosystem',
    readTime: '4 min read',
    trending: true,
    gradient: 'gradient-secondary',
    author: 'ChainVerse Labs',
    publishedAt: '2025-08-14',
    updatedAt: '2025-08-15',
    tags: ['solana','mobile','adoption','web3'],
    heroImage: 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?q=80&w=1600&auto=format&fit=crop',
    keyPoints: [
      'Solana-native mobile features reduce friction for onboarding',
      'Developers experiment with new UX patterns for signing and payments',
      'Early metrics show growth in sessions per user and retention'
    ],
    content: [
      'Web3 builders are rethinking mobile onboarding flows thanks to native crypto features. The smoother UX unlocks new application patterns for payments, tickets, and social.',
      {
        type: 'image',
        src: 'https://images.unsplash.com/photo-1546054454-aa26e2b734c7?q=80&w=1600&auto=format&fit=crop',
        alt: 'Hands holding a modern smartphone showing an app',
        caption: 'Native mobile crypto primitives reduce taps and time-to-value.'
      },
      'Early analytics point to stronger activation and retention cohorts as wallets become more tightly integrated into the mobile stack.'
    ]
    ,
    locales: {
      id: {
        title: 'Solana Mobile Memicu Gelombang Adopsi Aplikasi Web3',
        excerpt: 'UX on-chain yang lebih cepat dan fitur kripto native mendorong minat developer dan pertumbuhan awal pengguna.',
        content: [
          'Para builder Web3 menata ulang alur onboarding mobile berkat fitur kripto native. UX yang lebih mulus membuka pola aplikasi baru untuk pembayaran, tiket, dan sosial.',
          { type: 'image', src: 'https://images.unsplash.com/photo-1546054454-aa26e2b734c7?q=80&w=1600&auto=format&fit=crop', alt: 'Memegang ponsel pintar menampilkan aplikasi', caption: 'Primitif kripto di mobile mengurangi jumlah tap dan waktu menuju nilai.' },
          'Analitik awal menunjukkan aktivasi dan retensi yang lebih kuat seiring dompet kian terintegrasi di tumpukan mobile.'
        ]
      }
    }
  },
  {
    slug: 'ai-agents-trading-crypto-markets',
    title: 'AI Agents Quietly Enter Crypto Markets',
    excerpt: 'Lightweight agentic bots test market-making and arbitrage on-chain, raising questions on fairness and risk.',
    category: 'Research',
    readTime: '6 min read',
    trending: false,
    gradient: 'gradient-accent',
    author: 'Quant Desk',
    publishedAt: '2025-08-10',
    updatedAt: '2025-08-10',
    tags: ['ai','agents','market-making','arbitrage'],
  heroImage: aiAgentsThumb,
    keyPoints: [
      'Agentic bots focus on narrow tasks like quoting and rebalancing',
      'Risk frameworks adapt traditional market safeguards to on-chain venues',
      'Open questions remain on transparency and coordination'
    ],
    content: [
      'A new wave of AI agents has started probing on-chain markets with narrow mandates such as quoting ranges, inventory management, and cross-venue arbitrage.',
      { type: 'quote', text: 'Automation is inevitable; the debate is about guardrails, disclosure, and fair play.' },
      'Early deployments emphasize small size and strict risk parameters while tooling matures.'
    ]
    ,
    locales: {
      id: {
        title: 'Agen AI Mulai Masuk ke Pasar Kripto',
        excerpt: 'Bot agen ringan menguji market-making dan arbitrase on-chain, memunculkan pertanyaan soal keadilan dan risiko.',
        content: [
          'Gelombang baru agen AI mulai menguji pasar on-chain dengan mandat sempit seperti kuotasi rentang, manajemen inventori, dan arbitrase lintas venue.',
          { type: 'quote', text: 'Otomasi tak terelakkan; perdebatan ada pada pagar pengaman, keterbukaan, dan fair play.' },
          'Penerapan awal menekankan ukuran yang kecil dan parameter risiko yang ketat sembari tooling terus matang.'
        ]
      }
    }
  }
];

export const withLocale = (article: NewsArticle, lang: string): NewsArticle => {
  if (lang !== 'id' || !article.locales?.id) return article;
  const idLoc = article.locales.id;
  return {
    ...article,
    title: idLoc.title ?? article.title,
    excerpt: idLoc.excerpt ?? article.excerpt,
    content: idLoc.content ?? article.content,
    tags: idLoc.tags ?? article.tags,
    // category left as base for stable related filter
  };
};

export const getArticleBySlug = (slug: string) =>
  newsArticles.find(a => a.slug === slug);
