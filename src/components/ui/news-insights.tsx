import { ArrowRight, Clock, TrendingUp, ExternalLink, CheckCircle2, Loader2, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import { useEffect, useState } from 'react';
import { newsArticles as localArticles, withLocale } from "@/content/news";
import { useI18n } from '@/context/i18n-context';
import { motion, AnimatePresence } from 'framer-motion';
import AnalyticsPreview from '@/components/ui/analytics-preview';

const NewsInsights = () => {
  const { t, lang } = useI18n();
  const PAGE_SIZE = 4;
  const [allArticles] = useState(localArticles);
  const [page, setPage] = useState(1);
  const FALLBACK_IMG = 'https://images.unsplash.com/photo-1642790551685-9a7605b5cb1f?q=80&w=1600&auto=format&fit=crop';
  // Newsletter state
  const [email, setEmail] = useState('');
  const [subscribing, setSubscribing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [subscribed, setSubscribed] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('newsletter:subscribed');
      const savedEmail = localStorage.getItem('newsletter:email');
      if (saved === '1') setSubscribed(true);
      if (savedEmail) setEmail(savedEmail);
    } catch {}
  }, []);

  const onSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const mail = email.trim();
    const ok = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail);
    if (!ok) { setErrorMsg(t('auth.enterValidEmail')); return; }
    setSubscribing(true);
    // simulate async call
    await new Promise(r=>setTimeout(r, 900));
    try {
      localStorage.setItem('newsletter:subscribed', '1');
      localStorage.setItem('newsletter:email', mail);
    } catch {}
    setSubscribing(false);
    setSubscribed(true);
  };

  const changeEmail = () => {
    setSubscribed(false);
    try { localStorage.removeItem('newsletter:subscribed'); } catch {}
  };

  const visible = allArticles.slice(0, page * PAGE_SIZE).map(a => withLocale(a, lang));
  const canLoadMore = visible.length < allArticles.length;

  const trendingTopics = [
    { topic: "Bitcoin ETF", count: lang==='id'? '2.4K sebutan':'2.4K mentions' },
    { topic: "Ethereum Merge", count: lang==='id'? '1.8K sebutan':'1.8K mentions' },
    { topic: "DeFi Yields", count: lang==='id'? '1.2K sebutan':'1.2K mentions' },
    { topic: "NFT Gaming", count: lang==='id'? '986 sebutan':'986 mentions' },
    { topic: "Layer 2", count: lang==='id'? '743 sebutan':'743 mentions' }
  ];

  return (
    <section className="py-24 px-6">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-16">
          <h2 className="text-4xl md:text-5xl font-bold mb-6">
            {t('news.latestTitle')}
          </h2>
          <p className="text-xl text-muted-foreground max-w-3xl mx-auto">
            {t('news.subtitle')}
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-12">
          {/* News Articles */}
          <div className="lg:col-span-2">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {visible.map((article, index) => (
                <Link
                  to={`/news/${article.slug}`}
                  key={article.slug}
                  className="crypto-card group cursor-pointer relative overflow-hidden"
                >
                  <div className="w-full h-40 md:h-44 overflow-hidden">
                    <img
                      src={article.heroImage || FALLBACK_IMG}
                      alt={article.title}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                      loading="lazy"
                      onError={(e)=>{ const t=e.currentTarget as HTMLImageElement; if ((t as any).dataset.fallbackApplied) return; (t as any).dataset.fallbackApplied='1'; t.src = FALLBACK_IMG; }}
                    />
                  </div>
                  {article.trending && (
                    <div className="absolute top-4 right-4 bg-accent text-accent-foreground px-2 py-1 rounded-full text-xs font-semibold flex items-center gap-1">
                      <TrendingUp className="h-3 w-3" />
                      {t('news.trendingTopics')}
                    </div>
                  )}
                  
                  <div className={`w-full h-2 ${article.gradient} rounded-t-lg`} />
                  
                  <div className="p-6">
                    <div className="flex items-center gap-2 mb-3">
                      <span className="text-xs font-medium px-2 py-1 rounded-full bg-primary/20 text-primary">
                        {article.category}
                      </span>
                      <div className="flex items-center gap-1 text-xs text-muted-foreground">
                        <Clock className="h-3 w-3" />
                        {article.readTime}
                      </div>
                    </div>
                    
                    <h3 className="text-lg font-semibold mb-3 group-hover:text-primary transition-colors line-clamp-2">
                      {article.title}
                    </h3>
                    
                    <p className="text-muted-foreground text-sm leading-relaxed mb-4 line-clamp-3">
                      {article.excerpt}
                    </p>
                    
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center text-primary text-sm font-medium group-hover:underline">
                        {t('news.readMore')} <ArrowRight className="ml-1 h-3 w-3" />
                      </span>
                      <ExternalLink className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors" />
                    </div>
                  </div>
                </Link>
              ))}
            </div>
            <div className="mt-8 flex justify-center">
              {canLoadMore && (
                <Button onClick={() => setPage(p=>p+1)} variant="outline" className="min-w-[160px]">
                  {t('news.loadMore')}
                </Button>
              )}
              {!canLoadMore && (
                <div className="text-xs text-muted-foreground">{t('news.allDisplayed')}</div>
              )}
            </div>
          </div>

          {/* Trending Topics Sidebar */}
          <div className="lg:col-span-1 space-y-6">
            <AnalyticsPreview variant="sidebar" />
            <div className="crypto-card h-fit">
              <h3 className="text-xl font-bold mb-6 flex items-center gap-2">
                <TrendingUp className="h-5 w-5 text-accent" />
                {t('news.trendingTopics')}
              </h3>
              
              <div className="space-y-4">
                {trendingTopics.map((topic, index) => (
                  <div 
                    key={index}
                    className="flex items-center justify-between p-3 rounded-lg bg-card/30 hover:bg-card/50 transition-all duration-300 cursor-pointer group"
                  >
                    <div>
                      <div className="font-medium group-hover:text-primary transition-colors">
                        #{topic.topic}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {topic.count}
                      </div>
                    </div>
                    <div className="w-8 h-8 rounded-full bg-gradient-to-r from-primary/20 to-secondary/20 flex items-center justify-center">
                      <span className="text-xs font-bold text-primary">
                        {index + 1}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
              
              <Button asChild className="w-full mt-6 btn-secondary" aria-label={t('news.viewAllTrends')}>
                <Link to="/trends">
                  {t('news.viewAllTrends')}
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
            </div>
          </div>
        </div>

        {/* Newsletter Signup - single wrapper, improved UI */}
        <div className="crypto-card border-primary/20 bg-gradient-to-r from-primary/10 via-secondary/10 to-accent/10 text-center px-4 py-10 md:py-12">
          <AnimatePresence initial={false}>
            {!subscribed ? (
              <motion.div
                key="form"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.25 }}
              >
                <h3 className="text-2xl md:text-3xl font-bold mb-3">
                  {t('newsletter.title')}
                </h3>
                <p className="text-muted-foreground mb-7 max-w-2xl mx-auto">
                  {t('newsletter.subtitle')}
                </p>
                <form onSubmit={onSubscribe} className="max-w-xl mx-auto">
                  <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 items-stretch">
                    <div className={`relative flex-1 rounded-xl border ${errorMsg? 'border-destructive/50' : 'border-border/30'} bg-card/60 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20 transition-all`}>
                      <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-muted-foreground" />
                      <input
                        type="email"
                        value={email}
                        onChange={(e)=>setEmail(e.target.value)}
                        placeholder={t('newsletter.placeholderEmail')}
                        className="w-full bg-transparent pl-10 pr-3 py-3 rounded-xl outline-none"
                        aria-invalid={!!errorMsg}
                        aria-describedby={errorMsg ? 'nl-error' : undefined}
                      />
                    </div>
                    <Button className="btn-primary px-6 sm:px-8 inline-flex items-center justify-center" type="submit" disabled={subscribing}>
                      {subscribing && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                      {subscribing ? t('newsletter.subscribing') : t('newsletter.subscribe')}
                    </Button>
                  </div>
                </form>
                <div className="min-h-6 mt-2">
                  {errorMsg && (
                    <div id="nl-error" className="text-[12px] text-destructive/90">{errorMsg}</div>
                  )}
                </div>
                <p className="text-[12px] text-muted-foreground">
                  {t('newsletter.disclaimer')}
                </p>
              </motion.div>
            ) : (
              <motion.div
                key="success"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.25 }}
                className="max-w-xl mx-auto"
                aria-live="polite"
              >
                <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-emerald-500/15 border border-emerald-400/40 text-emerald-400 mb-4">
                  <CheckCircle2 className="w-7 h-7" />
                </div>
                <h3 className="text-2xl md:text-3xl font-bold mb-2">{t('newsletter.successTitle')}</h3>
                <p className="text-muted-foreground mb-6">
                  {t('newsletter.successDesc').replace(':email', email)}
                </p>
                <div className="flex items-center justify-center gap-3">
                  <Button variant="outline" onClick={changeEmail}>{t('newsletter.changeEmail')}</Button>
                  <a href="/#news" className="btn-primary inline-flex items-center px-4 py-2 rounded-md text-sm font-medium">{t('newsletter.viewInsights')}</a>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
};

export default NewsInsights;