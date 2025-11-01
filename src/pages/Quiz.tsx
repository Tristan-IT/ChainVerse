import { motion, AnimatePresence } from 'framer-motion';
import { useLearning } from '@/context/learning-context';
import { Button } from '@/components/ui/button';
import { ArrowRight, Flame, RotateCcw, CheckCircle2, XCircle, Layers3, AlertTriangle } from 'lucide-react';
import Navbar from '@/components/ui/navbar';
import Footer from '@/components/ui/footer';
import StreakFire from '../components/ui/streak-fire';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import React, { useEffect } from 'react';
import { useI18n } from '@/context/i18n-context';
import { useAuth } from '@/context/auth-context';

const QuizPage = () => {
  const { dailyQuestions, currentIndex, inProgress, startDailyQuiz, selectAnswer, answers, nextQuestion, progressPct, completed, correctCount, resetQuiz, streak, fireBurst, activeCategory, setActiveCategory, pointsToday, pointsTotal, lastAwardedPoints, dailyPointsCap } = useLearning();
  const { user, loading } = useAuth();
  const { t, lang } = useI18n();
  useEffect(()=>{
    if (loading) return; // wait until auth state is resolved
    if(!user){
      // redirect to login preserving intent
      try { sessionStorage.setItem('pendingAfterLogin', '/quiz'); } catch {}
      window.location.href = '/login';
    }
  },[user, loading]);
  const [showCapConfirm, setShowCapConfirm] = React.useState(false);
  const categories = [
    { key: 'beginner', label: t('quiz.cat.beginner') },
    { key: 'intermediate', label: t('quiz.cat.intermediate') },
    { key: 'advanced', label: t('quiz.cat.advanced') },
    { key: 'expert', label: t('quiz.cat.expert') },
    { key: 'bitcoin', label: t('quiz.cat.bitcoin') },
    { key: 'ethereum', label: t('quiz.cat.ethereum') },
    { key: 'defi', label: t('quiz.cat.defi') },
    { key: 'smart_contracts', label: t('quiz.cat.smart') },
    { key: 'all', label: t('quiz.cat.all') },
  ];

  const current = dailyQuestions[currentIndex];

  if(loading){
    return null;
  }
  if(!user){
    return null;
  }
  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-b from-background via-background/95 to-card/40">
      <Navbar />
      <div className="flex-1 pt-24 pb-16 px-4 sm:px-6">
        <div className="max-w-5xl mx-auto">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h1 className="text-3xl sm:text-4xl font-bold bg-gradient-to-r from-primary via-secondary to-accent bg-clip-text text-transparent">{t('quiz.title')}</h1>
              <p className="text-muted-foreground mt-2">{t('quiz.subtitle')} 🔥</p>
            </div>
            <div className="flex flex-col items-end gap-2">
              <div className="relative">
                <div className="text-sm font-medium flex items-center gap-2 bg-card/60 px-4 py-2 rounded-full border border-border/40 shadow-sm">
                  <Flame className="w-4 h-4 text-accent" />
                  <span>{t('quiz.streak')}: <span className="text-accent font-semibold">{streak} {streak===1? t('quiz.day'): t('quiz.days')}</span></span>
                </div>
                <StreakFire burstKey={fireBurst} />
              </div>
              <div className="text-xs bg-accent/10 border border-accent/30 rounded-full px-3 py-1 font-medium text-accent">{t('quiz.pointsToday')}: {pointsToday}/{dailyPointsCap}</div>
            </div>
          </div>

          {!inProgress && !completed && (
            <div className="text-center py-16">
              <motion.div initial={{opacity:0,y:20}} animate={{opacity:1,y:0}} className="space-y-6">
                {lastAwardedPoints > 0 && (
                  <div className="mx-auto max-w-xl bg-accent/10 border border-accent/30 rounded-xl p-4 text-accent text-sm font-medium">
                    {t('quiz.pointsAwarded', { earned: String(lastAwardedPoints), today: String(pointsToday), cap: String(dailyPointsCap) })}
                  </div>
                )}
                <p className="text-lg text-muted-foreground max-w-xl mx-auto">{t('quiz.selectCategoryHelp')}</p>
                <div className="grid gap-2 sm:gap-3 grid-cols-2 xs:grid-cols-3 sm:grid-cols-3 md:grid-cols-4 max-w-3xl mx-auto">
                  {categories.map(cat => (
                    <button
                      key={cat.key}
                      onClick={() => setActiveCategory(cat.key)}
                      className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-sm transition-all ${activeCategory===cat.key ? 'bg-primary/15 border-primary/50 text-primary font-medium' : 'border-border/40 hover:border-primary/50 hover:text-primary'}`}
                    >
                      <Layers3 className="w-3.5 h-3.5" /> {cat.label}
                    </button>
                  ))}
                </div>
                <Button size="lg" className="btn-primary" onClick={() => {
                  if (pointsToday >= dailyPointsCap) { setShowCapConfirm(true); return; }
                  startDailyQuiz(activeCategory||undefined);
                }}>
                  {pointsToday >= dailyPointsCap ? t('quiz.practiceAnyway') : t('quiz.startToday')}
                </Button>
                <div className="text-xs text-muted-foreground max-w-md mx-auto">{t('quiz.earnPer', { points: '10', cap: String(dailyPointsCap) })}</div>
              </motion.div>
            </div>
          )}

          {inProgress && current && (
            <div className="space-y-8">
              <div className="w-full bg-muted/40 rounded-full h-3 overflow-hidden">
                <motion.div initial={{width:0}} animate={{width:`${progressPct}%`}} className="h-full bg-gradient-to-r from-primary via-secondary to-accent" />
              </div>

              <AnimatePresence mode="wait">
                <motion.div key={current.id} initial={{opacity:0,y:30}} animate={{opacity:1,y:0}} exit={{opacity:0,y:-20}} transition={{duration:0.4}} className="bg-card/60 backdrop-blur-md rounded-2xl p-6 sm:p-8 border border-border/30 shadow-xl relative overflow-hidden">
                  <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-accent/5 pointer-events-none" />
                  <div className="relative z-10">
                    <div className="flex items-center justify-between mb-6">
                      <span className="text-xs font-semibold tracking-wide uppercase text-primary">{t('quiz.questionLabel', { index: String(currentIndex+1), total: String(dailyQuestions.length) })}</span>
                      <span className="text-xs px-3 py-1 rounded-full bg-primary/10 text-primary border border-primary/20">{t(`quiz.difficulty.${current.difficulty}`)}</span>
                    </div>
                    <h2 className="text-xl sm:text-2xl font-semibold mb-6 leading-snug">{current.question}</h2>
                    <div className="space-y-3">
                      {current.options.map(opt => {
                        const answered = answers[current.id];
                        const isSelected = answered?.selectedOptionId === opt.id;
                        const isCorrect = opt.correct;
                        return (
                          <button key={opt.id} disabled={!!answered} onClick={()=>selectAnswer(current.id,opt.id)} className={`w-full text-left p-4 rounded-xl border transition-all duration-300 group relative overflow-hidden ${answered ? isCorrect ? 'border-green-500/60 bg-green-500/10' : isSelected ? 'border-red-500/60 bg-red-500/10' : 'border-border/30 bg-card/40' : 'border-border/40 hover:border-primary/60 hover:bg-primary/10'} `}>
                            <span className="flex items-center justify-between relative z-10">
                              <span className="font-medium flex-1 pr-4">{opt.text}</span>
                              {answered && isCorrect && <CheckCircle2 className="w-5 h-5 text-green-500" />}
                              {answered && isSelected && !isCorrect && <XCircle className="w-5 h-5 text-red-500" />}
                              {!answered && <ArrowRight className="w-4 h-4 opacity-0 group-hover:opacity-100 text-primary transition-opacity" />}
                            </span>
                            {!answered && <span className="absolute inset-0 bg-gradient-to-r from-transparent via-primary/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />}
                            {answered && isCorrect && opt.explanation && <p className="mt-3 text-sm text-green-600 dark:text-green-400">{opt.explanation}</p>}
                            {answered && isSelected && !isCorrect && opt.explanation && <p className="mt-3 text-sm text-red-600 dark:text-red-400">{opt.explanation}</p>}
                          </button>
                        );
                      })}
                    </div>

                    <div className="mt-8 flex items-center justify-between">
                      <div className="text-sm text-muted-foreground">{t('quiz.correct')}: <span className="font-semibold text-primary">{correctCount}</span></div>
                      <div className="flex gap-3">
                        {answers[current.id] && currentIndex < dailyQuestions.length-1 && (
                          <Button onClick={nextQuestion} className="btn-secondary">{t('quiz.next')} <ArrowRight className="w-4 h-4 ml-1" /></Button>
                        )}
                        {answers[current.id] && currentIndex === dailyQuestions.length-1 && (
                          <Button onClick={nextQuestion} className="btn-primary">{t('quiz.finish')}</Button>
                        )}
                      </div>
                    </div>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>
          )}

          {/* Completion state now auto-resets; keep hidden section if needed for future analytics */}
        </div>
      </div>
      <Footer />
      {/* Daily Cap Confirmation */}
      <Dialog open={showCapConfirm} onOpenChange={setShowCapConfirm}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><AlertTriangle className="w-4 h-4 text-yellow-500" /> {t('quiz.dailyCapTitle')}</DialogTitle>
            <DialogDescription className="text-xs">{t('quiz.dailyCapDesc', { today: String(pointsToday), cap: String(dailyPointsCap) })}</DialogDescription>
          </DialogHeader>
          <div className="flex gap-3 justify-end pt-2">
            <Button variant="outline" size="sm" onClick={()=>setShowCapConfirm(false)}>{t('quiz.cancel')}</Button>
            <Button size="sm" onClick={()=>{startDailyQuiz(activeCategory||undefined); setShowCapConfirm(false);}}>{t('quiz.continuePractice')}</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default QuizPage;
