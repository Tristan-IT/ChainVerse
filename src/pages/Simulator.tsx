import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Navbar from '@/components/ui/navbar';
import Footer from '@/components/ui/footer';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ArrowRight, TrendingUp } from 'lucide-react';
import { useLearning } from '@/context/learning-context';
import SafeImg from '@/components/ui/safe-img';

const SimulatorPage: React.FC = () => {
  const navigate = useNavigate();
  const { moduleTestResults } = useLearning();

  useEffect(() => {
    const intermediateCleared = Boolean(moduleTestResults?.['4']);
    if (!intermediateCleared) {
      navigate('/trading');
    }
  }, [moduleTestResults, navigate]);

  const goToTrading = () => navigate('/trading');
  const goToAnalytics = () => navigate('/analytics');

  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 text-slate-100">
      <Navbar />
      <main className="flex-1">
        <section className="mx-auto flex w-full max-w-5xl flex-col gap-10 px-6 py-24 text-center">
          <div className="space-y-4">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-1 text-xs uppercase tracking-[0.3em] text-slate-300">
              <TrendingUp className="h-3 w-3" /> Flow Live Trading
            </span>
            <h1 className="text-4xl font-bold sm:text-5xl md:text-6xl">Simulator Graduated. Time To Trade Live.</h1>
            <p className="mx-auto max-w-2xl text-sm text-slate-300 sm:text-base">
              The legacy simulator phase is complete. Your automation badges, analytics insights, and Flow credentials now unlock the
              <strong className="text-white"> live trading gate</strong>. Continue your journey with real telemetry, staged automations, and on-chain badge rewards.
            </p>
          </div>

          <div className="grid gap-6 sm:grid-cols-2">
            <Card className="flex h-full flex-col gap-6 border-white/10 bg-white/5 p-6 text-left shadow-lg backdrop-blur">
              <div className="space-y-2">
                <h2 className="text-2xl font-semibold">Launch the Live Trading Gate</h2>
                <p className="text-sm text-slate-300">
                  Access Flow-settled orders, automation badges, and readiness telemetry. The gate walks you through verification, wallet sync, and badge objectives.
                </p>
              </div>
              <Button size="lg" className="mt-auto w-full" onClick={goToTrading}>
                Enter Live Trading
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </Card>

            <Card className="flex h-full flex-col gap-6 border-white/10 bg-slate-900/60 p-6 text-left shadow-inner backdrop-blur">
              <div className="space-y-2">
                <h2 className="text-2xl font-semibold">Review Analytics & Automations</h2>
                <p className="text-sm text-slate-300">
                  The analytics hub now feeds badge automations directly into Flow. Check recent awards, severity trends, and top signals before placing your next trade.
                </p>
              </div>
              <Button variant="outline" size="lg" className="mt-auto w-full border-white/20" onClick={goToAnalytics}>
                Open Analytics Hub
              </Button>
            </Card>
          </div>

          <div className="mx-auto max-w-3xl rounded-3xl border border-white/5 bg-slate-900/80 px-8 py-6 text-left shadow-2xl backdrop-blur">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-6">
              <SafeImg
                src="https://images.prismic.io/chainverse/efe1b1ae-portal-live.jpg"
                alt="Flow live trading portal"
                className="h-24 w-24 rounded-2xl border border-white/10 object-cover"
              />
              <div className="space-y-2">
                <p className="text-sm uppercase tracking-[0.25em] text-slate-400">What&apos;s next</p>
                <h3 className="text-xl font-semibold text-white">Automations graduate into Flow Actions</h3>
                <p className="text-sm text-slate-300">
                  We persist badge-ready signals from the analytics dashboard, queue Flow actions, and mint badges once your wallet signs off. No more mock fills—every achievement is on-chain.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
};

export default SimulatorPage;
