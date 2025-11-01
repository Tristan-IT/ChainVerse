import React, { useEffect, useMemo, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { BookOpen, ListChecks, GraduationCap, ArrowLeft, ArrowRight, Play, CheckCircle2, XCircle, AlertTriangle, TrendingUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useLearning } from '@/context/learning-context';
import { Progress } from '@/components/ui/progress';
import { useI18n } from '@/context/i18n-context';
import Navbar from '@/components/ui/navbar';
import Footer from '@/components/ui/footer';
import LEARN_MODULES, { QA } from '@/content/modules';

// Centralized module content
const modules = LEARN_MODULES;

export default function ModuleDetail() {
  const { moduleId } = useParams();
  const navigate = useNavigate();
  const { markLessonComplete, recordModuleQuiz, passModuleTest, moduleProgress, moduleTestResults } = useLearning();
  const { t } = useI18n();

  const module = modules.find(m => m.id === moduleId) || modules[0];
  const index = modules.findIndex(m => m.id === module.id);
  const prevPassed = index === 0 || moduleTestResults[String(index)];
  const locked = !prevPassed;

  const [lessonExpanded, setLessonExpanded] = useState<number | null>(0);
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);
  const [testAnswers, setTestAnswers] = useState<Record<number, number>>({});
  const [testSubmitted, setTestSubmitted] = useState(false);
  const [retryNonce, setRetryNonce] = useState(0);
  const [activeTest, setActiveTest] = useState<QA[]>([]);

  const progressEntry = moduleProgress[module.id];
  const lessonsCompleted = progressEntry?.lessonsCompleted || 0;
  const totalLessons = module.lessons.length;

  // Reset local state when switching modules to avoid leaking quiz/test state
  useEffect(() => {
    setLessonExpanded(0);
    setQuizAnswers({});
    setQuizSubmitted(false);
    setTestAnswers({});
    setTestSubmitted(false);
    try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch {}
  }, [module.id]);

  useEffect(()=>{
    // ensure total lessons stored
    if(progressEntry && progressEntry.totalLessons !== totalLessons){
      markLessonComplete(module.id, lessonsCompleted-1, totalLessons); // update total
    }
  },[totalLessons]);

  const allLessonsDone = lessonsCompleted >= totalLessons;
  const quizScore = useMemo(()=> Object.entries(quizAnswers).reduce((s,[i,a])=> s + (module.quiz[Number(i)].answer===a?1:0),0), [quizAnswers, module.id]);
  const quizComplete = quizSubmitted && Object.keys(quizAnswers).length === module.quiz.length;

  useEffect(()=>{
    if(quizSubmitted){
      recordModuleQuiz(module.id, quizScore, module.quiz.length);
    }
  },[quizSubmitted, quizScore]);

  // Build a randomized test variant (shuffle questions and options) for each attempt
  const shuffle = <T,>(arr: T[]): T[] => {
    const a = arr.slice();
    for(let i=a.length-1;i>0;i--){ const j = Math.floor(Math.random()*(i+1)); [a[i],a[j]] = [a[j],a[i]]; }
    return a;
  };
  const buildTestVariant = (base: QA[]): QA[] => {
    const withShuffledOptions = base.map(q => {
      const pairs = q.optionsKeys.map((k, idx) => ({ k, idx }));
      const shuffled = shuffle(pairs);
      const newOptions = shuffled.map(p => p.k);
      const newAnswerIndex = shuffled.findIndex(p => p.idx === q.answer);
      return { ...q, optionsKeys: newOptions, answer: newAnswerIndex };
    });
    return shuffle(withShuffledOptions);
  };

  useEffect(()=>{
    // generate a new variant on module change or retry
    setActiveTest(buildTestVariant(module.test));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [module.id, retryNonce]);

  const testScore = useMemo(()=> Object.entries(testAnswers).reduce((s,[i,a])=> s + (activeTest[Number(i)]?.answer===a?1:0),0), [testAnswers, module.id, activeTest]);
  const testPassed = testSubmitted && Object.keys(testAnswers).length === activeTest.length && testScore >= Math.ceil((activeTest.length||1)*0.75);

  useEffect(()=>{
    if(testPassed && !moduleTestResults[module.id]){
      passModuleTest(module.id);
    }
  },[testPassed]);

  return (
    <div className="min-h-screen bg-gradient-to-b from-background via-background to-card/30 flex flex-col">
      <Navbar />
      <div className="flex-1 pt-24">
      <div className="max-w-2xl mx-auto pb-24 px-4 space-y-8">
        <div className="flex items-center gap-2 mb-4">
          <Button variant="outline" size="sm" onClick={()=>navigate('/learn')}> <ArrowLeft className="w-4 h-4" /> {t('learn.md.back')} </Button>
          <span className="text-lg font-bold">{t(module.titleKey)}</span>
        </div>
  {/* Status strip removed per request; progress label and gradient bar remain below */}
        {locked && (
          <div className="p-4 rounded-lg border border-yellow-500/40 bg-yellow-500/10 text-[12px] flex items-center gap-2"><AlertTriangle className="w-4 h-4 text-yellow-600" /> {t('learn.md.locked')}</div>
        )}
        <div className="space-y-2">
          <div className="flex justify-between text-[11px] font-medium"><span>{t('learn.md.lessonsProgress')}</span><span>{lessonsCompleted}/{totalLessons}</span></div>
          <div className="h-2 rounded-full bg-muted overflow-hidden"><div className="h-full bg-gradient-to-r from-primary via-secondary to-accent" style={{width: (lessonsCompleted/totalLessons*100)+'%'}}/></div>
        </div>
        {module.lessons.map((lesson, idx) => {
          const done = lessonsCompleted > idx;
          return (
            <div key={idx} className="p-4 rounded-xl border border-border/40 bg-card/60 backdrop-blur-sm space-y-3 relative transition hover:shadow-lg">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 font-semibold text-primary"><BookOpen className="w-4 h-4" /> {t('learn.md.lesson')} {idx+1}</div>
                <div className="flex items-center gap-2">
                  {done ? <span className="text-green-500 text-[11px] flex items-center gap-1"><CheckCircle2 className="w-3 h-3" /> {t('learn.md.done')}</span> : <Button size="sm" variant="outline" disabled={locked} onClick={()=>{markLessonComplete(module.id, idx, totalLessons);}} className="h-7 px-3 text-[11px]">{t('learn.md.markDone')}</Button>}
                  <Button size="sm" variant="ghost" className="h-7 px-3 text-[11px]" onClick={()=> setLessonExpanded(l => l===idx? null: idx)}>{lessonExpanded===idx? t('learn.md.hide'): t('learn.md.view')}</Button>
                </div>
              </div>
              {lessonExpanded===idx && (
                <>
                  <div className="text-[13px] text-muted-foreground mb-2 leading-relaxed">{t(lesson.textKey)}</div>
                  <div className="grid gap-4">
                    {lesson.pointsKeys && lesson.pointsKeys.length>0 && (
                      <ul className="list-disc pl-5 text-[13px] space-y-1">
                        {lesson.pointsKeys.map((pk) => (
                          <li key={pk}>{t(pk)}</li>
                        ))}
                      </ul>
                    )}
                    {lesson.videos.map((vid, vIdx) => (
                      <div key={vIdx} className="aspect-video rounded-lg overflow-hidden border border-border/30 bg-black">
                        <iframe className="w-full h-full" src={`https://www.youtube.com/embed/${vid}?rel=0`} title="Lesson Video" allowFullScreen />
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          );
        })}
        {/* Quiz Section */}
  <div className="p-4 rounded-xl border border-border/40 bg-card/60 backdrop-blur-sm space-y-3">
          <div className="flex items-center gap-2 font-semibold text-primary"><ListChecks className="w-4 h-4" /> {t('learn.md.quiz')}</div>
          {!allLessonsDone && <div className="text-[11px] text-muted-foreground">{t('learn.md.completeLessonsHint')}</div>}
          {allLessonsDone && module.quiz.map((q, idx) => {
            const chosen = quizAnswers[idx];
            const correct = chosen !== undefined && q.answer === chosen;
            return (
              <div key={idx} className="mb-4">
                <div className="text-[13px] font-medium mb-1">{idx+1}. {t(q.qKey)}</div>
                <div className="flex flex-wrap gap-2 mt-1">
                  {q.optionsKeys.map((optKey, oIdx) => {
                    const selected = chosen===oIdx;
                    const show = quizSubmitted;
                    return (
                      <Button key={oIdx} size="sm" variant={selected? 'default':'outline'} disabled={quizSubmitted} onClick={()=> setQuizAnswers(a=>({...a,[idx]:oIdx}))} className={show && q.answer===oIdx? 'border-green-500 bg-green-500/15': show && selected && q.answer!==oIdx? 'border-red-500 bg-red-500/15':''}>
                        {t(optKey)}
                      </Button>
                    );
                  })}
                </div>
                {quizSubmitted && chosen !== undefined && (
                  <div className={`mt-1 text-[11px] ${correct? 'text-green-600':'text-red-500'}`}>{correct? t('learn.md.correct'): t('learn.md.incorrect')}</div>
                )}
              </div>
            );
          })}
          {allLessonsDone && !quizSubmitted && (
            <Button size="sm" onClick={()=> setQuizSubmitted(true)} disabled={Object.keys(quizAnswers).length !== module.quiz.length}>{t('learn.md.submitQuiz')}</Button>
          )}
          {quizSubmitted && (
            <div className="text-[12px] font-medium">{t('learn.md.score')}: {quizScore}/{module.quiz.length}</div>
          )}
        </div>
        {/* Final Test Section */}
        <div id="final-test" className="p-4 rounded-xl border border-border/40 bg-card/60 backdrop-blur-sm space-y-3">
          <div className="flex items-center gap-2 font-semibold text-primary"><GraduationCap className="w-4 h-4" /> {t('learn.md.finalTest')}</div>
          {(!quizComplete || quizScore < Math.ceil(module.quiz.length*0.6)) && <div className="text-[11px] text-muted-foreground">{t('learn.md.quizUnlockHint')}</div>}
          {quizComplete && quizScore >= Math.ceil(module.quiz.length*0.6) && activeTest.map((q, idx) => {
            const chosen = testAnswers[idx];
            const correct = chosen !== undefined && q.answer === chosen;
            return (
              <div key={idx} className="mb-4">
                <div className="text-[13px] font-medium mb-1">{idx+1}. {t(q.qKey)}</div>
                <div className="flex flex-wrap gap-2 mt-1">
                  {q.optionsKeys.map((optKey, oIdx) => {
                    const selected = chosen===oIdx;
                    const show = testSubmitted;
                    return (
                      <Button key={oIdx} size="sm" variant={selected? 'default':'outline'} disabled={testSubmitted} onClick={()=> setTestAnswers(a=>({...a,[idx]:oIdx}))} className={show && q.answer===oIdx? 'border-green-500 bg-green-500/15': show && selected && q.answer!==oIdx? 'border-red-500 bg-red-500/15':''}>
                        {t(optKey)}
                      </Button>
                    );
                  })}
                </div>
                {testSubmitted && chosen !== undefined && (
                  <div className={`mt-1 text-[11px] ${correct? 'text-green-600':'text-red-500'}`}>{correct? t('learn.md.correct'): t('learn.md.incorrect')}</div>
                )}
              </div>
            );
          })}
          {quizComplete && quizScore >= Math.ceil(module.quiz.length*0.6) && !testSubmitted && (
            <Button size="sm" onClick={()=> setTestSubmitted(true)} disabled={Object.keys(testAnswers).length !== activeTest.length}>{t('learn.md.submitTest')}</Button>
          )}
          {testSubmitted && (
            <div className="space-y-2">
              <div className={`text-[12px] font-medium ${testPassed? 'text-green-600':'text-red-500'}`}>{t('learn.md.finalScore')}: {testScore}/{activeTest.length} {testPassed? `(${t('learn.md.passed')})`:`(${t('learn.md.notPassed')})`}</div>
              {!testPassed && (
                <Button size="sm" variant="outline" onClick={()=>{
                  // reset answers/submission, bump retryNonce to get a new variant
                  setTestAnswers({});
                  setTestSubmitted(false);
                  setRetryNonce(n=>n+1);
                }}>{t('learn.md.tryAgain')}</Button>
              )}
            </div>
          )}
        </div>
        {module.simulator && (
          <div className="p-4 rounded-xl border bg-card/60 space-y-3">
            <div className="flex items-center gap-2 font-semibold text-primary"><TrendingUp className="w-4 h-4" /> {t('learn.md.tradingSimulator')}</div>
            <Button size="lg" variant="default" onClick={()=>navigate('/trading')}>{t('learn.md.trySimulator')}</Button>
          </div>
        )}
        <div className="flex justify-between mt-8">
          <Button
            variant="outline"
            size="sm"
            disabled={module.id==='1'}
            onClick={()=>{
              try { window.scrollTo({ top: 0, behavior: 'auto' }); } catch {}
              navigate(`/module/${parseInt(module.id)-1}`);
            }}
          >
            <ArrowLeft className="w-4 h-4" /> {t('learn.md.prev')}
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={module.id===String(modules.length) || !testSubmitted || !testPassed}
            onClick={()=>{
              // small defer to ensure local state reset effect on module change runs cleanly
              const next = `/module/${parseInt(module.id)+1}`;
              try { window.scrollTo({ top: 0, behavior: 'auto' }); } catch {}
              navigate(next);
            }}
          >
            {t('learn.md.next')} <ArrowRight className="w-4 h-4" />
          </Button>
        </div>
      </div>
      </div>
      <Footer />
    </div>
  );
}
