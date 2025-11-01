import { useEffect, useMemo, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { ArrowLeft, Clock, Share2, TrendingUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Helmet } from 'react-helmet-async';
import Navbar from '@/components/ui/navbar';
import Footer from '@/components/ui/footer';
import { newsArticles as localArticles, NewsArticle, withLocale } from '@/content/news';
import { useI18n } from '@/context/i18n-context';

const NewsArticlePage = () => {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { t, lang } = useI18n();
  const [error, setError] = useState<string | null>(null);

  const localArticle = slug ? localArticles.find(a => a.slug === slug) : undefined;

  useEffect(() => {
    if (!slug) return;
    if (!localArticles.find(a => a.slug === slug)) {
      setError('not_found');
    } else {
      setError(null);
    }
  }, [slug]);

  const article = localArticle ? withLocale(localArticle, lang) : undefined;

  const related = useMemo(() => {
    if (!article) return [] as NewsArticle[];
    return localArticles.filter(a => a.category === article.category && a.slug !== article.slug).slice(0,3);
  }, [article]);

  const share = () => {
    if (!article) return;
    const url = window.location.href;
    const text = `${article.title} - via ChainVerse`;
    if (navigator.share) {
      navigator.share({ title: article.title, text, url }).catch(()=>{});
    } else {
      navigator.clipboard.writeText(url).catch(()=>{});
    }
  };

  const canonical = typeof window !== 'undefined' ? window.location.href.split('?')[0] : '';

  // Reading progress
  const [progress, setProgress] = useState(0);
  useEffect(() => {
    const onScroll = () => {
      const el = document.getElementById('article-body');
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const win = window.innerHeight;
      const total = rect.height - win * 0.6; // finish before last 60% viewport
      const scrolled = Math.min(Math.max((win - rect.top - win*0.2), 0), total);
      setProgress(total > 0 ? (scrolled / total) * 100 : 0);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <>
      <Helmet>
        <title>{article ? `${article.title} | ChainVerse News` : 'News Article | ChainVerse'}</title>
        {article && <meta name="description" content={article.excerpt} />}
        <link rel="canonical" href={canonical} />
        {article && <meta property="og:title" content={article.title} />}
        {article && <meta property="og:description" content={article.excerpt} />}
        <meta property="og:type" content="article" />
        {article && article.heroImage && <meta property="og:image" content={article.heroImage} />}
      </Helmet>
      <Navbar />
      <main className="pt-24 min-h-screen">
        <div className="max-w-5xl mx-auto px-6">
          {!article && error === 'not_found' && (
            <div className="py-32 text-center">
              <h1 className="text-3xl font-bold mb-4">Article Not Found</h1>
              <p className="text-muted-foreground mb-6 max-w-md mx-auto">The article you are looking for may have been moved or removed.</p>
              <div className="flex gap-3 justify-center">
                <Button variant="outline" onClick={() => navigate(-1)}><ArrowLeft className="w-4 h-4 mr-2"/>Back</Button>
                <Link to="/" className="btn-primary inline-flex items-center px-4 py-2 rounded-md text-sm font-medium">Go Home</Link>
              </div>
            </div>
          )}
          {article && (
            <article className="mb-20" id="article-body">
              <div className="crypto-card overflow-hidden mb-10 relative">
                <div className={`h-1 w-full ${article.gradient}`}></div>
                <div className="w-full h-56 md:h-72 overflow-hidden">
                  <img
                    src={article.heroImage || 'https://images.unsplash.com/photo-1642790551685-9a7605b5cb1f?q=80&w=1600&auto=format&fit=crop'}
                    alt={article.title}
                    className="w-full h-full object-cover"
                    onError={(e)=>{ const t=e.currentTarget as HTMLImageElement; if ((t as any).dataset.fallbackApplied) return; (t as any).dataset.fallbackApplied='1'; t.src = 'https://images.unsplash.com/photo-1642790551685-9a7605b5cb1f?q=80&w=1600&auto=format&fit=crop'; }}
                  />
                </div>
                <div className="absolute inset-0 pointer-events-none opacity-40 [mask-image:radial-gradient(circle_at_center,white,transparent)] bg-[radial-gradient(circle_at_30%_20%,rgba(var(--primary-rgb),0.15),transparent_60%),radial-gradient(circle_at_70%_60%,rgba(var(--accent-rgb),0.12),transparent_65%)]" />
                <div className="relative p-8 md:p-12">
                  <div className="flex flex-wrap items-center gap-3 mb-6">
                    <span className="text-xs font-medium px-2 py-1 rounded-full bg-primary/20 text-primary">{article.category}</span>
                    {article.trending && (
                      <span className="flex items-center gap-1 text-xs font-medium text-accent"><TrendingUp className="w-3 h-3"/>Trending</span>
                    )}
                    <span className="flex items-center gap-1 text-xs text-muted-foreground"><Clock className="w-3 h-3"/>{article.readTime}</span>
                    {article.publishedAt && (
                      <span className="text-xs text-muted-foreground">{new Date(article.publishedAt).toLocaleDateString()}</span>
                    )}
                    {article.updatedAt && (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-border/40 text-muted-foreground">Updated {new Date(article.updatedAt).toLocaleDateString()}</span>
                    )}
                  </div>
                  <h1 className="text-3xl md:text-5xl font-bold mb-6 leading-tight tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-foreground to-foreground/70">
                    {article.title}
                  </h1>
                  {article.author && (
                    <div className="flex items-center gap-4 mb-10">
                      <div className="w-12 h-12 rounded-full bg-gradient-to-br from-primary/30 to-secondary/30 flex items-center justify-center text-sm font-bold tracking-wider text-primary">
                        {article.author.split(' ').map(w=>w[0]).slice(0,2).join('')}
                      </div>
                      <div>
                        <div className="text-sm font-semibold">{article.author}</div>
                        <div className="text-[11px] text-muted-foreground">Expert Contributor · {article.category}</div>
                      </div>
                    </div>
                  )}
                  {article.keyPoints && article.keyPoints.length > 0 && (
                    <div className="mb-10 p-4 rounded-lg border border-border/50 bg-card/40">
                      <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">Key points</div>
                      <ul className="list-disc pl-5 space-y-1 text-sm">
                        {article.keyPoints.map((pt, i) => (
                          <li key={i}>{pt}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {article.tags && (
                    <div className="flex flex-wrap gap-2 mb-8">
                      {article.tags.map(t => (
                        <span key={t} className="text-[11px] px-2 py-1 rounded-full bg-card/60 border border-border/40 hover:border-primary/40 hover:text-primary transition-colors cursor-default">#{t}</span>
                      ))}
                    </div>
                  )}
                  <div className="prose prose-lg dark:prose-invert max-w-none mb-12 leading-relaxed">
                    {article.content.map((p, i) => {
                      if (typeof p === 'string') return <p key={i}>{p}</p>;
                      // Support inline images/quotes blocks from structured content
                      if ((p as any).type === 'image') {
                        const img = p as any;
                        return (
                          <figure key={i} className="my-6">
                            <img src={img.src} alt={img.alt || ''} className="w-full rounded" loading="lazy" />
                            {img.caption && <figcaption className="text-xs text-muted-foreground mt-2">{img.caption}</figcaption>}
                          </figure>
                        );
                      }
                      if ((p as any).type === 'quote') {
                        const q = p as any;
                        return (
                          <blockquote key={i} className="border-l-4 border-primary/40 pl-4 italic">{q.text}</blockquote>
                        );
                      }
                      return <p key={i}>{String(p)}</p>;
                    })}
                  </div>
                  <div className="flex flex-wrap gap-4 items-center justify-between">
                    <div className="text-xs text-muted-foreground">{t('article.shareThis')}</div>
                    <Button variant="outline" size="sm" onClick={share} className="inline-flex items-center"><Share2 className="w-4 h-4 mr-2"/>Share</Button>
                  </div>
                </div>
              </div>
              {related.length > 0 && (
                <section className="mb-14">
                  <h2 className="text-2xl font-bold mb-6">{t('article.related')}</h2>
                  <div className="grid md:grid-cols-3 gap-6">
                    {related.map(r => (
                      <Link key={r.slug} to={`/news/${r.slug}`} className="group crypto-card p-5 flex flex-col hover:border-primary/40 transition-colors">
                        {r.heroImage && (
                          <div className="w-full h-24 overflow-hidden rounded mb-2">
                            <img src={r.heroImage} alt={r.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" loading="lazy" />
                          </div>
                        )}
                        <div className={`h-1 w-full ${r.gradient} rounded mb-3`}></div>
                        <span className="text-[11px] font-semibold uppercase tracking-wide text-primary/80 mb-2">{r.category}</span>
                        <h3 className="font-semibold text-sm line-clamp-2 group-hover:text-primary transition-colors mb-2">{r.title}</h3>
                        <p className="text-xs text-muted-foreground line-clamp-3 mb-4">{r.excerpt}</p>
                        <span className="text-[11px] text-primary inline-flex items-center gap-1 mt-auto">Read more →</span>
                      </Link>
                    ))}
                  </div>
                </section>
              )}
              <div className="flex justify-center">
                <Link to="/#news" className="text-sm text-primary hover:underline">← {t('article.backToNews')}</Link>
              </div>
            </article>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
};

export default NewsArticlePage;
