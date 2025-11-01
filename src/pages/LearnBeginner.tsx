import React, { useMemo, useState } from 'react';
import Navbar from '@/components/ui/navbar';
import Footer from '@/components/ui/footer';
import { useLearning } from '@/context/learning-context';
import { BookOpen, Play, CheckCircle2, Lock, Trophy, Flame, ArrowRight, Brain, FileText, Youtube, ShieldCheck, XCircle, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useNavigate } from 'react-router-dom';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import LearningSteps from '@/components/ui/learning-steps';
import { useI18n } from '@/context/i18n-context';

// Base (static) curriculum outline; locking logic applied dynamically
const baseBeginnerModules = [
  { id: 'm1', titleKey: 'learn.m1.title', descKey: 'learn.m1.desc', topics: ['bitcoin','ethereum','defi'], estKey: 'learn.m1.est' },
  { id: 'm2', titleKey: 'learn.m2.title', descKey: 'learn.m2.desc', topics: ['smart_contracts'], estKey: 'learn.m2.est', locked: true },
  { id: 'm3', titleKey: 'learn.m3.title', descKey: 'learn.m3.desc', topics: ['tokens'], estKey: 'learn.m3.est', locked: true },
];

interface ModuleTestQuestion {
  id: string;
  q: string;
  options: { id: string; text: string; correct?: boolean; explanation?: string }[];
}

const module1TestQuestions: ModuleTestQuestion[] = [
  {
    id: 't1',
    q: 'What is the primary purpose of a blockchain?',
    options: [
      { id: 'a', text: 'A distributed append-only ledger resistant to tampering', correct: true, explanation: 'Blocks are chained cryptographically, making rewriting history extremely hard.' },
      { id: 'b', text: 'To slow transactions down' },
      { id: 'c', text: 'To remove the need for the Internet' },
      { id: 'd', text: 'To limit innovation' },
    ],
  },
  {
    id: 't2',
    q: 'The maximum supply of Bitcoin is…',
    options: [
      { id: 'a', text: '21 million', correct: true },
      { id: 'b', text: 'Unlimited' },
      { id: 'c', text: '50 million' },
      { id: 'd', text: '210 million' },
    ],
  },
  {
    id: 't3',
    q: 'After The Merge Ethereum now uses which consensus?',
    options: [
      { id: 'a', text: 'Proof of Work' },
      { id: 'b', text: 'Proof of Stake', correct: true },
      { id: 'c', text: 'Proof of Authority' },
      { id: 'd', text: 'Delegated Proof of Work' },
    ],
  },
  {
    id: 't4',
    q: 'DeFi stands for…',
    options: [
      { id: 'a', text: 'Defined Finance' },
      { id: 'b', text: 'Decentralized Finance', correct: true },
      { id: 'c', text: 'Deferred Finance' },
      { id: 'd', text: 'Digital Fiat' },
    ],
  },
];

const LearnBeginnerPage: React.FC = () => {
  const navigate = useNavigate();
  const { streak, pointsTotal, pointsToday, dailyPointsCap, startDailyQuiz, perTopic, moduleTestResults, passModuleTest } = useLearning();
  const { t } = useI18n();
  const { toast } = useToast();

  const [showConceptMap, setShowConceptMap] = useState(true);
  const [openModule1Test, setOpenModule1Test] = useState(false);
  const [showCapConfirm, setShowCapConfirm] = useState(false);
  const [pendingStartCategory, setPendingStartCategory] = useState<string | null>(null);
  const [testAnswers, setTestAnswers] = useState<Record<string,string>>({});
  const [testSubmitted, setTestSubmitted] = useState(false);

  const module1TestCorrectCount = useMemo(()=>{
    return module1TestQuestions.reduce((sum,q)=>{
      const chosen = testAnswers[q.id];
      if(!chosen) return sum;
      const opt = q.options.find(o=>o.id===chosen);
      return sum + (opt?.correct?1:0);
    },0);
  },[testAnswers]);

  const module1TestPassed = module1TestCorrectCount >= 3; // 3/4 threshold

  const handleSubmitTest = () => {
    setTestSubmitted(true);
    if(module1TestPassed){
      passModuleTest('m1');
  toast({ title: t('learn.m1.passedToastTitle'), description: t('learn.m1.passedToastDesc') });
      setTimeout(()=> setOpenModule1Test(false), 900);
    }
  };

  // derive module progress & dynamic locking
  const beginnerModules = useMemo(()=>{
    return baseBeginnerModules.map(m => {
      if(m.id !== 'm1'){
        // lock if module 1 test not passed
        return { ...m, locked: !moduleTestResults['m1'] };
      }
      return m;
    });
  },[moduleTestResults]);

  const moduleProgress = useMemo(() => {
    return beginnerModules.map(m => {
      const answered = m.topics.reduce((sum, t) => sum + (perTopic[t]?.answered || 0), 0);
      const correct = m.topics.reduce((sum, t) => sum + (perTopic[t]?.correct || 0), 0);
      const pct = answered ? Math.min(100, (correct/answered)*100) : 0;
      const completed = answered >= 5 || pct >= 80; // simple milestone
      return { ...m, answered, correct, pct, completed };
    });
  }, [perTopic]);

  const module1Completed = moduleProgress.find(m=>m.id==='m1')?.completed;

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-b from-background via-background to-card/30">
      <Navbar />
      <div className="flex-1 pt-24 pb-24 px-4">
        <div className="max-w-6xl mx-auto space-y-12">
          {/* Intro Hero */}
          <div className="relative overflow-hidden rounded-2xl sm:rounded-3xl border border-border/40 bg-gradient-to-br from-primary/15 via-secondary/10 to-accent/10 p-6 sm:p-8 md:p-12">
            <div className="max-w-2xl space-y-6 relative z-10">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-background/60 backdrop-blur-sm border border-border/40 text-[11px] font-medium tracking-wide">{t('learn.beginner.pathBadge')}</div>
              <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold leading-tight bg-clip-text text-transparent bg-gradient-to-r from-primary via-secondary to-accent">{t('learn.beginner.heroTitle')}</h1>
              <p className="text-xs sm:text-sm text-muted-foreground max-w-xl">{t('learn.beginner.heroDesc')}</p>
              <div className="flex flex-wrap gap-4 pt-2 text-xs">
                <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-primary/10 border border-primary/30"><Trophy className="w-3.5 h-3.5 text-primary" /> {pointsTotal} {t('learn.pointsAbbrev')}</div>
                <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-orange-500/10 border border-orange-400/30 text-orange-400"><Flame className="w-3.5 h-3.5" /> {t('learn.streakLabel', { count: String(streak) })}</div>
                <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-accent/10 border border-accent/30 text-accent">{t('learn.todayPoints', { earned: String(pointsToday), cap: String(dailyPointsCap) })}</div>
              </div>
              <div className="pt-4">
                <Button size="sm" className="gap-2" onClick={()=>{
                  if(pointsToday >= dailyPointsCap){ setPendingStartCategory('beginner'); setShowCapConfirm(true); return; }
                  startDailyQuiz('beginner'); navigate('/quiz');
                }}>
                  {t('learn.startToday')} {pointsToday >= dailyPointsCap && t('learn.noPoints')} <ArrowRight className="w-4 h-4" />
                </Button>
              </div>
            </div>
            <div className="absolute -right-10 -bottom-10 w-72 h-72 rounded-full bg-gradient-to-tr from-primary/30 to-secondary/30 blur-3xl opacity-30" />
          </div>

          {/* Modules */}
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold tracking-tight flex items-center gap-2"><BookOpen className="w-5 h-5 text-primary" /> {t('learn.foundationModules')}</h2>
              <span className="text-[11px] text-muted-foreground">{moduleTestResults['m1'] ? t('learn.nextModulesUnlocked') : t('learn.completeModule1ToContinue')}</span>
            </div>
            {/* Module level indicator */}
            <div className="mb-2">
              <ModuleLevelIndicator modules={beginnerModules} moduleTestResults={moduleTestResults} />
            </div>
            <div className="grid gap-5 sm:gap-6 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
              {moduleProgress.map(m => (
                <div key={m.id} className={`group relative flex flex-col p-5 rounded-2xl border bg-card/60 backdrop-blur-sm transition hover:shadow-lg ${m.completed? 'border-secondary/40':'border-border/40'}`}>
                  {m.locked && !m.completed && (
                    <div className="absolute inset-0 rounded-2xl bg-background/70 backdrop-blur-sm flex flex-col items-center justify-center gap-2 text-center text-xs text-muted-foreground">
                      <Lock className="w-5 h-5" />
                      <span>{t('learn.unlockAfterM1')}</span>
                    </div>
                  )}
                  <div className="flex-1 space-y-3">
                    <h3 className="font-semibold text-sm leading-tight pr-6">{t(m.titleKey)}</h3>
                    <p className="text-[11px] text-muted-foreground line-clamp-4">{t(m.descKey)}</p>
                    <div className="flex items-center gap-2 text-[10px] font-medium">
                      <span className="px-2 py-1 rounded-md bg-primary/10 border border-primary/20">{t(m.estKey)}</span>
                      {m.completed && <span className="px-2 py-1 rounded-md bg-secondary/10 border border-secondary/20 text-secondary flex items-center gap-1"><CheckCircle2 className="w-3 h-3" /> {t('learn.done')}</span>}
                    </div>
                  </div>
                  <div className="mt-4 space-y-2">
                    <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                      <div className="h-full bg-gradient-to-r from-primary via-secondary to-accent" style={{ width: m.pct + '%' }} />
                    </div>
                    <div className="flex justify-between text-[10px] text-muted-foreground">
                      <span>{t('learn.correctLabel', { correct: String(m.correct), answered: String(m.answered) })}</span>
                      <span>{m.pct.toFixed(0)}%</span>
                    </div>
                  </div>
                  <div className="mt-4">
                    {!m.locked && (
                      <Button size="sm" className="w-full gap-1" variant={m.completed? 'outline':'default'} onClick={()=>{
                        if(pointsToday >= dailyPointsCap){ setPendingStartCategory('beginner'); setShowCapConfirm(true); return; }
                        startDailyQuiz('beginner'); navigate('/quiz');
                      }}>
                        <Play className="w-3.5 h-3.5" /> {m.completed? t('learn.review'):t('learn.start')} {pointsToday >= dailyPointsCap && t('learn.noPoints')}
                      </Button>
                    )}
                  </div>
      {m.id==='m1' && module1Completed && !moduleTestResults['m1'] && (
                    <div className="mt-3">
                      <Button size="sm" variant="secondary" className="w-full gap-1" onClick={()=>setOpenModule1Test(true)}>
        <ShieldCheck className="w-3.5 h-3.5" /> {t('learn.m1.finalTest')}
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Guided Step-by-Step Flow (like Ruangguru structure) */}
          <div className="space-y-4">
            <h2 className="text-lg font-semibold flex items-center gap-2"><Brain className="w-5 h-5 text-primary" /> {t('learn.guidedSteps')}</h2>
            <LearningSteps
              module1Completed={!!module1Completed}
              onOpenTest={()=> setOpenModule1Test(true)}
              onStartPractice={()=>{
                if(pointsToday >= dailyPointsCap){ setPendingStartCategory('beginner'); setShowCapConfirm(true); return; }
                startDailyQuiz('beginner'); navigate('/quiz');
              }}
            />
          </div>

          {/* Concept Map & Video Section */}
  <div className="grid gap-8 md:gap-10 lg:grid-cols-2 items-start">
            {/* Concept Map */}
            <div className="relative p-6 rounded-2xl border border-border/40 bg-card/60 backdrop-blur-sm overflow-hidden">
  <div className="flex items-center gap-2 mb-4 text-sm font-semibold"><Brain className="w-4 h-4 text-primary" /> {t('learn.m1.conceptMap')}</div>
  <p className="text-[11px] text-muted-foreground mb-4 leading-relaxed">{t('learn.m1.conceptMapDesc')}</p>
              {showConceptMap && (
                <div className="relative h-64 sm:h-72">
                  <svg className="absolute inset-0 w-full h-full" stroke="hsl(var(--primary))" strokeWidth={1.5} fill="none">
                    <defs>
                      <linearGradient id="gradLine" x1="0" x2="1" y1="0" y2="1">
                        <stop offset="0%" stopColor="hsl(var(--primary))" />
                        <stop offset="100%" stopColor="hsl(var(--secondary))" />
                      </linearGradient>
                    </defs>
                    <line className="concept-line" x1="50%" y1="25%" x2="30%" y2="55%" stroke="url(#gradLine)" />
                    <line className="concept-line delay-1" x1="50%" y1="25%" x2="70%" y2="55%" stroke="url(#gradLine)" />
                    <line className="concept-line delay-2" x1="70%" y1="55%" x2="50%" y2="85%" stroke="url(#gradLine)" />
                    <line className="concept-line delay-3" x1="30%" y1="55%" x2="50%" y2="85%" stroke="url(#gradLine)" />
                  </svg>
                  <div className="absolute left-1/2 top-[20%] -translate-x-1/2 -translate-y-1/2">
                    <div className="px-4 py-2 rounded-xl bg-primary/15 border border-primary/40 text-[11px] font-medium shadow-sm">{t('learn.concept.blockchain')}</div>
                  </div>
                  <div className="absolute left-[30%] top-[55%] -translate-x-1/2 -translate-y-1/2">
                    <div className="px-3 py-1.5 rounded-xl bg-card border border-border/40 text-[11px] shadow">{t('learn.concept.bitcoin')}</div>
                  </div>
                  <div className="absolute left-[70%] top-[55%] -translate-x-1/2 -translate-y-1/2">
                    <div className="px-3 py-1.5 rounded-xl bg-card border border-border/40 text-[11px] shadow">{t('learn.concept.ethereum')}</div>
                  </div>
                  <div className="absolute left-1/2 top-[85%] -translate-x-1/2 -translate-y-1/2">
                    <div className="px-3 py-1.5 rounded-xl bg-secondary/15 border border-secondary/40 text-[11px] shadow">{t('learn.concept.defi')}</div>
                  </div>
                </div>
              )}
              <div className="mt-4 flex items-center justify-between">
                <Button size="sm" variant="outline" onClick={()=>setShowConceptMap(s=>!s)}>{showConceptMap? t('learn.hideMap'):t('learn.showMap')}</Button>
                {showConceptMap && <span className="text-[10px] text-muted-foreground hidden sm:inline">{t('learn.animatedRelationships')}</span>}
              </div>
              {!showConceptMap && <div className="mt-3 text-[11px] text-muted-foreground">{t('learn.mapHidden')}</div>}
            </div>
            {/* Video & Summary */}
            <div className="space-y-6">
              <div className="p-6 rounded-2xl border border-border/40 bg-card/60 backdrop-blur-sm">
                <div className="flex items-center gap-2 mb-3 text-sm font-semibold"><Youtube className="w-4 h-4 text-red-500" /> {t('learn.overviewVideo')}</div>
                <div className="aspect-video rounded-lg overflow-hidden border border-border/30 bg-black">
                  <iframe
                    className="w-full h-full"
                    src="https://www.youtube.com/embed/SSo_EIwHSd4?rel=0"
                    title="Blockchain Explained"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                </div>
                <p className="mt-3 text-[11px] text-muted-foreground leading-relaxed">{t('learn.m1.videoNote')}</p>
              </div>
              <div className="p-6 rounded-2xl border border-border/40 bg-card/60 backdrop-blur-sm">
                <div className="flex items-center gap-2 mb-3 text-sm font-semibold"><FileText className="w-4 h-4 text-primary" /> {t('learn.m1.summary')}</div>
                <ul className="space-y-2 text-[11px] leading-relaxed text-muted-foreground">
                  <li>{t('learn.m1.point.blockchain')}</li>
                  <li>{t('learn.m1.point.bitcoin')}</li>
                  <li>{t('learn.m1.point.ethereum')}</li>
                  <li>{t('learn.m1.point.defi')}</li>
                  <li>{t('learn.m1.point.mindset')}</li>
                </ul>
              </div>
            </div>
          </div>

          {/* Motivation / Tips */}
          <div className="grid gap-5 sm:gap-6 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
            <div className="p-6 rounded-2xl border border-border/40 bg-card/60 backdrop-blur-sm">
              <h3 className="text-sm font-semibold mb-3">{t('learn.tip.whyShort')}</h3>
              <p className="text-xs text-muted-foreground">{t('learn.tip.whyShortDesc')}</p>
            </div>
            <div className="p-6 rounded-2xl border border-border/40 bg-card/60 backdrop-blur-sm">
              <h3 className="text-sm font-semibold mb-3">{t('learn.tip.unlocking')}</h3>
              <p className="text-xs text-muted-foreground">{t('learn.tip.unlockingDesc')}</p>
            </div>
            <div className="p-6 rounded-2xl border border-border/40 bg-card/60 backdrop-blur-sm">
              <h3 className="text-sm font-semibold mb-3">{t('learn.tip.accuracy')}</h3>
              <p className="text-xs text-muted-foreground">{t('learn.tip.accuracyDesc')}</p>
            </div>
          </div>
        </div>
      </div>
      <Footer />

  {/* Module 1 Final Test Modal */}
      <Dialog open={openModule1Test} onOpenChange={setOpenModule1Test}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
  <DialogTitle className="flex items-center gap-2 text-lg"><ShieldCheck className="w-5 h-5 text-primary" /> {t('learn.m1.finalTest')}</DialogTitle>
  <DialogDescription className="text-xs">{t('learn.m1.test.instructions')}</DialogDescription>
          </DialogHeader>
          <div className="space-y-5 max-h-[60vh] overflow-y-auto pr-1">
            {module1TestQuestions.map(q=>{
              const chosen = testAnswers[q.id];
              return (
                <div key={q.id} className="p-4 rounded-xl border border-border/40 bg-card/50 space-y-3">
                  <div className="text-[12px] font-medium">{t(`learn.m1.q${q.id.slice(1)}`)}</div>
                  <div className="grid gap-2">
                    {q.options.map(o=>{
                      const selected = chosen===o.id;
                      const showResult = testSubmitted;
                      const correct = o.correct;
                      return (
                        <button
                          key={o.id}
                          disabled={showResult}
                          onClick={()=> setTestAnswers(prev=>({...prev,[q.id]:o.id}))}
                          className={`text-left text-[11px] px-3 py-2 rounded-lg border transition ${selected? 'border-primary bg-primary/10':'border-border/40 hover:border-primary/60'} ${showResult && correct? 'border-green-500 bg-green-500/10':''} ${showResult && selected && !correct? 'border-red-500 bg-red-500/10':''}`}
                        >
                          <span className="flex items-center gap-2">{t(`learn.m1.q${q.id.slice(1)}.${o.id}${o.explanation? ('.a'===`.${o.id}`?'.': ''):''}`) || o.text} {showResult && correct && <CheckCircle2 className="w-3.5 h-3.5 text-green-500" />} {showResult && selected && !correct && <XCircle className="w-3.5 h-3.5 text-red-500" />}</span>
                          {showResult && selected && o.explanation && <div className="mt-1 text-[10px] text-muted-foreground">{t('learn.m1.q1.a.exp')}</div>}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
          <div className="flex items-center justify-between pt-2">
            <div className="text-[11px] text-muted-foreground">{t('learn.score')}: {module1TestCorrectCount}/{module1TestQuestions.length} {testSubmitted && (module1TestPassed? <span className="text-green-600 font-medium ml-1">{t('learn.passed')}</span>: <span className="text-red-500 font-medium ml-1">{t('learn.notPassed')}</span>)} </div>
            {!testSubmitted && <Button size="sm" disabled={Object.keys(testAnswers).length!==module1TestQuestions.length} onClick={handleSubmitTest}>{t('learn.submit')}</Button>}
            {testSubmitted && !module1TestPassed && <Button size="sm" variant="outline" onClick={()=>{setTestAnswers({}); setTestSubmitted(false);}}>{t('learn.retry')}</Button>}
            {testSubmitted && module1TestPassed && <Button size="sm" onClick={()=> setOpenModule1Test(false)}>{t('learn.close')}</Button>}
          </div>
        </DialogContent>
      </Dialog>
      {/* Daily Cap Confirmation */}
      <Dialog open={showCapConfirm} onOpenChange={setShowCapConfirm}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('learn.dailyCapReached')}</DialogTitle>
            <DialogDescription className="text-xs">{t('learn.dailyCapDesc', { cap: String(dailyPointsCap) })}</DialogDescription>
          </DialogHeader>
          <div className="flex gap-3 justify-end pt-2">
            <Button variant="outline" size="sm" onClick={()=>{setShowCapConfirm(false); setPendingStartCategory(null);}}>{t('learn.cancel')}</Button>
            <Button size="sm" onClick={()=>{ if(pendingStartCategory){ startDailyQuiz(pendingStartCategory); navigate('/quiz'); } setShowCapConfirm(false); setPendingStartCategory(null); }}>{t('learn.continue')}</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

// Small component for module level indicator / stepper
const ModuleLevelIndicator: React.FC<{ modules: any[]; moduleTestResults: Record<string, boolean>; }> = ({ modules, moduleTestResults }) => {
  const { t } = useI18n();
  const total = modules.length;
  const unlockedCount = modules.filter(m => !m.locked).length;
  const currentIndex = Math.max(0, unlockedCount - 1); // last unlocked (or 0)
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between text-[11px] text-muted-foreground font-medium">
  <span>{t('learn.currentModule')}: <span className="text-primary font-semibold">{currentIndex+1}</span> / {total}</span>
  <span className="flex items-center gap-1">{t('learn.levelProgress')} <ChevronRight className="w-3 h-3" /> {((unlockedCount/total)*100).toFixed(0)}%</span>
      </div>
      <div className="flex gap-2">
        {modules.map((m, i) => {
          const done = moduleTestResults[m.id] || i < unlockedCount-1;
          const active = i === currentIndex;
          return (
            <div key={m.id} className={`flex-1 h-2 rounded-full transition-all ${done? 'bg-gradient-to-r from-primary via-secondary to-accent': active? 'bg-primary/40':'bg-muted'} relative overflow-hidden`}> 
              {active && !done && <div className="absolute inset-0 animate-pulse bg-primary/30" />}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default LearnBeginnerPage;
