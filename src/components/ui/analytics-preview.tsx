import { Link } from "react-router-dom";
import { ArrowRight, Activity, TrendingUp, Gauge } from "lucide-react";
import { useAnalyticsDashboard } from "@/hooks/use-analytics-dashboard";
import { useI18n } from "@/context/i18n-context";
import { cn } from "@/lib/utils";

type AnalyticsPreviewProps = {
  variant?: "full" | "sidebar";
  className?: string;
};

const AnalyticsPreview = ({ variant = "full", className }: AnalyticsPreviewProps) => {
  const { t } = useI18n();
  const { data, isLoading, isError } = useAnalyticsDashboard();

  const translate = (key: string, fallback: string) => {
    try {
      const value = t(key as any);
      return value === key ? fallback : value;
    } catch {
      return fallback;
    }
  };

  const topGainer = data?.topGainers?.[0];
  const topLoser = data?.topLosers?.[0];
  const automation = data?.automationMetadata?.[0];
  const flowNetwork = data?.flowNetwork;

  const baseClasses = variant === "sidebar"
    ? "crypto-card space-y-4"
    : "crypto-card p-6 space-y-6";

  const title = variant === "sidebar"
    ? translate("analytics.preview.sidebarTitle", "Realtime Flow Signals")
    : translate("analytics.preview.title", "Flow Market Intelligence Snapshot");

  const description = variant === "sidebar"
    ? translate("analytics.preview.sidebarDesc", "Badge automation triggers, Flow health, and market movers in one glance.")
    : translate("analytics.preview.desc", "Get a quick read on the strongest moves, badge automations, and Flow network status.");

  const renderMetric = (label: string, value: string | null, hint?: string | null) => (
    <div className="flex flex-col">
      <span className="text-xs uppercase tracking-wide text-muted-foreground">{label}</span>
      <span className="text-base font-semibold">{value ?? "—"}</span>
      {hint ? <span className="text-[11px] text-muted-foreground/80">{hint}</span> : null}
    </div>
  );

  const statusLabel = flowNetwork?.sealedHeight
    ? translate("analytics.preview.height", `#${flowNetwork.sealedHeight.toLocaleString()}`)
    : null;

  return (
    <div className={cn(baseClasses, className)}>
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1">
          <h3 className="text-xl font-semibold flex items-center gap-2">
            <Activity className="h-5 w-5 text-primary" />
            {title}
          </h3>
          <p className="text-sm text-muted-foreground max-w-prose">{description}</p>
        </div>
        <Link to="/analytics" className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
            {translate("analytics.preview.cta", "Open analytics")}
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      <div className={cn("grid gap-4", variant === "sidebar" ? "grid-cols-1" : "grid-cols-2 md:grid-cols-4")}>
        <div className="rounded-xl border border-border/30 bg-background/60 p-4 shadow-sm">
          <div className="flex items-center gap-2 text-xs uppercase tracking-wide text-muted-foreground">
            <TrendingUp className="h-4 w-4 text-secondary" />
            {translate("analytics.preview.topGainer", "Top gainer")}
          </div>
          {isLoading ? (
            <p className="mt-3 text-sm text-muted-foreground">{translate("analytics.preview.loading", "Loading analytics...")}</p>
          ) : isError ? (
            <p className="mt-3 text-sm text-muted-foreground">{translate("analytics.preview.error", "Unable to load analytics")}</p>
          ) : (
            <div className="mt-3 space-y-1">
              <div className="text-lg font-semibold">{topGainer?.symbol ?? "—"}</div>
              <div className="text-sm text-muted-foreground">{topGainer ? `${topGainer.change.toFixed(2)}%` : translate("analytics.preview.noData", "No data yet")}</div>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-border/30 bg-background/60 p-4 shadow-sm">
          <div className="flex items-center gap-2 text-xs uppercase tracking-wide text-muted-foreground">
            <ArrowRight className="h-4 w-4 text-destructive" />
            {translate("analytics.preview.topLoser", "Top decliner")}
          </div>
          {isLoading ? (
            <p className="mt-3 text-sm text-muted-foreground">{translate("analytics.preview.loading", "Loading analytics...")}</p>
          ) : isError ? (
            <p className="mt-3 text-sm text-muted-foreground">{translate("analytics.preview.error", "Unable to load analytics")}</p>
          ) : (
            <div className="mt-3 space-y-1">
              <div className="text-lg font-semibold">{topLoser?.symbol ?? "—"}</div>
              <div className="text-sm text-muted-foreground">{topLoser ? `${topLoser.change.toFixed(2)}%` : translate("analytics.preview.noData", "No data yet")}</div>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-border/30 bg-background/60 p-4 shadow-sm">
          <div className="flex items-center gap-2 text-xs uppercase tracking-wide text-muted-foreground">
            <Gauge className="h-4 w-4 text-accent" />
            {translate("analytics.preview.automation", "Automation highlight")}
          </div>
          {isLoading ? (
            <p className="mt-3 text-sm text-muted-foreground">{translate("analytics.preview.loading", "Loading analytics...")}</p>
          ) : isError ? (
            <p className="mt-3 text-sm text-muted-foreground">{translate("analytics.preview.error", "Unable to load analytics")}</p>
          ) : (
            <div className="mt-3 space-y-1">
              <div className="text-lg font-semibold">{automation?.recommendedBadge ? translate(`analytics.automation.badge.${automation.recommendedBadge}`, automation.recommendedBadge) : "—"}</div>
              <div className="text-sm text-muted-foreground">
                {automation
                  ? translate(
                      "analytics.preview.automationHint",
                      `${automation.symbol}: ${automation.severity.toUpperCase()}`
                    )
                  : translate("analytics.preview.noData", "No data yet")}
              </div>
            </div>
          )}
        </div>

        {variant === "full" ? (
          <div className="rounded-xl border border-border/30 bg-background/60 p-4 shadow-sm">
            <div className="flex items-center gap-2 text-xs uppercase tracking-wide text-muted-foreground">
              <Activity className="h-4 w-4 text-primary" />
              {translate("analytics.preview.flowStatus", "Flow status")}
            </div>
            {isLoading ? (
              <p className="mt-3 text-sm text-muted-foreground">{translate("analytics.preview.loading", "Loading analytics...")}</p>
            ) : isError ? (
              <p className="mt-3 text-sm text-muted-foreground">{translate("analytics.preview.error", "Unable to load analytics")}</p>
            ) : (
              <div className="mt-3 space-y-2 text-sm text-muted-foreground">
                {renderMetric(translate("analytics.preview.sealedHeight", "Sealed height"), statusLabel, flowNetwork?.sealedTimestamp ?? null)}
                {renderMetric(
                  translate("analytics.preview.finalizationLag", "Finalization lag"),
                  flowNetwork?.finalizationLag !== undefined
                    ? translate("analytics.preview.blocks", `${flowNetwork.finalizationLag} blocks`)
                    : null
                )}
              </div>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
};

export default AnalyticsPreview;
