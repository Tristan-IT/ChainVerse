import { useMemo } from "react";
import { Wallet, Sparkles, ArrowUpRight, CheckCircle2, Loader2, LineChart, Medal, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useFlowWallet } from "@/context/flow-wallet-context";
import { useI18n } from "@/context/i18n-context";
import { cn } from "@/lib/utils";

const TARYS_SIGNUP_URL = "https://tarys.id/";

const formatAddress = (address: string | null | undefined) => {
  if (!address) return "";
  const normalized = address.toLowerCase();
  if (normalized.length <= 10) return normalized;
  return `${normalized.slice(0, 6)}…${normalized.slice(-4)}`;
};

interface AuthWalletPromptProps {
  className?: string;
}

const AuthWalletPrompt = ({ className }: AuthWalletPromptProps) => {
  const { t } = useI18n();
  const { account, connect, connecting } = useFlowWallet();

  const formattedAddress = useMemo(() => formatAddress(account?.address), [account?.address]);
  const isLinked = Boolean(account?.address);
  const featureCards = useMemo(
    () => [
      {
        icon: LineChart,
        title: t("auth.flowFeature.liveTradingTitle"),
        description: t("auth.flowFeature.liveTradingDesc"),
      },
      {
        icon: Medal,
        title: t("auth.flowFeature.rewardsTitle"),
        description: t("auth.flowFeature.rewardsDesc"),
      },
      {
        icon: ShieldCheck,
        title: t("auth.flowFeature.securityTitle"),
        description: t("auth.flowFeature.securityDesc"),
      },
    ],
    [t],
  );
  const highlightChips = useMemo(
    () => [
      t("auth.flowHighlightLive"),
      t("auth.flowHighlightBadges"),
      t("auth.flowHighlightSecurity"),
    ],
    [t],
  );

  return (
    <section
      className={cn(
        "relative overflow-hidden rounded-[2rem] border border-primary/30 bg-gradient-to-br from-[#151642] via-[#0f0f2d] to-[#0a1124] shadow-[0_30px_90px_-35px_rgba(79,70,229,0.55)] backdrop-blur-2xl",
        className,
      )}
    >
      <div className="pointer-events-none absolute -left-20 top-10 h-48 w-48 rounded-full bg-primary/35 blur-3xl" />
      <div className="pointer-events-none absolute -right-24 bottom-6 h-56 w-56 rounded-full bg-secondary/30 blur-3xl" />
      <div className="pointer-events-none absolute left-1/2 top-1/2 h-[480px] w-[480px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/10 blur-[160px]" />
      <div className="relative z-[1] grid gap-10 p-6 sm:p-8 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:items-start">
        <div className="flex flex-col gap-6">
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2 rounded-full bg-primary/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">
              <Sparkles className="h-3.5 w-3.5" />
              {t("nav.connectFlow")}
            </div>
            <div className="space-y-3">
              <h2 className="text-2xl font-semibold text-foreground sm:text-[1.6rem]">{t("auth.flowFeatureListTitle")}</h2>
              <p className="max-w-md text-sm leading-relaxed text-muted-foreground/90">
                {isLinked
                  ? t("auth.flowConnected", { address: formattedAddress })
                  : t("auth.flowFeatureListDesc")}
              </p>
            </div>
          </div>

          <ul className="space-y-2">
            {highlightChips.map((chip) => (
              <li
                key={chip}
                className="flex items-center gap-3 rounded-full border border-primary/25 bg-primary/8 px-4 py-2 text-[12px] text-primary"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span className="font-medium tracking-wide">{chip}</span>
              </li>
            ))}
          </ul>

          <div className="flex flex-col gap-2.5">
            <Button
              size="lg"
              className="w-full justify-center gap-2 rounded-[1.75rem] bg-gradient-to-r from-primary to-secondary px-5 py-3 text-sm font-semibold text-primary-foreground shadow-lg shadow-primary/25 transition hover:brightness-110"
              onClick={() => {
                if (!isLinked) {
                  connect().catch(() => {});
                }
              }}
              disabled={connecting || isLinked}
            >
              {connecting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wallet className="h-4 w-4" />}
              <span className="whitespace-nowrap">
                {connecting
                  ? t("auth.flowConnecting")
                  : isLinked
                    ? t("nav.flowLinked")
                    : t("auth.flowConnectButton")}
              </span>
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="w-full justify-center rounded-[1.75rem] border-primary/30 bg-transparent px-5 py-3 text-sm font-semibold text-primary/90 transition hover:bg-primary/10 hover:text-primary"
              asChild
            >
              <a href={TARYS_SIGNUP_URL} target="_blank" rel="noreferrer" className="flex items-center justify-center gap-2">
                <ArrowUpRight className="h-4 w-4" />
                {t("nav.tarysRegister")}
              </a>
            </Button>
            <Button
              size="lg"
              variant="ghost"
              className="w-full justify-center gap-2 rounded-[1.75rem] bg-transparent px-5 py-3 text-sm font-semibold text-emerald-300 hover:bg-emerald-500/10 hover:text-emerald-200"
              asChild
            >
              <a href="/learn" className="inline-flex items-center gap-2">
                <Sparkles className="h-4 w-4" />
                {t("auth.flowExplore")}
              </a>
            </Button>
          </div>

          {isLinked && formattedAddress && (
            <div className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-4 py-1 font-mono text-xs text-primary">
              <Sparkles className="h-3 w-3" />
              {formattedAddress}
            </div>
          )}
        </div>

        <div className="flex flex-col gap-4">
          {featureCards.map((item, index) => (
            <div
              key={item.title}
              className={cn(
                "relative flex flex-col gap-3 rounded-[1.75rem] border border-primary/35 bg-gradient-to-br from-primary/12 via-transparent to-background/70 p-5 text-left text-foreground shadow-[0_20px_60px_-40px_rgba(129,140,248,0.7)] transition-transform hover:-translate-y-1",
                index % 2 === 1 ? "lg:translate-x-6" : "lg:-translate-x-2",
              )}
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/15 text-primary">
                <item.icon className="h-5 w-5" />
              </div>
              <div className="space-y-1.5">
                <p className="text-sm font-semibold">{item.title}</p>
                <p className="text-xs leading-relaxed text-muted-foreground">{item.description}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default AuthWalletPrompt;
