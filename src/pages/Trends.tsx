import React, { useState, useRef, useEffect } from 'react';
import Navbar from '@/components/ui/navbar';
import Footer from '@/components/ui/footer';
import { useSocial } from '@/context/social-context';
import { computeHotScore } from '@/context/social-context';
import { useAuth } from '@/context/auth-context';
import { useLearning } from '@/context/learning-context';
import { Button } from '@/components/ui/button';
import { MessageCircle, Heart, Send, Hash, Sparkles, Reply, Trophy, Bell, ThumbsUp, ThumbsDown, Edit, Trash2, RefreshCw, Timer, Image as ImageIcon, X, ChevronsDown } from 'lucide-react';
import { FlameTier1Icon, FlameTier10Icon, FlameTier30Icon, FlameTier100Icon, FlameTier200Icon } from '@/components/ui/flame-tiers';
import SafeImg from '@/components/ui/safe-img';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import DOMPurify from 'dompurify';
import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import { useI18n } from '@/context/i18n-context';

const TrendsPage = () => {
  const { user } = useAuth();
  const { t } = useI18n();
  const { pointsTotal, streak } = useLearning();
  const level = Math.floor(pointsTotal / 250) + 1;
  const { threads, createThread, replyTo, toggleLike, notifications, markAllRead, vote, editPost, deletePost, canPost, secondsUntilPost, following, follow, unfollow, isFollowing, suggested } = useSocial();
  const [feedMode, setFeedMode] = useState<'foryou'|'following'>('foryou');
  const [content, setContent] = useState('');
  const [tags, setTags] = useState('');
  const [replyBox, setReplyBox] = useState<string | null>(null);
  const [replyContent, setReplyContent] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [videoUrl, setVideoUrl] = useState('');
  const [videos, setVideos] = useState<string[]>([]);
  const addImage = () => {
    if (!imageUrl.trim()) return; if (!/^https?:\/\//i.test(imageUrl.trim())) return; setImages(imgs => imgs.length>=4? imgs : [...imgs, imageUrl.trim()]); setImageUrl('');
  };
  const removeImage = (idx: number) => setImages(imgs => imgs.filter((_,i)=>i!==idx));
  const addVideo = () => { if (!videoUrl.trim()) return; if (!/^https?:\/\//i.test(videoUrl.trim()) || !/\.(mp4|webm)(\?|$)/i.test(videoUrl.trim())) return; setVideos(v => v.length>=2? v : [...v, videoUrl.trim()]); setVideoUrl(''); };
  const removeVideo = (idx:number) => setVideos(v => v.filter((_,i)=>i!==idx));
  const [replyImages, setReplyImages] = useState<string[]>([]);
  const [replyImageUrl, setReplyImageUrl] = useState('');
  const [replyVideoUrl, setReplyVideoUrl] = useState('');
  const [replyVideos, setReplyVideos] = useState<string[]>([]);
  const addReplyImage = () => { if (!replyImageUrl.trim()) return; if (!/^https?:\/\//i.test(replyImageUrl.trim())) return; setReplyImages(r => r.length>=3? r : [...r, replyImageUrl.trim()]); setReplyImageUrl(''); };
  const removeReplyImage = (idx:number) => setReplyImages(r => r.filter((_,i)=>i!==idx));
  const addReplyVideo = () => { if (!replyVideoUrl.trim()) return; if (!/^https?:\/\//i.test(replyVideoUrl.trim()) || !/\.(mp4|webm)(\?|$)/i.test(replyVideoUrl.trim())) return; setReplyVideos(r => r.length>=1? r : [...r, replyVideoUrl.trim()]); setReplyVideoUrl(''); };
  const removeReplyVideo = (idx:number) => setReplyVideos(r => r.filter((_,i)=>i!==idx));
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState('');
  const [sortMode, setSortMode] = useState<'latest'|'top'|'active'|'hot'>('hot');
  const INITIAL_LIMIT = 8;
  const PAGE_SIZE = 10;
  const [limit, setLimit] = useState(INITIAL_LIMIT);
  const [isAutoLoading, setIsAutoLoading] = useState(false);
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const feedRef = useRef<HTMLDivElement | null>(null);
  const [showTopFade, setShowTopFade] = useState(false);
  const [showBottomFade, setShowBottomFade] = useState(false);
  const [showScrollHint, setShowScrollHint] = useState(true);

  // Reset page size when feed tab or sort mode changes
  useEffect(() => {
    setLimit(INITIAL_LIMIT);
  }, [feedMode, sortMode]);

  const feedThreads = feedMode==='following' && user ? threads.filter(t => following.includes(t.authorId) || t.authorId===user.id || t.pinned) : threads;
  const allSorted = [...feedThreads].sort((a,b)=>{
    if (sortMode==='latest') return Date.parse(b.createdAt)-Date.parse(a.createdAt);
    if (sortMode==='top') return (b.up?.length||0)-(a.up?.length||0);
    if (sortMode==='active') {
      const lastA = Math.max(Date.parse(a.createdAt), ...a.replies.map(r=>Date.parse(r.createdAt)));
      const lastB = Math.max(Date.parse(b.createdAt), ...b.replies.map(r=>Date.parse(r.createdAt)));
      return lastB - lastA;
    }
    // hot
    return computeHotScore(b) - computeHotScore(a);
  });
  const sortedThreads = allSorted.slice(0, limit);
  const hasMore = limit < allSorted.length;

  // IntersectionObserver-based infinite scroll
  useEffect(() => {
    const sentinel = sentinelRef.current;
    const rootEl = feedRef.current;
    if (!sentinel || !rootEl) return;
    let ticking = false;
    const io = new IntersectionObserver((entries) => {
      const entry = entries[0];
      if (entry && entry.isIntersecting && hasMore && !ticking) {
        ticking = true;
        setIsAutoLoading(true);
        // micro task to keep scroll smooth
        setTimeout(() => {
          setLimit(l => Math.min(l + PAGE_SIZE, allSorted.length));
          setIsAutoLoading(false);
          ticking = false;
        }, 0);
      }
    }, { root: rootEl, rootMargin: '200px 0px', threshold: 0 });
    io.observe(sentinel);
    return () => io.disconnect();
  }, [hasMore, allSorted.length]);

  // Scroll position effects for fades and hint
  useEffect(() => {
    const el = feedRef.current;
    if (!el) return;
    const compute = () => {
      const { scrollTop, clientHeight, scrollHeight } = el;
      setShowTopFade(scrollTop > 4);
      const more = scrollTop + clientHeight < scrollHeight - 4;
      setShowBottomFade(more);
      if (scrollTop > 16 || !more) setShowScrollHint(false);
    };
    compute();
    el.addEventListener('scroll', compute, { passive: true });
    return () => el.removeEventListener('scroll', compute as any);
  }, [sortedThreads.length]);

  const submit = () => {
    if (!content.trim() || !canPost()) return; createThread(content.trim(), tags.split(',').map(t=>t.trim()).filter(Boolean), images, videos); setContent(''); setTags(''); setImages([]); setVideos([]);
  };
  const submitReply = (id: string) => { if (!replyContent.trim()) return; replyTo(id, replyContent.trim(), replyImages, replyVideos); setReplyContent(''); setReplyImages([]); setReplyVideos([]); setReplyBox(null); };
  const startEdit = (id: string, old: string) => { setEditingId(id); setEditContent(old); };
  const saveEdit = () => { if (editingId && editContent.trim()) { editPost(editingId, editContent.trim()); setEditingId(null); setEditContent(''); } };

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-b from-background via-background to-card/30">
  <Helmet><title>{t('trends.title')} | ChainVerse</title></Helmet>
      <Navbar />
      <main className="flex-1 pt-24 pb-28 px-4">
        <div className="max-w-5xl mx-auto grid md:grid-cols-3 gap-10">
          <div className="md:col-span-2 space-y-8">
        <div className="crypto-card p-6">
              <h1 className="text-xl font-bold flex items-center gap-2 mb-4"><Sparkles className="w-5 h-5 text-primary"/>{t('trends.title')}</h1>
              {!user && (
                <div className="text-sm text-muted-foreground">{t('profile.signInPrompt')} <Link to="/login" className="text-primary hover:underline">{t('auth.signIn')}</Link></div>
              )}
              {user && (
                <div className="space-y-4">
                  <textarea value={content} onChange={e=>setContent(e.target.value)} rows={4} placeholder={t('trends.placeholder')} className="w-full rounded-lg bg-card/60 border border-border/40 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 font-mono" />
                  <div className="space-y-2">
                    <div className="flex gap-2 items-center text-[11px]">
                      <div className="flex items-center gap-2 flex-1">
                        <input value={imageUrl} onChange={e=>setImageUrl(e.target.value)} placeholder="URL gambar (https)" className="w-full rounded bg-card/60 border border-border/40 px-2 py-1 text-[11px] focus:outline-none focus:ring-1 focus:ring-primary/40" />
                        <Button type="button" size="sm" variant="outline" onClick={addImage} disabled={!imageUrl.trim()} className="h-8 px-2"><ImageIcon className="w-3.5 h-3.5"/></Button>
                      </div>
                      <span className="text-muted-foreground">{images.length}/4 img</span>
                    </div>
                    <div className="flex gap-2 items-center text-[11px]">
                      <div className="flex items-center gap-2 flex-1">
                        <input value={videoUrl} onChange={e=>setVideoUrl(e.target.value)} placeholder="URL video (.mp4/.webm)" className="w-full rounded bg-card/60 border border-border/40 px-2 py-1 text-[11px] focus:outline-none focus:ring-1 focus:ring-secondary/40" />
                        <Button type="button" size="sm" variant="outline" onClick={addVideo} disabled={!videoUrl.trim()} className="h-8 px-2"><span className="text-[10px] font-semibold">VID</span></Button>
                      </div>
                      <span className="text-muted-foreground">{videos.length}/2 vid</span>
                    </div>
                  </div>
                  {images.length>0 && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {images.map((img,i)=>(
                        <div key={i} className="relative group">
                          <SafeImg src={img} alt="preview" className="w-full h-24" />
                  {videos.length>0 && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {videos.map((v,i)=>(
                        <div key={i} className="relative group">
                          <video src={v} controls className="w-full h-28 object-cover rounded-lg bg-black" />
                          <button type="button" onClick={()=>removeVideo(i)} className="absolute top-1 right-1 w-5 h-5 flex items-center justify-center bg-background/80 rounded-full opacity-0 group-hover:opacity-100 transition text-[10px]"><X className="w-3 h-3"/></button>
                        </div>
                      ))}
                    </div>
                  )}
                          <button type="button" onClick={()=>removeImage(i)} className="absolute top-1 right-1 w-5 h-5 flex items-center justify-center bg-background/80 rounded-full opacity-0 group-hover:opacity-100 transition text-[10px]"><X className="w-3 h-3"/></button>
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="flex flex-col sm:flex-row gap-3">
                    <input value={tags} onChange={e=>setTags(e.target.value)} placeholder="tag1, tag2" className="flex-1 rounded-lg bg-card/60 border border-border/40 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-primary/30" />
                    <Button onClick={submit} disabled={!content.trim() || !canPost()} className="sm:w-40 flex items-center justify-center">
                      {!canPost() ? <><Timer className="w-4 h-4 mr-2" />{secondsUntilPost()}s</> : <><Send className="w-4 h-4 mr-2"/>{t('trends.post')}</>}
                    </Button>
                  </div>
                </div>
              )}
              <div className="mt-6 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                <div className="flex items-center gap-1 rounded-full bg-card/60 border border-border/40 p-1">
                  {(['foryou','following'] as const).map(m => <button key={m} onClick={()=>setFeedMode(m)} className={`px-3 py-1 rounded-full text-[11px] font-medium transition ${feedMode===m? 'bg-primary text-primary-foreground shadow':'text-muted-foreground hover:text-primary'}`}>{m==='foryou'?t('trends.forYou'):t('trends.followingTab')}</button>)}
                </div>
                <span>{t('trends.sort')}</span>
                {(['hot','latest','top','active'] as const).map(k => (
                  <button key={k} onClick={()=>setSortMode(k)} className={`px-2 py-1 rounded-full border text-[11px] ${sortMode===k?'border-primary text-primary':'border-border/40 hover:border-primary/40'}`}>{t(`trends.sort${k.charAt(0).toUpperCase()+k.slice(1)}`)}</button>
                ))}
              </div>
              </div>
              {/* Scrollable feed container below the upload/compose card */}
              <div className="relative">
                <div ref={feedRef} className="custom-scrollbar space-y-6 overflow-y-auto pr-2 min-h-[60vh]" style={{ maxHeight: 'calc(100vh - 10rem)' }}>
              {sortedThreads.length === 0 && (
                <div className="p-6 text-center text-sm text-muted-foreground border border-border/40 rounded-xl bg-card/40">
                  {t('trends.empty') || 'Belum ada konten.'}
                </div>
              )}
              {sortedThreads.map(th => (
                <div key={th.id} className="p-5 rounded-2xl border border-border/40 bg-card/60 backdrop-blur-sm">
                  <div className="flex items-start gap-4">
                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary/30 to-secondary/30 flex items-center justify-center text-[11px] font-semibold text-primary uppercase">{th.authorName.slice(0,2)}</div>
                    <div className="flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs mb-2">
                        <span className="font-medium">{th.authorName}</span>
                        <span className="px-2 py-0.5 rounded-full bg-primary/15 text-primary/80">Lv {th.authorLevel}</span>
                        <span className="px-2 py-0.5 rounded-full bg-accent/15 text-accent/80 flex items-center gap-1"><Trophy className="w-3 h-3" />{th.authorPoints}</span>
                        {typeof th.authorStreak === 'number' && th.authorStreak > 0 && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-orange-500/10 text-orange-400 border border-orange-400/20">
                            <span className="inline-flex items-center justify-center">
                              {th.authorStreak >= 200 ? <FlameTier200Icon size={12}/> : th.authorStreak >= 100 ? <FlameTier100Icon size={12}/> : th.authorStreak >= 30 ? <FlameTier30Icon size={12}/> : th.authorStreak >= 10 ? <FlameTier10Icon size={12}/> : <FlameTier1Icon size={12}/>}
                            </span>
                            <span>{th.authorStreak}d</span>
                          </span>
                        )}
                        <span className="text-muted-foreground">{new Date(th.createdAt).toLocaleString()}</span>
                      </div>
                      {th.images && th.images.length>0 && (
                        <div className="mb-3 grid gap-2" style={{gridTemplateColumns: th.images.length>1? 'repeat(auto-fill,minmax(120px,1fr))':'1fr'}}>
                          {th.images.map((img,i)=>(<SafeImg key={i} src={img} alt={`img-${i}`} className="w-full h-40" />))}
                        </div>
                      )}
                      {th.videos && th.videos.length>0 && (
                        <div className="mb-3 space-y-3">
                          {th.videos.map((v,i)=>(<video key={i} src={v} controls className="w-full rounded-xl bg-black max-h-72" />))}
                        </div>
                      )}
                      {editingId === th.id ? (
                        <div className="space-y-2 mb-3">
                          <textarea value={editContent} onChange={e=>setEditContent(e.target.value)} rows={4} className="w-full rounded-lg bg-card/60 border border-border/40 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-primary/30 font-mono" />
                          <div className="flex gap-2">
                            <Button size="sm" onClick={saveEdit} disabled={!editContent.trim()}>Save</Button>
                            <Button size="sm" variant="outline" onClick={()=>{setEditingId(null); setEditContent('');}}>Cancel</Button>
                          </div>
                        </div>
                      ) : (
                        <div className="text-sm leading-relaxed prose dark:prose-invert max-w-none mb-3">
                          <ReactMarkdown remarkPlugins={[remarkGfm]} components={{
                            a: props => <a {...props} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline" />,
                            code: props => <code {...props} className="bg-card px-1 py-0.5 rounded text-xs" />
                          }}>{DOMPurify.sanitize(th.content)}</ReactMarkdown>
                        </div>
                      )}
                      {th.tags && th.tags.length>0 && (
                        <div className="flex flex-wrap gap-1 mb-4">
                          {th.tags.map(t => <span key={t} className="text-[10px] px-2 py-1 rounded-full bg-border/40 text-muted-foreground">#{t}</span>)}
                        </div>
                      )}
                      <div className="flex items-center gap-5 text-xs mb-2">
                        <button onClick={()=>vote(th.id,'up')} className="inline-flex items-center gap-1 text-muted-foreground hover:text-primary transition"><ThumbsUp className="w-3.5 h-3.5"/>{th.up?.length||0}</button>
                        <button onClick={()=>vote(th.id,'down')} className="inline-flex items-center gap-1 text-muted-foreground hover:text-destructive transition"><ThumbsDown className="w-3.5 h-3.5"/>{th.down?.length||0}</button>
                        <button onClick={()=>setReplyBox(replyBox===th.id?null:th.id)} className="inline-flex items-center gap-1 text-muted-foreground hover:text-primary transition"><MessageCircle className="w-3.5 h-3.5"/>{th.replies.length}</button>
                        {user && th.authorId !== user.id && (
                          isFollowing(th.authorId) ?
                            <button onClick={()=>unfollow(th.authorId)} className="inline-flex items-center gap-1 text-muted-foreground hover:text-primary transition">{t('trends.unfollow')}</button> :
                            <button onClick={()=>follow(th.authorId)} className="inline-flex items-center gap-1 text-muted-foreground hover:text-primary transition">{t('trends.follow')}</button>
                        )}
                        {user?.id === th.authorId && (
                          <>
                            <button onClick={()=>startEdit(th.id, th.content)} className="inline-flex items-center gap-1 text-muted-foreground hover:text-primary transition"><Edit className="w-3.5 h-3.5"/>{t('generic.edit')}</button>
                            <button onClick={()=>deletePost(th.id)} className="inline-flex items-center gap-1 text-muted-foreground hover:text-destructive transition"><Trash2 className="w-3.5 h-3.5"/>{t('generic.delete')}</button>
                          </>
                        )}
                      </div>
                      {replyBox===th.id && user && (
                        <div className="mt-4 space-y-2">
                          <textarea value={replyContent} onChange={e=>setReplyContent(e.target.value)} rows={3} placeholder={t('trends.replyPlaceholder')} className="w-full rounded-lg bg-card/60 border border-border/40 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-primary/30 font-mono" />
                          <div className="space-y-1">
                            <div className="flex gap-2 items-center text-[10px]">
                              <div className="flex items-center gap-2 flex-1">
                                <input value={replyImageUrl} onChange={e=>setReplyImageUrl(e.target.value)} placeholder="URL gambar" className="w-full rounded bg-card/60 border border-border/40 px-2 py-1 focus:outline-none focus:ring-1 focus:ring-primary/40" />
                                <Button type="button" size="sm" variant="outline" onClick={addReplyImage} disabled={!replyImageUrl.trim()} className="h-7 px-2"><ImageIcon className="w-3 h-3"/></Button>
                              </div>
                              <span className="text-muted-foreground">{replyImages.length}/3 img</span>
                            </div>
                            <div className="flex gap-2 items-center text-[10px]">
                              <div className="flex items-center gap-2 flex-1">
                                <input value={replyVideoUrl} onChange={e=>setReplyVideoUrl(e.target.value)} placeholder="URL video (.mp4/.webm)" className="w-full rounded bg-card/60 border border-border/40 px-2 py-1 focus:outline-none focus:ring-1 focus:ring-secondary/40" />
                                <Button type="button" size="sm" variant="outline" onClick={addReplyVideo} disabled={!replyVideoUrl.trim()} className="h-7 px-2"><span className="text-[10px] font-semibold">VID</span></Button>
                              </div>
                              <span className="text-muted-foreground">{replyVideos.length}/1 vid</span>
                            </div>
                          </div>
                          {replyImages.length>0 && (
                            <div className="grid grid-cols-3 gap-2">
                              {replyImages.map((img,i)=>(
                                <div key={i} className="relative group">
                                  <SafeImg src={img} alt="reply-img" className="w-full h-20" />
                          {replyVideos.length>0 && (
                            <div className="grid grid-cols-3 gap-2">
                              {replyVideos.map((v,i)=>(
                                <div key={i} className="relative group">
                                  <video src={v} controls className="w-full h-20 object-cover rounded bg-black" />
                                  <button type="button" onClick={()=>removeReplyVideo(i)} className="absolute top-1 right-1 w-5 h-5 flex items-center justify-center bg-background/80 rounded-full opacity-0 group-hover:opacity-100 transition text-[10px]"><X className="w-3 h-3"/></button>
                                </div>
                              ))}
                            </div>
                          )}
                                  <button type="button" onClick={()=>removeReplyImage(i)} className="absolute top-1 right-1 w-5 h-5 flex items-center justify-center bg-background/80 rounded-full opacity-0 group-hover:opacity-100 transition text-[10px]"><X className="w-3 h-3"/></button>
                                </div>
                              ))}
                            </div>
                          )}
                          <div className="flex gap-2">
                            <Button size="sm" disabled={!replyContent.trim()} onClick={()=>submitReply(th.id)}><Reply className="w-3 h-3 mr-1"/>{t('trends.send')}</Button>
                            <Button size="sm" variant="outline" onClick={()=>{setReplyBox(null);setReplyContent('');}}>{t('generic.cancel')}</Button>
                          </div>
                        </div>
                      )}
                      {th.replies.length>0 && (
                        <div className="mt-5 space-y-4 border-t border-border/30 pt-4">
                          {th.replies.map(r => (
                            <ThreadReply key={r.id} reply={r} depth={0} userId={user?.id} startEdit={startEdit} deletePost={deletePost} vote={vote} />
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
                    {/* Infinite scroll sentinel inside scroll container */}
                    <div ref={sentinelRef} />
                    {isAutoLoading && (
                      <div className="text-center text-xs text-muted-foreground py-4">Loading…</div>
                    )}
                    {!hasMore && (
                      <div className="text-center text-[11px] text-muted-foreground/70 py-4">— End of feed —</div>
                    )}
                </div>
                {/* Scrollability indicators */}
                {showTopFade && (
                  <div className="pointer-events-none absolute top-0 left-0 right-0 h-10 bg-gradient-to-b from-background/95 to-transparent" />
                )}
                {showBottomFade && (
                  <div className="pointer-events-none absolute bottom-0 left-0 right-0 h-20 bg-gradient-to-t from-background/95 to-transparent flex items-end justify-center">
                    {showScrollHint && (
                      <div className="mb-3 flex items-center gap-2 text-xs px-3 py-1.5 rounded-full bg-background/85 border border-border/60 text-muted-foreground shadow-sm animate-bounce">
                        <ChevronsDown className="w-4 h-4" />
                        <span>{t('trends.scrollHint') || 'Scroll untuk melihat lebih banyak'}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>
          </div>
          <aside className="space-y-6 hidden md:block">
            <div className="p-5 rounded-2xl border border-border/40 bg-card/60 backdrop-blur-sm">
              <h2 className="text-sm font-semibold mb-4 flex items-center gap-2"><Hash className="w-4 h-4 text-primary"/> Trending Tags</h2>
              <div className="flex flex-wrap gap-2 text-[11px]">
                {['bitcoin','defi','staking','cbdc','nft','layer2'].map(t => <span key={t} className="px-2 py-1 rounded-full bg-primary/10 text-primary/80">#{t}</span>)}
              </div>
            </div>
            <div className="p-5 rounded-2xl border border-border/40 bg-card/60 backdrop-blur-sm">
              <h2 className="text-sm font-semibold mb-4 flex items-center gap-2"><Sparkles className="w-4 h-4 text-secondary"/> {t('trends.suggested')}</h2>
              <div className="space-y-3">
                {suggested.map(s => (
                  <div key={s.id} className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-secondary/30 to-accent/30 flex items-center justify-center text-[10px] font-semibold uppercase text-secondary">{s.name.slice(0,2)}</div>
                      <div className="text-[11px] leading-tight">
                        <div className="font-medium">{s.name}</div>
                        <div className="text-muted-foreground/70">Lv {s.level} • {s.threads} threads</div>
                      </div>
                    </div>
                    {user && (isFollowing(s.id) ? <button onClick={()=>unfollow(s.id)} className="text-[10px] px-2 py-1 rounded-full bg-border/40 hover:bg-border/60">Following</button> : <button onClick={()=>follow(s.id)} className="text-[10px] px-2 py-1 rounded-full bg-primary/15 text-primary hover:bg-primary/25">Follow</button>)}
                  </div>
                ))}
                {suggested.length===0 && <div className="text-[11px] text-muted-foreground/60">—</div>}
              </div>
            </div>
            <div className="p-5 rounded-2xl border border-border/40 bg-card/60 backdrop-blur-sm">
              <h2 className="text-sm font-semibold mb-4 flex items-center gap-2"><RefreshCw className="w-4 h-4 text-secondary"/> Live Activity</h2>
              <ul className="space-y-2 text-[11px] text-muted-foreground">
                <li>Upvotes hari ini: {threads.reduce((a,t)=>a+(t.up?.length||0)+t.replies.reduce((x,r)=>x+(r.up?.length||0),0),0)}</li>
                <li>Total threads: {threads.length}</li>
                <li>Replies total: {threads.reduce((a,t)=>a+t.replies.length,0)}</li>
              </ul>
            </div>
            {user && (
              <div className="p-5 rounded-2xl border border-border/40 bg-card/60 backdrop-blur-sm">
                <h2 className="text-sm font-semibold mb-4">{t('profile.snapshot')}</h2>
                <ul className="space-y-2 text-[11px]">
                  <li className="flex justify-between"><span>{t('profile.level')}</span><span className="font-medium">{level}</span></li>
                  <li className="flex justify-between"><span>{t('profile.totalPointsShort')}</span><span className="font-medium">{pointsTotal}</span></li>
                  <li className="flex justify-between"><span>{t('profile.streak')}</span><span className="font-medium">🔥 {streak}</span></li>
                </ul>
              </div>
            )}
          </aside>
        </div>
      </main>
      <Footer />
    </div>
  );
};

interface ReplyRendererProps { reply: any; depth: number; userId?: string; startEdit: (id:string, old:string)=>void; deletePost: (id:string)=>void; vote: (id:string,dir:'up'|'down')=>void; }
const ThreadReply = ({ reply, depth, userId, startEdit, deletePost, vote }: ReplyRendererProps) => {
  return (
    <div className="flex items-start gap-3" style={{ marginLeft: depth? depth*24:0 }}>
      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-secondary/30 to-accent/30 flex items-center justify-center text-[10px] font-semibold text-secondary uppercase">{reply.authorName.slice(0,2)}</div>
      <div className="flex-1">
        <div className="flex flex-wrap items-center gap-2 text-[10px] mb-1">
          <span className="font-medium">{reply.authorName}</span>
          <span className="px-1.5 py-0.5 rounded-full bg-primary/10 text-primary/70">Lv {reply.authorLevel}</span>
          <span className="text-muted-foreground/70">{new Date(reply.createdAt).toLocaleTimeString()}</span>
          {typeof reply.authorStreak === 'number' && reply.authorStreak > 0 && (
            <span className="inline-flex items-center gap-1 px-1 py-0.5 rounded-full bg-orange-500/10 text-orange-400 border border-orange-400/20">
              <span className="inline-flex items-center justify-center">
                {reply.authorStreak >= 200 ? <FlameTier200Icon size={10}/> : reply.authorStreak >= 100 ? <FlameTier100Icon size={10}/> : reply.authorStreak >= 30 ? <FlameTier30Icon size={10}/> : reply.authorStreak >= 10 ? <FlameTier10Icon size={10}/> : <FlameTier1Icon size={10}/>}
              </span>
              <span>{reply.authorStreak}d</span>
            </span>
          )}
        </div>
        {reply.images && reply.images.length>0 && (
          <div className="mb-2 grid gap-1" style={{gridTemplateColumns: reply.images.length>1? 'repeat(auto-fill,minmax(90px,1fr))':'1fr'}}>
            {reply.images.map((img:any,i:number)=>(<SafeImg key={i} src={img} alt={`r-img-${i}`} className="w-full h-24" />))}
          </div>
        )}
        {reply.videos && reply.videos.length>0 && (
          <div className="mb-2 space-y-2">
            {reply.videos.map((v:any,i:number)=>(<video key={i} src={v} controls className="w-full rounded-lg bg-black max-h-52" />))}
          </div>
        )}
        <div className="text-xs leading-relaxed prose dark:prose-invert max-w-none mb-1">
          <ReactMarkdown remarkPlugins={[remarkGfm]}>{DOMPurify.sanitize(reply.content)}</ReactMarkdown>
        </div>
        <div className="flex items-center gap-4 text-[10px] mb-2">
          <button onClick={()=>vote(reply.id,'up')} className="inline-flex items-center gap-1 text-muted-foreground hover:text-primary transition"><ThumbsUp className="w-3 h-3"/>{reply.up?.length||0}</button>
          <button onClick={()=>vote(reply.id,'down')} className="inline-flex items-center gap-1 text-muted-foreground hover:text-destructive transition"><ThumbsDown className="w-3 h-3"/>{reply.down?.length||0}</button>
          {userId === reply.authorId && (
            <>
              <button onClick={()=>startEdit(reply.id, reply.content)} className="inline-flex items-center gap-1 text-muted-foreground hover:text-primary transition"><Edit className="w-3 h-3"/>Edit</button>
              <button onClick={()=>deletePost(reply.id)} className="inline-flex items-center gap-1 text-muted-foreground hover:text-destructive transition"><Trash2 className="w-3 h-3"/>Del</button>
            </>
          )}
        </div>
        {reply.replies && reply.replies.length>0 && (
          <div className="space-y-4">
            {reply.replies.map((nr:any) => <ThreadReply key={nr.id} reply={nr} depth={Math.min(depth+1,4)} userId={userId} startEdit={startEdit} deletePost={deletePost} vote={vote} />)}
          </div>
        )}
      </div>
    </div>
  );
};

export default TrendsPage;
