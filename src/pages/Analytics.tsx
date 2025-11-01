import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import Navbar from "@/components/ui/navbar";
import Footer from "@/components/ui/footer";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { useI18n } from "@/context/i18n-context";
import { useAnalyticsDashboard } from "@/hooks/use-analytics-dashboard";
import type { TrendingAsset as SnapshotTrending } from "@/hooks/use-analytics-dashboard";
import { useAnalyticsHistory } from "@/hooks/use-analytics-history";
import useCryptoTicker from "@/hooks/use-crypto-ticker";
import { ArrowRight, AlertTriangle } from "lucide-react";
import { useMemo } from "react";
import { Link } from "react-router-dom";
import type { TooltipProps } from "recharts";
import { Bar, BarChart, CartesianGrid, Scatter, ScatterChart, XAxis, YAxis, ZAxis } from "recharts";

type MoversDatum = {
  symbol: string;
  change: number;
  price: number;
  volume: number;
};

type GlanceTone = "neutral" | "positive" | "warning";

const MAX_ROWS = 6;

const AnalyticsPage = () => {
  const { t } = useI18n();
  const { data: snapshot, isLoading } = useAnalyticsDashboard();
  const { data: historyData, isLoading: historyLoading, isError: historyError, error: historyErrorObj } = useAnalyticsHistory();
  const {
    topGainersList = [],
    topLosersList = [],
    popularList = [],
    connected,
    feedSource,
  } = useCryptoTicker({ pollInterval: 15_000 });

  const fallbackMoversFromTicker = useMemo(() => {
    return (topGainersList || []).slice(0, MAX_ROWS).map((asset: any) => ({
      symbol: (asset.symbol || "").toUpperCase(),
      change: Number(asset.price_change_percentage_24h ?? asset.changePercent ?? 0),
      price: Number(asset.current_price ?? asset.price ?? 0),
      volume: Number(asset.total_volume ?? asset.volume ?? asset.quoteVolume ?? 0),
    }));
  }, [topGainersList]);

  const topMovers = useMemo<MoversDatum[]>(() => {
    if (snapshot?.topGainers?.length) {
      return snapshot.topGainers.slice(0, MAX_ROWS).map((asset) => ({
        symbol: asset.symbol,
        change: asset.change,
        price: asset.price,
        volume: asset.volume,
      }));
    }
    return fallbackMoversFromTicker;
  }, [snapshot?.topGainers, fallbackMoversFromTicker]);

  const topDecliners = useMemo<MoversDatum[]>(() => {
    if (snapshot?.topLosers?.length) {
      return snapshot.topLosers.slice(0, MAX_ROWS).map((asset) => ({
        symbol: asset.symbol,
        change: asset.change,
        price: asset.price,
        volume: asset.volume,
      }));
    }
    return (topLosersList || []).slice(0, MAX_ROWS).map((asset: any) => ({
      symbol: (asset.symbol || "").toUpperCase(),
      change: Number(asset.price_change_percentage_24h ?? asset.changePercent ?? 0),
      price: Number(asset.current_price ?? asset.price ?? 0),
      volume: Number(asset.total_volume ?? asset.volume ?? asset.quoteVolume ?? 0),
    }));
  }, [snapshot?.topLosers, topLosersList]);

  const heatmapAssets = useMemo(() => {
    return [...topMovers, ...topDecliners]
      .sort((a, b) => Math.abs(b.change) - Math.abs(a.change))
      .slice(0, 12);
  }, [topMovers, topDecliners]);

  const volumeLeaders = useMemo(() => {
    if (snapshot?.volumeLeaders?.length) {
      return snapshot.volumeLeaders.slice(0, MAX_ROWS).map((asset) => ({
        symbol: asset.symbol,
        price: asset.price,
        volume: asset.volume,
        change: asset.change,
      }));
    }
    return (popularList || [])
      .slice(0, MAX_ROWS)
      .map((asset: any) => ({
        symbol: (asset.symbol || "").toUpperCase(),
        price: Number(asset.current_price ?? asset.price ?? 0),
        volume: Number(asset.total_volume ?? asset.volume ?? asset.quoteVolume ?? 0),
        change: Number(asset.price_change_percentage_24h ?? asset.changePercent ?? 0),
      }));
  }, [snapshot?.volumeLeaders, popularList]);

  const alertCandidates = useMemo(() => {
    if (snapshot?.alertCandidates?.length) {
      return snapshot.alertCandidates.slice(0, MAX_ROWS).map((asset) => ({
        symbol: asset.symbol,
        change: asset.change,
        price: asset.price,
        volume: asset.volume,
      }));
    }
    return [...topMovers, ...topDecliners]
      .filter((asset) => Math.abs(asset.change) >= 8)
      .sort((a, b) => Math.abs(b.change) - Math.abs(a.change))
      .slice(0, MAX_ROWS);
  }, [snapshot?.alertCandidates, topMovers, topDecliners]);

  const trending = useMemo<SnapshotTrending[]>(() => {
    if (snapshot?.trending?.length) return snapshot.trending;
    if (Array.isArray(popularList) && popularList.length) {
      return popularList.slice(0, 9).map((asset: any) => ({
        name: asset.name ?? asset.symbol ?? "",
        symbol: (asset.symbol ?? "").toUpperCase(),
        rank: asset.market_cap_rank ?? asset.rank ?? undefined,
        score: asset.score ?? undefined,
        thumb: asset.image ?? asset.thumb ?? undefined,
        marketCap: asset.market_cap ?? asset.marketCap ?? undefined,
      }));
    }
    return [] as SnapshotTrending[];
  }, [snapshot?.trending, popularList]);

  const hasTrendingData =
    (snapshot?.trending?.length ?? 0) > 0 || (popularList?.length ?? 0) > 0;
  const trendingLoading = isLoading && !hasTrendingData;
  const flowNetwork = snapshot?.flowNetwork;
  const flowLoading = isLoading && !flowNetwork;
  const automationSignals = useMemo(() => {
    return (snapshot?.automationMetadata ?? []).slice(0, MAX_ROWS);
  }, [snapshot?.automationMetadata]);

  const automationTimeline = historyData?.history ?? [];

  const chartConfig = {
    change: {
      label: t("analytics.chart.label"),
      color: "hsl(var(--secondary))",
    },
  } as const;

  type ScreenerDatum = MoversDatum & { segment: "gainers" | "losers" | "liquidity" };

  const screenerBuckets = useMemo(() => {
    const buckets: Record<ScreenerDatum["segment"], ScreenerDatum[]> = {
      gainers: [],
      losers: [],
      liquidity: [],
    };

    topMovers.forEach((asset) => {
      buckets.gainers.push({ ...asset, segment: "gainers" });
    });

    topDecliners.forEach((asset) => {
      buckets.losers.push({ ...asset, segment: "losers" });
    });

    volumeLeaders.forEach((asset) => {
      buckets.liquidity.push({ ...asset, segment: "liquidity" });
    });

    return buckets;
  }, [topMovers, topDecliners, volumeLeaders]);

  const screenerConfig = useMemo(
    () => ({
      gainers: { label: t("analytics.screener.legend.gainers"), color: "#34d399" },
      losers: { label: t("analytics.screener.legend.losers"), color: "#f97316" },
      liquidity: { label: t("analytics.screener.legend.liquidity"), color: "#60a5fa" },
    }),
    [t]
  );

  const hasScreenerData =
    screenerBuckets.gainers.length + screenerBuckets.losers.length + screenerBuckets.liquidity.length > 0;

  const formatPercent = (value: number) => `${value >= 0 ? "+" : ""}${value.toFixed(2)}%`;
  const formatCurrency = (value: number) =>
    value >= 1
      ? `$${value.toLocaleString(undefined, { maximumFractionDigits: 2 })}`
      : `$${value.toFixed(4)}`;
  const formatCompact = (value: number) =>
    new Intl.NumberFormat(undefined, {
      notation: "compact",
      maximumFractionDigits: 1,
    }).format(value);

  const heatmapColor = (change: number) => {
    const intensity = Math.min(1, Math.abs(change) / 15);
    const alpha = 0.25 + intensity * 0.6;
    return change >= 0
      ? `rgba(34,197,94,${alpha.toFixed(2)})`
      : `rgba(249,115,22,${alpha.toFixed(2)})`;
  };

  const formatDuration = (seconds?: number) => {
    if (!Number.isFinite(seconds) || seconds === undefined || seconds < 0) return "--";
    const rounded = Math.round(seconds);
    if (rounded < 60) return `${rounded}s`;
    if (rounded < 3600) {
      const minutes = Math.floor(rounded / 60);
      const secs = rounded % 60;
      return `${minutes}m ${secs}s`;
    }
    const hours = Math.floor(rounded / 3600);
    const minutes = Math.floor((rounded % 3600) / 60);
    return `${hours}h ${minutes}m`;
  };

  const automationSeverityVariant = (severity: "low" | "medium" | "high") => {
    if (severity === "high") return "destructive" as const;
    if (severity === "medium") return "secondary" as const;
    return "outline" as const;
  };

  const automationSeverityLabel = (severity: "low" | "medium" | "high") =>
    t(`analytics.automation.severity.${severity}`);

  const automationActionLabel = (action: "watch" | "rebalance" | "hedge" | "badge") =>
    t(`analytics.automation.action.${action}`);

  const automationBadgeLabel = (badge: string) =>
    t(`analytics.automation.badge.${badge}` as const);

  const formatTimestamp = (iso: string) => {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return iso;
    return `${date.toLocaleDateString()} · ${date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`;
  };

  const flowCards = useMemo(() => {
    if (!flowNetwork) return [] as { key: string; label: string; value: string; hint?: string }[];

    const sealedAge = flowNetwork.sealedAgeSeconds;
    const sealedTime = flowNetwork.sealedTimestamp ? new Date(flowNetwork.sealedTimestamp) : null;
    const avgBlockTime = flowNetwork.avgBlockTimeSeconds;
    const finalizationLag = flowNetwork.finalizationLag;

    return [
      {
        key: "sealedHeight",
        label: t("analytics.flow.sealedHeight"),
        value: flowNetwork.sealedHeight.toLocaleString(),
        hint:
          sealedAge !== undefined
            ? t("analytics.flow.sealedAge", { duration: formatDuration(sealedAge) })
            : sealedTime
            ? sealedTime.toLocaleTimeString()
            : undefined,
      },
      {
        key: "finalizedHeight",
        label: t("analytics.flow.finalizedHeight"),
        value: flowNetwork.finalizedHeight?.toLocaleString() ?? "--",
        hint:
          finalizedHeightHint(flowNetwork.finalizedHeight, flowNetwork.sealedHeight, t) ?? undefined,
      },
      {
        key: "finalizationLag",
        label: t("analytics.flow.finalizationLag"),
        value:
          finalizationLag !== undefined
            ? t("analytics.flow.finalizationLagValue", { blocks: finalizationLag })
            : "--",
        hint:
          finalizationLag !== undefined
            ? t("analytics.flow.finalizationLagHint", { blocks: finalizationLag })
            : undefined,
      },
      {
        key: "avgBlockTime",
        label: t("analytics.flow.avgBlockTime"),
        value: avgBlockTime !== undefined ? `${avgBlockTime.toFixed(2)}s` : "--",
        hint:
          avgBlockTime !== undefined
            ? t("analytics.flow.avgBlockTimeHint", { duration: `${avgBlockTime.toFixed(2)}s` })
            : undefined,
      },
    ];
  }, [flowNetwork, t]);

  const renderScreenerTooltip = ({ active, payload }: TooltipProps<number, string>) => {
    if (!active || !payload?.length) return null;
    const datum = payload[0]?.payload as ScreenerDatum | undefined;
    if (!datum) return null;

    return (
      <div className="grid gap-1 rounded-lg border border-border/50 bg-background px-3 py-2 text-xs shadow-xl">
        <div className="font-semibold">{datum.symbol}</div>
        <div className="text-muted-foreground">
          {t("analytics.screener.tooltip.change", { value: formatPercent(datum.change) })}
        </div>
        <div className="text-muted-foreground">
          {t("analytics.screener.tooltip.volume", { value: formatCompact(datum.volume) })}
        </div>
        <div className="text-muted-foreground">
          {t("analytics.screener.tooltip.price", { value: formatCurrency(datum.price) })}
        </div>
      </div>
    );
  };

  function finalizedHeightHint(
    finalizedHeight: number | undefined,
    sealedHeight: number,
    translate: typeof t
  ) {
    if (finalizedHeight === undefined) return undefined;
    const delta = sealedHeight - finalizedHeight;
    if (delta < 0) return undefined;
    return translate("analytics.flow.finalizedHeightHint", {
      blocks: delta,
    });
  }

  const connectionSource =
    snapshot?.snapshot?.feedSource?.toUpperCase?.() || feedSource || t("analytics.status.direct");
  const statusLabel =
    connected || snapshot?.snapshot
      ? t("analytics.status.connected", { source: connectionSource })
      : t("analytics.status.connecting");
  const updatedLabel = snapshot?.snapshot?.generatedAt
    ? t("analytics.updated", {
        time: new Date(snapshot.snapshot.generatedAt).toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
      })
    : null;

  const topMoverPrimary = topMovers[0];
  const automationCount = automationSignals.length;
  const finalizationLag = flowNetwork?.finalizationLag;
  const settlementTone: GlanceTone =
    finalizationLag === undefined
      ? "neutral"
      : finalizationLag <= 2
      ? "positive"
      : "warning";
  const settlementValue =
    finalizationLag === undefined
      ? "—"
      : finalizationLag <= 2
      ? t("analytics.glance.settlement.ok")
      : t("analytics.glance.settlement.delay", {
          blocks: finalizationLag.toLocaleString(),
        });

  const glanceCards: { key: string; label: string; value: string; meta: string; tone: GlanceTone }[] = [
    {
      key: "tracked",
      label: t("analytics.glance.trackedPairs"),
      value: snapshot?.snapshot?.totalSymbols
        ? snapshot.snapshot.totalSymbols.toLocaleString()
        : "—",
      meta:
        snapshot?.snapshot?.totalSymbols
          ? t("analytics.glance.trackedPairs.meta")
          : t("analytics.state.loading"),
      tone: "neutral",
    },
    {
      key: "topMover",
      label: t("analytics.glance.topMover"),
      value: topMoverPrimary?.symbol ?? "—",
      meta:
        topMoverPrimary !== undefined
          ? t("analytics.glance.topMover.meta", {
              change: formatPercent(topMoverPrimary.change),
              volume: formatCompact(topMoverPrimary.volume),
            })
          : t("analytics.state.loading"),
      tone:
        topMoverPrimary && typeof topMoverPrimary.change === "number"
          ? topMoverPrimary.change >= 0
            ? "positive"
            : "warning"
          : "neutral",
    },
    {
      key: "automation",
      label: t("analytics.glance.automation"),
      value: automationCount ? automationCount.toString() : "0",
      meta: t("analytics.glance.automation.meta"),
      tone: automationCount > 0 ? "positive" : "neutral",
    },
    {
      key: "settlement",
      label: t("analytics.glance.settlement"),
      value: settlementValue,
      meta:
        finalizationLag === undefined
          ? t("analytics.state.loading")
          : t("analytics.glance.settlement.meta"),
      tone: settlementTone,
    },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-slate-950 text-slate-100">
      <Navbar />
      <main className="relative flex-1 overflow-hidden">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(56,189,248,0.12),transparent_55%)]" />
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_bottom,_rgba(14,165,233,0.06),transparent_60%)]" />
        <div className="relative z-10 mx-auto w-full max-w-6xl px-6 pb-24 pt-20 space-y-12">
          <section className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-slate-900/90 via-slate-950 to-slate-950 p-8 shadow-2xl">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,_rgba(59,130,246,0.2),transparent_55%)]" />
            <div className="absolute inset-y-0 right-0 w-1/2 translate-x-1/4 bg-[radial-gradient(circle_at_top,_rgba(14,116,144,0.25),transparent_65%)] blur-3xl" />
            <div className="relative flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
              <div className="space-y-4 md:max-w-3xl">
                <span className="inline-flex w-fit items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-semibold uppercase tracking-[0.35em] text-sky-200">
                  {statusLabel}
                </span>
                <h1 className="text-4xl font-bold leading-tight md:text-5xl">
                  {t("analytics.heading")}
                </h1>
                <p className="text-lg text-slate-300">
                  {t("analytics.subheading")}
                </p>
              </div>
              <div className="flex flex-col gap-3 text-sm text-slate-300 md:items-end">
                {updatedLabel ? (
                  <span className="text-xs font-medium uppercase tracking-wide text-slate-400">
                    {updatedLabel}
                  </span>
                ) : null}
                <div className="flex flex-wrap gap-3">
                  <Button
                    asChild
                    variant="outline"
                    className="border-slate-700 bg-slate-900/40 text-slate-100 hover:bg-slate-900"
                  >
                    <Link to="/learn">{t("analytics.backToLearning")}</Link>
                  </Button>
                  <Button asChild className="btn-primary px-6 py-3 text-base shadow-lg">
                    <Link to="/trading" className="flex items-center gap-2">
                      {t("analytics.market.cta")}
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </Button>
                </div>
              </div>
            </div>
            <div className="relative mt-10 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {glanceCards.map((card) => {
                const toneClass =
                  card.tone === "positive"
                    ? "text-emerald-300"
                    : card.tone === "warning"
                    ? "text-amber-300"
                    : "text-white";
                return (
                  <div
                    key={card.key}
                    className="group relative overflow-hidden rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur transition-transform duration-300 hover:-translate-y-1 hover:border-sky-400/40"
                  >
                    <div className="absolute inset-0 bg-[linear-gradient(135deg,rgba(56,189,248,0.15),transparent)] opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
                    <div className="relative space-y-2">
                      <div className="text-xs font-semibold uppercase tracking-wide text-slate-300/80">
                        {card.label}
                      </div>
                      <div className={`text-3xl font-bold ${toneClass}`}>{card.value}</div>
                      <div className="text-xs text-slate-400">{card.meta}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="crypto-card rounded-2xl border-white/10 bg-slate-900/60 p-6 space-y-6">
            <header className="flex flex-col gap-2">
              <h2 className="text-2xl font-semibold">{t("analytics.section.movers")}</h2>
              <p className="text-sm text-slate-300">{t("analytics.section.movers.desc")}</p>
            </header>
            {isLoading && topMovers.length === 0 ? (
              <p className="text-sm text-slate-400">{t("analytics.state.loading")}</p>
            ) : (
              <ChartContainer config={chartConfig} className="w-full">
                <BarChart data={topMovers}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border)/0.3)" />
                  <XAxis dataKey="symbol" tickLine={false} axisLine={false} />
                  <YAxis
                    tickFormatter={(value) => `${value > 0 ? "+" : ""}${value}`}
                    axisLine={false}
                    width={40}
                  />
                  <ChartTooltip
                    cursor={{ fill: "hsl(var(--muted)/0.3)" }}
                    content={<ChartTooltipContent labelFormatter={(value) => value} />}
                  />
                  <Bar dataKey="change" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ChartContainer>
            )}
          </section>

          <section className="grid gap-6 md:grid-cols-[2fr_1fr]">
            <div className="crypto-card rounded-2xl border-white/10 bg-slate-900/60 p-6 space-y-4">
              <header>
                <h2 className="text-xl font-semibold">{t("analytics.section.heatmap")}</h2>
                <p className="text-sm text-slate-300">{t("analytics.section.heatmap.desc")}</p>
              </header>
              {isLoading && heatmapAssets.length === 0 ? (
                <p className="text-sm text-slate-400">{t("analytics.state.loading")}</p>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {heatmapAssets.map((asset) => (
                    <div
                      key={asset.symbol}
                      className="rounded-xl border border-white/20 p-4 shadow-sm backdrop-blur-sm"
                      style={{ background: heatmapColor(asset.change) }}
                    >
                      <div className="flex items-center justify-between">
                        <div className="text-lg font-semibold text-white/90">{asset.symbol}</div>
                        <div className="text-sm font-mono text-white/90">
                          {formatPercent(asset.change)}
                        </div>
                      </div>
                      <div className="mt-2 text-xs text-white/80">
                        {t("analytics.heatmap.price", { price: formatCurrency(asset.price) })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="crypto-card rounded-2xl border-white/10 bg-slate-900/60 p-6 space-y-4">
              <header>
                <h2 className="text-xl font-semibold">{t("analytics.section.alerts")}</h2>
                <p className="text-sm text-slate-300">{t("analytics.section.alerts.desc")}</p>
              </header>
              {alertCandidates.length === 0 ? (
                <div className="flex flex-col items-center gap-2 text-sm text-slate-400">
                  <AlertTriangle className="h-8 w-8 text-slate-500" />
                  {t("analytics.state.noAlerts")}
                </div>
              ) : (
                <div className="space-y-3">
                  {alertCandidates.map((asset) => (
                    <div
                      key={asset.symbol}
                      className="flex items-center justify-between rounded-lg border border-white/20 bg-white/5 px-3 py-2"
                    >
                      <div>
                        <div className="font-semibold">{asset.symbol}</div>
                        <div className="text-xs text-slate-300">
                          {t("analytics.alerts.volume", { volume: formatCompact(asset.volume) })}
                        </div>
                      </div>
                      <div
                        className={`text-sm font-semibold ${
                          asset.change >= 0 ? "text-emerald-400" : "text-orange-400"
                        }`}
                      >
                        {formatPercent(asset.change)}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          <section className="crypto-card rounded-2xl border-white/10 bg-slate-900/60 p-6 space-y-4">
            <header>
              <h2 className="text-xl font-semibold">{t("analytics.section.automation")}</h2>
              <p className="text-sm text-slate-300">{t("analytics.section.automation.desc")}</p>
            </header>
            {automationSignals.length === 0 ? (
              <div className="flex flex-col items-center gap-2 text-sm text-slate-400">
                <AlertTriangle className="h-8 w-8 text-slate-500" />
                {t("analytics.state.noAutomation")}
              </div>
            ) : (
              <div className="space-y-3">
                {automationSignals.map((signal) => (
                  <div
                    key={`${signal.symbol}-${signal.recommendedBadge}`}
                    className="space-y-3 rounded-lg border border-white/20 bg-white/5 p-4"
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <div className="text-lg font-semibold">{signal.symbol}</div>
                          <Badge variant={automationSeverityVariant(signal.severity)}>
                            {automationSeverityLabel(signal.severity)}
                          </Badge>
                        </div>
                        <div className="text-xs text-slate-300">
                          {t("analytics.alerts.volume", { volume: formatCompact(signal.volume) })}
                        </div>
                      </div>
                      <div
                        className={`text-sm font-semibold ${
                          signal.change >= 0 ? "text-emerald-400" : "text-orange-400"
                        }`}
                      >
                        {formatPercent(signal.change)}
                      </div>
                    </div>
                    <div className="grid gap-2 sm:grid-cols-[1.3fr_1fr] sm:items-center">
                      <div className="text-sm text-slate-300">{signal.reason}</div>
                      <div className="flex flex-wrap items-center justify-start gap-2 sm:justify-end">
                        <Badge variant="secondary">{automationBadgeLabel(signal.recommendedBadge)}</Badge>
                        <span className="text-xs uppercase tracking-wide text-slate-400">
                          {automationActionLabel(signal.suggestedAction)}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="crypto-card rounded-2xl border-white/10 bg-slate-900/60 p-6 space-y-4">
            <header>
              <h2 className="text-xl font-semibold">{t("analytics.section.automationHistory")}</h2>
              <p className="text-sm text-slate-300">{t("analytics.section.automationHistory.desc")}</p>
            </header>
            {historyError ? (
              <p className="text-sm text-orange-300">
                {t("analytics.state.historyError")}
                {historyErrorObj instanceof Error ? ` (${historyErrorObj.message})` : null}
              </p>
            ) : historyLoading ? (
              <p className="text-sm text-slate-400">{t("analytics.state.loading")}</p>
            ) : automationTimeline.length === 0 ? (
              <p className="text-sm text-slate-400">{t("analytics.state.noAutomationHistory")}</p>
            ) : (
              <div className="space-y-3">
                {automationTimeline.map((point) => {
                  const badgeEntries = Object.entries(point.badges).sort((a, b) => b[1] - a[1]);
                  const topBadge = badgeEntries[0]?.[0];
                  const topBadgeCount = badgeEntries[0]?.[1] ?? 0;
                  const remainingBadges = badgeEntries.slice(1, 3);
                  return (
                    <div key={point.generatedAt} className="rounded-lg border border-white/20 bg-white/5 p-4">
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                        <div className="text-sm text-slate-300">{formatTimestamp(point.generatedAt)}</div>
                        <div className="text-xs uppercase tracking-wide text-slate-400">
                          {t("analytics.automationHistory.source", { count: point.automationCount })}
                        </div>
                      </div>
                      <div className="mt-2 grid gap-3 sm:grid-cols-[1.8fr_1fr] sm:items-center">
                        <div className="space-y-2 text-sm text-slate-300">
                          <div>
                            {t("analytics.automationHistory.severity", {
                              low: point.severity.low,
                              medium: point.severity.medium,
                              high: point.severity.high,
                            })}
                          </div>
                          {point.topSymbols.length ? (
                            <div>
                              {t("analytics.automationHistory.symbols", {
                                symbols: point.topSymbols.join(", "),
                              })}
                            </div>
                          ) : null}
                        </div>
                        <div className="flex flex-wrap items-center justify-start gap-2 sm:justify-end">
                          {topBadge ? (
                            <Badge variant="secondary">
                              {automationBadgeLabel(topBadge)} · {topBadgeCount}
                            </Badge>
                          ) : null}
                          {remainingBadges.map(([badge, count]) => (
                            <Badge key={badge} variant="outline">
                              {automationBadgeLabel(badge)} · {count}
                            </Badge>
                          ))}
                        </div>
                      </div>
                      {point.awards.length ? (
                        <div className="mt-3 space-y-2 border-t border-white/10 pt-3">
                          <div className="text-xs uppercase tracking-wide text-slate-400">
                            {t("analytics.automationHistory.awardsHeading", { count: point.awards.length })}
                          </div>
                          <div className="grid gap-2">
                            {point.awards.map((award) => (
                              <div
                                key={`${point.generatedAt}-${award.badge}-${award.awardPeriod}`}
                                className="space-y-1 rounded-lg border border-white/15 bg-slate-950/50 p-3 text-xs text-slate-300"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <Badge variant="secondary">{automationBadgeLabel(award.badge)}</Badge>
                                  <span className="text-[11px] text-slate-400">
                                    {t("analytics.automationHistory.awardRecipients", { count: award.recipientCount })}
                                  </span>
                                </div>
                                <div>
                                  {award.reason
                                    ? t("analytics.automationHistory.awardReason", { reason: award.reason })
                                    : t("analytics.automationHistory.awardDefaultReason")}
                                </div>
                                <div className="text-[10px] text-slate-400">
                                  {t("analytics.automationHistory.awardMinted", {
                                    minted: award.mintedCount ?? 0,
                                    queued: award.recipientCount ?? 0,
                                  })}
                                </div>
                                {Array.isArray(award.reasons) && award.reasons.length > 1 ? (
                                  <div className="text-[10px] text-slate-400">
                                    {t("analytics.automationHistory.awardReasonsList", {
                                      reasons: award.reasons.slice(0, 3).join(" · "),
                                    })}
                                  </div>
                                ) : null}
                                {award.topSymbol ? (
                                  <div className="text-[10px] text-slate-400">
                                    {t("analytics.automationHistory.awardTopSymbol", { symbol: award.topSymbol })}
                                  </div>
                                ) : null}
                                {award.lastMintedAt ? (
                                  <div className="text-[10px] text-slate-500">
                                    {t("analytics.automationHistory.awardLastMinted", {
                                      time: formatTimestamp(award.lastMintedAt),
                                    })}
                                  </div>
                                ) : null}
                                <div className="text-[10px] text-slate-400">
                                  {t("analytics.automationHistory.awardPeriod", { period: award.awardPeriod })}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="crypto-card rounded-2xl border-white/10 bg-slate-900/60 p-6 space-y-4">
            <header>
              <h2 className="text-xl font-semibold">{t("analytics.section.volume")}</h2>
              <p className="text-sm text-slate-300">{t("analytics.section.volume.desc")}</p>
            </header>
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead>
                  <tr className="text-left text-slate-400">
                    <th className="py-2 pr-4 font-medium">{t("analytics.table.symbol")}</th>
                    <th className="py-2 pr-4 font-medium">{t("analytics.table.price")}</th>
                    <th className="py-2 pr-4 font-medium">{t("analytics.table.change")}</th>
                    <th className="py-2 font-medium">{t("analytics.table.volume")}</th>
                  </tr>
                </thead>
                <tbody>
                  {isLoading && volumeLeaders.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-4 text-center text-slate-400">
                        {t("analytics.state.loading")}
                      </td>
                    </tr>
                  ) : (
                    volumeLeaders.map((asset) => (
                      <tr key={asset.symbol} className="border-t border-white/10">
                        <td className="py-3 pr-4 font-semibold">{asset.symbol}</td>
                        <td className="py-3 pr-4">{formatCurrency(asset.price)}</td>
                        <td
                          className={`py-3 pr-4 font-medium ${
                            asset.change >= 0 ? "text-emerald-400" : "text-orange-400"
                          }`}
                        >
                          {formatPercent(asset.change)}
                        </td>
                        <td className="py-3">{formatCompact(asset.volume)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section className="crypto-card rounded-2xl border-white/10 bg-slate-900/60 p-6 space-y-4">
            <header>
              <h2 className="text-xl font-semibold">{t("analytics.section.flow")}</h2>
              <p className="text-sm text-slate-300">{t("analytics.section.flow.desc")}</p>
            </header>
            {flowCards.length === 0 ? (
              <p className="text-sm text-slate-400">
                {flowLoading ? t("analytics.state.loading") : t("analytics.state.unavailableFlow")}
              </p>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {flowCards.map((card) => (
                  <div key={card.key} className="rounded-lg border border-white/15 bg-white/5 p-4">
                    <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                      {card.label}
                    </div>
                    <div className="mt-2 text-2xl font-semibold text-white">{card.value}</div>
                    {card.hint ? <div className="mt-1 text-xs text-slate-400">{card.hint}</div> : null}
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="crypto-card rounded-2xl border-white/10 bg-slate-900/60 p-6 space-y-4">
            <header>
              <h2 className="text-xl font-semibold">{t("analytics.section.screener")}</h2>
              <p className="text-sm text-slate-300">{t("analytics.section.screener.desc")}</p>
            </header>
            {!hasScreenerData ? (
              <p className="text-sm text-slate-400">{t("analytics.state.loading")}</p>
            ) : (
              <ChartContainer config={screenerConfig} className="min-h-[320px] w-full">
                <ScatterChart margin={{ top: 16, right: 24, left: 0, bottom: 16 }}>
                  <CartesianGrid stroke="hsl(var(--border)/0.2)" strokeDasharray="4 4" />
                  <XAxis
                    type="number"
                    dataKey="change"
                    tickFormatter={(value) => `${value > 0 ? "+" : ""}${value.toFixed(1)}%`}
                    domain={["auto", "auto"]}
                    axisLine={false}
                    tickLine={false}
                    label={{
                      value: t("analytics.screener.axis.change"),
                      position: "insideBottom",
                      offset: -8,
                    }}
                  />
                  <YAxis
                    type="number"
                    dataKey="volume"
                    tickFormatter={(value) => formatCompact(value)}
                    width={70}
                    axisLine={false}
                    tickLine={false}
                    label={{
                      value: t("analytics.screener.axis.volume"),
                      angle: -90,
                      position: "insideLeft",
                    }}
                  />
                  <ZAxis dataKey="price" range={[60, 220]} name="price" />
                  <ChartTooltip
                    cursor={{ stroke: "hsl(var(--muted)/0.6)", strokeDasharray: "4 4" }}
                    content={renderScreenerTooltip}
                  />
                  <Scatter name="gainers" data={screenerBuckets.gainers} fill="var(--color-gainers)" />
                  <Scatter name="losers" data={screenerBuckets.losers} fill="var(--color-losers)" />
                  <Scatter name="liquidity" data={screenerBuckets.liquidity} fill="var(--color-liquidity)" />
                </ScatterChart>
              </ChartContainer>
            )}
          </section>

          <section className="crypto-card rounded-2xl border-white/10 bg-slate-900/60 p-6 space-y-4">
            <header>
              <h2 className="text-xl font-semibold">{t("analytics.section.trending")}</h2>
              <p className="text-sm text-slate-300">{t("analytics.section.trending.desc")}</p>
            </header>
            {trending.length === 0 ? (
              <p className="text-sm text-slate-400">
                {trendingLoading ? t("analytics.state.loading") : t("analytics.state.unavailable")}
              </p>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {trending.map((item, index) => (
                  <div
                    key={`${item.symbol}-${index}`}
                    className="flex items-center gap-3 rounded-lg border border-white/20 bg-white/5 p-3"
                  >
                    {item.thumb ? (
                      <img
                        src={item.thumb}
                        alt={item.symbol}
                        className="h-10 w-10 rounded-full border border-white/30 object-cover"
                      />
                    ) : (
                      <div className="flex h-10 w-10 items-center justify-center rounded-full border border-white/30 text-sm font-semibold">
                        {item.symbol.slice(0, 3)}
                      </div>
                    )}
                    <div className="flex-1">
                      <div className="font-semibold">{item.name}</div>
                      <div className="text-xs uppercase text-slate-400">{item.symbol}</div>
                    </div>
                    {typeof item.rank === "number" ? (
                      <div className="text-xs text-slate-400">#{item.rank}</div>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default AnalyticsPage;
