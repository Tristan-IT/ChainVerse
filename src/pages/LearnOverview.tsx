import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, ArrowRight, Lock, CheckCircle2, Trophy, Flame, TrendingUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useLearning } from '@/context/learning-context';
import { useI18n } from '@/context/i18n-context';
import Navbar from '@/components/ui/navbar';
import Footer from '@/components/ui/footer';

const modules = [
  { id: '1', titleKey: 'learn.ov.m1.title', descKey: 'learn.ov.m1.desc' },
  { id: '2', titleKey: 'learn.ov.m2.title', descKey: 'learn.ov.m2.desc' },
  { id: '3', titleKey: 'learn.ov.m3.title', descKey: 'learn.ov.m3.desc' },
  { id: '4', titleKey: 'learn.ov.m4.title', descKey: 'learn.ov.m4.desc' },
];

export default function LearnOverview() {
  const navigate = useNavigate();
  const { t } = useI18n();
  const { moduleProgress, moduleTestResults } = useLearning();

  const enriched = useMemo(()=> modules.map((m, idx) => {
    const prevPassed = idx===0 || moduleTestResults[String(idx)];
    const prog = moduleProgress[m.id];
    const lessonsPct = prog? Math.round((prog.lessonsCompleted / (prog.totalLessons || 1))*100) : 0;
    const quizPct = prog?.quizTotal ? Math.round(((prog.quizCorrect||0)/prog.quizTotal)*100) : 0;
    const finalPassed = moduleTestResults[m.id];
    const locked = !prevPassed;
    return { ...m, locked, lessonsPct, quizPct, finalPassed };
  }), [moduleProgress, moduleTestResults]);
  const overallPct = useMemo(() => enriched.length ? Math.round(enriched.reduce((sum, m:any) => sum + (m.lessonsPct || 0), 0) / enriched.length) : 0, [enriched]);
  return (
    <div className="min-h-screen bg-gradient-to-b from-background via-background to-card/30 flex flex-col">
      <Navbar />
      <div className="flex-1 pt-24 pb-24">
      <div className="max-w-3xl mx-auto px-4">
        {/* Hero */}
        <div className="relative overflow-hidden rounded-2xl border border-border/40 bg-gradient-to-br from-primary/15 via-secondary/10 to-accent/10 p-6 sm:p-8 md:p-10 mb-8">
          <div className="relative z-10 space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-background/60 backdrop-blur-sm border border-border/40 text-[11px] font-medium tracking-wide">{t('learn.overview.heading')}</div>
            <h1 className="text-2xl sm:text-3xl font-bold leading-tight bg-clip-text text-transparent bg-gradient-to-r from-primary via-secondary to-accent">{t('learn.ov.heroTitle')}</h1>
            <p className="text-xs sm:text-sm text-muted-foreground max-w-2xl">{t('learn.ov.heroDesc')}</p>
            <div className="flex flex-wrap gap-3 pt-1 text-xs">
              <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-primary/10 border border-primary/30"><Trophy className="w-3.5 h-3.5 text-primary" /> {t('learn.ov.pointsLabel')}: {overallPct}%</div>
              <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-orange-500/10 border border-orange-400/30 text-orange-400"><Flame className="w-3.5 h-3.5" /> {t('learn.ov.streakLabel')}</div>
            </div>
            <div className="pt-2">
              <Button size="sm" className="gap-2" onClick={()=>navigate('/module/1')}>
                {t('learn.ov.startModule1')} <ArrowRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
          <div className="absolute -right-10 -bottom-10 w-72 h-72 rounded-full bg-gradient-to-tr from-primary/30 to-secondary/30 blur-3xl opacity-30" />
        </div>
        <div className="relative">
          {/* Learn line vertical progression */}
          <div className="absolute left-6 top-0 bottom-0 w-1 bg-gradient-to-b from-primary via-secondary to-accent opacity-30 rounded-full" style={{zIndex:0}}></div>
          <div className="space-y-8 relative z-10">
            {enriched.map((mod, idx) => (
              <div key={mod.id} className="flex items-center gap-6 group">
                <div className="flex flex-col items-center">
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center border-2 transition-all duration-300 ${mod.locked? 'border-border text-muted-foreground':'border-primary text-primary group-hover:shadow-[0_0_0_3px_rgba(99,102,241,0.15)]'} bg-card/80 shadow-lg`}>
                    {mod.finalPassed ? <CheckCircle2 className="w-5 h-5 text-green-500" /> : mod.locked ? <Lock className="w-5 h-5" /> : <BookOpen className="w-5 h-5" />}
                  </div>
                  {idx < modules.length-1 && <div className="w-1 h-12 bg-gradient-to-b from-primary via-secondary to-accent opacity-30" />}
                </div>
                <div className="flex-1 p-4 rounded-xl border border-border/40 bg-card/60 backdrop-blur-sm transition hover:shadow-lg">
                  <div className="font-semibold text-lg text-primary mb-1">{t(mod.titleKey)}</div>
                  <div className="text-[13px] text-muted-foreground mb-3">{t(mod.descKey)}</div>
                  <div className="flex flex-wrap gap-2 mb-3 text-[10px]">
                    <span className="px-2 py-1 rounded-full bg-primary/10 border border-primary/20">{t('learn.label.lessons')} {mod.lessonsPct}%</span>
                    {mod.quizPct>0 && <span className="px-2 py-1 rounded-full bg-accent/10 border border-accent/20">{t('learn.label.quiz')} {mod.quizPct}%</span>}
                    {mod.finalPassed && <span className="px-2 py-1 rounded-full bg-green-500/15 border border-green-500/30 text-green-600">{t('learn.label.testPassed')}</span>}
                    {mod.locked && <span className="px-2 py-1 rounded-full bg-muted border border-border text-muted-foreground">{t('learn.label.locked')}</span>}
                  </div>
                  <Button size="sm" variant={mod.locked? 'outline':'default'} disabled={mod.locked} onClick={()=>navigate(`/module/${mod.id}`)} className="gap-2">{mod.locked? t('learn.label.locked'):t('learn.goToModule')} <ArrowRight className="w-4 h-4" /></Button>
                </div>
              </div>
            ))}
          </div>
        </div>
        {/* Bottom-centered Live Trading button */}
        <div className="mt-10 flex justify-center">
          <Button size="sm" className="gap-2" onClick={()=>navigate('/trading')}>
            <TrendingUp className="w-4 h-4" /> {t('learn.tradingSimulator')}
          </Button>
        </div>
      </div>
      </div>
      <Footer />
    </div>
  );
}
