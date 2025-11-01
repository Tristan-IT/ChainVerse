import React, { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react';
import { useLearning } from './learning-context';
import { useAuth } from './auth-context';
import { tForLang } from './i18n-context';

export interface ThreadPost {
  id: string;
  authorId: string;
  authorName: string;
  authorLevel: number;
  authorPoints: number;
  authorStreak?: number;
  createdAt: string;
  content: string;
  tags?: string[];
  images?: string[]; // optional image URLs
  videos?: string[]; // optional video URLs (mp4/webm)
  up?: string[]; // userIds who upvoted
  down?: string[]; // userIds who downvoted
  likes: number; // legacy (kept for backward compatibility) – not used after voting introduced
  replies: ThreadPost[];
  parentId?: string;
  pinned?: boolean;
  locked?: boolean;
  deleted?: boolean;
  reports?: string[]; // userIds reporting
}

interface NotificationItem { id: string; message: string; createdAt: string; read?: boolean; type?: string; refId?: string; }

interface SocialContextValue {
  threads: ThreadPost[];
  createThread: (content: string, tags?: string[], images?: string[], videos?: string[]) => void;
  replyTo: (threadId: string, content: string, images?: string[], videos?: string[]) => void;
  toggleLike: (id: string) => void;
  notifications: NotificationItem[];
  markAllRead: () => void;
  notify: (message: string, type?: string, refId?: string) => void;
  reseedDemo: () => void;
  vote: (id: string, dir: 'up' | 'down') => void;
  editPost: (id: string, content: string) => void;
  deletePost: (id: string) => void;
  canPost: () => boolean;
  secondsUntilPost: () => number;
  following: string[];
  followersCount: number;
  follow: (userId: string) => void;
  unfollow: (userId: string) => void;
  isFollowing: (userId: string) => boolean;
  suggested: { id:string; name:string; level:number; threads:number }[];
}

const SocialContext = createContext<SocialContextValue | undefined>(undefined);

export const SocialProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { pointsTotal, streak } = useLearning();
  const { user } = useAuth();
  const level = Math.floor(pointsTotal / 250) + 1;
  const LS_KEY = 'cv_threads_v2';
  const LS_NOTIF = 'cv_notifs_v1';
  const LS_NOTIF_LANG = 'cv_notifs_lang_v1';
  const LS_FOLLOW = 'cv_follow_graph_v1';
  // Track language via localStorage only to avoid provider ordering issues
  const initialLang = (() => {
    try { return (localStorage.getItem('cv_lang') || 'id') as 'en'|'id'; } catch { return 'id'; }
  })();
  const langRef = useRef<'en'|'id'>(initialLang);
  const buildDemoNotifications = () => {
    const now = Date.now();
    const lang = (()=>{ try { return (localStorage.getItem('cv_lang')||'id') as 'en'|'id'; } catch { return 'id'; } })();
    const mk = (msg: string, type: string, offsetMin: number, refId?: string): NotificationItem => ({ id: 'n_demo_'+Math.random().toString(36).slice(2,8), message: msg, createdAt: new Date(now - offsetMin*60000).toISOString(), type, refId, read: false });
    try { localStorage.setItem(LS_NOTIF_LANG, lang); } catch {}
    return [
      // Streak milestones
      mk(tForLang(lang, 'notif.demo.streak3'), 'milestone', 8),
      mk(tForLang(lang, 'notif.demo.streak4'), 'milestone', 140),
      mk(tForLang(lang, 'notif.demo.streak5'), 'milestone', 280),
      // Quiz completions
      mk(tForLang(lang, 'notif.demo.quiz1'), 'quiz', 3),
      mk(tForLang(lang, 'notif.demo.quiz2'), 'quiz', 60),
      mk(tForLang(lang, 'notif.demo.quiz3'), 'quiz', 180),
      // Learning
      mk(tForLang(lang, 'notif.demo.modulePassed'), 'learning', 15, 'm1'),
      mk(tForLang(lang, 'notif.demo.reviewModule'), 'learning', 200, 'm1'),
      mk(tForLang(lang, 'notif.demo.dailyGoal'), 'learning', 360),
      // Mentions
      mk(tForLang(lang, 'notif.demo.mention1'), 'mention', 5),
      mk(tForLang(lang, 'notif.demo.mention2'), 'mention', 90),
      mk(tForLang(lang, 'notif.demo.mention3'), 'mention', 300),
      // Trends
      mk(tForLang(lang, 'notif.demo.trend1'), 'trend', 18),
      mk(tForLang(lang, 'notif.demo.trend2'), 'trend', 220),
      mk(tForLang(lang, 'notif.demo.trend3'), 'trend', 460),
      // Reports (with ids)
      mk(tForLang(lang, 'notif.demo.report', { id: 'tseed3' }), 'report', 25, 'tseed3'),
      mk(tForLang(lang, 'notif.demo.report', { id: 'tseed10' }), 'report', 240, 'tseed10'),
      mk(tForLang(lang, 'notif.demo.report', { id: 't_example_video' }), 'report', 720, 't_example_video'),
      // Follows (with users)
      mk(tForLang(lang, 'notif.demo.follow', { user: 'u_seed' }), 'follow', 12, 'u_seed'),
      mk(tForLang(lang, 'notif.demo.follow', { user: 'u_show' }), 'follow', 48, 'u_show'),
      mk(tForLang(lang, 'notif.demo.follow', { user: 'seedUser' }), 'follow', 520, 'seedUser'),
    ] as NotificationItem[];
  };
  const normalize = (arr: any[]): ThreadPost[] => {
    const norm = (p: any): ThreadPost => ({
      id: String(p.id),
      authorId: String(p.authorId),
      authorName: String(p.authorName),
      authorLevel: Number(p.authorLevel) || 1,
      authorPoints: Number(p.authorPoints) || 0,
      authorStreak: typeof p.authorStreak === 'number' ? p.authorStreak : 0,
      createdAt: p.createdAt || new Date().toISOString(),
      content: String(p.content || ''),
      tags: Array.isArray(p.tags) ? p.tags : [],
      images: Array.isArray(p.images) ? p.images : [],
      videos: Array.isArray(p.videos) ? p.videos : [],
      up: Array.isArray(p.up) ? p.up : [],
      down: Array.isArray(p.down) ? p.down : [],
      likes: Number(p.likes) || 0,
      replies: Array.isArray(p.replies) ? (p.replies as any[]).map(norm) : [],
      parentId: p.parentId,
      pinned: !!p.pinned,
      locked: !!p.locked,
      deleted: !!p.deleted,
      reports: Array.isArray(p.reports) ? p.reports : [],
    });
    try { return (arr || []).map(norm); } catch { return []; }
  };

  const [threads, setThreads] = useState<ThreadPost[]>(() => {
    try { const raw = localStorage.getItem(LS_KEY); if (raw) return normalize(JSON.parse(raw)); } catch {}
    return [{
  id: 't1', authorId: 'sys', authorName: 'ChainVerse Bot', authorLevel: 99, authorPoints: 99999, authorStreak: 0,
      createdAt: new Date().toISOString(), content: 'Selamat datang di Trends! Mulai diskusi pertama kamu ✨', tags: ['welcome'], likes: 3, replies: []
    }];
  });
  const [notifications, setNotifications] = useState<NotificationItem[]>(() => {
    try { const raw = localStorage.getItem(LS_NOTIF); if (raw) return JSON.parse(raw); } catch {}
    return buildDemoNotifications();
  });
  const [followGraph, setFollowGraph] = useState<Record<string,string[]>>(()=>{
    try { const raw = localStorage.getItem(LS_FOLLOW); if (raw) return JSON.parse(raw); } catch {}
    return {};
  });
  // Base cooldown adaptif: turun dengan level yang lebih tinggi (min 3s)
  const baseCooldown = (lvl: number) => Math.max(3000, 15000 - (lvl-1)*1000);
  const COOLDOWN_MS = baseCooldown(level);
  const [lastAction, setLastAction] = useState<number>(() => {
    try { const r = localStorage.getItem('cv_last_post'); return r? parseInt(r,10):0; } catch { return 0; }
  });

  const canPost = () => {
    return Date.now() - lastAction >= COOLDOWN_MS;
  };
  const secondsUntilPost = () => Math.max(0, Math.ceil((COOLDOWN_MS - (Date.now()-lastAction))/1000));

  // Persist to localStorage
  useEffect(() => { try { localStorage.setItem(LS_KEY, JSON.stringify(threads)); } catch {} }, [threads]);
  useEffect(() => { try { localStorage.setItem(LS_NOTIF, JSON.stringify(notifications)); } catch {} }, [notifications]);
  // If current notifications are demo-only and language changes (detected via localStorage), reseed automatically
  const notificationsRef = useRef(notifications);
  useEffect(() => { notificationsRef.current = notifications; }, [notifications]);
  useEffect(() => {
    const checkLangChange = () => {
      let cur: 'en'|'id';
      try { cur = (localStorage.getItem('cv_lang') || 'id') as 'en'|'id'; } catch { cur = 'id'; }
      if (langRef.current !== cur) {
        langRef.current = cur;
        try {
          const ns = notificationsRef.current;
          const isDemo = (n: typeof ns[number]) => String(n.id || '').startsWith('n_demo_');
          const isLegacyDemo = (n: typeof ns[number]) => {
            const m = n.message || '';
            // Quiz
            if (/^✅?\s*Kuis selesai: \+\d+ poin \(hari ini \d+\/\d+\)\.?$/i.test(m)) return true;
            if (/^✅?\s*Quiz complete: \+\d+ pts \(today \d+\/\d+\)\.?$/i.test(m)) return true;
            // Mentions (demo uses alice/bob/charlie)
            if (/^@alice menyebut @kamu.*$/i.test(m) || /^@bob menyebut @kamu.*$/i.test(m) || /^@charlie menyebut @kamu.*$/i.test(m)) return true;
            if (/^@alice mentioned @you.*$/i.test(m) || /^@bob mentioned @you.*$/i.test(m) || /^@charlie mentioned @you.*$/i.test(m)) return true;
            // Streak
            if(/^\s*🔥?\s*Streak hari ke-\d+!\s*Teruskan\.?$/i.test(m)) return true;
            if(/^\s*🔥?\s*Streak day \d+!\s*Keep it going\.?$/i.test(m)) return true;
            // Learning
            if(/^Modul\s*M1\s*lulus\.\s*Konten berikutnya terbuka\.?$/i.test(m)) return true;
            if(/^🎓 Module M1 passed\. Next content unlocked\.?$/i.test(m)) return true;
            if(/^Review ringkasan M1 untuk akurasi maksimal\.?$/i.test(m)) return true;
            if(/^🎓 Review M1 summary to maximize accuracy\.?$/i.test(m)) return true;
            if(/^Target harian tercapai\.\s*Bagus!?$/i.test(m)) return true;
            if(/^🎓 Daily learning goal reached\. Great!?$/i.test(m)) return true;
            // Trends
            if(/^BTC sedang tren \+5% hari ini\. Watchlist diperbarui\.?$/i.test(m)) return true;
            if(/^BTC is trending \+5% today\. Watchlist updated\.?$/i.test(m)) return true;
            if(/^ETH menyentuh harga tertinggi mingguan\. Sentimen naik\.?$/i.test(m)) return true;
            if(/^ETH hit a new weekly high\. Sentiment rising\.?$/i.test(m)) return true;
            if(/^PEPE naik \+12% dalam 24 jam\. Volatilitas meningkat\.?$/i.test(m)) return true;
            if(/^PEPE spikes \+12% in 24h\. Volatility increasing\.?$/i.test(m)) return true;
            // Reports with id
            if(/^Post dilaporkan \([^)]+\)\.?$/i.test(m)) return true;
            if(/^A post was reported \([^)]+\)\.?$/i.test(m)) return true;
            // Follows (demo follows)
            if(/^Kamu mengikuti\s+[\w_]+\.?$/i.test(m)) return true;
            if(/^You followed\s+[\w_]+\.?$/i.test(m)) return true;
            return false;
          };
          const hasDemo = ns.some(n => isDemo(n) || isLegacyDemo(n));
          const seededLang = localStorage.getItem(LS_NOTIF_LANG);
          // Update known runtime messages to current language (non-destructive)
          const transformLegacy = (msg: string, type?: string): string => {
            if (cur === 'en') {
              // ID -> EN conversions
              // Quiz
              let m = msg.replace(/^✅?\s*Kuis selesai: \+(\d+) poin \(hari ini (\d+)\/(\d+)\)\.?$/i, (_s, p1, p2, p3) => `✅ Quiz complete: +${p1} pts (today ${p2}/${p3}).`);
              // Mentions
              m = m.replace(/@([a-z0-9_]+) menyebut @([a-z0-9_]+)(?:.*thread terbaru\.|.*balasan\.|.*analisa BTC\.)?/i, (_s, u1, u2) => `@${u1} mentioned @${u2}` + (msg.includes('thread terbaru') ? ' in the latest thread.' : msg.includes('balasan') ? ' in a reply.' : msg.includes('analisa BTC') ? ': check their BTC analysis.' : '.'));
              // Streak
              m = m.replace(/^\s*🔥?\s*Streak hari ke-(\d+)!\s*Teruskan\.?$/i, (_s, d) => `🔥 Streak day ${d}! Keep it going.`);
              // Follow
              m = m.replace(/^Kamu mengikuti\s+([\w_]+)\.?$/i, (_s, u) => `You followed ${u}`);
              // Learning
              m = m.replace(/^Modul\s*M1\s*lulus\.\s*Konten berikutnya terbuka\.?$/i, '🎓 Module M1 passed. Next content unlocked.');
              m = m.replace(/^Review ringkasan M1 untuk akurasi maksimal\.?$/i, '🎓 Review M1 summary to maximize accuracy.');
              m = m.replace(/^Target harian tercapai\.\s*Bagus!?$/i, '🎓 Daily learning goal reached. Great!');
              // Reports
              m = m.replace(/^Post dilaporkan \(([^)]+)\)\.?$/i, (_s, id) => `A post was reported (${id}).`);
              // Trends
              m = m.replace(/^BTC sedang tren \+5% hari ini\. Watchlist diperbarui\.?$/i, 'BTC is trending +5% today. Watchlist updated.');
              m = m.replace(/^ETH menyentuh harga tertinggi mingguan\. Sentimen naik\.?$/i, 'ETH hit a new weekly high. Sentiment rising.');
              m = m.replace(/^PEPE naik \+12% dalam 24 jam\. Volatilitas meningkat\.?$/i, 'PEPE spikes +12% in 24h. Volatility increasing.');
              return m;
            } else {
              // EN -> ID conversions
              let m = msg.replace(/^✅?\s*Quiz complete: \+(\d+) pts \(today (\d+)\/(\d+)\)\.?$/i, (_s, p1, p2, p3) => `✅ Kuis selesai: +${p1} poin (hari ini ${p2}/${p3}).`);
              m = m.replace(/@([a-z0-9_]+) mentioned @([a-z0-9_]+)(?:.*latest thread\.|.*reply\.|.*BTC analysis\.)?/i, (_s, u1, u2) => `@${u1} menyebut @${u2}` + (msg.includes('latest thread') ? ' di thread terbaru.' : msg.includes('reply') ? ' di balasan.' : msg.includes('BTC analysis') ? ': cek analisa BTC.' : '.'));
              m = m.replace(/^\s*🔥?\s*Streak day (\d+)!\s*Keep it going\.?$/i, (_s, d) => `🔥 Streak hari ke-${d}! Teruskan.`);
              m = m.replace(/^You followed\s+([\w_]+)\.?$/i, (_s, u) => `Kamu mengikuti ${u}`);
              m = m.replace(/^🎓 Module M1 passed\. Next content unlocked\.?$/i, '🎓 Modul M1 lulus. Konten berikutnya terbuka.');
              m = m.replace(/^🎓 Review M1 summary to maximize accuracy\.?$/i, '🎓 Review ringkasan M1 untuk akurasi maksimal.');
              m = m.replace(/^🎓 Daily learning goal reached\. Great!?$/i, '🎓 Target harian tercapai. Bagus!');
              m = m.replace(/^A post was reported \(([^)]+)\)\.?$/i, (_s, id) => `Post dilaporkan (${id}).`);
              m = m.replace(/^BTC is trending \+5% today\. Watchlist updated\.?$/i, 'BTC sedang tren +5% hari ini. Watchlist diperbarui.');
              m = m.replace(/^ETH hit a new weekly high\. Sentiment rising\.?$/i, 'ETH menyentuh harga tertinggi mingguan. Sentimen naik.');
              m = m.replace(/^PEPE spikes \+12% in 24h\. Volatility increasing\.?$/i, 'PEPE naik +12% dalam 24 jam. Volatilitas meningkat.');
              return m;
            }
          };
          const remapKnown = (arr: typeof ns) => arr.map(n => {
            if (n.type === 'report' && n.refId) {
              return { ...n, message: tForLang(cur, 'notif.demo.report', { id: n.refId }) };
            }
            if (n.type === 'follow' && n.refId) {
              return { ...n, message: tForLang(cur, 'notif.demo.follow', { user: n.refId }) };
            }
            // Attempt legacy content transformation based on message content
            return { ...n, message: transformLegacy(n.message, n.type) };
          });
          if (hasDemo) {
            // Always rebuild demo set to match current language; preserve non-demo items
            const seed = buildDemoNotifications();
            const nonDemo = remapKnown(ns.filter(n => !isDemo(n) && !isLegacyDemo(n)));
            setNotifications([...seed, ...nonDemo]);
          } else {
            // No demo items; still remap known runtime strings
            setNotifications(remapKnown(ns));
          }
        } catch {}
      }
    };
    const iv = window.setInterval(checkLangChange, 1000);
    const onFocus = () => checkLangChange();
    window.addEventListener('focus', onFocus);
    return () => { window.clearInterval(iv); window.removeEventListener('focus', onFocus); };
    // run once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Normalize existing notifications to current language on mount (handles cases where language was already set previously)
  useEffect(() => {
    try {
      const ns = notificationsRef.current;
      const cur = (() => { try { return (localStorage.getItem('cv_lang') || 'id') as 'en'|'id'; } catch { return 'id'; } })();
      const isDemo = (n: typeof ns[number]) => String(n.id || '').startsWith('n_demo_');
      const hasDemo = ns.some(isDemo);
      const transformLegacy = (msg: string, type?: string): string => {
        if (cur === 'en') {
          let m = msg.replace(/^✅?\s*Kuis selesai: \+(\d+) poin \(hari ini (\d+)\/(\d+)\)\.?$/i, (_s, p1, p2, p3) => `✅ Quiz complete: +${p1} pts (today ${p2}/${p3}).`);
          m = m.replace(/@([a-z0-9_]+) menyebut @([a-z0-9_]+)(?:.*thread terbaru\.|.*balasan\.|.*analisa BTC\.)?/i, (_s, u1, u2) => `@${u1} mentioned @${u2}` + (msg.includes('thread terbaru') ? ' in the latest thread.' : msg.includes('balasan') ? ' in a reply.' : msg.includes('analisa BTC') ? ': check their BTC analysis.' : '.'));
          m = m.replace(/^\s*🔥?\s*Streak hari ke-(\d+)!\s*Teruskan\.?$/i, (_s, d) => `🔥 Streak day ${d}! Keep it going.`);
          m = m.replace(/^Kamu mengikuti\s+([\w_]+)\.?$/i, (_s, u) => `You followed ${u}`);
          m = m.replace(/^Modul\s*M1\s*lulus\.\s*Konten berikutnya terbuka\.?$/i, '🎓 Module M1 passed. Next content unlocked.');
          m = m.replace(/^Review ringkasan M1 untuk akurasi maksimal\.?$/i, '🎓 Review M1 summary to maximize accuracy.');
          m = m.replace(/^Target harian tercapai\.\s*Bagus!?$/i, '🎓 Daily learning goal reached. Great!');
          m = m.replace(/^Post dilaporkan \(([^)]+)\)\.?$/i, (_s, id) => `A post was reported (${id}).`);
          m = m.replace(/^BTC sedang tren \+5% hari ini\. Watchlist diperbarui\.?$/i, 'BTC is trending +5% today. Watchlist updated.');
          m = m.replace(/^ETH menyentuh harga tertinggi mingguan\. Sentimen naik\.?$/i, 'ETH hit a new weekly high. Sentiment rising.');
          m = m.replace(/^PEPE naik \+12% dalam 24 jam\. Volatilitas meningkat\.?$/i, 'PEPE spikes +12% in 24h. Volatility increasing.');
          return m;
        } else {
          let m = msg.replace(/^✅?\s*Quiz complete: \+(\d+) pts \(today (\d+)\/(\d+)\)\.?$/i, (_s, p1, p2, p3) => `✅ Kuis selesai: +${p1} poin (hari ini ${p2}/${p3}).`);
          m = m.replace(/@([a-z0-9_]+) mentioned @([a-z0-9_]+)(?:.*latest thread\.|.*reply\.|.*BTC analysis\.)?/i, (_s, u1, u2) => `@${u1} menyebut @${u2}` + (msg.includes('latest thread') ? ' di thread terbaru.' : msg.includes('reply') ? ' di balasan.' : msg.includes('BTC analysis') ? ': cek analisa BTC.' : '.'));
          m = m.replace(/^\s*🔥?\s*Streak day (\d+)!\s*Keep it going\.?$/i, (_s, d) => `🔥 Streak hari ke-${d}! Teruskan.`);
          m = m.replace(/^You followed\s+([\w_]+)\.?$/i, (_s, u) => `Kamu mengikuti ${u}`);
          m = m.replace(/^🎓 Module M1 passed\. Next content unlocked\.?$/i, '🎓 Modul M1 lulus. Konten berikutnya terbuka.');
          m = m.replace(/^🎓 Review M1 summary to maximize accuracy\.?$/i, '🎓 Review ringkasan M1 untuk akurasi maksimal.');
          m = m.replace(/^🎓 Daily learning goal reached\. Great!?$/i, '🎓 Target harian tercapai. Bagus!');
          m = m.replace(/^A post was reported \(([^)]+)\)\.?$/i, (_s, id) => `Post dilaporkan (${id}).`);
          m = m.replace(/^BTC is trending \+5% today\. Watchlist updated\.?$/i, 'BTC sedang tren +5% hari ini. Watchlist diperbarui.');
          m = m.replace(/^ETH hit a new weekly high\. Sentiment rising\.?$/i, 'ETH menyentuh harga tertinggi mingguan. Sentimen naik.');
          m = m.replace(/^PEPE spikes \+12% in 24h\. Volatility increasing\.?$/i, 'PEPE naik +12% dalam 24 jam. Volatilitas meningkat.');
          return m;
        }
      };
      const remapKnown = (arr: typeof ns) => arr.map(n => {
        if (n.type === 'report' && n.refId) return { ...n, message: tForLang(cur, 'notif.demo.report', { id: n.refId }) };
        if (n.type === 'follow' && n.refId) return { ...n, message: tForLang(cur, 'notif.demo.follow', { user: n.refId }) };
        return { ...n, message: transformLegacy(n.message, n.type) };
      });
      if (hasDemo) {
        const seed = buildDemoNotifications();
        const nonDemo = remapKnown(ns.filter(n => !isDemo(n)));
        setNotifications([...seed, ...nonDemo]);
      } else {
        setNotifications(remapKnown(ns));
      }
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // If existing storage is an empty list, seed demo notifications once
  useEffect(() => {
    try {
      const raw = localStorage.getItem(LS_NOTIF);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length === 0 && notifications.length === 0) {
          const seed = buildDemoNotifications();
          setNotifications(seed);
        }
      }
    } catch {}
    // run only on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { try { localStorage.setItem(LS_FOLLOW, JSON.stringify(followGraph)); } catch {} }, [followGraph]);

  // Deterministic demo streak assignment for any posts/replies missing it (ensures badges show on all example content)
  const hashCode = (s: string) => {
    let h = 0;
    for (let i = 0; i < s.length; i++) h = Math.imul(31, h) + s.charCodeAt(i) | 0;
    return Math.abs(h);
  };
  const demoStreakFor = (id: string): number => {
    const h = hashCode(id) % 100;
    if (h < 50) return (h % 9) + 1;           // 1-9
    if (h < 75) return 10 + (h % 20);         // 10-29
    if (h < 90) return 30 + (h % 70);         // 30-99
    if (h < 98) return 100 + (h % 80);        // 100-179
    return 200 + (h % 50);                    // 200-249
  };
  useEffect(() => {
    setThreads(prev => {
      let changed = false;
      const assign = (arr: ThreadPost[]): ThreadPost[] => arr.map(p => {
        let node = p;
        const needs = typeof p.authorStreak !== 'number' || p.authorStreak <= 0;
        if (needs) {
          node = { ...node, authorStreak: demoStreakFor(p.id) };
          changed = true;
        }
        if (node.replies && node.replies.length) {
          const reps = assign(node.replies);
          if (reps !== node.replies) node = { ...node, replies: reps };
        }
        return node;
      });
      const next = assign(prev);
      if (changed) setTimeout(() => broadcast('sync_threads', next), 0);
      return next;
    });
    // Re-run if the number of threads changes (e.g., after demo seeding on first load)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [threads.length]);

  // Simple in-tab realtime using BroadcastChannel
  const channelRef = useRef<BroadcastChannel | null>(null);
  useEffect(() => {
    try { channelRef.current = new BroadcastChannel('cv_threads'); } catch {}
    const ch = channelRef.current;
  if (ch) {
      ch.onmessage = (ev) => {
        const { type, payload } = ev.data || {};
    if (type === 'sync_threads') setThreads(Array.isArray(payload) ? normalize(payload) : []);
        if (type === 'new_notification') setNotifications(n => [payload, ...n]);
  if (type === 'sync_follow') setFollowGraph(payload);
      };
    }
    return () => { if (ch) ch.close(); };
  }, []);

  const broadcast = (type: string, payload: any) => {
    try { channelRef.current?.postMessage({ type, payload }); } catch {}
  };

  // Ensure current user entry exists in follow graph
  useEffect(()=>{
    if (user && !followGraph[user.id]) {
      setFollowGraph(g => ({ ...g, [user.id]: [] }));
    }
  },[user]);

  const following = user ? (followGraph[user.id] || []) : [];
  const followersCount = user ? Object.values(followGraph).filter(arr => arr.includes(user.id)).length : 0;
  const follow = (uid: string) => {
    if (!user || uid===user.id) return;
    setFollowGraph(g => {
      const cur = new Set(g[user.id]||[]); cur.add(uid);
      const next = { ...g, [user.id]: Array.from(cur) };
      setTimeout(()=>broadcast('sync_follow', next),0);
      return next;
    });
  };
  const unfollow = (uid: string) => {
    if (!user || uid===user.id) return;
    setFollowGraph(g => {
      const cur = new Set(g[user.id]||[]); cur.delete(uid);
      const next = { ...g, [user.id]: Array.from(cur) };
      setTimeout(()=>broadcast('sync_follow', next),0);
      return next;
    });
  };
  const isFollowing = (uid: string) => !!user && following.includes(uid);

  const emitMentionNotifications = (text: string, excludeUserId?: string) => {
    const mentionMatches = Array.from(new Set((text.match(/@([a-zA-Z0-9_]+)/g)||[]).map(m=>m.slice(1))));
    if (mentionMatches.length === 0) return;
    const lang: 'en'|'id' = (()=>{ try { return (localStorage.getItem('cv_lang')||'id') as any; } catch { return 'id'; } })();
    mentionMatches.forEach(username => {
      if (user && username === user.username) return; // skip self
      const msg = lang === 'en'
        ? `@${user?.username||'someone'} mentioned @${username}`
        : `@${user?.username||'seseorang'} menyebut @${username}`;
      const notif: NotificationItem = { id: 'n'+Date.now()+Math.random().toString(36).slice(2,6), message: msg, createdAt: new Date().toISOString(), type: 'mention' };
      setNotifications(n => [notif, ...n]);
      broadcast('new_notification', notif);
    });
  };

  const notify = (message: string, type: string = 'generic', refId?: string) => {
    const notif: NotificationItem = { id: 'n'+Date.now()+Math.random().toString(36).slice(2,6), message, createdAt: new Date().toISOString(), type, refId };
    setNotifications(n => [notif, ...n]);
    broadcast('new_notification', notif);
  };

  const reseedDemo = () => {
    const seed = buildDemoNotifications();
    setNotifications(seed);
    try { localStorage.setItem(LS_NOTIF, JSON.stringify(seed)); } catch {}
  };

  const createThread = useCallback((content: string, tags: string[] = [], images: string[] = [], videos: string[] = []) => {
    if (!user) return;
    if (!canPost()) return;
    const now = new Date().toISOString();
    setThreads(t => {
      const next = [{
      id: 't' + now + Math.random().toString(36).slice(2,8),
      authorId: user.id,
      authorName: user.username,
      authorLevel: level,
      authorPoints: pointsTotal,
      authorStreak: streak,
      createdAt: now,
  content, tags, images: images.filter(u=>/^https?:\/\//i.test(u)).slice(0,4), videos: videos.filter(u=>/^https?:\/\//i.test(u) && /\.(mp4|webm)(\?|$)/i.test(u)).slice(0,2), likes: 0, up: [], down: [], replies: [], pinned: false, locked: false, deleted: false, reports: []
      }, ...t];
      setTimeout(() => broadcast('sync_threads', next), 0);
      return next;
    });
    emitMentionNotifications(content, user.id);
    setLastAction(Date.now());
    try { localStorage.setItem('cv_last_post', String(Date.now())); } catch {}
  }, [user, level, pointsTotal, streak]);

  const replyTo = useCallback((threadId: string, content: string, images: string[] = [], videos: string[] = []) => {
    if (!user) return;
    if (!canPost()) return;
    const addReplyRecursive = (arr: ThreadPost[]): ThreadPost[] => arr.map(th => {
      if (th.id === threadId) {
        const now = new Date().toISOString();
  const newReply: ThreadPost = { id: 'r'+now+Math.random().toString(36).slice(2,8), authorId: user.id, authorName: user.username, authorLevel: level, authorPoints: pointsTotal, authorStreak: streak, createdAt: now, content, images: images.filter(u=>/^https?:\/\//i.test(u)).slice(0,3), videos: videos.filter(u=>/^https?:\/\//i.test(u) && /\.(mp4|webm)(\?|$)/i.test(u)).slice(0,1), likes: 0, up: [], down: [], replies: [], parentId: th.id, pinned: false, locked: false, deleted: false, reports: [] };
        return { ...th, replies: [...th.replies, newReply] };
      }
      if (th.replies.length) return { ...th, replies: addReplyRecursive(th.replies) };
      return th;
    });
    setThreads(ts => {
      const next = addReplyRecursive(ts);
      setTimeout(() => broadcast('sync_threads', next), 0);
      return next;
    });
    emitMentionNotifications(content, user.id);
    setLastAction(Date.now());
    try { localStorage.setItem('cv_last_post', String(Date.now())); } catch {}
  }, [user, level, pointsTotal, streak]);

  const toggleLike = useCallback((id: string) => {
    setThreads(ts => {
      const next = ts.map(th => {
      if (th.id === id) return { ...th, likes: th.likes + 1 };
      return { ...th, replies: th.replies.map(r => r.id === id ? { ...r, likes: r.likes + 1 } : r) };
      });
      setTimeout(() => broadcast('sync_threads', next), 0);
      return next;
    });
  }, []);

  const mutateRecursive = (arr: ThreadPost[], predicate: (p: ThreadPost)=>boolean, mut: (p: ThreadPost)=>ThreadPost, remove=false): ThreadPost[] => {
    return arr.filter(p => !remove || !predicate(p)).map(p => {
      if (predicate(p)) {
        return mut(p);
      }
      if (p.replies.length) {
        const reps = mutateRecursive(p.replies, predicate, mut, remove);
        return reps !== p.replies ? { ...p, replies: reps } : p;
      }
      return p;
    });
  };

  const vote = (id: string, dir: 'up' | 'down') => {
    if (!user) return;
    setThreads(ts => {
      const next = mutateRecursive(ts, p => p.id === id, p => {
      const up = new Set(p.up||[]);
      const down = new Set(p.down||[]);
      if (dir === 'up') {
        if (up.has(user.id)) up.delete(user.id); else { up.add(user.id); down.delete(user.id); }
      } else {
        if (down.has(user.id)) down.delete(user.id); else { down.add(user.id); up.delete(user.id); }
      }
      return { ...p, up: Array.from(up), down: Array.from(down) };
      });
      setTimeout(() => broadcast('sync_threads', next), 0);
      return next;
    });
  };

  // Sync current user's streak into authored posts/replies when streak changes
  useEffect(() => {
    if (!user) return;
    setThreads(prev => {
      let changed = false;
      const update = (arr: ThreadPost[]): ThreadPost[] => arr.map(p => {
        let node = p;
        if (p.authorId === user.id && p.authorStreak !== streak) {
          node = { ...p, authorStreak: streak };
          changed = true;
        }
        if (node.replies && node.replies.length) {
          const reps = update(node.replies);
          if (reps !== node.replies) node = { ...node, replies: reps };
        }
        return node;
      });
      const next = update(prev);
      if (changed) setTimeout(() => broadcast('sync_threads', next), 0);
      return next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [streak, user?.id]);

  const editPost = (id: string, content: string) => {
    if (!user) return;
    setThreads(ts => {
      const next = mutateRecursive(ts, p => p.id === id && p.authorId === user.id, p => ({ ...p, content }));
      setTimeout(() => broadcast('sync_threads', next), 0);
      return next;
    });
  };

  const deletePost = (id: string) => {
    if (!user) return;
    // Soft delete: tandai deleted dan kosongkan konten
    setThreads(ts => {
      const next = mutateRecursive(ts, p => p.id === id && p.authorId === user.id, p => ({ ...p, deleted: true, content: '(deleted)' }));
      setTimeout(() => broadcast('sync_threads', next), 0);
      return next;
    });
  };

  const reportPost = (id: string) => {
    if (!user) return;
    setThreads(ts => mutateRecursive(ts, p => p.id === id, p => ({ ...p, reports: Array.from(new Set([...(p.reports||[]), user.id])) })));
    const lang = (()=>{ try { return (localStorage.getItem('cv_lang')||'id') as 'en'|'id'; } catch { return 'id'; } })();
    const message = lang === 'en' ? `A post was reported (${id})` : `Post dilaporkan (${id}).`;
    const notif: NotificationItem = { id: 'n'+Date.now()+Math.random().toString(36).slice(2,6), message, createdAt: new Date().toISOString(), type: 'report', refId: id };
    setNotifications(n => [notif,...n]); broadcast('new_notification', notif);
  };

  const toggleLock = (id: string) => {
    if (!user || user.username !== 'admin') return; // simple mod gate
    setThreads(ts => mutateRecursive(ts, p => p.id === id, p => ({ ...p, locked: !p.locked })));
  };
  const togglePin = (id: string) => {
    if (!user || user.username !== 'admin') return;
    setThreads(ts => mutateRecursive(ts, p => p.id === id, p => ({ ...p, pinned: !p.pinned })));
  };

  // local computeHotScore used by consumers (also exported below for utilities)
  const _computeHotScore = (post: ThreadPost) => {
    const score = (post.up?.length||0) - (post.down?.length||0);
    const ageHours = (Date.now() - Date.parse(post.createdAt)) / 3600000;
    return score / Math.pow(ageHours + 2, 1.5);
  };

  // Seeding large dataset (demo) on first load if small
  useEffect(() => {
    if (threads.length > 25) return; // already seeded or user content
    const random = (arr: string[]) => arr[Math.floor(Math.random()*arr.length)];
    const TAGS = ['bitcoin','defi','eth','layer2','cbdc','nft','macro','ai','privacy','staking'];
    const SAMPLE = ['Bagaimana menurut kalian outlook pasar minggu ini?','Yield farming masih menarik?','Regulasi baru bisa pengaruhi adopsi kah?','Layer 2 mana yang paling efisien saat ini?','Apakah CBDC ancaman untuk stablecoin?','Trend NFT gaming bakal balik?','Analisa on-chain menunjukkan akumulasi.'];
    const seeded: ThreadPost[] = [];
    const SAMPLE_IMG = [
      'https://images.unsplash.com/photo-1621768216002-5e6b95b39d30?auto=format&fit=crop&w=800&q=60',
      'https://images.unsplash.com/photo-1621416894569-0f39d0c2b85d?auto=format&fit=crop&w=800&q=60',
      'https://images.unsplash.com/photo-1642104704078-27b17f97daa8?auto=format&fit=crop&w=800&q=60'
    ];
    const SAMPLE_VID = [
      'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4',
      'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/forest.mp4'
    ];
    const showcase: ThreadPost[] = [
      { id: 't_example_image', authorId: 'u_show', authorName: 'showcase', authorLevel: 9, authorPoints: 9000, authorStreak: 48, createdAt: new Date(Date.now()-5*60*1000).toISOString(), content: 'Contoh post dengan beberapa gambar market sentiment & on-chain metric snapshot.', tags:['example','gallery'], images: SAMPLE_IMG.slice(0,3), videos: [], likes:0, up:[], down:[], replies:[{ id:'r_example_img', authorId:'u_demo', authorName:'replyUser', authorLevel:3, authorPoints:710, authorStreak: 7, createdAt:new Date(Date.now()-3*60*1000).toISOString(), content:'Gambar kedua menarik, volume naik tajam.', images:[SAMPLE_IMG[1]], videos:[], likes:0, up:[], down:[], replies:[], parentId:'t_example_image', pinned:false, locked:false, deleted:false, reports:[], tags:['insight'] }], pinned:true, locked:false, deleted:false, reports:[] },
      { id: 't_example_video', authorId: 'u_show', authorName: 'showcase', authorLevel: 9, authorPoints: 9000, authorStreak: 48, createdAt: new Date(Date.now()-4*60*1000).toISOString(), content: 'Contoh post dengan video pendek analisis pasar (demo).', tags:['example','video'], images: [], videos: [SAMPLE_VID[0]], likes:0, up:[], down:[], replies:[{ id:'r_example_vid', authorId:'u_demo', authorName:'replyUser', authorLevel:2, authorPoints:430, authorStreak: 5, createdAt:new Date(Date.now()-2*60*1000).toISOString(), content:'Videonya jelas, terima kasih!', images:[], videos:[], likes:0, up:[], down:[], replies:[], parentId:'t_example_video', pinned:false, locked:false, deleted:false, reports:[], tags:['thanks'] }], pinned:true, locked:false, deleted:false, reports:[] }
    ];
    for (let i=0;i<40;i++) {
      const created = new Date(Date.now() - i*3600*1000).toISOString();
      const replies: ThreadPost[] = [];
      const replyCount = Math.floor(Math.random()*4);
      for (let r=0;r<replyCount;r++) {
        const nestedReplies: ThreadPost[] = [];
        const nestedCount = Math.floor(Math.random()*3);
        for (let nr=0; nr<nestedCount; nr++) {
          nestedReplies.push({ id: 'sr'+i+r+nr, authorId: 'u_demo', authorName: 'demoUser', authorLevel: 3, authorPoints: 750, authorStreak: Math.floor(Math.random()*15)+1, createdAt: new Date(Date.now()- (i*3600 + r*600 + nr*300)*1000).toISOString(), content: 'Nested reply '+nr, images: Math.random()<0.15? [random(SAMPLE_IMG)] : undefined, videos: Math.random()<0.05? [random(SAMPLE_VID)] : undefined, likes:0, up:[], down:[], replies: [], parentId: 'r'+i+r, pinned:false, locked:false, deleted:false, reports:[], tags:[random(TAGS)] });
        }
        replies.push({ id: 'r'+i+r, authorId: 'u_demo', authorName: 'replyUser', authorLevel: 2, authorPoints: 420, authorStreak: Math.floor(Math.random()*20)+1, createdAt: new Date(Date.now()- (i*3600 + r*900)*1000).toISOString(), content: 'Reply '+r+' untuk thread '+i, images: Math.random()<0.25? [random(SAMPLE_IMG)] : undefined, videos: Math.random()<0.08? [random(SAMPLE_VID)] : undefined, likes:0, up:[], down:[], replies: nestedReplies, parentId: 'tseed'+i, pinned:false, locked:false, deleted:false, reports:[], tags:[random(TAGS)] });
      }
  seeded.push({ id: 'tseed'+i, authorId: 'u_seed', authorName: 'seedUser', authorLevel: 5, authorPoints: 2500, authorStreak: 12, createdAt: created, content: random(SAMPLE), images: Math.random()<0.4? [random(SAMPLE_IMG)] : undefined, videos: Math.random()<0.2? [random(SAMPLE_VID)] : undefined, tags: [random(TAGS), random(TAGS)].filter((v,i,a)=>a.indexOf(v)===i), likes:0, up:[], down:[], replies, pinned: i<2, locked:false, deleted:false, reports:[] });
    }
  setThreads(t => [...showcase, ...t, ...seeded]);
    // Seed follow graph demo: showcase follows seedUser, seedUser follows showcase
    setFollowGraph(g => {
      const next = { ...g };
      if (!next['u_show']) next['u_show'] = ['u_seed']; else if (!next['u_show'].includes('u_seed')) next['u_show'].push('u_seed');
      if (!next['u_seed']) next['u_seed'] = ['u_show']; else if (!next['u_seed'].includes('u_show')) next['u_seed'].push('u_show');
      return next;
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const markAllRead = () => setNotifications(ns => ns.map(n => ({ ...n, read: true })));

  // Suggested users (top authors by thread count not yet followed)
  const authorCounts: Record<string,{ id:string; name:string; level:number; threads:number }> = {};
  threads.forEach(t=>{
    if (!authorCounts[t.authorId]) authorCounts[t.authorId] = { id:t.authorId, name:t.authorName, level:t.authorLevel, threads:0 };
    authorCounts[t.authorId].threads += 1;
  });
  const suggested = Object.values(authorCounts)
    .filter(a=>!user || (a.id !== user.id && !following.includes(a.id)))
    .sort((a,b)=>b.threads - a.threads)
    .slice(0,8);

  return <SocialContext.Provider value={{ threads, createThread, replyTo, toggleLike, notifications, markAllRead, notify, reseedDemo, vote, editPost, deletePost, canPost, secondsUntilPost, following, followersCount, follow, unfollow, isFollowing, suggested }}>{children}</SocialContext.Provider>;
};

export const useSocial = () => {
  const ctx = useContext(SocialContext); if (!ctx) throw new Error('useSocial must be used within SocialProvider'); return ctx;
};

// HOT score utility (public)
export const computeHotScore = (post: ThreadPost) => {
  const score = (post.up?.length||0) - (post.down?.length||0);
  const ageHours = (Date.now() - Date.parse(post.createdAt)) / 3600000;
  return score / Math.pow(ageHours + 2, 1.5);
};
