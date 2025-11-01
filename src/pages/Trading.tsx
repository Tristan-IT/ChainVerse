import { Button } from "@/components/ui/button";
import { useAuth } from "@/context/auth-context";
import { useFlowWallet } from "@/context/flow-wallet-context";
import { useI18n } from "@/context/i18n-context";
import { useLearning } from "@/context/learning-context";
import { ShieldCheck, Wallet, Activity, Lock, CheckCircle } from "lucide-react";
import { useMemo } from "react";
import { useNavigate } from "react-router-dom";

const READINESS_TARGET = 3;
const LAUNCH_URL = "https://cal.com/chainverse/live-trading";

const TradingPage = () => {
  const { user } = useAuth();
  const { account, connect, connecting } = useFlowWallet();
  const { streak } = useLearning();
  const { t } = useI18n();
  const navigate = useNavigate();

  const readinessMet = streak >= READINESS_TARGET;
  const walletLinked = Boolean(account?.address);
  const trading = user?.trading;
  const kycStatus = trading?.kycStatus ?? 'pending';
  const manualReviewRequired = trading?.manualReviewRequired ?? false;
  const tradingEnabled = trading?.tradingEnabled ?? false;
  const hasLaunchAccess = readinessMet && walletLinked && tradingEnabled && kycStatus === 'verified' && !manualReviewRequired;

  const shortAddress = useMemo(() => {
    if (!account?.address) return null;
    return `${account.address.slice(0, 6)}...${account.address.slice(-4)}`;
  }, [account?.address]);

  return (
    <div className="max-w-5xl mx-auto py-16 px-6">
      <div className="text-center mb-12">
        <h1 className="text-4xl md:text-5xl font-bold mb-4">{t('trading.heading')}</h1>
        <p className="text-lg text-muted-foreground max-w-3xl mx-auto">{t('trading.subheading')}</p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="crypto-card p-6 space-y-5">
          <h2 className="text-xl font-semibold">{t('trading.requirementsTitle')}</h2>
          <div className={`flex items-start gap-3 rounded-lg border p-4 ${readinessMet ? 'border-secondary/40 bg-secondary/5' : 'border-border/40 bg-card/40'}`}>
            <ShieldCheck className={`h-6 w-6 mt-1 ${readinessMet ? 'text-secondary' : 'text-muted-foreground'}`} />
            <div className="flex-1">
              <div className="font-semibold">{t('trading.readinessLabel')}</div>
              <div className="text-sm text-muted-foreground">
                {readinessMet ? t('trading.readinessComplete') : t('trading.readinessPending', { count: READINESS_TARGET })}
              </div>
            </div>
            <span className={`text-sm font-semibold ${readinessMet ? 'text-secondary' : 'text-muted-foreground'}`}>{streak}/{READINESS_TARGET}</span>
          </div>
          <div className={`flex items-center gap-3 rounded-lg border p-4 ${walletLinked ? 'border-secondary/40 bg-secondary/5' : 'border-border/40 bg-card/40'}`}>
            <Wallet className={`h-6 w-6 ${walletLinked ? 'text-secondary' : 'text-muted-foreground'}`} />
            <div className="flex-1">
              <div className="font-semibold">{t('trading.walletLabel')}</div>
              <div className="text-sm text-muted-foreground">
                {walletLinked ? t('trading.walletLinked', { address: shortAddress ?? '' }) : t('trading.walletPending')}
              </div>
            </div>
            {user ? (
              walletLinked ? (
                <span className="text-xs uppercase tracking-wide text-secondary">{shortAddress}</span>
              ) : (
                <Button size="sm" variant="secondary" onClick={connect} disabled={connecting}>
                  {connecting ? t('trading.cta.connecting') : t('trading.cta.connect')}
                </Button>
              )
            ) : (
              <Button size="sm" variant="secondary" onClick={() => window.location.href = '/login'}>
                {t('trading.cta.login')}
              </Button>
            )}
          </div>
          <div className={`flex items-start gap-3 rounded-lg border p-4 ${kycStatus === 'verified' ? 'border-secondary/40 bg-secondary/5' : manualReviewRequired ? 'border-amber-400/40 bg-amber-400/10' : 'border-border/40 bg-card/40'}`}>
            {kycStatus === 'verified' ? (
              <CheckCircle className="h-6 w-6 mt-1 text-secondary" />
            ) : (
              <Lock className="h-6 w-6 mt-1 text-muted-foreground" />
            )}
            <div className="flex-1">
              <div className="font-semibold">{t('trading.kycTitle')}</div>
              <div className="text-sm text-muted-foreground">
                {manualReviewRequired
                  ? t('trading.kycManualReview')
                  : kycStatus === 'verified'
                  ? t('trading.kycComplete')
                  : kycStatus === 'submitted'
                  ? t('trading.kycPending')
                  : t('trading.kycRequired')}
              </div>
            </div>
            <Button
              size="sm"
              variant={kycStatus === 'verified' ? 'secondary' : 'outline'}
              onClick={() => navigate('/onboarding/kyc')}
            >
              {kycStatus === 'verified' ? t('trading.kycViewStatus') : t('trading.kycStart')}
            </Button>
          </div>
          <ul className="space-y-3 text-sm text-muted-foreground list-disc pl-6">
            <li>{t('trading.requirementsChecklist')}</li>
            <li>{t('trading.requirementsCompliance')}</li>
            <li>{t('trading.requirementsFunding')}</li>
          </ul>
        </div>

        <div className="crypto-card p-6 space-y-5">
          <h2 className="text-xl font-semibold">{t('trading.planTitle')}</h2>
          <div className="space-y-3 text-sm text-muted-foreground">
            <div className="flex items-start gap-3">
              <Activity className="h-5 w-5 mt-0.5 text-accent" />
              <p>{t('trading.planOrders')}</p>
            </div>
            <div className="flex items-start gap-3">
              <Activity className="h-5 w-5 mt-0.5 text-accent" />
              <p>{t('trading.planPortfolio')}</p>
            </div>
            <div className="flex items-start gap-3">
              <Activity className="h-5 w-5 mt-0.5 text-accent" />
              <p>{t('trading.planAutomation')}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-12 text-center space-y-4">
        <p className="text-sm text-muted-foreground">
          {hasLaunchAccess ? t('trading.helperReady') : t('trading.helperPending')}
        </p>
        {user ? (
          <div className="flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
            <Button
              className="btn-primary text-lg px-8 py-4"
              disabled={!hasLaunchAccess}
              onClick={() => window.open(LAUNCH_URL, '_blank', 'noopener,noreferrer')}
            >
              {t('trading.cta.launch')}
            </Button>
            <Button
              variant="outline"
              className="text-lg px-8 py-4"
              onClick={() => window.open(LAUNCH_URL, '_blank', 'noopener,noreferrer')}
            >
              {t('trading.cta.schedule')}
            </Button>
            <Button
              variant="ghost"
              className="text-sm px-6 py-3"
              onClick={() => window.open(LAUNCH_URL, '_blank', 'noopener,noreferrer')}
            >
              {t('trading.cta.skip')}
            </Button>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
            <Button className="btn-primary text-lg px-8 py-4" onClick={() => window.location.href = '/login'}>
              {t('trading.cta.login')}
            </Button>
            <Button
              variant="ghost"
              className="text-sm px-6 py-3"
              onClick={() => window.open(LAUNCH_URL, '_blank', 'noopener,noreferrer')}
            >
              {t('trading.cta.skip')}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
};

export default TradingPage;
