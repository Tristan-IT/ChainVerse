import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Circle, Lock, BookOpen, GraduationCap, Video, Target, Brain, FileText, Info } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useLearning } from '@/context/learning-context';
import { cn } from '@/lib/utils';
import { TooltipProvider, Tooltip, TooltipTrigger, TooltipContent } from '@/components/ui/tooltip';
import { track } from '@/lib/analytics';
import { useI18n } from '@/context/i18n-context';

interface Step {
  id: string;
  title: string;
  description: string;
  why: string;
  estMinutes: number;
  actionLabel?: string;
  locked?: boolean;
  completed: boolean;
  onAction?: () => void;
  type: 'video'|'summary'|'practice'|'test';
}

const LS_KEYS = {
  VIDEO_WATCHED: 'cv_m1_video_watched',
  SUMMARY_REVIEWED: 'cv_m1_summary_reviewed'
};

export const LearningSteps: React.FC<{ onOpenTest: ()=>void; onStartPractice: ()=>void; module1Completed: boolean; }> = ({ onOpenTest, onStartPractice, module1Completed }) => {
  const { moduleTestResults, lastCompletedDate, streak, dailyPointsCap, pointsToday } = useLearning();
  const { t } = useI18n();
  const today = useMemo(()=> new Date().toISOString().slice(0,10), []);

  const [videoWatched, setVideoWatched] = useState(false);
  const [summaryReviewed, setSummaryReviewed] = useState(false);

  // load
  useEffect(()=>{
    try {
      setVideoWatched(localStorage.getItem(LS_KEYS.VIDEO_WATCHED)==='1');
      setSummaryReviewed(localStorage.getItem(LS_KEYS.SUMMARY_REVIEWED)==='1');
    } catch {}
  },[]);

  const markVideo = () => { setVideoWatched(true); try { localStorage.setItem(LS_KEYS.VIDEO_WATCHED,'1'); } catch {}; track('module1.video_marked'); };
  const markSummary = () => { setSummaryReviewed(true); try { localStorage.setItem(LS_KEYS.SUMMARY_REVIEWED,'1'); } catch {}; track('module1.summary_marked'); };

  const practiceDone = lastCompletedDate === today; // already finished a quiz today
  const testPassed = !!moduleTestResults['m1'];

  const steps: Step[] = [
    {
      id: 'video',
  title: t('learn.steps.step1.title'),
  description: t('learn.steps.step1.desc'),
  why: t('learn.steps.step1.why'),
      estMinutes: 3,
  actionLabel: videoWatched? t('learn.steps.step1.done') : t('learn.steps.step1.mark'),
      completed: videoWatched,
      onAction: videoWatched? undefined : markVideo,
      type: 'video'
    },
    {
      id: 'summary',
  title: t('learn.steps.step2.title'),
  description: t('learn.steps.step2.desc'),
  why: t('learn.steps.step2.why'),
      estMinutes: 4,
  actionLabel: summaryReviewed? t('learn.steps.step2.done') : t('learn.steps.step2.mark'),
      completed: summaryReviewed,
      locked: !videoWatched,
      onAction: summaryReviewed? undefined : markSummary,
      type: 'summary'
    },
    {
      id: 'practice',
  title: t('learn.steps.step3.title'),
  description: t('learn.steps.step3.desc'),
  why: t('learn.steps.step3.why'),
      estMinutes: 2,
  actionLabel: practiceDone? t('learn.steps.step3.done') : t('learn.steps.step3.start'),
      completed: practiceDone,
      locked: !videoWatched || !summaryReviewed,
      onAction: practiceDone? undefined : () => { track('module1.practice_start'); onStartPractice(); },
      type: 'practice'
    },
    {
      id: 'test',
  title: t('learn.steps.step4.title'),
  description: t('learn.steps.step4.desc'),
  why: t('learn.steps.step4.why'),
      estMinutes: 3,
  actionLabel: testPassed? t('learn.steps.step4.passed') : t('learn.steps.step4.take'),
      completed: testPassed,
      locked: !module1Completed || !practiceDone,
      onAction: testPassed? undefined : () => { track('module1.final_test_open'); onOpenTest(); },
      type: 'test'
    }
  ];

  const nextStep = steps.find(s=>!s.completed && !s.locked);
  const overallPct = Math.round((steps.filter(s=>s.completed).length/steps.length)*100);
  const showReminder = !!nextStep && (videoWatched || summaryReviewed || practiceDone) && !nextStep.locked;

  return (
    <TooltipProvider delayDuration={100}>
    <div className="space-y-4">
      <div className="p-4 rounded-xl border border-border/40 bg-card/60 backdrop-blur-sm">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="space-y-1">
            <h3 className="text-sm font-semibold flex items-center gap-2"><Target className="w-4 h-4 text-primary" /> {t('learn.steps.flowTitle')}</h3>
            <p className="text-[11px] text-muted-foreground">{nextStep? <>{t('learn.steps.next')}: <span className="text-primary font-medium">{nextStep.title}</span></> : t('learn.steps.allDone')}</p>
          </div>
          <div className="w-full sm:w-56">
            <div className="h-2 rounded-full bg-muted overflow-hidden">
              <div className="h-full bg-gradient-to-r from-primary via-secondary to-accent transition-all" style={{width: overallPct+'%'}} />
            </div>
            <div className="mt-1 text-[10px] text-muted-foreground text-right">{overallPct}%</div>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-2 text-[10px]">
          <span className="px-2 py-1 rounded-full bg-primary/10 border border-primary/20 font-medium">{t('learn.steps.streak')}: {streak}d</span>
          <span className="px-2 py-1 rounded-full bg-accent/10 border border-accent/20 font-medium">{t('learn.steps.dailyGoal')}: {pointsToday}/{dailyPointsCap}</span>
          <Tooltip>
            <TooltipTrigger asChild>
              <span className="px-2 py-1 rounded-full bg-secondary/10 border border-secondary/20 font-medium cursor-help">{t('learn.steps.streakFreezeSoon')}</span>
            </TooltipTrigger>
            <TooltipContent side="top" className="max-w-xs text-[11px] leading-relaxed">{t('learn.steps.streakFreezeTooltip')}</TooltipContent>
          </Tooltip>
        </div>
      </div>
      {showReminder && (
        <div className="p-3 rounded-lg border border-yellow-400/30 bg-yellow-500/10 text-[11px] flex items-center justify-between gap-3">
          <span className="text-yellow-600 dark:text-yellow-400">{t('learn.steps.resume')}: <strong>{t('learn.steps.resumeReady', { title: nextStep?.title || '' })}</strong></span>
          <Button size="sm" className="h-7 px-3 text-[11px]" onClick={()=>nextStep?.onAction && nextStep.onAction()}>{t('learn.steps.continue')}</Button>
        </div>
      )}
      <div className="relative space-y-3">
        {/* Mobile vertical guide line */}
        <div className="sm:hidden absolute left-2 top-0 bottom-0 w-px bg-gradient-to-b from-primary via-secondary to-accent opacity-30" />
        {steps.map((s, idx)=>{
          const Icon = s.type==='video'? Video : s.type==='summary'? Brain : s.type==='practice'? BookOpen : GraduationCap;
          const statusIcon = s.completed? <CheckCircle2 className="w-4 h-4 text-green-500" /> : s.locked? <Lock className="w-4 h-4 text-muted-foreground" /> : <Circle className="w-4 h-4 text-primary" />;
          return (
            <div key={s.id} className={cn('relative p-4 sm:p-5 rounded-lg border bg-card/60 backdrop-blur-sm flex items-start gap-4 group transition overflow-visible', s.completed? 'border-green-500/40' : s.locked? 'opacity-60 cursor-not-allowed' : 'hover:border-primary/50')}>
              {/* Mobile dot + connector */}
              <div className="hidden sm:block mt-0.5">{statusIcon}</div>
              <div className="sm:hidden absolute -left-[7px] top-5 w-3 h-3 rounded-full flex items-center justify-center" aria-hidden>
                <div className={cn('w-2 h-2 rounded-full', s.completed? 'bg-green-500 shadow-[0_0_6px_rgba(34,197,94,0.7)]' : s.locked? 'bg-muted-foreground/40' : 'bg-primary shadow-[0_0_6px_hsl(var(--primary))]')} />
              </div>
              <div className="flex-1 space-y-1">
                <div className="flex items-center gap-2 text-[12px] font-semibold"><Icon className="w-4 h-4" /> {idx+1}. {s.title}
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button type="button" className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-muted hover:bg-muted/80 text-[9px] text-muted-foreground" aria-label={t('learn.steps.whyThisMatters')}><Info className="w-3 h-3" /></button>
                    </TooltipTrigger>
                    <TooltipContent side="top" className="max-w-xs text-[11px] leading-relaxed">
                      <p className="font-medium mb-1">{t('learn.steps.whyThisMatters')}</p>
                      <p className="text-muted-foreground">{s.why}</p>
                    </TooltipContent>
                  </Tooltip>
                  <span className="text-[10px] font-normal text-muted-foreground ml-1">• {t('learn.steps.timeApprox', { m: String(s.estMinutes) })}</span>
                </div>
                <p className="text-[11px] text-muted-foreground leading-relaxed">{s.description}</p>
                {s.type==='video' && (
                  <div className="mt-2 aspect-video rounded-md overflow-hidden border border-border/30 bg-black">
                    <iframe className="w-full h-full" src="https://www.youtube.com/embed/SSo_EIwHSd4?rel=0" title="Blockchain Intro" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen />
                  </div>
                )}
                {s.type==='summary' && (
                  <div className="mt-2 grid md:grid-cols-2 gap-4 text-[11px]">
                    <div className="space-y-2">
                      <div className="flex items-center gap-1 font-medium"><Brain className="w-3.5 h-3.5 text-primary" /> {t('learn.steps.conceptMap')}</div>
                      <div className="relative h-44">
                        <svg className="absolute inset-0 w-full h-full" stroke="hsl(var(--primary))" strokeWidth={1.5} fill="none">
                          <defs><linearGradient id="gradStep" x1="0" x2="1" y1="0" y2="1"><stop offset="0%" stopColor="hsl(var(--primary))" /><stop offset="100%" stopColor="hsl(var(--secondary))" /></linearGradient></defs>
                          <line x1="50%" y1="15%" x2="25%" y2="55%" stroke="url(#gradStep)" strokeDasharray="4 4" />
                          <line x1="50%" y1="15%" x2="75%" y2="55%" stroke="url(#gradStep)" />
                          <line x1="75%" y1="55%" x2="50%" y2="90%" stroke="url(#gradStep)" strokeDasharray="3 5" />
                          <line x1="25%" y1="55%" x2="50%" y2="90%" stroke="url(#gradStep)" />
                        </svg>
                        <div className="absolute left-1/2 top-[15%] -translate-x-1/2 -translate-y-1/2 px-3 py-1.5 rounded-md bg-primary/15 border border-primary/40 text-[10px]">Blockchain</div>
                        <div className="absolute left-[25%] top-[55%] -translate-x-1/2 -translate-y-1/2 px-2.5 py-1.5 rounded-md bg-card border border-border/40 text-[10px]">Bitcoin</div>
                        <div className="absolute left-[75%] top-[55%] -translate-x-1/2 -translate-y-1/2 px-2.5 py-1.5 rounded-md bg-card border border-border/40 text-[10px]">Ethereum</div>
                        <div className="absolute left-1/2 top-[90%] -translate-x-1/2 -translate-y-1/2 px-2.5 py-1.5 rounded-md bg-secondary/15 border border-secondary/40 text-[10px]">DeFi</div>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <div className="flex items-center gap-1 font-medium"><FileText className="w-3.5 h-3.5 text-primary" /> {t('learn.steps.summaryPoints')}</div>
                      <ul className="list-disc pl-4 space-y-1 leading-relaxed">
      <li>{t('learn.steps.sum.p1')}</li>
      <li>{t('learn.steps.sum.p2')}</li>
      <li>{t('learn.steps.sum.p3')}</li>
      <li>{t('learn.steps.sum.p4')}</li>
      <li>{t('learn.steps.sum.p5')}</li>
                      </ul>
                    </div>
                  </div>
                )}
              </div>
              <div className="flex flex-col items-end gap-2 min-w-[110px]">
                <Button size="sm" variant={s.completed? 'outline':'default'} disabled={s.locked || !s.onAction} onClick={s.onAction} className="text-[11px] h-7 px-3">
                  {s.actionLabel}
                </Button>
    {s.locked && !s.completed && <span className="text-[9px] text-muted-foreground">{t('learn.steps.completePrev')}</span>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
    </TooltipProvider>
  );
};

export default LearningSteps;
