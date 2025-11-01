import React, { useMemo, useState } from 'react';
import Navbar from '@/components/ui/navbar';
import Footer from '@/components/ui/footer';
import { useSocial } from '@/context/social-context';
import { useI18n } from '@/context/i18n-context';
import { Bell, AtSign, ShieldAlert, Trophy, Flame, UserPlus, Check } from 'lucide-react';

const typeIcon = (type?: string) => {
  switch (type) {
    case 'mention': return <AtSign className="w-4 h-4 text-primary" />;
    case 'report': return <ShieldAlert className="w-4 h-4 text-red-500" />;
    case 'milestone': return <Trophy className="w-4 h-4 text-secondary" />;
    case 'quiz': return <Flame className="w-4 h-4 text-accent" />;
    case 'follow': return <UserPlus className="w-4 h-4 text-primary" />;
    default: return <Bell className="w-4 h-4 text-muted-foreground" />;
  }
};

const timeAgo = (iso: string) => {
  const diff = Date.now() - Date.parse(iso);
  const s = Math.floor(diff/1000);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s/60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m/60);
  if (h < 24) return `${h}h`;
  const d = Math.floor(h/24);
  return `${d}d`;
};

const NotificationsPage: React.FC = () => {
  const { notifications, markAllRead } = useSocial();
  const { t } = useI18n();
  const [tab, setTab] = useState<'all'|'unread'>('all');
  const [cat, setCat] = useState<'all'|'quiz'|'learning'|'mention'|'trend'|'report'|'follow'|'milestone'>('all');

  const items = useMemo(() => notifications.sort((a,b)=> Date.parse(b.createdAt) - Date.parse(a.createdAt)), [notifications]);
  const byRead = tab === 'unread' ? items.filter(i=>!i.read) : items;
  const filtered = cat === 'all' ? byRead : byRead.filter(i=>{
    if (cat === 'mention') return i.type === 'mention';
    if (cat === 'trend') return i.type === 'mention' || i.type === 'report';
    return i.type === cat;
  });
  const unreadCount = items.filter(i=>!i.read).length;

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-b from-background via-background to-card/30">
      <Navbar />
      <div className="flex-1 pt-24 pb-24 px-4">
        <div className="max-w-3xl mx-auto">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-primary via-secondary to-accent">{t('notif.title')}</h1>
              <p className="text-xs text-muted-foreground mt-1">{t('notif.subtitle')}</p>
            </div>
            <button
              onClick={markAllRead}
              className="text-xs px-3 py-1 rounded-full border border-border/40 hover:border-primary/40 hover:text-primary transition"
              aria-label={t('notif.markAllRead')}
            >
              <span className="inline-flex items-center gap-1"><Check className="w-3.5 h-3.5" /> {t('notif.markAllRead')}</span>
            </button>
          </div>

          <div className="flex items-center gap-2 text-[11px] mb-3">
            <button onClick={()=>setTab('all')} className={`px-3 py-1 rounded-full border ${tab==='all'? 'bg-primary/10 border-primary/40 text-primary':'border-border/40 hover:border-primary/40'}`}>{t('notif.all')}</button>
            <button onClick={()=>setTab('unread')} className={`px-3 py-1 rounded-full border ${tab==='unread'? 'bg-primary/10 border-primary/40 text-primary':'border-border/40 hover:border-primary/40'}`}>{t('notif.unread')} {unreadCount>0 && <span className="ml-1 text-[10px] font-semibold">({unreadCount})</span>}</button>
          </div>
          <div className="flex items-center gap-2 text-[11px] mb-4 flex-wrap">
            {[
              {k:'all',label:t('notif.cat.all')},
              {k:'quiz',label:t('notif.cat.quiz')},
              {k:'learning',label:t('notif.cat.learning')},
              {k:'mention',label:t('notif.cat.mention')},
              {k:'trend',label:t('notif.cat.trend')},
              {k:'follow',label:t('notif.cat.follow')},
              {k:'report',label:t('notif.cat.report')},
              {k:'milestone',label:t('notif.cat.milestone')},
            ].map(c => (
              <button key={c.k} onClick={()=>setCat(c.k as any)} className={`px-3 py-1 rounded-full border ${cat===c.k? 'bg-secondary/10 border-secondary/40 text-secondary':'border-border/40 hover:border-secondary/40'}`}>{c.label}</button>
            ))}
          </div>

          <div className="space-y-2">
            {filtered.length === 0 && (
              <div className="p-6 rounded-xl border border-border/40 bg-card/60 text-sm text-muted-foreground text-center">{t('notif.empty')}</div>
            )}
            {filtered.map(n => (
              <div key={n.id} className={`p-4 rounded-xl border ${n.read? 'border-border/40 bg-card/50':'border-primary/30 bg-primary/5'} flex items-start gap-3`}>
                <div className="mt-0.5">{typeIcon(n.type)}</div>
                <div className="flex-1">
                  <div className="text-sm leading-snug">{n.message}</div>
                  <div className="text-[11px] text-muted-foreground mt-1 flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-full border border-border/40 bg-background/60">{n.type||'generic'}</span>
                    <span>{timeAgo(n.createdAt)}</span>
                  </div>
                </div>
                {!n.read && <span className="w-2 h-2 rounded-full bg-primary mt-1" />}
              </div>
            ))}
          </div>
        </div>
      </div>
      <Footer />
    </div>
  );
};

export default NotificationsPage;
