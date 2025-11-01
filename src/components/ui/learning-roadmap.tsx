import { ArrowRight, LineChart, Trophy, Zap, Crown, Lock, Sparkles, ShieldCheck, Rocket, BarChart3, Radar } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { motion, useScroll, useTransform, useInView, useSpring, useReducedMotion, useMotionValue } from "framer-motion";
import { useRef, useState, useEffect, useMemo, type CSSProperties } from "react";
import { useAuth } from "@/context/auth-context";
import { useI18n } from '@/context/i18n-context';
import { useLearning } from '@/context/learning-context';
import { useAnalyticsDashboard } from "@/hooks/use-analytics-dashboard";

interface RoadmapLevelConfig {
  level: string;
  icon: LucideIcon;
  title: string;
  description: string;
  topics: string[];
  duration: string;
  badgeColor: string;
  gradientColor: string;
  isActive: boolean;
  percentage: number;
  ctaHref?: string | { active: string; locked?: string };
  ctaLabels?: { active: string; locked?: string };
}

type RoadmapHoverTheme = {
  accent: string;
  soft: string;
  glow: string;
  iconGradient: string;
  iconGlow: string;
  iconBorder: string;
  surface: string;
  companionSurface: string;
  companionBorder: string;
  blob: string;
};

const ROADMAP_HOVER_THEMES: RoadmapHoverTheme[] = [
  {
    accent: "rgba(129,140,248,0.85)",
    soft: "rgba(129,140,248,0.18)",
    glow: "0 38px 120px rgba(129,140,248,0.45)",
    iconGradient: "linear-gradient(135deg, rgba(124,58,237,1) 0%, rgba(56,189,248,0.9) 100%)",
    iconGlow: "0 26px 70px rgba(124,58,237,0.5)",
    iconBorder: "rgba(124,58,237,0.55)",
    surface: "rgba(18,24,41,0.88)",
    companionSurface: "rgba(10,14,26,0.9)",
    companionBorder: "rgba(129,140,248,0.35)",
    blob: "rgba(124,58,237,0.35)"
  },
  {
    accent: "rgba(56,189,248,0.9)",
    soft: "rgba(56,189,248,0.16)",
    glow: "0 38px 120px rgba(56,189,248,0.42)",
    iconGradient: "linear-gradient(135deg, rgba(14,165,233,1) 0%, rgba(59,130,246,1) 100%)",
    iconGlow: "0 24px 68px rgba(56,189,248,0.5)",
    iconBorder: "rgba(56,189,248,0.5)",
    surface: "rgba(7,19,35,0.9)",
    companionSurface: "rgba(8,15,26,0.9)",
    companionBorder: "rgba(56,189,248,0.35)",
    blob: "rgba(56,189,248,0.35)"
  },
  {
    accent: "rgba(236,72,153,0.85)",
    soft: "rgba(236,72,153,0.18)",
    glow: "0 38px 120px rgba(236,72,153,0.38)",
    iconGradient: "linear-gradient(135deg, rgba(244,114,182,1) 0%, rgba(167,139,250,1) 100%)",
    iconGlow: "0 24px 68px rgba(236,72,153,0.48)",
    iconBorder: "rgba(236,72,153,0.5)",
    surface: "rgba(24,16,32,0.9)",
    companionSurface: "rgba(24,16,32,0.9)",
    companionBorder: "rgba(236,72,153,0.32)",
    blob: "rgba(236,72,153,0.32)"
  },
  {
    accent: "rgba(251,191,36,0.94)",
    soft: "rgba(251,191,36,0.2)",
    glow: "0 38px 120px rgba(251,191,36,0.42)",
    iconGradient: "linear-gradient(135deg, rgba(251,191,36,1) 0%, rgba(249,115,22,1) 100%)",
    iconGlow: "0 26px 72px rgba(252,211,77,0.5)",
    iconBorder: "rgba(251,191,36,0.5)",
    surface: "rgba(28,20,12,0.92)",
    companionSurface: "rgba(28,20,12,0.92)",
    companionBorder: "rgba(251,191,36,0.34)",
    blob: "rgba(245,158,11,0.32)"
  }
];

const LearningRoadmap = () => {
  const containerRef = useRef(null);
  const journeyRef = useRef(null);
  const { user } = useAuth();
  const { t } = useI18n();
  const { moduleProgress, moduleTestResults } = useLearning();
  const analyticsQuery = useAnalyticsDashboard();

  const safeTranslate = (key: string, fallback: string) => {
    const value = t(key);
    return value === key ? fallback : value;
  };
  const prefersReducedMotion = useReducedMotion();
  const STORAGE_KEY = "cv-roadmap-geometry-v2";

  const loadGeometryCache = () => {
    if (typeof window === "undefined") return null;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (error) {
      console.warn("[Roadmap] Failed to parse cached geometry", error);
      return null;
    }
  };

  const saveGeometryCache = (payload: { width: number; connectors: any[]; positions: number[]; actionConnectors?: any[]; actionPositions?: number[] }) => {
    if (typeof window === "undefined") return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch (error) {
      console.warn("[Roadmap] Failed to persist geometry cache", error);
    }
  };
  
  // Track when journey section is in view
  const isJourneyInView = useInView(containerRef, { amount: 0.1 });
  
  // Get scroll progress relative to the journey section only
  const { scrollYProgress: journeyProgress } = useScroll({
    target: journeyRef,
    offset: ["start center", "end center"]
  });
  const reducedProgress = useMotionValue(prefersReducedMotion ? 1 : 0);
  useEffect(() => {
    if (prefersReducedMotion) {
      reducedProgress.set(1);
    }
  }, [prefersReducedMotion, reducedProgress]);
  const effectiveJourneyProgress = prefersReducedMotion ? reducedProgress : journeyProgress;
  
  const pathLength = useTransform(effectiveJourneyProgress, [0, 1], [0, 1]);
  const isInView = useInView(containerRef, { once: true, amount: 0.1 });
  
  // Precise icon activation based on scroll progress - triggers exactly when line touches icon
  const getIconActivation = (index: number) => {
    // If we measured icon positions, use them for precise activation based on actual tip position
    if ((iconPositions || []).length === roadmapLevels.length && iconPositions[index] != null) {
      const pos = iconPositions[index];
      // small threshold to make activation feel natural
      const delta = 0.03;
      return useTransform(effectiveJourneyProgress, [Math.max(0, pos - delta), Math.min(1, pos)], [0, 1]);
    }

    // Fallback to equal-step positions if measurements aren't ready
    const stepSize = 1 / (roadmapLevels.length - 1);
    const iconPosition = index * stepSize;
    return useTransform(effectiveJourneyProgress, [iconPosition - 0.05, iconPosition], [0, 1]);
  };

  // Get current line progress for precise positioning
  const lineProgress = useTransform(effectiveJourneyProgress, [0, 1], [0, 100]);
  // Compute integrated progress per level from moduleProgress (current app ships modules 1-4 as Beginner path)
  const levelProgress = useMemo(() => {
    // helper to average lesson completion across a set of module IDs
    const avgPct = (ids: string[]) => {
      if (!ids.length) return 0;
      const vals = ids.map(id => {
        const m = moduleProgress[id];
        if (!m || !m.totalLessons) return 0;
        return Math.min(100, Math.round((m.lessonsCompleted / m.totalLessons) * 100));
      });
      const sum = vals.reduce((a,b)=>a+b,0);
      return Math.round(sum / ids.length);
    };
    // current mapping: 1-4 beginner; placeholders for future tiers (5-8, 9-12, 13-16)
    const beginner = avgPct(['1','2','3','4']);
    const intermediate = avgPct(['5','6','7','8']);
    const advanced = avgPct(['9','10','11','12']);
    const expert = avgPct(['13','14','15','16']);
    return { beginner, intermediate, advanced, expert };
  }, [moduleProgress]);

  // Gating: each tier unlocks after prior tier's final module test is passed (4, 8, 12)
  const gating = useMemo(() => ({
    beginnerActive: !!user,
    intermediateActive: !!moduleTestResults['4'],
    advancedActive: !!moduleTestResults['8'],
    expertActive: !!moduleTestResults['12']
  }), [user, moduleTestResults]);

  const roadmapLevels: RoadmapLevelConfig[] = [
    {
      level: t('learn.level.beginner'),
      icon: Zap,
      title: t('learn.level.beginner.title'),
      description: t('learn.level.beginner.desc'),
      topics: [t('learn.level.beginner.topic1'), t('learn.level.beginner.topic2'), t('learn.level.beginner.topic3'), t('learn.level.beginner.topic4')],
      duration: t('learn.level.beginner.duration'),
      badgeColor: "bg-accent/20 text-accent border-accent/30",
      gradientColor: "from-accent/20 to-accent/5",
      isActive: gating.beginnerActive,
      percentage: gating.beginnerActive ? levelProgress.beginner : 0
    },
    {
      level: t('learn.level.intermediate'),
      icon: LineChart,
      title: t('learn.level.intermediate.title'),
      description: t('learn.level.intermediate.desc'),
      topics: [t('learn.level.intermediate.topic1'), t('learn.level.intermediate.topic2'), t('learn.level.intermediate.topic3'), t('learn.level.intermediate.topic4')],
      duration: t('learn.level.intermediate.duration'),
      badgeColor: "bg-primary/20 text-primary border-primary/30",
      gradientColor: "from-primary/20 to-primary/5",
      isActive: gating.intermediateActive,
      percentage: gating.intermediateActive ? levelProgress.intermediate : 0,
      ctaHref: { active: "/analytics", locked: "/learn/intermediate" },
      ctaLabels: { active: t('roadmap.analyticsCtaActive'), locked: t('roadmap.analyticsCtaLocked') }
    },
    {
      level: t('learn.level.advanced'),
      icon: Trophy,
      title: t('learn.level.advanced.title'),
      description: t('learn.level.advanced.desc'),
      topics: [t('learn.level.advanced.topic1'), t('learn.level.advanced.topic2'), t('learn.level.advanced.topic3'), t('learn.level.advanced.topic4')],
      duration: t('learn.level.advanced.duration'),
      badgeColor: "bg-secondary/20 text-secondary border-secondary/30",
      gradientColor: "from-secondary/20 to-secondary/5",
      isActive: gating.advancedActive,
      percentage: gating.advancedActive ? levelProgress.advanced : 0,
      ctaHref: { active: "/workspace", locked: "/learn" },
      ctaLabels: { active: t('roadmap.devCtaActive'), locked: t('roadmap.devCtaLocked') }
    },
    {
      level: t('learn.level.expert'),
      icon: Crown,
      title: t('learn.level.expert.title'),
      description: t('learn.level.expert.desc'),
      topics: [t('learn.level.expert.topic1'), t('learn.level.expert.topic2'), t('learn.level.expert.topic3'), t('learn.level.expert.topic4')],
      duration: t('learn.level.expert.duration'),
      badgeColor: "bg-gradient-to-r from-yellow-400/20 to-orange-500/20 text-yellow-600 border-yellow-400/30",
      gradientColor: "from-yellow-400/20 to-orange-500/5",
      isActive: gating.expertActive,
      percentage: gating.expertActive ? levelProgress.expert : 0,
      ctaHref: { active: "/lab", locked: "/learn" },
      ctaLabels: { active: t('roadmap.labCtaActive'), locked: t('roadmap.labCtaLocked') }
    }
  ];

  const analyticsData = analyticsQuery.data;
  const topGainer = analyticsData?.topGainers?.[0];
  const topLoser = analyticsData?.topLosers?.[0];
  const automationHighlight = analyticsData?.automationMetadata?.[0];
  const flowNetwork = analyticsData?.flowNetwork;
  const analyticsSnapshot = analyticsData?.snapshot;

  const lastUpdatedLabel = useMemo(() => {
    if (!analyticsSnapshot?.generatedAt) return null;
    try {
      const dt = new Date(analyticsSnapshot.generatedAt);
      if (Number.isNaN(dt.getTime())) return null;
      return new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit" }).format(dt);
    } catch {
      return null;
    }
  }, [analyticsSnapshot?.generatedAt]);

  const snapshotInfoLabel = analyticsSnapshot && lastUpdatedLabel
    ? t('roadmap.analytics.snapshotHint', {
        time: lastUpdatedLabel,
        source: (analyticsSnapshot.feedSource ?? '—').toUpperCase(),
      })
    : t('roadmap.analytics.snapshotPending');

  const formatChange = (value?: number | null) => {
    if (value === undefined || value === null || Number.isNaN(value)) {
      return t('roadmap.analytics.stat.noData');
    }
    const sign = value > 0 ? "+" : "";
    return `${sign}${value.toFixed(2)}%`;
  };

  const flowLagHint = flowNetwork?.finalizationLag != null
    ? t('roadmap.analytics.stat.flowHint', { blocks: flowNetwork.finalizationLag })
    : t('roadmap.analytics.stat.noData');

  const automationBadgeLabel = automationHighlight?.recommendedBadge
    ? safeTranslate(`analytics.automation.badge.${automationHighlight.recommendedBadge}`, automationHighlight.recommendedBadge)
    : "—";

  const automationHint = automationHighlight
    ? [automationHighlight.symbol, automationHighlight.severity?.toUpperCase()].filter(Boolean).join(' • ')
    : t('roadmap.analytics.stat.noData');

  const analyticsStats = [
    {
      key: "gainer",
      label: t('roadmap.analytics.stat.gainer'),
      value: topGainer?.symbol ?? "—",
      hint: topGainer ? formatChange(topGainer.change) : t('roadmap.analytics.stat.noData'),
      tone: topGainer?.change ?? 0,
    },
    {
      key: "loser",
      label: t('roadmap.analytics.stat.loser'),
      value: topLoser?.symbol ?? "—",
      hint: topLoser ? formatChange(topLoser.change) : t('roadmap.analytics.stat.noData'),
      tone: topLoser?.change ?? 0,
    },
    {
      key: "flow",
      label: t('roadmap.analytics.stat.flow'),
      value: flowNetwork?.sealedHeight ? `#${flowNetwork.sealedHeight.toLocaleString()}` : "—",
      hint: flowLagHint,
      tone: 0,
    },
    {
      key: "automation",
      label: t('roadmap.analytics.stat.automation'),
      value: automationBadgeLabel,
      hint: automationHint,
      tone: 0,
    },
  ];

  const liveTradingStats = [
    {
      label: t('roadmap.liveTrading.stat.users'),
      value: "2.4K+",
      hint: t('roadmap.liveTrading.stat.usersHint'),
    },
    {
      label: t('roadmap.liveTrading.stat.speed'),
      value: "≈12 min",
      hint: t('roadmap.liveTrading.stat.speedHint'),
    },
    {
      label: t('roadmap.liveTrading.stat.readiness'),
      value: "93%",
      hint: t('roadmap.liveTrading.stat.readinessHint'),
    },
  ];

  const liveTradingHighlights = [
    { icon: ShieldCheck, label: t('roadmap.liveTrading.highlight1') },
    { icon: Sparkles, label: t('roadmap.liveTrading.highlight2') },
    { icon: Zap, label: t('roadmap.liveTrading.highlight3') },
    { icon: Rocket, label: t('roadmap.liveTrading.highlight4') },
  ];

  const analyticsHighlights = [
    { icon: Radar, label: t('roadmap.analytics.highlight1') },
    { icon: BarChart3, label: t('roadmap.analytics.highlight2') },
    { icon: ShieldCheck, label: t('roadmap.analytics.highlight3') },
  ];

  const workspaceStats = [
    { label: "Workspace Aktif", value: "180+", hint: "Build real-time bersama komunitas" },
    { label: "Template Siap", value: "24", hint: "Dari frontend, backend, hingga Flow" },
    { label: "Kolaborator", value: "1-4 orang", hint: "Undang mentor atau teman dev" },
  ];

  const workspaceHighlights = [
    "Editor VS Code berbasis cloud dengan Flow tools yang sudah terpasang.",
    "Sesi pairing mode untuk debugging dan review langsung.",
    "Integrasi langsung ke modul belajar supaya practice & theory tersinkron.",
    "Auto commit snapshot setiap kali kamu lulus checkpoint penting.",
  ];

  const labStats = [
    { label: "Eksperimen", value: "45+", hint: "Smart contract & DeFi prototype" },
    { label: "Challenge", value: "8", hint: "Weekly Flow + onchain puzzle" },
    { label: "Reward", value: "Badge & $FLOW", hint: "Untuk eksperimen terbaik" },
  ];

  const labHighlights = [
    "Jalankan simulasi transaksi onchain dan cek explorer dalam satu layar.",
    "Deploy contract dengan template Cadence dan otomatis audit linting.",
    "Kolaborasi dengan tim kecil—setiap eksperimen punya log progressnya.",
    "Export hasil ke workspace coding atau kirim ke mentor untuk review.",
  ];

  // Refs for each roadmap item to measure positions for connector SVGs
  const itemRefs = useRef<HTMLDivElement[]>([]);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const actionRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [connectors, setConnectors] = useState<any[]>([]);
  const [actionConnectors, setActionConnectors] = useState<any[]>([]);
  const [iconPositions, setIconPositions] = useState<number[]>([]);
  // we don't need SVG path refs/lengths anymore (connectors are decorative and removed)

  // Lift arrays keep each connector originating near the shared timeline when layout grows vertically.
  const MAIN_CONNECTOR_LIFTS = useMemo(() => [100, 1080, 2360, 3500], []);
  const ACTION_CONNECTOR_LIFTS = useMemo(() => [100, 1140, 2520, 3460], []);
  // Extra trims prevent later branches from overshooting their join highlights.
  const CONNECTOR_EXTRA_TRIMS = useMemo(() => [0, 1000, 2040, 3060], []);
  const ACTION_CONNECTOR_EXTRA_TRIMS = useMemo(() => [0, 1000, 2080, 3120], []);

  // Compute responsive offset in pixels based on container width
  const computeOffsetPx = (containerWidth: number) => {
    if (!containerWidth) return 140; // fallback
    if (containerWidth >= 1400) return 170;
    if (containerWidth >= 1200) return 150;
    if (containerWidth >= 1024) return 130;
    return 90; // smaller screens
  };

  useEffect(() => {
    const container = journeyRef.current as HTMLElement | null;
    if (!container) return;

    let cachedWidth: number | null = null;
    let resizeTimer: number | null = null;
    let rafId: number | null = null;

    const measure = (force = false) => {
      const target = journeyRef.current as HTMLElement | null;
      if (!target) return;
      const containerRect = target.getBoundingClientRect();
      const widthRounded = Math.round(containerRect.width || 0);
      if (!force && cachedWidth !== null && Math.abs(widthRounded - cachedWidth) <= 24) {
        return;
      }

      const centerX = containerRect.width / 2;
      const offsetBase = computeOffsetPx(containerRect.width);
      const newConnectors: any[] = [];
      const newActionConnectors: any[] = [];
      const newIconPositions: number[] = [];

      const VERTICAL_TRIM = 110;
      const ACTION_VERTICAL_TRIM = 150;

      roadmapLevels.forEach((_, index) => {
        const card = itemRefs.current[index];
        if (!card) {
          newConnectors.push(null);
          newActionConnectors.push(null);
          newIconPositions.push(null as any);
          return;
        }

  const cardRect = card.getBoundingClientRect();
  const mainLift = MAIN_CONNECTOR_LIFTS[index] ?? 0;
        const isEven = index % 2 === 0;
        const cardTop = cardRect.top - containerRect.top;
        const cardLeft = cardRect.left - containerRect.left;
        const cardRight = cardLeft + cardRect.width;
        const horizontalInset = Math.min(120, Math.max(54, cardRect.width * 0.32));
        const anchorOffset = isEven ? cardRect.width - horizontalInset : horizontalInset;
        const anchorRatio = cardRect.width > 0 ? Math.max(0, Math.min(1, anchorOffset / cardRect.width)) : 0.5;
        const targetX = isEven ? cardRight - horizontalInset : cardLeft + horizontalInset;
        const joinDepth = Math.min(28, Math.max(14, cardRect.height * 0.12));
        const verticalLead = Math.min(260, Math.max(125, cardRect.height * 0.46));
  const timelineY = Math.max(0, cardTop - verticalLead - mainLift);
        const connectorTop = timelineY;
  const rawConnectorHeight = Math.max(0, cardTop - timelineY);
  const connectorExtraTrim = CONNECTOR_EXTRA_TRIMS[index] ?? 0;
  const connectorHeight = Math.max(1, rawConnectorHeight - VERTICAL_TRIM - connectorExtraTrim);
        const connectorTrim = Math.max(0, rawConnectorHeight - connectorHeight);

        const rawLeft = Math.min(centerX, targetX);
        const rawRight = Math.max(centerX, targetX);
        const widthPx = Math.max(1, rawRight - rawLeft);
        const startX = centerX - rawLeft;
        const endX = targetX - rawLeft;
        const d = `M ${startX} 0 L ${endX} 0 L ${endX} ${connectorHeight}`;

        newConnectors.push({
          left: rawLeft,
          top: connectorTop,
          width: widthPx,
          height: connectorHeight,
          d,
          endX,
          joinDepth,
          anchorRatio,
          trim: connectorTrim
        });

        const actionCard = actionRefs.current[index];
        if (!actionCard) {
          newActionConnectors.push(null);
        } else {
          const actionRect = actionCard.getBoundingClientRect();
          const actionTop = actionRect.top - containerRect.top;
          const actionLeft = actionRect.left - containerRect.left;
          const actionRight = actionLeft + actionRect.width;
          const actionIsLeft = !isEven;
          const actionHorizontalInset = Math.min(150, Math.max(60, actionRect.width * 0.3));
          const actionAnchorOffset = actionIsLeft ? actionRect.width - actionHorizontalInset : actionHorizontalInset;
          const actionAnchorRatio = actionRect.width > 0 ? Math.max(0, Math.min(1, actionAnchorOffset / actionRect.width)) : 0.5;
          const actionTargetX = actionIsLeft ? actionRight - actionHorizontalInset : actionLeft + actionHorizontalInset;
          const actionJoinDepth = Math.min(24, Math.max(12, actionRect.height * 0.1));
          const actionVerticalLead = Math.min(230, Math.max(108, actionRect.height * 0.42));
          const actionLift = ACTION_CONNECTOR_LIFTS[index] ?? mainLift;
          const actionTimelineY = Math.max(0, actionTop - actionVerticalLead - actionLift);
          const rawActionConnectorHeight = Math.max(0, actionTop - actionTimelineY);
          const actionConnectorExtraTrim = ACTION_CONNECTOR_EXTRA_TRIMS[index] ?? 0;
          const actionConnectorHeight = Math.max(1, rawActionConnectorHeight - (index === 0 ? ACTION_VERTICAL_TRIM : 0) - actionConnectorExtraTrim);
          const actionConnectorTrim = index === 0 ? Math.max(0, rawActionConnectorHeight - actionConnectorHeight) : 0;

          const actionRawLeft = Math.min(centerX, actionTargetX);
          const actionRawRight = Math.max(centerX, actionTargetX);
          const actionWidth = Math.max(1, actionRawRight - actionRawLeft);
          const actionStartX = centerX - actionRawLeft;
          const actionEndX = actionTargetX - actionRawLeft;
          const actionD = `M ${actionStartX} 0 L ${actionEndX} 0 L ${actionEndX} ${actionConnectorHeight}`;

          newActionConnectors.push({
            left: actionRawLeft,
            top: actionTimelineY,
            width: actionWidth,
            height: actionConnectorHeight,
            d: actionD,
            endX: actionEndX,
            joinDepth: actionJoinDepth,
            anchorRatio: actionAnchorRatio,
            actionTrim: actionConnectorTrim
          });
        }

        const normalized = (cardRect.top - containerRect.top) / Math.max(1, containerRect.height);
        newIconPositions.push(Math.max(0, Math.min(1, normalized)));
      });

      cachedWidth = widthRounded;
      setConnectors(newConnectors);
      setActionConnectors(newActionConnectors);
      setIconPositions(newIconPositions);
      saveGeometryCache({ width: widthRounded, connectors: newConnectors, positions: newIconPositions, actionConnectors: newActionConnectors });
    };

    const tryApplyCache = () => {
      const target = journeyRef.current as HTMLElement | null;
      if (!target) return false;
      const cached = loadGeometryCache();
      if (!cached || !Array.isArray(cached.connectors) || cached.connectors.length !== roadmapLevels.length) {
        return false;
      }
      const widthRounded = Math.round(target.getBoundingClientRect().width || 0);
      if (typeof cached.width !== "number" || Math.abs(widthRounded - cached.width) > 24) {
        return false;
      }
      cachedWidth = cached.width;
      setConnectors(cached.connectors);
      setActionConnectors(cached.actionConnectors || []);
      setIconPositions(cached.positions || []);
      return true;
    };

    rafId = requestAnimationFrame(() => {
      if (!tryApplyCache()) {
        measure(true);
      }
    });

    const scheduleMeasure = (force = false) => {
      if (resizeTimer) window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => measure(force), 120);
    };

    const resizeHandler = () => scheduleMeasure(true);
    window.addEventListener("resize", resizeHandler);

    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => scheduleMeasure(true)) : null;
    if (ro) {
      if (journeyRef.current) ro.observe(journeyRef.current as Element);
      itemRefs.current.forEach((el) => el && ro.observe(el));
    }

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resizeHandler);
      if (ro) ro.disconnect();
      if (resizeTimer) window.clearTimeout(resizeTimer);
    };
  }, [roadmapLevels.length]);

  // Per-item icon activation derived directly from scroll/journey progress (measured iconPositions)
  const iconProgressArr = roadmapLevels.map((_, i) => getIconActivation(i));

  // Particle state (one-time emit when icon activates)
  const [particleActive, setParticleActive] = useState<boolean[]>(() => roadmapLevels.map(() => false));

  // Subscribe to icon progress to trigger a particle pop when progress crosses threshold
  useEffect(() => {
    if (prefersReducedMotion) return;
    const unsubscribers: Array<() => void> = [];
    iconProgressArr.forEach((mv, idx) => {
      if (!mv || typeof mv.onChange !== 'function') return;
      const unsub = mv.onChange((v: number) => {
        if (v >= 0.9) {
          setParticleActive((prev) => {
            if (prev[idx]) return prev;
            const copy = prev.slice();
            copy[idx] = true;
            return copy;
          });
          setTimeout(() => {
            setParticleActive((prev) => {
              const copy = prev.slice();
              copy[idx] = false;
              return copy;
            });
          }, 850);
        }
      });
      unsubscribers.push(unsub as any);
    });
    return () => unsubscribers.forEach((u) => u && u());
  }, [prefersReducedMotion, iconProgressArr.join?.toString?.() ?? iconProgressArr.length]);

  // Hoist per-item derived MotionValues (styles & ring) so hooks are declared in a stable order
  const iconBgArr = roadmapLevels.map((_, i) =>
    useTransform(iconProgressArr[i], [0, 1], [
      "linear-gradient(135deg, hsl(var(--muted)) 0%, hsl(var(--muted-foreground) / 0.06) 100%)",
      `linear-gradient(135deg, hsl(var(--primary)) 0%, hsl(var(--secondary)) 50%, hsl(var(--accent)) 100%)`
    ])
  );

  const iconBorderArr = roadmapLevels.map((_, i) => useTransform(iconProgressArr[i], [0, 1], ["hsl(var(--border))", "hsl(var(--primary))"]));
  const iconBoxShadowArr = roadmapLevels.map((_, i) => useTransform(iconProgressArr[i], [0, 1], ["0 6px 20px hsl(var(--muted) / 0.18)", "0 12px 40px hsl(var(--primary) / 0.35)"]));
  // more dynamic scale for a pop effect (overshoot)
  const iconScaleArr = roadmapLevels.map((_, i) => useTransform(iconProgressArr[i], [0, 0.85, 1], [0.9, 1.12, 1]));
  // wiggle/rotation and slight horizontal nudge for playful pop
  const iconRotateArr = roadmapLevels.map((_, i) => useTransform(iconProgressArr[i], [0, 0.7, 1], ["0deg", "-12deg", "0deg"]));
  const iconXArr = roadmapLevels.map((_, i) => useTransform(iconProgressArr[i], [0, 0.9, 1], [0, -6, 0]));
  const iconColorArr = roadmapLevels.map((_, i) => useTransform(iconProgressArr[i], [0, 1], ["hsl(var(--muted-foreground))", "hsl(var(--primary-foreground))"]));
  const iconFilterArr = roadmapLevels.map((_, i) => useTransform(iconProgressArr[i], [0, 1], ["none", "drop-shadow(0 0 8px hsl(var(--primary-foreground) / 0.8))"]));

  const ringScaleArr = roadmapLevels.map((_, i) => useTransform(iconProgressArr[i], [0, 0.8, 1], [0, 1.1, 1.4]));
  const ringOpacityArr = roadmapLevels.map((_, i) => useTransform(iconProgressArr[i], [0, 0.6, 1], [0, 0.6, 0]));
  // Smooth the pop transforms with springs for more organic motion
  const SPRING_CONFIG = { damping: 14, stiffness: 220 };
  const smoothIconScaleArr = iconScaleArr.map((mv) => useSpring(mv, SPRING_CONFIG));
  const smoothIconRotateArr = iconRotateArr.map((mv) => useSpring(mv, { damping: 12, stiffness: 160 }));
  const smoothIconXArr = iconXArr.map((mv) => useSpring(mv, { damping: 12, stiffness: 140 }));
  const smoothRingScaleArr = ringScaleArr.map((mv) => useSpring(mv, { damping: 16, stiffness: 160 }));
  const smoothRingOpacityArr = ringOpacityArr.map((mv) => useSpring(mv, { damping: 16, stiffness: 120 }));
  const iconHoverLiftArr = roadmapLevels.map(() => useSpring(0, { stiffness: 340, damping: 28 }));

  const CARD_HOVER_SCALE = 1.02;
  const CARD_HOVER_LIFT = -12;
  const CARD_HOVER_EXTRA_CLAMP = 28;

  // Card-level visual transforms (quick color + pop)
  const cardBgArr = roadmapLevels.map((_, i) =>
    useTransform(iconProgressArr[i], [0, 1], [
      `linear-gradient(135deg, hsl(var(--card)) 0%, hsl(var(--card) / 0.8) 50%, hsl(var(--background)) 100%)`,
      `linear-gradient(135deg, hsl(var(--primary) / 0.06) 0%, hsl(var(--primary) / 0.04) 50%, hsl(var(--background)) 100%)`
    ])
  );
  const cardBorderArr = roadmapLevels.map((_, i) => useTransform(iconProgressArr[i], [0, 1], ["border-border/20", "hsl(var(--primary) / 0.6)"]));
  const cardBoxShadowArr = roadmapLevels.map((_, i) => useTransform(iconProgressArr[i], [0, 1], ["0 25px 80px rgba(0,0,0,0.12)", "0 30px 110px rgba(0,0,0,0.18)"]));
  const cardScaleArr = roadmapLevels.map((_, i) => useTransform(iconProgressArr[i], [0, 1], [1, 1.01]));

  const branchGlowArr = iconProgressArr.map((mv) => useTransform(mv, [0, 0.5, 1], [0, 0.45, 1]));
  const cardGlowArr = iconProgressArr.map((mv) => useTransform(mv, [0, 0.6, 1], [0.2, 0.65, 1]));
  const companionShadowArr = branchGlowArr.map((mv, idx) =>
    useTransform(mv, (v) => {
      const base = idx === 1
        ? { r: 14, g: 165, b: 233, offset: 0.12, scale: 0.34 }
        : { r: 59, g: 130, b: 246, offset: 0.12, scale: 0.35 };
      const alpha = (base.offset + v * base.scale).toFixed(3);
      return `0 32px 120px rgba(${base.r},${base.g},${base.b},${alpha})`;
    })
  );
  const cardShadowArr = cardGlowArr.map((mv) =>
    useTransform(mv, (v) => `0 38px 120px rgba(99,102,241,${(0.18 + v * 0.3).toFixed(3)})`)
  );

  const cardHoverVariants = {
    rest: { scale: 1, y: 0 },
    hover: { scale: CARD_HOVER_SCALE, y: CARD_HOVER_LIFT }
  };

  const overlayOpacityVariants = {
    rest: { opacity: 0 },
    hover: { opacity: 1 }
  };

  return (
    <section ref={containerRef} className="py-20 sm:py-32 px-4 sm:px-6 bg-gradient-to-br from-background via-background/95 to-card/30 relative overflow-hidden">
      {/* Enhanced Background decorative elements with better positioning */}
      <div className="absolute inset-0 opacity-40">
        <div className={`absolute top-1/4 left-1/4 w-96 h-96 rounded-full bg-gradient-to-r from-primary/20 to-secondary/20 blur-3xl ${prefersReducedMotion ? '' : 'animate-pulse'}`}></div>
        <div className={`absolute bottom-1/4 right-1/4 w-80 h-80 rounded-full bg-gradient-to-r from-accent/20 to-primary/20 blur-3xl ${prefersReducedMotion ? '' : 'animate-pulse'}`} style={{ animationDelay: '2s' }}></div>
        <div className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-64 rounded-full bg-gradient-to-r from-secondary/15 to-accent/15 blur-2xl ${prefersReducedMotion ? '' : 'animate-pulse'}`} style={{ animationDelay: '4s' }}></div>
        
        {/* Subtle grid pattern */}
        <div className="absolute inset-0 opacity-[0.02]" style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, hsl(var(--foreground)) 1px, transparent 0)', backgroundSize: '50px 50px' }}></div>
      </div>
      
      <div className="max-w-8xl mx-auto relative">
        <motion.div 
          initial={{ opacity: 0, y: 60 }}
          animate={isInView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 1, ease: "easeOut" }}
          className="text-center mb-20 sm:mb-32"
        >
          <motion.div
            initial={{ scale: 0.8, opacity: 0, y: 20 }}
            animate={isInView ? { scale: 1, opacity: 1, y: 0 } : {}}
            transition={{ duration: 0.8, delay: 0.2, ease: "easeOut" }}
            className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-primary/10 via-secondary/10 to-accent/10 text-primary rounded-full text-sm font-semibold mb-6 border border-primary/20 shadow-lg backdrop-blur-sm"
          >
            <div className={`w-2 h-2 rounded-full bg-primary ${prefersReducedMotion ? '' : 'animate-pulse'}`}></div>
            🎯 {t('learn.roadmap.badge')}
            <div className={`w-2 h-2 rounded-full bg-secondary ${prefersReducedMotion ? '' : 'animate-pulse'}`} style={{ animationDelay: '0.5s' }}></div>
          </motion.div>
          <motion.h2 
            initial={{ opacity: 0, y: 30 }}
            animate={isInView ? { opacity: 1, y: 0 } : {}}
            transition={{ duration: 0.8, delay: 0.4 }}
            className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-bold mb-6 sm:mb-8 bg-gradient-to-r from-foreground via-primary to-secondary bg-clip-text text-transparent leading-tight"
          >
            {t('learn.roadmap.heading')}
          </motion.h2>
          <motion.p 
            initial={{ opacity: 0, y: 20 }}
            animate={isInView ? { opacity: 1, y: 0 } : {}}
            transition={{ duration: 0.8, delay: 0.6 }}
            className="text-xl sm:text-2xl text-muted-foreground max-w-4xl mx-auto leading-relaxed"
          >
            {t('learn.roadmap.sub')}
          </motion.p>
        </motion.div>

        {/* Journey Content with improved positioning */}
        <div ref={journeyRef} className="relative max-w-6xl mx-auto">
          {/* Desktop: Curved animated timeline with precise positioning */}
          <div className="hidden lg:block absolute left-1/2 -translate-x-1/2 top-0 bottom-0 w-1 z-10">
            {/* Background curved line using CSS clip-path */}
            <div className="absolute inset-0 bg-gradient-to-b from-border/40 via-border/60 to-border/40 rounded-full opacity-50"></div>
            <div 
              className="absolute top-0 left-1/4 w-0.5 h-1/4 bg-border/30 rounded-full transform -rotate-12"
              style={{ transformOrigin: 'bottom center' }}
            ></div>
            <div 
              className="absolute top-1/4 right-1/4 w-0.5 h-1/4 bg-border/30 rounded-full transform rotate-12"
              style={{ transformOrigin: 'bottom center' }}
            ></div>
            <div 
              className="absolute top-1/2 left-1/4 w-0.5 h-1/4 bg-border/30 rounded-full transform -rotate-8"
              style={{ transformOrigin: 'bottom center' }}
            ></div>
            <div 
              className="absolute top-3/4 right-1/4 w-0.5 h-1/4 bg-border/30 rounded-full transform rotate-8"
              style={{ transformOrigin: 'bottom center' }}
            ></div>
            
            {/* Animated progress line with curve effect */}
            <motion.div
              className="absolute inset-0 rounded-full origin-top shadow-2xl"
              style={{ 
                background: "linear-gradient(to bottom, hsl(var(--primary)), hsl(var(--secondary)) 50%, hsl(var(--accent)))",
                scaleY: useTransform(effectiveJourneyProgress, [0, 1], [0, 1]),
                filter: "drop-shadow(0 0 20px hsl(var(--primary) / 0.8)) drop-shadow(0 0 40px hsl(var(--primary) / 0.4))"
              }}
              transition={{ duration: 0.3, ease: "easeOut" }}
            />
            
            {/* Animated tip glow effect */}
            <motion.div
              className="absolute left-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-primary shadow-2xl"
              style={{
                top: useTransform(lineProgress, [0, 100], ["0%", "100%"]),
                filter: "drop-shadow(0 0 15px hsl(var(--primary))) drop-shadow(0 0 30px hsl(var(--primary) / 0.7))",
                boxShadow: "0 0 20px hsl(var(--primary)), inset 0 0 10px hsl(var(--primary-foreground))"
              }}
            />
          </div>

          {/* Mobile: Curved / segmented animated timeline (SVG path) */}
          <div className="lg:hidden absolute left-0 top-0 bottom-0 w-28 pointer-events-none z-20">
            <svg className="absolute left-2 top-0 h-full w-full overflow-visible" viewBox="0 0 100 100" preserveAspectRatio="none">
              <defs>
                <linearGradient id="cvMobileTimelineGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="hsl(var(--primary))" />
                  <stop offset="55%" stopColor="hsl(var(--secondary))" />
                  <stop offset="100%" stopColor="hsl(var(--accent))" />
                </linearGradient>
                <filter id="cvMobileGlow" x="-50%" y="-50%" width="200%" height="200%">
                  <feGaussianBlur in="SourceGraphic" stdDeviation="2" result="blur" />
                  <feColorMatrix in="blur" type="matrix" values="0 0 0 0 0.6  0 0 0 0 0.4  0 0 0 0 0.9  0 0 0 0.6 0" />
                </filter>
              </defs>
              {/* Base faint path */}
              <path d="M50 0 Q40 15 50 30 Q60 45 50 60 Q40 75 50 100" stroke="hsl(var(--border) / 0.35)" strokeWidth="3" fill="none" strokeLinecap="round" />
              {/* Animated progress path */}
              <motion.path
                d="M50 0 Q40 15 50 30 Q60 45 50 60 Q40 75 50 100"
                stroke="url(#cvMobileTimelineGrad)"
                strokeWidth="3"
                strokeLinecap="round"
                fill="none"
                filter="url(#cvMobileGlow)"
                style={{ pathLength }}
              />
            </svg>
            {/* (Tip glow removed per request) */}
          </div>

          {/* Journey Levels with improved spacing and positioning */}
          <div className="relative z-20 space-y-16 sm:space-y-20 lg:space-y-28 py-20 sm:py-28 lg:py-40">
            {roadmapLevels.map((level, index) => {
              const delay = index * 0.15;
              const isEven = index % 2 === 0;
              const actionSide = isEven ? "right" : "left";
              const iconLitProgress = iconProgressArr[index];
              const branchGlow = branchGlowArr[index];
              const cardGlow = cardGlowArr[index];
              const companionShadow = companionShadowArr[index];
              const cardShadow = cardShadowArr[index];
              const connectorMeta = connectors[index];
              const connectorAnchorRatio = connectorMeta?.anchorRatio ?? (isEven ? 0.82 : 0.18);
              const connectorJoinDepth = connectorMeta?.joinDepth ?? 18;
              const connectorTrim = connectorMeta?.trim ?? 0;
              const actionMeta = actionConnectors[index];
              const actionAnchorRatio = actionMeta?.anchorRatio ?? (actionSide === 'left' ? 0.28 : 0.72);
              const actionJoinDepth = actionMeta?.joinDepth ?? 16;
              const actionTrim = actionMeta?.actionTrim ?? 0;
              const handleHoverStart = () => {
                const cardEl = cardRefs.current[index];
                const baseHeight = cardEl?.offsetHeight ?? 0;
                const hoverExtra = Math.min(CARD_HOVER_EXTRA_CLAMP, Math.max(0, baseHeight * (CARD_HOVER_SCALE - 1)));
                iconHoverLiftArr[index].set(CARD_HOVER_LIFT - hoverExtra);
              };
              const handleHoverEnd = () => {
                iconHoverLiftArr[index].set(0);
              };
              const cardJoinHighlightLeft = `calc(${(connectorAnchorRatio * 100).toFixed(2)}% - 16px)`;
              const cardJoinHighlightTop = -Math.max(4, connectorJoinDepth * 0.4) - connectorTrim;
              const actionJoinHighlightLeft = `calc(${(actionAnchorRatio * 100).toFixed(2)}% - 16px)`;
              const actionJoinHighlightTop = -Math.max(4, actionJoinDepth * 0.38) - actionTrim;
              const mainOrderClass = isEven ? "lg:order-1" : "lg:order-2";
              const companionOrderClass = isEven ? "lg:order-2" : "lg:order-1";
              const mainOffsets = isEven ? "lg:ml-16 xl:ml-24" : "lg:mr-16 xl:mr-24";
              const companionOffsets = isEven ? "lg:ml-12 xl:ml-20" : "lg:mr-12 xl:mr-20";
              const showJoinHighlights = index !== 1;
              const theme = ROADMAP_HOVER_THEMES[index] ?? ROADMAP_HOVER_THEMES[ROADMAP_HOVER_THEMES.length - 1];
              const cardThemeVars = {
                "--cv-card-hover-accent": theme.accent,
                "--cv-card-hover-soft": theme.soft,
                "--cv-card-hover-glow": theme.glow,
                "--cv-card-hover-icon-gradient": theme.iconGradient,
                "--cv-card-hover-icon-glow": theme.iconGlow,
                "--cv-card-hover-icon-border": theme.iconBorder,
                "--cv-card-hover-surface": theme.surface,
                "--cv-card-hover-companion-surface": theme.companionSurface,
                "--cv-card-hover-companion-border": theme.companionBorder,
                "--cv-card-hover-blob": theme.blob
              } as React.CSSProperties;
              const hrefConfig = level.ctaHref;
              const labelConfig = level.ctaLabels;
              const ctaHref = typeof hrefConfig === "string"
                ? hrefConfig
                : level.isActive
                  ? hrefConfig?.active ?? "/learn"
                  : hrefConfig?.locked ?? "/learn";
              const ctaLabel = labelConfig
                ? level.isActive
                  ? labelConfig.active
                  : labelConfig.locked ?? labelConfig.active
                : level.isActive
                  ? t('roadmap.continue')
                  : t('roadmap.startJourney');

              const companionCard = (() => {
                if (index === 0) {
                  return (
                    <motion.div
                      key="live-trading"
                      initial={{ opacity: 0, y: 60, scale: 0.92 }}
                      animate={isInView ? { opacity: 1, y: 0, scale: 1 } : {}}
                      transition={{ delay: delay + 0.4, duration: 0.6, ease: 'easeOut' }}
                      whileHover={{ y: -14, scale: 1.02 }}
                      className={`order-2 ${companionOrderClass} w-full max-w-[500px] ${companionOffsets} mt-10 lg:mt-48 rounded-3xl`}
                      ref={(el) => { actionRefs.current[index] = el || null; }}
                      style={{ boxShadow: companionShadow }}
                    >
                      <div
                        className="relative overflow-hidden rounded-3xl border bg-[#0a1020]/85 backdrop-blur-xl transition-all duration-500"
                        style={{ borderColor: 'var(--cv-card-hover-companion-border)' }}
                      >
                        <div
                          className="pointer-events-none absolute inset-0 rounded-3xl opacity-0 transition-opacity duration-500 group-hover:opacity-100 hover:opacity-100"
                          style={{ background: 'var(--cv-card-hover-companion-surface)' }}
                        />
                        <div
                          className="pointer-events-none absolute inset-0 rounded-3xl border border-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100 hover:opacity-100"
                          style={{ borderColor: 'var(--cv-card-hover-accent)', boxShadow: 'var(--cv-card-hover-glow)' }}
                        />
                        {showJoinHighlights && (
                          <>
                            <motion.span
                              className="pointer-events-none absolute h-16 w-16 rounded-full blur-2xl"
                              style={{
                                left: actionJoinHighlightLeft,
                                top: `${actionJoinHighlightTop}px`,
                                background: 'radial-gradient(circle, hsla(var(--primary),0.6) 0%, hsla(var(--primary),0.1) 60%, transparent 100%)',
                                opacity: branchGlow
                              }}
                            />
                            <motion.span
                              className="pointer-events-none absolute h-7 w-7 rounded-full"
                              style={{
                                left: actionJoinHighlightLeft,
                                top: `${Math.max(actionJoinHighlightTop + 10, -4)}px`,
                                background: 'radial-gradient(circle, hsla(var(--primary),0.9) 0%, hsla(var(--primary),0.2) 70%, transparent 100%)',
                                opacity: branchGlow
                              }}
                            />
                          </>
                        )}
                        <motion.div
                          className="absolute inset-0 rounded-3xl bg-gradient-to-br from-primary/35 via-primary/10 to-transparent"
                          style={{ opacity: branchGlow }}
                        />
                        <div className="absolute inset-0 rounded-3xl bg-black/45" />
                        <motion.span
                          className={`hidden lg:block absolute h-16 w-px bg-gradient-to-b from-transparent via-primary/35 to-primary/80 ${actionSide === 'right' ? 'left-10' : 'right-10'}`}
                          style={{ top: '-1016px', opacity: branchGlow }}
                        />
                        <div className="relative z-10 p-6 sm:p-8 space-y-6 text-white">
                          <div className="space-y-3">
                            <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-white/80 backdrop-blur">
                              <span className="flex h-1.5 w-1.5 rounded-full bg-white/80" />
                              {t('roadmap.liveTrading.badge')}
                            </div>
                            <h3 className="text-2xl sm:text-3xl font-semibold leading-snug text-white">
                              {t('roadmap.liveTrading.title')}
                            </h3>
                            <p className="text-sm sm:text-base text-white/75 leading-relaxed">
                              {t('roadmap.liveTrading.desc')}
                            </p>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            {liveTradingStats.map((stat) => (
                              <div key={stat.label} className="rounded-2xl border border-white/12 bg-white/10 px-4 py-3 backdrop-blur-sm">
                                <div className="text-[11px] uppercase tracking-wide text-white/70">{stat.label}</div>
                                <div className="mt-1 text-lg font-semibold text-white">{stat.value}</div>
                                <div className="text-xs text-white/70">{stat.hint}</div>
                              </div>
                            ))}
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {liveTradingHighlights.map((item) => (
                              <div key={item.label} className="flex items-start gap-3 rounded-2xl border border-white/12 bg-white/8 px-4 py-3 text-white/80 backdrop-blur-sm">
                                <span className="mt-1 flex h-9 w-9 items-center justify-center rounded-full bg-primary/25 text-white">
                                  <item.icon className="h-4 w-4" />
                                </span>
                                <p className="text-sm leading-relaxed">{item.label}</p>
                              </div>
                            ))}
                          </div>
                          <div className="flex flex-col sm:flex-row gap-3">
                            <a href="/trading" className="flex-1">
                              <Button className="w-full btn-primary" size="lg">
                                {t('roadmap.liveTrading.cta')}
                              </Button>
                            </a>
                            <a href="/trading" className="flex-1 sm:max-w-[180px]">
                              <Button variant="ghost" className="w-full border-white/25 text-white hover:bg-white/10" size="lg">
                                {t('trading.cta.skip')}
                              </Button>
                            </a>
                          </div>
                          <p className="text-xs text-white/70 leading-relaxed">
                            {t('roadmap.liveTrading.note')}
                          </p>
                        </div>
                      </div>
                    </motion.div>
                  );
                }

                if (index === 1) {
                  return (
                    <motion.div
                      key="analytics-companion"
                      initial={{ opacity: 0, y: 60, scale: 0.92 }}
                      animate={isInView ? { opacity: 1, y: 0, scale: 1 } : {}}
                      transition={{ delay: delay + 0.4, duration: 0.6, ease: 'easeOut' }}
                      whileHover={{ y: -14, scale: 1.02 }}
                      className={`order-2 ${companionOrderClass} w-full max-w-[500px] ${companionOffsets} mt-10 lg:mt-48 rounded-3xl`}
                      ref={(el) => { actionRefs.current[index] = el || null; }}
                      style={{ boxShadow: companionShadow }}
                    >
                      <div
                        className="relative overflow-hidden rounded-3xl border bg-[rgba(8,12,24,0.92)] backdrop-blur-xl transition-all duration-500"
                        style={{ borderColor: 'var(--cv-card-hover-companion-border)' }}
                      >
                        <div
                          className="pointer-events-none absolute inset-0 rounded-3xl opacity-0 transition-opacity duration-500 group-hover:opacity-100 hover:opacity-100"
                          style={{ background: 'var(--cv-card-hover-companion-surface)' }}
                        />
                        <div
                          className="pointer-events-none absolute inset-0 rounded-3xl border border-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100 hover:opacity-100"
                          style={{ borderColor: 'var(--cv-card-hover-accent)', boxShadow: 'var(--cv-card-hover-glow)' }}
                        />
                        {showJoinHighlights && (
                          <>
                            <motion.span
                              className="pointer-events-none absolute h-16 w-16 rounded-full blur-2xl"
                              style={{
                                left: actionJoinHighlightLeft,
                                top: `${actionJoinHighlightTop}px`,
                                background: 'radial-gradient(circle, rgba(56,189,248,0.6) 0%, rgba(56,189,248,0.12) 60%, transparent 100%)',
                                opacity: branchGlow
                              }}
                            />
                            <motion.span
                              className="pointer-events-none absolute h-7 w-7 rounded-full"
                              style={{
                                left: actionJoinHighlightLeft,
                                top: `${Math.max(actionJoinHighlightTop + 10, -4)}px`,
                                background: 'radial-gradient(circle, rgba(125,211,252,0.95) 0%, rgba(125,211,252,0.25) 70%, transparent 100%)',
                                opacity: branchGlow
                              }}
                            />
                          </>
                        )}
                        <motion.div
                          className="absolute inset-0 rounded-3xl bg-gradient-to-br from-sky-400/35 via-sky-500/10 to-transparent"
                          style={{ opacity: branchGlow }}
                        />
                        <div className="absolute inset-0 rounded-3xl bg-black/40" />
                        <motion.span
                          className={`hidden lg:block absolute h-16 w-px bg-gradient-to-b from-transparent via-sky-400/35 to-sky-400/80 ${actionSide === 'right' ? 'left-10' : 'right-10'}`}
                          style={{ top: '-1016px', opacity: branchGlow }}
                        />
                        <div className="relative z-10 p-6 sm:p-8 space-y-6 text-white">
                          <div className="space-y-3">
                            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-white/80 backdrop-blur">
                              <span className="flex h-1.5 w-1.5 rounded-full bg-white/80" />
                              {t('roadmap.analytics.badge')}
                            </div>
                            <h3 className="text-2xl sm:text-3xl font-semibold leading-snug text-white">
                              {t('roadmap.analytics.title')}
                            </h3>
                            <p className="text-sm sm:text-base text-white/75 leading-relaxed">
                              {t('roadmap.analytics.desc')}
                            </p>
                          </div>
                          <div className="space-y-4 rounded-2xl border border-white/12 bg-white/6 p-4 sm:p-5 backdrop-blur-md">
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-white/70">
                              <span>{snapshotInfoLabel}</span>
                              {analyticsSnapshot?.totalSymbols !== undefined ? (
                                <span>{t('roadmap.analytics.assetsTracked', { count: analyticsSnapshot.totalSymbols.toLocaleString() })}</span>
                              ) : null}
                            </div>
                            {analyticsQuery.isLoading ? (
                              <div className="flex h-[140px] items-center justify-center text-sm text-white/70 animate-pulse">
                                {t('roadmap.analytics.snapshotPending')}
                              </div>
                            ) : analyticsQuery.isError ? (
                              <div className="flex h-[140px] items-center justify-center text-sm text-red-200/85">
                                {t('roadmap.analytics.error')}
                              </div>
                            ) : (
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                {analyticsStats.map((stat) => (
                                  <div key={stat.key} className="rounded-xl border border-white/15 bg-[rgba(11,18,32,0.85)] px-4 py-3 shadow-inner">
                                    <div className="text-[11px] uppercase tracking-wide text-white/65">{stat.label}</div>
                                    <div className={`mt-1 text-lg font-semibold ${stat.tone > 0 ? 'text-emerald-300' : stat.tone < 0 ? 'text-rose-300' : 'text-white'}`}>
                                      {stat.value}
                                    </div>
                                    <div className="text-xs text-white/70">{stat.hint}</div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                          <div className="space-y-2">
                            {analyticsHighlights.map((item) => (
                              <div key={item.label} className="flex items-start gap-3 rounded-2xl border border-white/12 bg-white/6 px-4 py-3 text-white/80 backdrop-blur-sm">
                                <span className="mt-1 flex h-9 w-9 items-center justify-center rounded-full bg-sky-500/20 text-white">
                                  <item.icon className="h-4 w-4" />
                                </span>
                                <p className="text-sm leading-relaxed">{item.label}</p>
                              </div>
                            ))}
                          </div>
                          <div className="flex flex-col sm:flex-row gap-3">
                            <a href={level.isActive ? "/analytics" : "/learn/intermediate"} className="flex-1">
                              <Button
                                variant={level.isActive ? "default" : "outline"}
                                className={`w-full ${level.isActive ? "btn-primary" : "hover:border-white/40 hover:text-white"}`}
                                size="lg"
                              >
                                {t('roadmap.analytics.cta')}
                              </Button>
                            </a>
                          </div>
                          <p className="text-xs text-white/70 leading-relaxed">
                            {t('roadmap.analytics.note')}
                          </p>
                        </div>
                      </div>
                    </motion.div>
                  );
                }

                if (index === 2) {
                  return (
                    <motion.div
                      key="workspace-companion"
                      initial={{ opacity: 0, y: 60, scale: 0.92 }}
                      animate={isInView ? { opacity: 1, y: 0, scale: 1 } : {}}
                      transition={{ delay: delay + 0.4, duration: 0.6, ease: 'easeOut' }}
                      whileHover={{ y: -14, scale: 1.02 }}
                      className={`order-2 ${companionOrderClass} w-full max-w-[500px] ${companionOffsets} mt-10 lg:mt-48 rounded-3xl`}
                      ref={(el) => { actionRefs.current[index] = el || null; }}
                      style={{ boxShadow: companionShadow }}
                    >
                      <div
                        className="relative overflow-hidden rounded-3xl border bg-[rgba(8,10,22,0.94)] backdrop-blur-xl transition-all duration-500"
                        style={{ borderColor: 'var(--cv-card-hover-companion-border)' }}
                      >
                        <div
                          className="pointer-events-none absolute inset-0 rounded-3xl opacity-0 transition-opacity duration-500 group-hover:opacity-100 hover:opacity-100"
                          style={{ background: 'var(--cv-card-hover-companion-surface)' }}
                        />
                        <div
                          className="pointer-events-none absolute inset-0 rounded-3xl border border-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100 hover:opacity-100"
                          style={{ borderColor: 'var(--cv-card-hover-accent)', boxShadow: 'var(--cv-card-hover-glow)' }}
                        />
                        {/* Join highlights removed per request */}
                        <motion.div
                          className="absolute inset-0 rounded-3xl bg-gradient-to-br from-emerald-400/25 via-sky-400/15 to-transparent"
                          style={{ opacity: branchGlow }}
                        />
                        <div className="absolute inset-0 rounded-3xl bg-black/35" />
                        <motion.span
                          className={`hidden lg:block absolute h-16 w-px bg-gradient-to-b from-transparent via-emerald-300/35 to-emerald-300/80 ${actionSide === 'right' ? 'left-10' : 'right-10'}`}
                          style={{ top: '-1016px', opacity: branchGlow }}
                        />
                        <div className="relative z-10 p-6 sm:p-8 space-y-6 text-white">
                          <div className="space-y-3">
                            <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-white/80 backdrop-blur">
                              <span className="flex h-1.5 w-1.5 rounded-full bg-white/80" />
                              Workspace Coding
                            </div>
                            <h3 className="text-2xl sm:text-3xl font-semibold leading-snug text-white">
                              Bangun proyek Flow langsung di browser
                            </h3>
                            <p className="text-sm sm:text-base text-white/75 leading-relaxed">
                              Masuk ke environment coding dengan toolchain Flow & Web full-stack yang sudah siap pakai.
                            </p>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            {workspaceStats.map((stat) => (
                              <div key={stat.label} className="rounded-2xl border border-white/12 bg-white/10 px-4 py-3 backdrop-blur-sm">
                                <div className="text-[11px] uppercase tracking-wide text-white/70">{stat.label}</div>
                                <div className="mt-1 text-lg font-semibold text-white">{stat.value}</div>
                                <div className="text-xs text-white/70">{stat.hint}</div>
                              </div>
                            ))}
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {workspaceHighlights.map((item, highlightIndex) => (
                              <div key={highlightIndex} className="flex items-start gap-3 rounded-2xl border border-white/12 bg-white/8 px-4 py-3 text-white/80 backdrop-blur-sm">
                                <span className="mt-1 flex h-9 w-9 items-center justify-center rounded-full bg-emerald-400/20 text-white">
                                  <Sparkles className="h-4 w-4" />
                                </span>
                                <p className="text-sm leading-relaxed">{item}</p>
                              </div>
                            ))}
                          </div>
                          <div className="flex flex-col sm:flex-row gap-3">
                            <a href="/workspace" className="flex-1">
                              <Button className="w-full btn-primary" size="lg">
                                Buka Workspace Coding
                              </Button>
                            </a>
                            <a href="/learn/workspace" className="flex-1 sm:max-w-[220px]">
                              <Button variant="ghost" className="w-full border-white/25 text-white hover:bg-white/10" size="lg">
                                Lihat Panduan Setup
                              </Button>
                            </a>
                          </div>
                          <p className="text-xs text-white/70 leading-relaxed">
                            Sinkron otomatis dengan progres modul sehingga project kamu selalu up to date dengan roadmap belajar.
                          </p>
                        </div>
                      </div>
                    </motion.div>
                  );
                }

                if (index === 3) {
                  return (
                    <motion.div
                      key="lab-companion"
                      initial={{ opacity: 0, y: 60, scale: 0.92 }}
                      animate={isInView ? { opacity: 1, y: 0, scale: 1 } : {}}
                      transition={{ delay: delay + 0.4, duration: 0.6, ease: 'easeOut' }}
                      whileHover={{ y: -14, scale: 1.02 }}
                      className={`order-2 ${companionOrderClass} w-full max-w-[500px] ${companionOffsets} mt-10 lg:mt-48 rounded-3xl`}
                      ref={(el) => { actionRefs.current[index] = el || null; }}
                      style={{ boxShadow: companionShadow }}
                    >
                      <div
                        className="relative overflow-hidden rounded-3xl border bg-[rgba(12,8,24,0.95)] backdrop-blur-xl transition-all duration-500"
                        style={{ borderColor: 'var(--cv-card-hover-companion-border)' }}
                      >
                        <div
                          className="pointer-events-none absolute inset-0 rounded-3xl opacity-0 transition-opacity duration-500 group-hover:opacity-100 hover:opacity-100"
                          style={{ background: 'var(--cv-card-hover-companion-surface)' }}
                        />
                        <div
                          className="pointer-events-none absolute inset-0 rounded-3xl border border-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100 hover:opacity-100"
                          style={{ borderColor: 'var(--cv-card-hover-accent)', boxShadow: 'var(--cv-card-hover-glow)' }}
                        />
                        {/* Join highlights removed per request */}
                        <motion.div
                          className="absolute inset-0 rounded-3xl bg-gradient-to-br from-purple-600/30 via-fuchsia-400/15 to-transparent"
                          style={{ opacity: branchGlow }}
                        />
                        <div className="absolute inset-0 rounded-3xl bg-black/30" />
                        <motion.span
                          className={`hidden lg:block absolute h-16 w-px bg-gradient-to-b from-transparent via-purple-400/35 to-purple-400/80 ${actionSide === 'right' ? 'left-10' : 'right-10'}`}
                          style={{ top: '-1016px', opacity: branchGlow }}
                        />
                        <div className="relative z-10 p-6 sm:p-8 space-y-6 text-white">
                          <div className="space-y-3">
                            <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-white/80 backdrop-blur">
                              <span className="flex h-1.5 w-1.5 rounded-full bg-white/80" />
                              Blockchain Lab
                            </div>
                            <h3 className="text-2xl sm:text-3xl font-semibold leading-snug text-white">
                              Eksperimen onchain dan uji ide dengan cepat
                            </h3>
                            <p className="text-sm sm:text-base text-white/75 leading-relaxed">
                              Hub workspace belajar kamu dengan lab prototyping untuk menguji smart contract dan automasi Flow.
                            </p>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            {labStats.map((stat) => (
                              <div key={stat.label} className="rounded-2xl border border-white/12 bg-white/10 px-4 py-3 backdrop-blur-sm">
                                <div className="text-[11px] uppercase tracking-wide text-white/70">{stat.label}</div>
                                <div className="mt-1 text-lg font-semibold text-white">{stat.value}</div>
                                <div className="text-xs text-white/70">{stat.hint}</div>
                              </div>
                            ))}
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {labHighlights.map((item, highlightIndex) => (
                              <div key={highlightIndex} className="flex items-start gap-3 rounded-2xl border border-white/12 bg-white/8 px-4 py-3 text-white/80 backdrop-blur-sm">
                                <span className="mt-1 flex h-9 w-9 items-center justify-center rounded-full bg-purple-500/25 text-white">
                                  <Rocket className="h-4 w-4" />
                                </span>
                                <p className="text-sm leading-relaxed">{item}</p>
                              </div>
                            ))}
                          </div>
                          <div className="flex flex-col sm:flex-row gap-3">
                            <a href="/lab" className="flex-1">
                              <Button className="w-full btn-primary" size="lg">
                                Masuk ke Blockchain Lab
                              </Button>
                            </a>
                            <a href="/lab/challenges" className="flex-1 sm:max-w-[220px]">
                              <Button variant="ghost" className="w-full border-white/25 text-white hover:bg-white/10" size="lg">
                                Lihat Challenge Aktif
                              </Button>
                            </a>
                          </div>
                          <p className="text-xs text-white/70 leading-relaxed">
                            Setiap eksperimen otomatis tersimpan bersama insight analytics untuk mempermudah iterasi proyek Flow kamu.
                          </p>
                        </div>
                      </div>
                    </motion.div>
                  );
                }

                actionRefs.current[index] = null;
                return null;
              })();

              const connector = connectors[index];
              const actionConnector = actionConnectors[index];

              return (
                <motion.div
                  key={index}
                  initial={{ opacity: 0, y: 80, scale: 0.8 }}
                  animate={isInView ? { opacity: 1, y: 0, scale: 1 } : {}}
                  transition={{
                    duration: 0.8,
                    delay: delay,
                    type: "spring",
                    stiffness: 60,
                    damping: 20
                  }}
                  className={`relative flex flex-col gap-10 lg:flex-row lg:items-stretch lg:gap-14 ${isEven ? 'lg:justify-start' : 'lg:justify-end'} group`}
                  role="group"
                  style={cardThemeVars}
                  aria-label={t('learn.roadmap.levelAria', { level: level.level })}
                >
                  {/* Mobile icon with enhanced styling */}
                  <motion.div
                    initial={{ scale: 0, rotate: -120, opacity: 0 }}
                    animate={isInView ? { scale: 1, rotate: 0, opacity: 1 } : {}}
                    transition={{ delay: delay + 0.35, type: 'spring', stiffness: 220, damping: 18 }}
                    whileHover={{ scale: 1.12, rotate: 8, transition: { duration: 0.4 } }}
                    className="lg:hidden absolute left-10 -top-6 w-14 h-14 rounded-2xl flex items-center justify-center z-30 border-2 backdrop-blur-sm shadow-[0_8px_24px_-4px_hsl(var(--primary)/0.35)]"
                    style={{
                      background: iconBgArr[index] as any,
                      borderColor: iconBorderArr[index] as any,
                      boxShadow: iconBoxShadowArr[index] as any,
                      scale: smoothIconScaleArr[index] as any,
                      rotate: smoothIconRotateArr[index] as any,
                      x: smoothIconXArr[index] as any,
                      filter: iconFilterArr[index] as any,
                    }}
                  >
                    <level.icon className="w-7 h-7" />
                    <motion.span
                      className="absolute inset-0 rounded-2xl border-2 border-primary/40"
                      style={{
                        scale: smoothRingScaleArr[index] as any,
                        opacity: smoothRingOpacityArr[index] as any
                      }}
                    />
                  </motion.div>

                  {connector && (
                    <motion.div
                      className="hidden lg:block absolute -z-10 pointer-events-none"
                      style={{
                        left: connector.left,
                        top: connector.top,
                        width: connector.width,
                        height: connector.height,
                        opacity: branchGlow
                      }}
                    >
                      <svg viewBox={`0 0 ${connector.width} ${connector.height}`} width="100%" height="100%" preserveAspectRatio="none">
                        <defs>
                          <radialGradient id={`cvRoadmapJoin-${index}`} cx="0.5" cy="0.65" r="0.65">
                            <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity="0.9" />
                            <stop offset="55%" stopColor="hsl(var(--primary))" stopOpacity="0.35" />
                            <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity="0" />
                          </radialGradient>
                        </defs>
                        <path d={connector.d} stroke="rgba(148,163,184,0.32)" strokeWidth={4} fill="none" strokeLinecap="butt" />
                        <motion.path
                          d={connector.d}
                          fill="none"
                          stroke="hsl(var(--primary))"
                          strokeWidth={4}
                          strokeLinecap="butt"
                          strokeDasharray="1"
                          style={{ pathLength: iconLitProgress }}
                        />
                        {/* Glow circle removed per request */}
                      </svg>
                    </motion.div>
                  )}

                  {actionConnector && (
                    <motion.div
                      className={`hidden lg:block absolute ${index === 0 ? '-z-10' : '-z-10'} pointer-events-none`}
                      style={{
                        left: actionConnector.left,
                        top: actionConnector.top,
                        width: actionConnector.width,
                        height: actionConnector.height,
                        opacity: branchGlow
                      }}
                    >
                      <svg viewBox={`0 0 ${actionConnector.width} ${actionConnector.height}`} width="100%" height="100%" preserveAspectRatio="none">
                        <defs>
                          <radialGradient id={`cvRoadmapActionJoin-${index}`} cx="0.5" cy="0.65" r="0.7">
                            <stop offset="0%" stopColor="hsl(var(--secondary))" stopOpacity="0.95" />
                            <stop offset="55%" stopColor="hsl(var(--secondary))" stopOpacity="0.38" />
                            <stop offset="100%" stopColor="hsl(var(--secondary))" stopOpacity="0" />
                          </radialGradient>
                        </defs>
                        <path d={actionConnector.d} stroke="rgba(148,163,184,0.3)" strokeWidth={4} fill="none" strokeLinecap="butt" />
                        <motion.path
                          d={actionConnector.d}
                          fill="none"
                          stroke="hsl(var(--secondary))"
                          strokeWidth={4}
                          strokeLinecap="butt"
                          strokeDasharray="1"
                          style={{ pathLength: iconLitProgress }}
                        />
                        {/* Glow circle removed per request */}
                      </svg>
                    </motion.div>
                  )}

                  {/* Desktop icon anchored outside the card (sibling) */}
                  <motion.div
                    initial={{ scale: 0, opacity: 0 }}
                    animate={isInView ? { scale: 1, opacity: 1 } : {}}
                    transition={{ delay: delay + 0.3, type: "spring", stiffness: 150, damping: 12 }}
                    whileHover={{ scale: 1.12, transition: { duration: 0.25 } }}
                    className="hidden lg:flex absolute items-center justify-center z-40 rounded-2xl border-2 transition-transform duration-300 group-hover:scale-[1.05] origin-top-right"
                    role="button"
                    tabIndex={0}
                    aria-pressed={particleActive[index]}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); } }}
                    onHoverStart={handleHoverStart}
                    onHoverEnd={handleHoverEnd}
                    style={{
                      top: index === 0
                        ? '160px'
                        : index === 1
                        ? '158px'
                        : index === 2
                        ? 'calc(-2rem + 195px)'
                        : 'calc(-2rem + 195px)',
                      left: index === 1
                        ? 'calc(50% + 143px)'
                        : index === 2
                        ? 'calc(50% - 9rem + 15px)'
                        : index === 3
                        ? 'calc(50% + 3rem + 15px)'
                        : (isEven ? 'calc(50% - 9rem)' : 'calc(50% + 3rem)'),
                      width: '3.6rem',
                      height: '3.6rem',
                      background: iconBgArr[index] as any,
                      borderColor: iconBorderArr[index] as any,
                      boxShadow: iconBoxShadowArr[index] as any,
                      transformOrigin: 'top right',
                      y: iconHoverLiftArr[index] as any
                    }}
                  >
                    <span
                      className="pointer-events-none absolute inset-0 rounded-2xl opacity-0 transition-opacity duration-500 group-hover:opacity-100"
                      style={{ background: 'var(--cv-card-hover-icon-gradient)', boxShadow: 'var(--cv-card-hover-icon-glow)' }}
                    />
                    <span
                      className="pointer-events-none absolute inset-0 rounded-2xl border border-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100"
                      style={{ borderColor: 'var(--cv-card-hover-icon-border)' }}
                    />
                    <motion.div
                      style={{
                        scale: smoothIconScaleArr[index] as any,
                        color: iconColorArr[index] as any,
                        filter: iconFilterArr[index] as any,
                        rotate: smoothIconRotateArr[index] as any,
                        x: smoothIconXArr[index] as any
                      }}
                      className="relative z-10"
                    >
                      <level.icon className="w-6 h-6 xl:w-7 xl:h-7" />
                      {particleActive[index] && (
                        <motion.span
                          initial={{ opacity: 0, scale: 0.5, y: 0 }}
                          animate={{ opacity: 0, scale: 1.2, y: -24 }}
                          transition={{ duration: 0.6, ease: 'easeOut' }}
                          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-3 h-3 rounded-full"
                          style={{
                            background: 'linear-gradient(90deg, rgba(124,58,237,0.95), rgba(96,165,250,0.9))',
                            filter: 'blur(6px)',
                            pointerEvents: 'none'
                          }}
                        />
                      )}
                      <motion.div
                        style={{
                          scale: smoothRingScaleArr[index] as any,
                          opacity: smoothRingOpacityArr[index] as any,
                          borderColor: 'var(--cv-card-hover-icon-border)'
                        }}
                        transition={{ duration: 1.2, repeat: Infinity, ease: "easeOut" }}
                        className="absolute inset-0 rounded-2xl border-2 -z-10"
                      />
                    </motion.div>
                  </motion.div>

                  {companionCard && actionSide === 'left' ? companionCard : null}

                  <motion.div
                    ref={(el) => { itemRefs.current[index] = el as HTMLDivElement; }}
                    className={`order-1 ${mainOrderClass} w-full max-w-[540px] ${mainOffsets} mt-14 sm:mt-16 lg:mt-48`}
                    style={index === 1 ? { position: 'relative', left: '100px' } : {}}
                  >
                    <motion.div
                      ref={(el) => { cardRefs.current[index] = el; }}
                      initial="rest"
                      animate="rest"
                      whileHover="hover"
                      variants={cardHoverVariants}
                      transition={{ duration: 0.45, ease: "easeOut" }}
                      onHoverStart={handleHoverStart}
                      onHoverEnd={handleHoverEnd}
                      className="group relative overflow-hidden rounded-3xl border border-white/12 bg-[rgba(10,12,24,0.92)] backdrop-blur-xl shadow-[0_38px_120px_rgba(15,23,42,0.45)] transition-all duration-500"
                      style={{ boxShadow: cardShadow, transformOrigin: 'top center' }}
                    >
                      <motion.div
                        variants={overlayOpacityVariants}
                        className="pointer-events-none absolute inset-0 rounded-3xl"
                        style={{ background: 'var(--cv-card-hover-soft)' }}
                      />
                      <motion.div
                        variants={overlayOpacityVariants}
                        className="pointer-events-none absolute inset-0 rounded-3xl"
                        style={{ border: '1px solid var(--cv-card-hover-accent)', boxShadow: 'var(--cv-card-hover-glow)' }}
                      />
                      <motion.div
                        className="pointer-events-none absolute inset-0"
                        style={{ opacity: cardGlow, background: 'linear-gradient(135deg, rgba(30,41,59,0.35) 0%, rgba(15,23,42,0.88) 55%, rgba(8,11,19,0.95) 100%)' }}
                      />
                      <motion.div
                        className={`pointer-events-none absolute -top-24 ${isEven ? 'left-6' : 'right-6'} h-32 w-32 rounded-full blur-3xl`}
                        style={{ background: 'var(--cv-card-hover-blob)', opacity: branchGlow }}
                      />
                      <div className="relative z-10 p-7 sm:p-9 space-y-6 text-white">
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                          <motion.div
                            initial={{ opacity: 0, x: -20 }}
                            animate={isInView ? { opacity: 1, x: 0 } : {}}
                            transition={{ delay: delay + 0.4 }}
                            className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-semibold uppercase tracking-wide backdrop-blur-sm border ${level.badgeColor} bg-white/10`}
                          >
                            <span className="h-2 w-2 rounded-full bg-current animate-pulse" />
                            {level.level}
                          </motion.div>
                          <motion.div
                            initial={{ opacity: 0, scale: 0 }}
                            animate={isInView ? { opacity: 1, scale: 1 } : {}}
                            transition={{ delay: delay + 0.55 }}
                            className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/8 px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-white/70"
                          >
                            <span className="h-1.5 w-1.5 rounded-full bg-white/60" />
                            ⏱️ {level.duration}
                          </motion.div>
                        </div>

                        <motion.h3
                          initial={{ opacity: 0, y: 18 }}
                          animate={isInView ? { opacity: 1, y: 0 } : {}}
                          transition={{ delay: delay + 0.5 }}
                          className="text-2xl sm:text-3xl font-semibold leading-tight text-white"
                        >
                          {level.title}
                        </motion.h3>

                        <motion.p
                          initial={{ opacity: 0, y: 18 }}
                          animate={isInView ? { opacity: 1, y: 0 } : {}}
                          transition={{ delay: delay + 0.58 }}
                          className="text-sm sm:text-base text-white/75 leading-relaxed"
                        >
                          {level.description}
                        </motion.p>

                        <motion.div
                          initial={{ opacity: 0 }}
                          animate={isInView ? { opacity: 1 } : {}}
                          transition={{ delay: delay + 0.68 }}
                          className="space-y-4"
                        >
                          <h4 className="text-sm font-semibold text-white/80">{t('learn.roadmap.whatYouLearn')}</h4>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            {level.topics.map((topic, topicIndex) => (
                              <motion.div
                                key={topicIndex}
                                initial={{ opacity: 0, x: -18 }}
                                animate={isInView ? { opacity: 1, x: 0 } : {}}
                                transition={{ delay: delay + 0.76 + topicIndex * 0.09 }}
                                className="flex items-center gap-3 rounded-2xl border border-white/12 bg-white/8 px-3.5 py-2 text-sm text-white/80 backdrop-blur-sm"
                              >
                                <span className="flex h-2.5 w-2.5 rounded-full bg-gradient-to-r from-primary to-secondary shadow-[0_0_10px_rgba(79,70,229,0.55)]" />
                                <span className="leading-tight">{topic}</span>
                              </motion.div>
                            ))}
                          </div>
                        </motion.div>

                        {user && level.isActive && level.percentage > 0 && (
                          <motion.div
                            initial={{ opacity: 0, scale: 0.92 }}
                            animate={isInView ? { opacity: 1, scale: 1 } : {}}
                            transition={{ delay: delay + 0.9 }}
                            className="space-y-2"
                          >
                            <div className="flex items-center justify-between text-xs sm:text-sm text-white/75">
                              <span className="font-medium text-white/80">{t('learn.percentage')}</span>
                              <span className="font-semibold text-white">{level.percentage}%</span>
                            </div>
                            <div className="w-full h-2.5 rounded-full bg-white/10 overflow-hidden">
                              <motion.div
                                initial={{ width: 0 }}
                                animate={{ width: `${level.percentage}%` }}
                                transition={{ delay: delay + 1.05, duration: 1.4, ease: "easeOut" }}
                                className="h-full rounded-full bg-gradient-to-r from-primary via-secondary to-accent"
                              />
                            </div>
                          </motion.div>
                        )}

                        <motion.div
                          initial={{ opacity: 0, y: 20 }}
                          animate={isInView ? { opacity: 1, y: 0 } : {}}
                          transition={{ delay: delay + 0.95 }}
                          className="space-y-3"
                        >
                          {index === 0 && !user ? (
                            <div className="space-y-3">
                              <a href="/login" className="block">
                                <Button
                                  variant="default"
                                  className="w-full btn-primary group/btn"
                                  size="lg"
                                >
                                  <span className="flex items-center justify-center">
                                    {t('roadmap.learnNow')}
                                    <ArrowRight className="ml-2 h-4 w-4 group-hover/btn:translate-x-1 transition-transform" />
                                  </span>
                                </Button>
                              </a>
                              <p className="text-[11px] text-center text-white/60">
                                {t('roadmap.dontHaveAccount')} <a href="/register" className="text-white hover:underline">{t('auth.register')}</a> {t('roadmap.registerToSave')}
                              </p>
                            </div>
                          ) : (
                            <a href={ctaHref} className="block">
                              <Button
                                variant={level.isActive ? "default" : "outline"}
                                className={`w-full ${level.isActive ? "btn-primary group/btn" : "border-white/20 text-white hover:border-white/40 hover:text-white"} transition-all duration-300`}
                                size="lg"
                              >
                                <span className="flex items-center justify-center">
                                  {ctaLabel}
                                  <ArrowRight className="ml-2 h-4 w-4 group-hover/btn:translate-x-1 transition-transform" />
                                </span>
                              </Button>
                            </a>
                          )}

                          {index === 0 && !user ? (
                            <motion.div
                              initial={{ opacity: 0, scale: 0.9 }}
                              animate={{ opacity: 1, scale: 1 }}
                              transition={{ delay: delay + 1.1 }}
                              className="flex items-center justify-center gap-2 text-sm text-white bg-white/10 rounded-xl p-3 border border-white/20"
                            >
                              <Lock className="w-4 h-4" />
                              <span className="font-medium">{t('roadmap.loginTrack')}</span>
                            </motion.div>
                          ) : level.isActive ? (
                            <motion.div
                              initial={{ opacity: 0, scale: 0.85 }}
                              animate={{ opacity: 1, scale: 1 }}
                              transition={{ delay: delay + 1.1 }}
                              className="flex items-center justify-center gap-2 text-sm text-white bg-primary/20 rounded-xl p-3 border border-primary/40"
                            >
                              <div className="w-2 h-2 rounded-full bg-primary animate-pulse" />
                              <span className="font-medium">{t('roadmap.currentlyActive')}</span>
                            </motion.div>
                          ) : (
                            <div className="flex items-center justify-center gap-2 text-sm text-white/60">
                              <div className="w-2 h-2 rounded-full bg-white/30" />
                              <span>{user ? t('roadmap.lock.prev') : t('roadmap.lock.signin')}</span>
                            </div>
                          )}
                        </motion.div>
                      </div>
                    </motion.div>
                  </motion.div>

                  {companionCard && actionSide === 'right' ? companionCard : null}
                </motion.div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};

export default LearningRoadmap;