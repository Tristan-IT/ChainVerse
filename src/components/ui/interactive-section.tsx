import { ShieldCheck, Wallet, ArrowRight, ExternalLink, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useState, useEffect, useMemo } from "react";
import { useLearning } from "@/context/learning-context";
import { useAuth } from "@/context/auth-context";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useI18n } from '@/context/i18n-context';
import { Button as UIButton } from "@/components/ui/button";
import useCryptoTicker from "@/hooks/use-crypto-ticker";
import { computePortfolio, loadSimState, getLastPrice } from "@/lib/simulator-portfolio";

const InteractiveSection = () => {
  const { inProgress, dailyQuestions, answers, selectAnswer, startDailyQuiz, streak } = useLearning();
  const { user } = useAuth();
  const { t } = useI18n();
  const [redirectModal, setRedirectModal] = useState(false);
  const { prices, symbolStats, coinsBySymbol } = useCryptoTicker({ pollInterval: 60000 });

  // Start a beginner quiz session automatically for preview (only once)
  useEffect(() => {
    if (!inProgress || dailyQuestions.length === 0) {
      startDailyQuiz('beginner');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const previewQuestion = dailyQuestions[0];
  const answered = previewQuestion ? answers[previewQuestion.id] : null;

  const handleOptionClick = (optId: string) => {
    if (!previewQuestion || answered) return;
    selectAnswer(previewQuestion.id, optId);
    setTimeout(() => setRedirectModal(true), 450);
  };
  const streakLabel = useMemo(() => {
    return `${streak} ${streak === 1 ? t('interactive.day') : t('interactive.days')}`;
  }, [streak, t]);

  const handleLaunchTrading = () => {
    setRedirectModal(true);
  };

  return (
    <section className="py-24 px-6 bg-card/10">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-16">
          <h2 className="text-4xl md:text-5xl font-bold mb-6">
            <span className="text-gradient-crypto">{t('interactive.heading')}</span>
          </h2>
          <p className="text-xl text-muted-foreground max-w-3xl mx-auto">
            {t('interactive.sub')}
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Live Trading Readiness Section */}
          <div className="crypto-card relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 gradient-primary opacity-10 rounded-full transform translate-x-16 -translate-y-16" />
            
            <div className="flex items-center gap-4 mb-6">
              <div className="w-16 h-16 rounded-xl gradient-primary flex items-center justify-center">
                <ShieldCheck className="h-8 w-8 text-white" />
              </div>
              <div>
                <h3 className="text-2xl font-bold">{t('interactive.dailyQuiz')}</h3>
                <p className="text-muted-foreground">{t('interactive.testDaily')}</p>
              </div>
            </div>

            <div className="bg-card/30 rounded-lg p-6 mb-6">
              <div className="flex items-center justify-between mb-3">
                <div className="text-sm text-muted-foreground">{t('interactive.todayQ')}</div>
                <button onClick={() => startDailyQuiz('beginner')} className="text-xs text-primary hover:underline">{t('interactive.refresh')}</button>
              </div>
              {!previewQuestion && (
                <div className="text-sm text-muted-foreground">{t('interactive.loadingQ')}</div>
              )}
              {previewQuestion && (
                <>
                  <h4 className="text-lg font-semibold mb-4">{previewQuestion.question}</h4>
                  <div className="space-y-3">
                    {previewQuestion.options.map(opt => {
                      const isSel = answered?.selectedOptionId === opt.id;
                      const correct = opt.correct;
                      return (
                        <button
                          key={opt.id}
                          disabled={!!answered}
                          onClick={() => handleOptionClick(opt.id)}
                          className={`w-full text-left p-3 rounded-lg border transition-all duration-300 group ${answered ? (correct ? 'border-green-500/60 bg-green-500/10' : isSel ? 'border-red-500/60 bg-red-500/10' : 'border-border/30 bg-card/40') : 'bg-card/50 hover:bg-primary/20 hover:border-primary/30 border-border/30'}`}
                        >
                          <span className="flex items-center justify-between">
                            {opt.text}
                            {!answered && <ArrowRight className="h-4 w-4 opacity-0 group-hover:opacity-100 transition-opacity" />}
                            {answered && correct && <span className="text-xs text-green-500 font-medium">{t('interactive.correct')}</span>}
                            {answered && isSel && !correct && <span className="text-xs text-red-500 font-medium">{t('interactive.wrong')}</span>}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="text-sm text-muted-foreground flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-accent" />
                <span>{t('interactive.gateHint', { streak: streakLabel })}</span>
              </div>
              {user ? (
                <Button className="btn-primary" onClick={handleLaunchTrading}>
                  {t('interactive.launchChecklist')}
                </Button>
              ) : (
                <Button className="btn-primary" onClick={() => window.location.href = '/login'}>
                  {t('interactive.loginGate')}
                </Button>
              )}
            </div>
          </div>

          {/* Flow Portfolio Snapshot */}
          <div className="crypto-card relative overflow-hidden">
            <div className="absolute bottom-0 left-0 w-32 h-32 gradient-secondary opacity-10 rounded-full transform -translate-x-16 translate-y-16" />
            
            <div className="flex items-center gap-4 mb-6">
              <div className="w-16 h-16 rounded-xl gradient-secondary flex items-center justify-center">
                <Wallet className="h-8 w-8 text-white" />
              </div>
              <div>
                <h3 className="text-2xl font-bold">{t('interactive.portfolio')}</h3>
                <p className="text-muted-foreground">{t('interactive.practice')}</p>
              </div>
            </div>

            <div className="bg-card/30 rounded-lg p-6 mb-6">
              {(() => {
                const { balance, totalValue, pnl } = computePortfolio(symbolStats, prices);
                const st = loadSimState();
                const positions = Object.values(st.positions || {});
                const rows = positions
                  .map((p: any) => {
                    const sym = p.symbol;
                    const base = sym.replace(/USDT$/,'');
                    const last = getLastPrice(sym, symbolStats as any, prices as any) || 0;
                    const value = last * p.qty;
                    const absPnl = (last - p.avg) * p.qty;
                    const pct = p.avg > 0 ? ((last - p.avg) / p.avg) * 100 : 0;
                    const coin = (coinsBySymbol as any)?.[sym];
                    return { sym, base, last, value, absPnl, pct, qty: p.qty, avg: p.avg, coin };
                  })
                  .sort((a,b) => b.value - a.value)
                  .slice(0, 4);
                return (
                  <>
                    <div className="flex items-center justify-between mb-4">
                      <span className="text-muted-foreground">{t('interactive.virtualBalance')}</span>
                      <span className="text-2xl font-bold text-accent">${balance.toLocaleString(undefined,{maximumFractionDigits:2})}</span>
                    </div>
                    <div className="flex items-center justify-between mb-4">
                      <div className="text-sm text-muted-foreground">{t('interactive.totalPnL')}:</div>
                      <div className={`text-right font-semibold ${pnl>=0?'text-secondary':'text-red-500'}`}>{pnl>=0?'+':''}{pnl.toFixed(2)} {totalValue>0?`(${((pnl/Math.max(1,totalValue))*100).toFixed(2)}%)`:''}</div>
                    </div>
                    <div className="space-y-3">
                      {rows.length === 0 && (
                        <div className="text-sm text-muted-foreground">{t('interactive.emptyPortfolio')}</div>
                      )}
                      {rows.map(r => (
                        <div key={r.sym} className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full overflow-hidden bg-border">
                              {r.coin?.image && <img src={r.coin.image} alt={r.base} className="w-full h-full object-cover" />}
                            </div>
                            <div>
                              <div className="font-medium">{r.base}</div>
                              <div className="text-xs text-muted-foreground">{r.coin?.name || r.base}</div>
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="font-semibold">{r.qty} {r.base}</div>
                            <div className={`${r.absPnl>=0?'text-secondary':'text-red-500'} text-sm`}>{r.absPnl>=0?'+':''}{r.absPnl.toFixed(2)} ({r.pct.toFixed(2)}%)</div>
                            <div className="text-xs text-muted-foreground">${r.value.toLocaleString(undefined,{maximumFractionDigits:2})} @ {r.last.toLocaleString()}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                );
              })()}
            </div>

            <div className="flex items-center justify-end">
              {user ? (
                <Button className="btn-secondary" onClick={handleLaunchTrading}>
                  {t('interactive.openSimulator')}
                </Button>
              ) : (
                <Button className="btn-secondary" onClick={() => window.location.href = '/login'}>
                  {t('interactive.loginLaunch')}
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* Floating interactive elements */}
        <div className="relative mt-16">
          <div className="text-center">
            <h3 className="text-2xl font-bold mb-4">
              {t('interactive.ready')}
            </h3>
            <p className="text-muted-foreground mb-8 max-w-2xl mx-auto">
              {t('interactive.joinThousands')}
            </p>
            {user ? (
              <Button className="btn-primary text-lg px-8 py-4" onClick={handleLaunchTrading}>
                {t('interactive.startInteractive')}
                <ArrowRight className="ml-2 h-5 w-5" />
              </Button>
            ) : (
              <Button className="btn-primary text-lg px-8 py-4" onClick={() => window.location.href = '/login'}>
                {t('interactive.loginStart')}
                <ArrowRight className="ml-2 h-5 w-5" />
              </Button>
            )}
          </div>
          
          {/* Floating coins animation */}
          <div className="absolute inset-0 pointer-events-none overflow-hidden">
            <div className="crypto-float absolute top-10 left-10 w-6 h-6 rounded-full gradient-accent opacity-40" />
            <div className="crypto-float absolute top-20 right-20 w-4 h-4 rounded-full gradient-primary opacity-60" style={{ animationDelay: '1s' }} />
            <div className="crypto-float absolute bottom-10 left-1/4 w-5 h-5 rounded-full gradient-secondary opacity-50" style={{ animationDelay: '2s' }} />
            <div className="crypto-float absolute bottom-20 right-1/3 w-7 h-7 rounded-full gradient-crypto opacity-30" style={{ animationDelay: '3s' }} />
          </div>
        </div>
      </div>
  {user && <Dialog open={redirectModal} onOpenChange={setRedirectModal}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{t('interactive.modal.title')}</DialogTitle>
            <DialogDescription>{t('interactive.modal.desc')}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <p className="text-sm text-muted-foreground">{t('interactive.modal.saved')}</p>
            <ul className="list-disc pl-5 text-sm text-muted-foreground space-y-2">
              <li>{t('interactive.modal.stepChecklist')}</li>
              <li>{t('interactive.modal.stepWallet')}</li>
              <li>{t('interactive.modal.stepExecute')}</li>
            </ul>
            <div className="flex gap-3 justify-end">
              <UIButton variant="ghost" onClick={()=>setRedirectModal(false)}>{t('interactive.modal.close')}</UIButton>
              <UIButton className="btn-primary" asChild>
                <a href="/trading" className="flex items-center gap-2">{t('interactive.modal.goto')} <ExternalLink className="w-4 h-4" /></a>
              </UIButton>
            </div>
          </div>
        </DialogContent>
  </Dialog>}
    </section>
  );
};

export default InteractiveSection;