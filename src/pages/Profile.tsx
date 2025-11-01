import React, { useEffect, useMemo, useCallback, useRef } from 'react';
import Navbar from '@/components/ui/navbar';
import Footer from '@/components/ui/footer';
import { useAuth } from '@/context/auth-context';
import { useLearning } from '@/context/learning-context';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Trophy, Flame, PieChart, BookOpen, Target, Layers, LineChart, CircleDot, Users, Link as LinkIcon, Unlink, RefreshCw, Sparkles, Clock, Award, Lock } from 'lucide-react';
import useCryptoTicker from '@/hooks/use-crypto-ticker';
import { computePortfolio } from '@/lib/simulator-portfolio';
import { useSocial } from '@/context/social-context';
import { useI18n } from '@/context/i18n-context';
import { Link, useNavigate } from 'react-router-dom';
import LearnProgressBar from '@/components/ui/learn-progress';
import { useFlowWallet } from '@/context/flow-wallet-context';
import type { FlowNetwork } from '@/flow/config';
import { useFlowActions, type FlowActionStatus } from '@/hooks/use-flow-actions';
import { toast } from '@/hooks/use-toast';
import { useFlowBadges } from '@/hooks/use-flow-badges';
import { useAnalyticsHistory } from '@/hooks/use-analytics-history';
import type { AutomationTimelinePoint } from '@/hooks/use-analytics-history';

const statusVariantMap: Record<FlowActionStatus, 'default' | 'secondary' | 'destructive' | 'outline'> = {
  pending: 'outline',
  processing: 'secondary',
  completed: 'default',
  failed: 'destructive',
};

const ProfilePage: React.FC = () => {
  const { user, logout } = useAuth();
  const { pointsTotal, pointsToday, dailyPointsCap, streak, totalQuestionsAnswered, totalCorrectAnswers, perDifficulty, perTopic } = useLearning();
  const navigate = useNavigate();
  const { followersCount, following, suggested, follow, unfollow, isFollowing } = useSocial();
  const { lang, setLang, available, t } = useI18n();
  const { prices, symbolStats } = useCryptoTicker({ pollInterval: 60000 });
  const { account: flowSession, network: flowNetwork, connect: connectFlow, disconnect: disconnectFlow, connecting: flowConnecting, syncing: flowSyncing, switchNetwork: switchFlowNetwork } = useFlowWallet();
  const profileFlow = user?.flowAccount || null;
  const { actions: flowActionItems, meta: flowActionsMeta, isLoading: flowActionsLoading, isFetching: flowActionsFetching, refresh: refreshFlowActions, enqueue, enqueueing } = useFlowActions(Boolean(user));
  const { badges: flowBadges, isLoading: flowBadgesLoading, isFetching: flowBadgesFetching, error: flowBadgesError, refresh: refreshFlowBadges } = useFlowBadges(profileFlow?.address ?? null, Boolean(user && profileFlow?.address));
  const {
    data: automationHistoryData,
    isLoading: automationHistoryLoading,
    isError: automationHistoryError,
    error: automationHistoryErrorObj,
  } = useAnalyticsHistory();
  const latestCompletedRef = useRef<string | null>(null);
  const latestCompletedAction = useMemo(() => {
    const completed = flowActionItems
      .filter(item => item.status === 'completed' && item.completedAt)
      .map(item => item.completedAt as string);
    if (completed.length === 0) return null;
    return completed.sort().at(-1) ?? null;
  }, [flowActionItems]);

  const automationHistoryPoints = automationHistoryData?.history ?? [];

  const automationHistoryAggregate = useMemo(() => {
    if (!automationHistoryPoints.length) {
      return {
        total: 0,
        high: 0,
        medium: 0,
        low: 0,
        last: null as string | null,
        badges: [] as { badge: string; count: number }[],
        symbols: [] as string[],
      };
    }

    let total = 0;
    let high = 0;
    let medium = 0;
    let low = 0;
    const badgeCounts: Record<string, number> = {};
    const symbolScores: Record<string, number> = {};

    automationHistoryPoints.forEach((point) => {
      total += point.automationCount;
      high += point.severity.high;
      medium += point.severity.medium;
      low += point.severity.low;

      Object.entries(point.badges).forEach(([badge, count]) => {
        badgeCounts[badge] = (badgeCounts[badge] ?? 0) + count;
      });

      point.topSymbols.forEach((symbol, index) => {
        const weight = Math.max(1, 3 - index);
        symbolScores[symbol] = (symbolScores[symbol] ?? 0) + weight;
      });
    });

    const badges = Object.entries(badgeCounts)
      .sort((a, b) => b[1] - a[1])
      .map(([badge, count]) => ({ badge, count }));

    const symbols = Object.entries(symbolScores)
      .sort((a, b) => b[1] - a[1])
      .map(([symbol]) => symbol);

    return {
      total,
      high,
      medium,
      low,
      last: automationHistoryPoints[0]?.generatedAt ?? null,
      badges: badges.slice(0, 6),
      symbols: symbols.slice(0, 6),
    };
  }, [automationHistoryPoints]);

  const automationTopBadges = automationHistoryAggregate.badges.slice(0, 3);
  const automationLeadSymbols = automationHistoryAggregate.symbols.slice(0, 3);
  const automationHistoryHasData = automationHistoryAggregate.total > 0;
  const latestAutomationAwards = useMemo<AutomationTimelinePoint['awards']>(() => {
    for (const point of automationHistoryPoints) {
      if (point.awards && point.awards.length) {
        return point.awards.slice(0, 3);
      }
    }
    return [];
  }, [automationHistoryPoints]);

  const automationLastSnapshotLabel = useMemo(() => {
    const ts = automationHistoryAggregate.last;
    if (!ts) return null;
    const date = new Date(ts);
    if (Number.isNaN(date.getTime())) return ts;
    return date.toLocaleString();
  }, [automationHistoryAggregate.last]);

  const automationHistoryErrorMessage = useMemo(() => {
    return automationHistoryErrorObj instanceof Error ? automationHistoryErrorObj.message : null;
  }, [automationHistoryErrorObj]);

  const translateAutomationBadge = useCallback(
    (badge: string) => {
      const key = `analytics.automation.badge.${badge}`;
      const label = t(key as any);
      if (label === key) {
        return badge
          .split(/[-_]/g)
          .map((segment) => segment.charAt(0).toUpperCase() + segment.slice(1))
          .join(' ');
      }
      return label;
    },
    [t],
  );

  const queueBadgeMint = useCallback(async () => {
    if (!profileFlow?.address) {
      toast({
        title: t('profile.flowActionsLinkWalletFirst'),
      });
      return;
    }
    try {
      await enqueue({
        action: 'mint_quiz_streak_badge',
        payload: {
          address: profileFlow.address,
          streak,
          requestedAt: new Date().toISOString(),
          source: 'profile_panel',
        },
        meta: {
          source: 'profile_panel',
          category: 'manual_trigger',
        },
        notes: 'Queued via profile Flow automation panel',
      });
      toast({
        title: t('profile.flowActionsQueued'),
        description: t('profile.flowActionsQueuedDesc'),
      });
    } catch (error: any) {
      toast({
        title: t('profile.flowActionsQueueError'),
        description: error?.message || t('profile.flowActionsQueueErrorDesc'),
      });
    }
  }, [profileFlow?.address, enqueue, streak, t]);

  const flowAutomationNetworkLabel = useMemo(() => flowActionsMeta.flowNetwork === 'mainnet' ? 'Flow Mainnet' : 'Flow Testnet', [flowActionsMeta.flowNetwork]);
  const formatActionName = useCallback((name: string) => name.replace(/_/g, ' '), []);
  const formatActionTime = useCallback((value: string | null | undefined) => {
    if (!value) return '—';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;
    return date.toLocaleString();
  }, []);
  useEffect(() => {
    if (!user) return;
    let shouldPrompt = false;
    try {
      shouldPrompt = sessionStorage.getItem('cv_flow_prompt') === '1';
      if (shouldPrompt) sessionStorage.removeItem('cv_flow_prompt');
    } catch {}
    if (!shouldPrompt) return;
    if (profileFlow?.address || flowSession?.address || flowConnecting) return;
    connectFlow();
  }, [user, profileFlow?.address, flowSession?.address, flowConnecting, connectFlow]);

  useEffect(() => {
    if (!profileFlow?.address) {
      latestCompletedRef.current = null;
      return;
    }
    if (!latestCompletedAction) return;
    if (latestCompletedRef.current === latestCompletedAction) return;
    latestCompletedRef.current = latestCompletedAction;
    void refreshFlowBadges();
  }, [latestCompletedAction, profileFlow?.address, refreshFlowBadges]);


  const accuracy = totalQuestionsAnswered ? (totalCorrectAnswers / totalQuestionsAnswered) * 100 : 0;
  const difficultyRows = useMemo(() => Object.entries(perDifficulty).map(([k,v]) => ({ key: k, ...v, acc: v.answered? (v.correct/v.answered)*100:0 })).sort((a,b)=>a.key.localeCompare(b.key)), [perDifficulty]);
  const topicRows = useMemo(() => Object.entries(perTopic).map(([k,v]) => ({ key: k, ...v, acc: v.answered? (v.correct/v.answered)*100:0 })).sort((a,b)=>b.answered - a.answered).slice(0,6), [perTopic]);
  const level = useMemo(()=>{
    // simple leveling: every 250 pts => new level
    return Math.floor(pointsTotal / 250) + 1;
  },[pointsTotal]);
  const nextLevelPts = level * 250;
  const levelPct = Math.min(100, ((pointsTotal % 250) / 250) * 100);

  if (!user) {
    return (
      <div className="min-h-screen flex flex-col bg-gradient-to-b from-background via-background to-card/30">
        <Navbar />
        <main className="flex-1 flex items-center justify-center px-4 py-16">
          <div className="relative w-full max-w-xl">
            <div className="absolute inset-0 rounded-[36px] bg-gradient-to-r from-primary/25 via-secondary/20 to-accent/20 blur-3xl opacity-70" aria-hidden />
            <div className="relative overflow-hidden rounded-[32px] border border-border/40 bg-background/85 shadow-2xl backdrop-blur-xl">
              <div className="absolute -top-24 right-8 h-48 w-48 rounded-full bg-primary/10 blur-3xl opacity-60" aria-hidden />
              <div className="absolute -bottom-32 left-12 h-56 w-56 rounded-full bg-secondary/10 blur-3xl opacity-60" aria-hidden />
              <div className="relative px-8 py-12 space-y-8 text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-primary/40 bg-primary/10 text-primary">
                  <Lock className="h-6 w-6" />
                </div>
                <div className="space-y-3">
                  <h2 className="text-3xl font-semibold tracking-tight">{t('profile.notSignedIn')}</h2>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {t('profile.signInPrompt')}
                  </p>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Button asChild size="lg" className="shadow-md shadow-primary/10">
                    <Link to="/login">{t('auth.signIn')}</Link>
                  </Button>
                  <Button asChild size="lg" variant="outline" className="border-primary/30 bg-background/60 hover:bg-primary/10">
                    <Link to="/register">{t('auth.register')}</Link>
                  </Button>
                </div>
                <div className="rounded-2xl border border-border/40 bg-card/60 text-left p-6 space-y-4">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-muted-foreground">
                    {t('profile.snapshot')}
                  </p>
                  <ul className="space-y-3 text-sm">
                    <li className="flex items-start gap-3">
                      <BookOpen className="mt-0.5 h-4 w-4 text-primary" />
                      <div className="space-y-1">
                        <p className="font-medium text-foreground">{t('profile.learningJourney')}</p>
                        <p className="text-xs text-muted-foreground leading-relaxed">{t('profile.snapshotDesc')}</p>
                      </div>
                    </li>
                    <li className="flex items-start gap-3">
                      <Target className="mt-0.5 h-4 w-4 text-secondary" />
                      <div className="space-y-1">
                        <p className="font-medium text-foreground">{t('profile.milestones')}</p>
                        <p className="text-xs text-muted-foreground leading-relaxed">{t('profile.milestone.advanceDifficultyDesc')}</p>
                      </div>
                    </li>
                    <li className="flex items-start gap-3">
                      <Sparkles className="mt-0.5 h-4 w-4 text-accent" />
                      <div className="space-y-1">
                        <p className="font-medium text-foreground">{t('profile.flowBadgesTitle')}</p>
                        <p className="text-xs text-muted-foreground leading-relaxed">{t('profile.flowBadgesDesc')}</p>
                      </div>
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-b from-background via-background to-card/30">
      <Navbar />
      <div className="flex-1 pt-24 pb-28 px-4">
        <div className="max-w-6xl mx-auto space-y-12">
          {!user.emailVerified && (
            <div className="p-4 rounded-2xl border border-amber-400/40 bg-amber-500/10 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-amber-300">{t('auth.emailNotVerified')}</p>
                <p className="text-xs text-amber-200/80">{t('auth.verify.pendingDesc')}</p>
              </div>
              <Button
                type="button"
                variant="outline"
                className="border-amber-400/60 text-amber-200 hover:text-amber-100"
                onClick={()=>navigate(`/verify-email?email=${encodeURIComponent(user.email)}`)}
              >
                {t('auth.resendVerification')}
              </Button>
            </div>
          )}

          {/* Header */}
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6">
            <div className="space-y-3">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-gradient-to-r from-primary/15 via-secondary/15 to-accent/15 border border-border/40 text-[11px] tracking-wide uppercase font-medium text-muted-foreground">
                <CircleDot className="w-3 h-3 text-primary" /> {t('profile.level')} {level}
              </div>
              <div>
                <h1 className="text-3xl md:text-4xl font-bold bg-gradient-to-r from-primary via-secondary to-accent bg-clip-text text-transparent">{t('profile.snapshot')}</h1>
                <p className="text-muted-foreground text-sm mt-2">{t('profile.snapshotDesc')}</p>
              </div>
            </div>
            <div className="flex items-center gap-3 text-[11px]">
              <div className="px-3 py-1 rounded-full bg-card/60 border border-border/40 flex items-center gap-2">
                <Users className="w-3 h-3 text-primary"/>
                <span><span className="font-semibold">{following.length}</span> {t('profile.following')}</span>
                <span className="text-border">•</span>
                <span><span className="font-semibold">{followersCount}</span> {t('profile.followers')}</span>
              </div>
            </div>
          </div>

          {/* Level & Points Strip */}
          <div className="grid gap-6 md:grid-cols-4">
            <div className="p-6 rounded-2xl bg-gradient-to-br from-primary/15 to-primary/5 border border-primary/30 flex flex-col justify-between">
              <div className="flex items-center justify-between mb-4">
                <span className="text-xs font-medium text-primary/90">{t('profile.totalPoints')}</span>
                <Trophy className="w-4 h-4 text-primary" />
              </div>
              <div className="text-3xl font-bold">{pointsTotal}</div>
              <div className="mt-4">
                <div className="flex justify-between text-[11px] text-muted-foreground mb-1"><span>{t('profile.daily')}</span><span>{pointsToday}/{dailyPointsCap}</span></div>
                <div className="h-1.5 rounded-full bg-primary/10 overflow-hidden">
                  <div className="h-full bg-gradient-to-r from-primary via-secondary to-accent" style={{ width: Math.min(100,(pointsToday/dailyPointsCap)*100)+'%' }} />
                </div>
              </div>
            </div>
            <div className="p-6 rounded-2xl bg-gradient-to-br from-orange-500/15 to-orange-500/5 border border-orange-400/30 flex flex-col justify-between">
              <div className="flex items-center justify-between mb-4">
                <span className="text-xs font-medium text-orange-400/90">{t('profile.streak')}</span>
                <Flame className="w-4 h-4 text-orange-400" />
              </div>
              <div className="text-3xl font-bold text-orange-400">{streak}</div>
              <p className="text-[11px] mt-4 text-orange-200/70">{t('profile.keepFire')}</p>
            </div>
            <div className="p-6 rounded-2xl bg-gradient-to-br from-secondary/15 to-secondary/5 border border-secondary/30 flex flex-col justify-between">
              <div className="flex items-center justify-between mb-4">
                <span className="text-xs font-medium text-secondary/90">{t('profile.levelProgress')}</span>
                <Layers className="w-4 h-4 text-secondary" />
              </div>
              <div className="flex items-end gap-2">
                <div className="text-3xl font-bold">L{level}</div>
                <div className="text-xs text-muted-foreground mb-1">Next at {nextLevelPts} pts</div>
              </div>
              <div className="mt-4 h-1.5 rounded-full bg-secondary/10 overflow-hidden">
                <div className="h-full bg-secondary" style={{ width: levelPct+'%' }} />
              </div>
            </div>
            <div className="p-6 rounded-2xl bg-gradient-to-br from-accent/15 to-accent/5 border border-accent/30 flex flex-col justify-between">
              <div className="flex items-center justify-between mb-4">
                <span className="text-xs font-medium text-accent/90">{t('profile.accuracy')}</span>
                <Target className="w-4 h-4 text-accent" />
              </div>
              <div className="text-3xl font-bold">{accuracy.toFixed(0)}%</div>
              <p className="text-[11px] mt-4 text-accent/70">{totalCorrectAnswers} correct of {totalQuestionsAnswered}</p>
            </div>
          </div>

          {/* Two column detailed stats */}
          <div className="grid gap-8 md:gap-10 lg:grid-cols-3">
            {/* Left: Learning Journey */}
            <div className="space-y-6 lg:col-span-2">
              <div className="p-6 rounded-2xl border border-border/40 bg-card/60 backdrop-blur-sm">
                <div className="flex items-center gap-2 mb-5">
                  <BookOpen className="w-4 h-4 text-primary" />
                  <h2 className="text-sm font-semibold tracking-wide text-muted-foreground">{t('profile.learningJourney')}</h2>
                </div>
                <LearnProgressBar className="mb-5" />
                <div className="grid sm:grid-cols-2 gap-6">
                  <div>
                    <h3 className="text-xs font-medium text-muted-foreground mb-2">{t('profile.byDifficulty')}</h3>
                    <div className="space-y-2">
                      {difficultyRows.length === 0 && <div className="text-[11px] text-muted-foreground/70">{t('profile.noAnswers')}</div>}
                      {difficultyRows.map(row => (
                        <div key={row.key} className="flex items-center gap-3">
                          <div className="w-14 text-[11px] uppercase tracking-wide text-muted-foreground">{row.key}</div>
                          <div className="flex-1 h-1.5 rounded-full bg-muted overflow-hidden">
                            <div className="h-full bg-gradient-to-r from-primary to-secondary" style={{ width: (row.acc||0)+'%' }} />
                          </div>
                          <div className="w-16 text-right text-[11px] text-muted-foreground">{row.correct}/{row.answered}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div>
                    <h3 className="text-xs font-medium text-muted-foreground mb-2 flex items-center gap-2"><PieChart className="w-3 h-3" />{t('profile.topTopics')}</h3>
                    <div className="space-y-2">
                      {topicRows.length === 0 && <div className="text-[11px] text-muted-foreground/70">{t('profile.noTopic')}</div>}
                      {topicRows.map(row => (
                        <div key={row.key} className="flex items-center gap-3">
                          <div className="flex-1 truncate text-[11px] capitalize">{row.key.replace(/_/g,' ')}</div>
                          <div className="h-1.5 flex-1 rounded-full bg-muted overflow-hidden">
                            <div className="h-full bg-secondary" style={{ width: (row.acc||0)+'%' }} />
                          </div>
                          <div className="w-16 text-right text-[11px] text-muted-foreground">{row.correct}/{row.answered}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <div className="p-6 rounded-2xl border border-border/40 bg-card/60 backdrop-blur-sm">
                <div className="flex items-center gap-2 mb-5">
                  <LineChart className="w-4 h-4 text-secondary" />
                  <h2 className="text-sm font-semibold tracking-wide text-muted-foreground">{t('profile.milestones')}</h2>
                </div>
                <ul className="space-y-3 text-sm">
                  <li className="flex items-start gap-3">
                    <span className="w-2 h-2 mt-1 rounded-full bg-primary" />
                    <div>
                      <p className="font-medium">{t('profile.milestone.dailyMaxOut')}</p>
                      <p className="text-xs text-muted-foreground">{t('profile.milestone.dailyMaxOutDesc', { cap: dailyPointsCap.toString() })}</p>
                    </div>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="w-2 h-2 mt-1 rounded-full bg-secondary" />
                    <div>
                      <p className="font-medium">{t('profile.milestone.weekStreak')}</p>
                      <p className="text-xs text-muted-foreground">{t('profile.milestone.weekStreakDesc')}</p>
                    </div>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="w-2 h-2 mt-1 rounded-full bg-accent" />
                    <div>
                      <p className="font-medium">{t('profile.milestone.advanceDifficulty')}</p>
                      <p className="text-xs text-muted-foreground">{t('profile.milestone.advanceDifficultyDesc')}</p>
                    </div>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="w-2 h-2 mt-1 rounded-full bg-orange-400" />
                    <div>
                      <p className="font-medium">{t('profile.milestone.levelUp')}</p>
                      <p className="text-xs text-muted-foreground">{t('profile.milestone.levelUpDesc', { next: (level+1).toString() })}</p>
                    </div>
                  </li>
                </ul>
              </div>
            </div>

            {/* Right: Account & Live Trading */}
            <div className="space-y-6">
              <div className="p-6 rounded-2xl border border-border/40 bg-card/60 backdrop-blur-sm">
                <h2 className="text-sm font-semibold mb-4 tracking-wide text-muted-foreground">{t('profile.account')}</h2>
                <div className="space-y-2 text-xs rounded-lg bg-card/40 border border-border/30 p-3">
                  <div className="flex justify-between"><span className="text-muted-foreground/70">{t('auth.username')}</span><span className="font-medium">{user.username}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground/70">{t('auth.email')}</span><span className="font-medium">{user.email}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground/70">{t('profile.joined')}</span><span className="font-medium">{new Date(user.createdAt).toLocaleDateString()}</span></div>
                </div>
                <div className="mt-4 space-y-3 rounded-lg border border-primary/20 bg-primary/5 p-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-primary flex items-center gap-2"><LinkIcon className="w-3.5 h-3.5" />Flow Wallet</span>
                    <select
                      value={flowNetwork}
                      onChange={(e) => switchFlowNetwork((e.target.value === 'mainnet' ? 'mainnet' : 'testnet') as FlowNetwork)}
                      className="bg-background/70 border border-border/40 rounded px-2 py-1 text-[11px] focus:outline-none focus:ring-2 focus:ring-primary/30"
                    >
                      <option value="testnet">Flow Testnet</option>
                      <option value="mainnet">Flow Mainnet</option>
                    </select>
                  </div>
                  <div className="grid gap-2 text-[11px]">
                    <div className="flex justify-between"><span className="text-muted-foreground/70">Linked Address</span><span className="font-mono text-xs">{profileFlow?.address ?? '—'}</span></div>
                    <div className="flex justify-between"><span className="text-muted-foreground/70">Provider</span><span>{profileFlow?.providerName ?? 'Not linked'}</span></div>
                    <div className="flex justify-between"><span className="text-muted-foreground/70">Last Linked</span><span>{profileFlow?.linkedAt ? new Date(profileFlow.linkedAt).toLocaleString() : '—'}</span></div>
                    {flowSession?.address && profileFlow?.address && flowSession.address !== profileFlow.address && (
                      <span className="text-amber-300/80">Connected wallet differs from saved profile. Reconnect to sync.</span>
                    )}
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2 pt-2">
                    {!flowSession?.address && (
                      <Button size="sm" className="btn-primary flex-1" onClick={() => connectFlow()} disabled={flowConnecting}>
                        {flowConnecting ? t('profile.connecting') : t('profile.connectFlow')}
                      </Button>
                    )}
                    {flowSession?.address && (
                      <Button size="sm" variant="outline" className="flex-1" onClick={() => disconnectFlow()} disabled={flowConnecting}>
                        <Unlink className="w-3.5 h-3.5 mr-2" /> {t('profile.disconnectFlow')}
                      </Button>
                    )}
                  </div>
                  {flowSyncing && <p className="text-[11px] text-muted-foreground">{t('profile.syncingFlow')}</p>}
                </div>
                {profileFlow?.address && (
                  <div className="mt-5 pt-5 border-t border-border/40 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span className="text-xs font-semibold text-muted-foreground flex items-center gap-2">
                          <Award className="w-3.5 h-3.5 text-primary" />
                          {t('profile.flowBadgesTitle')}
                        </span>
                        <p className="text-[11px] text-muted-foreground/70 mt-1">{t('profile.flowBadgesDesc')}</p>
                      </div>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="h-8 w-8"
                        onClick={() => { void refreshFlowBadges(); }}
                        disabled={flowBadgesLoading}
                      >
                        <RefreshCw className={`w-4 h-4 ${flowBadgesFetching ? 'animate-spin' : ''}`} />
                        <span className="sr-only">{t('profile.flowBadgesRefresh')}</span>
                      </Button>
                    </div>
                    {flowBadgesError && (
                      <p className="text-[11px] text-red-300/80">{flowBadgesError.message}</p>
                    )}
                    {flowBadgesLoading && (
                      <p className="text-[11px] text-muted-foreground/70">{t('profile.flowBadgesLoading')}</p>
                    )}
                    {!flowBadgesLoading && flowBadges.length === 0 && (
                      <p className="text-[11px] text-muted-foreground/70">{t('profile.flowBadgesEmpty')}</p>
                    )}
                    {!flowBadgesLoading && flowBadges.length > 0 && (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        {flowBadges.map(badge => (
                          <div key={badge.id} className="rounded-lg border border-border/30 bg-background/60 p-3 flex flex-col gap-2">
                            <div className="relative w-full aspect-square overflow-hidden rounded-md border border-border/30 bg-card/40">
                              {badge.thumbnail ? (
                                <img src={badge.thumbnail} alt={badge.name} className="h-full w-full object-cover" />
                              ) : (
                                <div className="h-full w-full flex items-center justify-center text-[11px] text-muted-foreground/60">{badge.name.slice(0, 2).toUpperCase()}</div>
                              )}
                            </div>
                            <div>
                              <p className="text-[11px] font-semibold truncate">{badge.name}</p>
                              {badge.description && <p className="text-[10px] text-muted-foreground line-clamp-2">{badge.description}</p>}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                    <div className="rounded-lg border border-border/30 bg-background/50 p-3 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-muted-foreground">{t('profile.flowAutomationPulseTitle')}</span>
                        <Link to="/analytics" className="text-[11px] font-semibold text-primary hover:text-primary/80">
                          {t('profile.flowAutomationPulseCta')}
                        </Link>
                      </div>
                      <p className="text-[11px] text-muted-foreground/70">{t('profile.flowAutomationPulseDesc')}</p>
                      {automationHistoryLoading ? (
                        <p className="text-[11px] text-muted-foreground/70">{t('generic.loading')}</p>
                      ) : automationHistoryError ? (
                        <p className="text-[11px] text-red-300/80">
                          {t('profile.flowAutomationPulseError')}
                          {automationHistoryErrorMessage ? ` (${automationHistoryErrorMessage})` : null}
                        </p>
                      ) : !automationHistoryHasData ? (
                        <p className="text-[11px] text-muted-foreground/70">{t('profile.flowAutomationPulseEmpty')}</p>
                      ) : (
                        <div className="space-y-2">
                          {automationLastSnapshotLabel ? (
                            <div className="text-[11px] text-muted-foreground">
                              {t('profile.flowAutomationPulseLastRun', { time: automationLastSnapshotLabel })}
                            </div>
                          ) : null}
                          <div className="grid gap-1 text-[11px] text-muted-foreground/90">
                            <span>{t('profile.flowAutomationPulseTotals', { count: automationHistoryAggregate.total.toLocaleString() })}</span>
                            <span>{t('profile.flowAutomationPulseHigh', { count: automationHistoryAggregate.high.toLocaleString() })}</span>
                            <span>{t('analytics.automationHistory.severity', {
                              low: automationHistoryAggregate.low,
                              medium: automationHistoryAggregate.medium,
                              high: automationHistoryAggregate.high,
                            })}</span>
                          </div>
                          {automationLeadSymbols.length ? (
                            <div className="text-[11px] text-muted-foreground">
                              {t('analytics.automationHistory.symbols', { symbols: automationLeadSymbols.join(', ') })}
                            </div>
                          ) : null}
                          {automationTopBadges.length ? (
                            <div className="flex flex-wrap gap-2 pt-1">
                              {automationTopBadges.map(({ badge, count }) => (
                                <Badge key={`automation-badge-${badge}`} variant="outline">
                                  {translateAutomationBadge(badge)} · {count}
                                </Badge>
                              ))}
                            </div>
                          ) : null}
                          {latestAutomationAwards.length ? (
                            <div className="space-y-1 pt-2">
                              <div className="text-[11px] font-semibold text-muted-foreground/80">
                                {t('profile.flowAutomationPulseAwardsTitle')}
                              </div>
                              <div className="grid gap-1">
                                {latestAutomationAwards.map((award) => (
                                  <div key={`latest-award-${award.badge}-${award.awardPeriod}`} className="flex flex-col gap-1 rounded-md border border-border/20 bg-background/40 p-2">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <Badge variant="secondary" className="text-[10px]">
                                        {translateAutomationBadge(award.badge)}
                                      </Badge>
                                      <span className="text-[10px] text-muted-foreground/80">
                                        {t('profile.flowAutomationPulseAwardItem', { count: award.recipientCount })}
                                      </span>
                                    </div>
                                    {award.reason ? (
                                      <div className="text-[10px] text-muted-foreground/70">
                                        {t('profile.flowAutomationPulseAwardReason', { reason: award.reason })}
                                      </div>
                                    ) : null}
                                    <div className="text-[10px] text-muted-foreground/60">
                                      {t('profile.flowAutomationPulseAwardMinted', {
                                        minted: award.mintedCount ?? 0,
                                        queued: award.recipientCount ?? 0,
                                      })}
                                    </div>
                                    {Array.isArray(award.reasons) && award.reasons.length > 1 ? (
                                      <div className="text-[10px] text-muted-foreground/60">
                                        {t('profile.flowAutomationPulseAwardReasonsList', {
                                          reasons: award.reasons.slice(0, 3).join(' · '),
                                        })}
                                      </div>
                                    ) : null}
                                    {award.lastMintedAt ? (
                                      <div className="text-[10px] text-muted-foreground/60">
                                        {t('profile.flowAutomationPulseAwardLastMinted', {
                                          time: new Date(award.lastMintedAt).toLocaleString(),
                                        })}
                                      </div>
                                    ) : null}
                                  </div>
                                ))}
                              </div>
                            </div>
                          ) : null}
                        </div>
                      )}
                    </div>
                  </div>
                )}
                <div className="mt-5 pt-5 border-t border-border/40 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground/70">{t('profile.language')}</span>
                    <select value={lang} onChange={e=>setLang(e.target.value as any)} className="bg-background/60 border border-border/40 rounded px-2 py-1 text-xs focus:outline-none focus:ring-2 focus:ring-primary/30">
                      {available.map(a => <option key={a.code} value={a.code}>{a.label}</option>)}
                    </select>
                  </div>
                  <p className="text-[11px] text-muted-foreground/70">{t('profile.languageHelp')}</p>
                </div>
                <div className="mt-5">
                  <Button size="sm" variant="outline" className="w-full" onClick={()=>navigate('/quiz')}>{t('profile.startSession')}</Button>
                </div>
              </div>
              <div className="p-6 rounded-2xl border border-border/40 bg-card/60 backdrop-blur-sm">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-semibold tracking-wide text-muted-foreground flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-primary" /> {t('profile.flowActionsTitle')}
                    </h2>
                    <p className="text-[11px] text-muted-foreground mt-1">{t('profile.flowActionsDesc')}</p>
                  </div>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8"
                    onClick={() => { void refreshFlowActions(); }}
                  >
                    <RefreshCw className={`w-4 h-4 ${flowActionsFetching ? 'animate-spin' : ''}`} />
                    <span className="sr-only">{t('profile.flowActionsRefresh')}</span>
                  </Button>
                </div>
                <div className="flex flex-wrap gap-2 mt-4 text-[11px]">
                  <Badge variant="outline">{flowAutomationNetworkLabel}</Badge>
                  <Badge variant={flowActionsMeta.serviceAccountReady ? 'secondary' : 'destructive'}>
                    {flowActionsMeta.serviceAccountReady ? t('profile.flowActionsServiceReady') : t('profile.flowActionsServiceMissing')}
                  </Badge>
                </div>
                <div className="mt-4 space-y-3">
                  {flowActionsLoading && (
                    <p className="text-[11px] text-muted-foreground">{t('generic.loading')}</p>
                  )}
                  {!flowActionsLoading && flowActionItems.length === 0 && (
                    <p className="text-[11px] text-muted-foreground/70">{t('profile.flowActionsEmpty')}</p>
                  )}
                  {!flowActionsLoading && flowActionItems.map(action => {
                    const statusKey = action.status as FlowActionStatus;
                    const processingLabel = action.processingStartedAt ? formatActionTime(action.processingStartedAt) : null;
                    const completedLabel = action.completedAt ? formatActionTime(action.completedAt) : null;
                    return (
                      <div key={action.id} className="rounded-lg border border-border/30 bg-background/50 p-3 text-xs space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold uppercase tracking-wide text-[10px]">{formatActionName(action.action)}</span>
                          <Badge variant={statusVariantMap[statusKey]}>{t(`profile.flowActions.status.${statusKey}`)}</Badge>
                        </div>
                        <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                          <Clock className="w-3 h-3" />
                          <span>{formatActionTime(action.updatedAt || action.createdAt)}</span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-[10px] text-muted-foreground/70">
                          <span>{t('profile.flowActionsAttempts', { count: action.attempts ?? 0 })}</span>
                          {processingLabel && <span>• {t('profile.flowActionsProcessingAt', { time: processingLabel })}</span>}
                          {completedLabel && <span>• {t('profile.flowActionsCompletedAt', { time: completedLabel })}</span>}
                        </div>
                        {(action.meta?.source || action.meta?.category) && (
                          <div className="flex flex-wrap items-center gap-2 text-[10px] text-muted-foreground/60">
                            {action.meta?.source && <span>{t('profile.flowActionsSourceLabel', { source: action.meta.source })}</span>}
                            {action.meta?.category && (
                              <span>
                                {action.meta?.source ? '• ' : ''}
                                {t('profile.flowActionsCategoryLabel', { category: action.meta.category })}
                              </span>
                            )}
                          </div>
                        )}
                        {action.notes && (
                          <p className="text-[11px] text-muted-foreground/80">{action.notes}</p>
                        )}
                        {action.lastError && (
                          <p className="text-[11px] text-red-300/80">{t('profile.flowActionsLastError', { message: action.lastError })}</p>
                        )}
                        {action.payload && Object.keys(action.payload).length > 0 && (
                          <pre className="text-[10px] whitespace-pre-wrap break-all bg-card/40 border border-border/20 rounded-md p-2">
                            {JSON.stringify(action.payload, null, 2)}
                          </pre>
                        )}
                      </div>
                    );
                  })}
                </div>
                <div className="mt-4 flex flex-col gap-2">
                  <Button
                    type="button"
                    size="sm"
                    className="btn-primary inline-flex items-center justify-center gap-2"
                    onClick={queueBadgeMint}
                    disabled={enqueueing}
                  >
                    <Sparkles className={`w-3.5 h-3.5 ${enqueueing ? 'animate-spin' : ''}`} />
                    {enqueueing ? t('profile.flowActionsQueueing') : t('profile.flowActionsQueueBadge')}
                  </Button>
                  {!profileFlow?.address && (
                    <p className="text-[11px] text-amber-300/80">{t('profile.flowActionsLinkWalletFirst')}</p>
                  )}
                </div>
              </div>
              {suggested.length > 0 && (
                <div className="mt-6">
                  <h3 className="text-[11px] font-medium text-muted-foreground mb-2">{t('profile.suggestedUsers')}</h3>
                  <div className="space-y-2">
                    {suggested.slice(0,4).map(s => (
                      <div key={s.id} className="flex items-center justify-between">
                        <div className="text-[11px]">
                          <span className="font-semibold">{s.name}</span>
                          <span className="text-muted-foreground/60"> • Lv {s.level}</span>
                        </div>
                        {isFollowing(s.id) ? <button onClick={()=>unfollow(s.id)} className="text-[10px] px-2 py-1 rounded-full bg-border/40">{t('trends.unfollow')}</button> : <button onClick={()=>follow(s.id)} className="text-[10px] px-2 py-1 rounded-full bg-primary/15 text-primary">{t('trends.follow')}</button>}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="p-6 rounded-2xl border border-border/40 bg-card/60 backdrop-blur-sm">
                <h2 className="text-sm font-semibold mb-4 tracking-wide text-muted-foreground flex items-center gap-2">{t('profile.portfolioSnapshot')} <PieChart className="w-3 h-3" /></h2>
                <p className="text-[11px] text-muted-foreground mb-4">{t('profile.portfolioSnapshotDesc')}</p>
                {(() => {
                  const { assets, balance, totalValue, pnl } = computePortfolio(symbolStats, prices);
                  return (
                <div className="grid grid-cols-3 gap-2 sm:gap-3 text-center mb-4">
                  <div className="p-3 rounded-lg bg-card/40 border border-border/30">
                    <div className="text-[10px] text-muted-foreground mb-1">{t('profile.assets')}</div>
                    <div className="text-sm font-semibold">{assets}</div>
                  </div>
                  <div className="p-3 rounded-lg bg-card/40 border border-border/30">
                    <div className="text-[10px] text-muted-foreground mb-1">PnL</div>
                    <div className={`text-sm font-semibold ${pnl>=0?'text-secondary':'text-red-500'}`}>{pnl>=0?'+':''}{pnl.toFixed(2)}</div>
                  </div>
                  <div className="p-3 rounded-lg bg-card/40 border border-border/30">
                    <div className="text-[10px] text-muted-foreground mb-1">{t('profile.balance')}</div>
                    <div className="text-sm font-semibold">${balance.toLocaleString(undefined,{maximumFractionDigits:2})}</div>
                  </div>
                </div>
                  );
                })()}
                <Button size="sm" variant="ghost" className="w-full" onClick={()=>navigate('/trading')}>{t('profile.openSimulator')}</Button>
              </div>
              <div className="pt-2">
                <Button variant="ghost" size="sm" className="w-full text-destructive/80 hover:text-destructive" onClick={async ()=>{await logout(); navigate('/');}}>{t('auth.signOut')}</Button>
              </div>
            </div>
          </div>
        </div>
      </div>
      <Footer />
    </div>
  );
};

export default ProfilePage;
