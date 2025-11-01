import React, { useMemo, useState } from 'react';
import Navbar from '@/components/ui/navbar';
import Footer from '@/components/ui/footer';
import { useLearning } from '@/context/learning-context';
import { BookOpen, Play, CheckCircle2, Lock, Trophy, Flame, ArrowRight, Brain, FileText, Youtube } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useNavigate } from 'react-router-dom';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { useI18n } from '@/context/i18n-context';

// Base curriculum outline (intermediate). Re-uses topics to compute progress from perTopic.
const baseIntermediateModules = [
  { id: 'im1', title: 'DeFi Mechanics Deep Dive', desc: 'DEX AMMs, liquidity, impermanent loss, lending/borrowing models.', topics: ['defi','ethereum'], est: '~25 min' },
  { id: 'im2', title: 'Smart Contracts Advanced', desc: 'Contract patterns, security pitfalls, audits & upgradability.', topics: ['smart_contracts'], est: '~25 min' },
  { id: 'im3', title: 'Scaling & L2', desc: 'Rollups (OP/zk), bridges, data availability, cost vs. security tradeoffs.', topics: ['ethereum'], est: '~20 min' },
];

const LearnIntermediatePage: React.FC = () => {
  const navigate = useNavigate();
  const { streak, pointsTotal, pointsToday, dailyPointsCap, startDailyQuiz, perTopic, moduleTestResults } = useLearning();
  const { t } = useI18n();
  const { toast } = useToast();

  const [showCapConfirm, setShowCapConfirm] = useState(false);
  const [pendingStart, setPendingStart] = useState(false);
  const [showConceptMap, setShowConceptMap] = useState(true);

  // Gate entire intermediate track until core (module 4) is passed
  const unlocked = !!moduleTestResults['4'];

  const modules = baseIntermediateModules;
  const moduleProgress = useMemo(() => {
    return modules.map(m => {
      const answered = m.topics.reduce((sum, t) => sum + (perTopic[t]?.answered || 0), 0);
      const correct = m.topics.reduce((sum, t) => sum + (perTopic[t]?.correct || 0), 0);
      const pct = answered ? Math.min(100, (correct/answered)*100) : 0;
      const completed = answered >= 6 || pct >= 80;
      return { ...m, answered, correct, pct, completed };
    });
  }, [perTopic]);

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-b from-background via-background to-card/30">
      <Navbar />
      <div className="flex-1 pt-24 pb-24 px-4">
        <div className="max-w-6xl mx-auto space-y-12">
          {/* Intro Hero */}
          <div className="relative overflow-hidden rounded-2xl sm:rounded-3xl border border-border/40 bg-gradient-to-br from-primary/15 via-secondary/10 to-accent/10 p-6 sm:p-8 md:p-12">
            {!unlocked && (
              <div className="absolute inset-0 z-10 bg-background/70 backdrop-blur-sm flex items-center justify-center text-xs">
                <div className="px-4 py-2 rounded-lg border border-yellow-500/40 bg-yellow-500/10 text-yellow-600">Complete Beginner Modules (1–4) first to unlock Intermediate.</div>
              </div>
            )}
            <div className="max-w-2xl space-y-6 relative z-0">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-background/60 backdrop-blur-sm border border-border/40 text-[11px] font-medium tracking-wide">Intermediate Path</div>
              <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold leading-tight bg-clip-text text-transparent bg-gradient-to-r from-primary via-secondary to-accent">Level Up Your Crypto Skills</h1>
              <p className="text-xs sm:text-sm text-muted-foreground max-w-xl">Explore DeFi mechanisms, smart contract safety, and L2 scaling. Same daily rhythm, deeper mastery.</p>
              <div className="flex flex-wrap gap-4 pt-2 text-xs">
                <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-primary/10 border border-primary/30"><Trophy className="w-3.5 h-3.5 text-primary" /> {pointsTotal} pts</div>
                <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-orange-500/10 border border-orange-400/30 text-orange-400"><Flame className="w-3.5 h-3.5" /> Streak: {streak}d</div>
                <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-accent/10 border border-accent/30 text-accent">Today: {pointsToday}/{dailyPointsCap}</div>
              </div>
              <div className="pt-4">
                <Button size="sm" className="gap-2" disabled={!unlocked} onClick={()=>{
                  if(pointsToday >= dailyPointsCap){ setPendingStart(true); setShowCapConfirm(true); return; }
                  startDailyQuiz('intermediate'); navigate('/quiz');
                }}>
                  Start Practice <ArrowRight className="w-4 h-4" />
                </Button>
              </div>
            </div>
            <div className="absolute -right-10 -bottom-10 w-72 h-72 rounded-full bg-gradient-to-tr from-primary/30 to-secondary/30 blur-3xl opacity-30" />
          </div>

          {/* Modules */}
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold tracking-tight flex items-center gap-2"><BookOpen className="w-5 h-5 text-primary" /> Core Modules</h2>
              <span className="text-[11px] text-muted-foreground">Unlocks after Module 4</span>
            </div>
            <div className="grid gap-5 sm:gap-6 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
              {moduleProgress.map(m => (
                <div key={m.id} className={`group relative flex flex-col p-5 rounded-2xl border bg-card/60 backdrop-blur-sm transition hover:shadow-lg ${m.completed? 'border-secondary/40':'border-border/40'}`}>
                  {!unlocked && (
                    <div className="absolute inset-0 rounded-2xl bg-background/70 backdrop-blur-sm flex flex-col items-center justify-center gap-2 text-center text-xs text-muted-foreground">
                      <Lock className="w-5 h-5" />
                      <span>Locked</span>
                    </div>
                  )}
                  <div className="flex-1 space-y-3">
                    <h3 className="font-semibold text-sm leading-tight pr-6">{m.title}</h3>
                    <p className="text-[11px] text-muted-foreground line-clamp-4">{m.desc}</p>
                    <div className="flex items-center gap-2 text-[10px] font-medium">
                      <span className="px-2 py-1 rounded-md bg-primary/10 border border-primary/20">{m.est}</span>
                      {m.completed && <span className="px-2 py-1 rounded-md bg-secondary/10 border border-secondary/20 text-secondary flex items-center gap-1"><CheckCircle2 className="w-3 h-3" /> Done</span>}
                    </div>
                  </div>
                  <div className="mt-4 space-y-2">
                    <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                      <div className="h-full bg-gradient-to-r from-primary via-secondary to-accent" style={{ width: m.pct + '%' }} />
                    </div>
                    <div className="flex justify-between text-[10px] text-muted-foreground">
                      <span>{m.correct}/{m.answered} correct</span>
                      <span>{m.pct.toFixed(0)}%</span>
                    </div>
                  </div>
                  <div className="mt-4">
                    <Button size="sm" className="w-full gap-1" variant={m.completed? 'outline':'default'} disabled={!unlocked} onClick={()=>{
                      if(pointsToday >= dailyPointsCap){ setPendingStart(true); setShowCapConfirm(true); return; }
                      startDailyQuiz('intermediate'); navigate('/quiz');
                    }}>
                      <Play className="w-3.5 h-3.5" /> {m.completed? 'Review':'Start'} {pointsToday >= dailyPointsCap && '• no points'}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Concept Map & Video Section */}
          <div className="grid gap-8 md:gap-10 lg:grid-cols-2 items-start">
            {/* Concept Map */}
            <div className="relative p-6 rounded-2xl border border-border/40 bg-card/60 backdrop-blur-sm overflow-hidden">
              <div className="flex items-center gap-2 mb-4 text-sm font-semibold"><Brain className="w-4 h-4 text-primary" /> Intermediate Concept Map</div>
              <p className="text-[11px] text-muted-foreground mb-4 leading-relaxed">See how DeFi, smart contracts, and L2 scaling interplay to deliver performance and user experience.</p>
              {showConceptMap && (
                <div className="relative h-64 sm:h-72">
                  <svg className="absolute inset-0 w-full h-full" stroke="hsl(var(--primary))" strokeWidth={1.5} fill="none">
                    <defs>
                      <linearGradient id="gradLine2" x1="0" x2="1" y1="0" y2="1">
                        <stop offset="0%" stopColor="hsl(var(--primary))" />
                        <stop offset="100%" stopColor="hsl(var(--secondary))" />
                      </linearGradient>
                    </defs>
                    <line x1="50%" y1="25%" x2="30%" y2="55%" stroke="url(#gradLine2)" />
                    <line x1="50%" y1="25%" x2="70%" y2="55%" stroke="url(#gradLine2)" />
                    <line x1="70%" y1="55%" x2="50%" y2="85%" stroke="url(#gradLine2)" />
                    <line x1="30%" y1="55%" x2="50%" y2="85%" stroke="url(#gradLine2)" />
                  </svg>
                  <div className="absolute left-1/2 top-[20%] -translate-x-1/2 -translate-y-1/2">
                    <div className="px-4 py-2 rounded-xl bg-primary/15 border border-primary/40 text-[11px] font-medium shadow-sm">DeFi</div>
                  </div>
                  <div className="absolute left-[30%] top-[55%] -translate-x-1/2 -translate-y-1/2">
                    <div className="px-3 py-1.5 rounded-xl bg-card border border-border/40 text-[11px] shadow">Security</div>
                  </div>
                  <div className="absolute left-[70%] top-[55%] -translate-x-1/2 -translate-y-1/2">
                    <div className="px-3 py-1.5 rounded-xl bg-card border border-border/40 text-[11px] shadow">L2 / Rollups</div>
                  </div>
                  <div className="absolute left-1/2 top-[85%] -translate-x-1/2 -translate-y-1/2">
                    <div className="px-3 py-1.5 rounded-xl bg-secondary/15 border border-secondary/40 text-[11px] shadow">UX & Costs</div>
                  </div>
                </div>
              )}
              <div className="mt-4 flex items-center justify-between">
                <Button size="sm" variant="outline" onClick={()=>setShowConceptMap(s=>!s)}>{showConceptMap? 'Hide map':'Show map'}</Button>
                {showConceptMap && <span className="text-[10px] text-muted-foreground hidden sm:inline">Animated relationships</span>}
              </div>
              {!showConceptMap && <div className="mt-3 text-[11px] text-muted-foreground">Map hidden</div>}
            </div>
            {/* Video & Summary */}
            <div className="space-y-6">
              <div className="p-6 rounded-2xl border border-border/40 bg-card/60 backdrop-blur-sm">
                <div className="flex items-center gap-2 mb-3 text-sm font-semibold"><Youtube className="w-4 h-4 text-red-500" /> Overview Video</div>
                <div className="aspect-video rounded-lg overflow-hidden border border-border/30 bg-black">
                  <iframe
                    className="w-full h-full"
                    src="https://www.youtube.com/embed/2yOFvV-NSeY?rel=0"
                    title="Scaling Explained"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                </div>
                <p className="mt-3 text-[11px] text-muted-foreground leading-relaxed">High-level primer on scaling and why L2 matters.</p>
              </div>
              <div className="p-6 rounded-2xl border border-border/40 bg-card/60 backdrop-blur-sm">
                <div className="flex items-center gap-2 mb-3 text-sm font-semibold"><FileText className="w-4 h-4 text-primary" /> Module Summary</div>
                <ul className="space-y-2 text-[11px] leading-relaxed text-muted-foreground">
                  <li>AMMs enable permissionless liquidity and price discovery.</li>
                  <li>Smart contract bugs can be costly—audits and patterns reduce risk.</li>
                  <li>Rollups scale execution while inheriting L1 security.</li>
                  <li>Bridges and DA layers introduce new tradeoffs.</li>
                  <li>Track costs/UX; optimize for safety first.</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>
      <Footer />

      {/* Daily Cap Confirmation */}
      <Dialog open={showCapConfirm} onOpenChange={setShowCapConfirm}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Daily cap reached</DialogTitle>
            <DialogDescription className="text-xs">You can still practice, but no points will be awarded.</DialogDescription>
          </DialogHeader>
          <div className="flex gap-3 justify-end pt-2">
            <Button variant="outline" size="sm" onClick={()=>{setShowCapConfirm(false); setPendingStart(false);}}>Cancel</Button>
            <Button size="sm" onClick={()=>{ if(pendingStart){ startDailyQuiz('intermediate'); navigate('/quiz'); } setShowCapConfirm(false); setPendingStart(false); }}>Continue</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default LearnIntermediatePage;
