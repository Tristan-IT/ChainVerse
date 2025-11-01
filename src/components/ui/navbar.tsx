import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Bell,
  BookOpen,
  Brain,
  Home,
  Menu,
  Play,
  ChevronDown,
  TrendingUp,
  Trophy,
  Users,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Slider } from "@/components/ui/slider";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { useAuth } from "@/context/auth-context";
import { useSocial } from "@/context/social-context";
import { useI18n } from "@/context/i18n-context";
import { useFlowWallet } from "@/context/flow-wallet-context";
import { useLearning } from "@/context/learning-context";
import LogoImg from "@/assets/ChainVerse-logo.png";
import FlameStreak from "./flame-streak";
import {
  FlameTier1Icon,
  FlameTier10Icon,
  FlameTier30Icon,
  FlameTier100Icon,
  FlameTier200Icon,
} from "./flame-tiers";

const TARYS_SIGNUP_URL = "https://tarys.id/";

const STREAK_TIERS = [
  { min: 0, bg: "bg-orange-500/15", border: "border-orange-400/40", color: "text-orange-300" },
  { min: 7, bg: "bg-amber-500/15", border: "border-amber-400/40", color: "text-amber-200" },
  { min: 30, bg: "bg-rose-500/15", border: "border-rose-400/40", color: "text-rose-200" },
  { min: 100, bg: "bg-purple-500/15", border: "border-purple-400/40", color: "text-purple-100" },
  { min: 200, bg: "bg-emerald-500/15", border: "border-emerald-400/40", color: "text-emerald-200" },
] as const;

const SECTION_HIGHLIGHT_ALIAS: Record<string, string> = {
  news: "#news",
  community: "#news",
  interactive: "#interactive",
};

const SECTION_ALIAS_SIGNATURE = Object.entries(SECTION_HIGHLIGHT_ALIAS)
  .map(([source, target]) => `${source}:${target}`)
  .sort()
  .join("|");

const NAV_GEOMETRY_CACHE_KEY = "cv-nav-geometry-v1";
const NAV_ACTIVE_HASH_KEY = "cv-nav-active-hash";

type NavItem = {
  name: string;
  href: string;
  icon: LucideIcon;
};

type SectionInfo = {
  id: string;
  element: HTMLElement;
  start: number;
  end: number;
};

type StreakTier = (typeof STREAK_TIERS)[number];

const resolveTier = (streak: number): StreakTier => {
  let current: StreakTier = STREAK_TIERS[0];
  for (const tier of STREAK_TIERS) {
    if (streak >= tier.min) {
      current = tier;
    } else {
      break;
    }
  }
  return current;
};

const formatFlowAddress = (address: string | null | undefined) => {
  if (!address) return "";
  const normalized = address.toLowerCase();
  if (normalized.length <= 10) return normalized;
  return `${normalized.slice(0, 6)}…${normalized.slice(-4)}`;
};

const Navbar = () => {
  const { user } = useAuth();
  const { notifications } = useSocial();
  const { t } = useI18n();
  const { account, connect } = useFlowWallet();
  const { pointsTotal, streak } = useLearning();

  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [activeHashState, setActiveHashState] = useState<string>(() => {
    if (typeof window === "undefined") return "#top";
    try {
      const stored = localStorage.getItem(NAV_ACTIVE_HASH_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed?.hash) {
          return parsed.hash as string;
        }
      }
    } catch (error) {
      console.warn("[Nav] Unable to read cached active hash", error);
    }
    return window.location.hash || "#top";
  });
  const [hoverStreak, setHoverStreak] = useState(false);
  const [streakModalOpen, setStreakModalOpen] = useState(false);
  const [previewDays, setPreviewDays] = useState<number | null>(null);
  const [walletMenuOpen, setWalletMenuOpen] = useState(false);
  const [sectionsVersion, setSectionsVersion] = useState(0);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const sectionsRef = useRef<SectionInfo[]>([]);
  const scrollTickingRef = useRef(false);
  const navHeightRef = useRef<number>(72);
  const lastScrollYRef = useRef(0);
  const resizeRafRef = useRef<number | null>(null);
  const activeHashRef = useRef<string>(activeHashState);
  const geometryCacheLoadedRef = useRef(false);

  useEffect(() => {
    activeHashRef.current = activeHashState;
  }, [activeHashState]);

  const applyActiveHash = useCallback(
    (hash: string, persist: boolean = true) => {
      const resolved = hash || "#top";
      if (activeHashRef.current === resolved) return;
      activeHashRef.current = resolved;
      setActiveHashState(resolved);
      if (!persist || typeof window === "undefined") return;
      try {
        localStorage.setItem(NAV_ACTIVE_HASH_KEY, JSON.stringify({ hash: resolved, at: Date.now() }));
      } catch (error) {
        console.warn("[Nav] Unable to persist active hash", error);
      }
    },
    [],
  );

  const activeHash = activeHashState;

  const pathname = typeof window !== "undefined" ? window.location.pathname : "";
  const isOnHome = pathname === "/" || pathname === "/index.html";

  const navItems = useMemo<NavItem[]>(
    () => [
      { name: t("nav.home"), href: "#top", icon: Home },
      { name: t("nav.market"), href: "#market", icon: TrendingUp },
      { name: "Journey", href: "#learn", icon: BookOpen },
      { name: t("nav.insight"), href: "#interactive", icon: Brain },
      { name: t("nav.trends"), href: "#news", icon: Users },
    ],
    [t],
  );
  const navSignature = useMemo(() => navItems.map((item) => item.href).join("|"), [navItems]);

  const loadGeometryCache = useCallback(() => {
    if (typeof window === "undefined") return null;
    try {
      const raw = localStorage.getItem(NAV_GEOMETRY_CACHE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.sections)) return null;
      if (parsed.signature !== navSignature) return null;
      if (parsed.aliasSignature !== SECTION_ALIAS_SIGNATURE) return null;
      return parsed as {
        navHeight: number;
        width: number;
        sections: Array<{ id: string; start: number; end: number }>;
        signature: string;
        aliasSignature: string;
      };
    } catch (error) {
      console.warn("[Nav] Failed to read geometry cache", error);
      return null;
    }
  }, [navSignature]);

  const persistGeometryCache = useCallback(
    (navHeight: number, sections: SectionInfo[]) => {
      if (typeof window === "undefined") return;
      try {
        const payload = {
          navHeight: Math.round(navHeight),
          width: Math.round(window.innerWidth || 0),
          sections: sections.map((item) => ({ id: item.id, start: Math.round(item.start), end: Math.round(item.end) })),
          signature: navSignature,
          aliasSignature: SECTION_ALIAS_SIGNATURE,
          at: Date.now(),
        };
        localStorage.setItem(NAV_GEOMETRY_CACHE_KEY, JSON.stringify(payload));
      } catch (error) {
        console.warn("[Nav] Failed to persist geometry cache", error);
      }
    },
    [navSignature],
  );

  const unread = useMemo(() => (notifications ?? []).filter((item) => !item?.read).length, [notifications]);

  const safePoints = pointsTotal ?? 0;
  const safeStreak = streak ?? 0;
  const flowAddress = user?.flowAccount?.address || account?.address || null;
  const flowLinked = Boolean(flowAddress);
  const flowDisplay = flowLinked ? formatFlowAddress(flowAddress) : "";
  const currentTier = useMemo(() => resolveTier(safeStreak), [safeStreak]);

  const collectSections = useCallback(() => {
    if (typeof window === "undefined") return;

    const navHeight = containerRef.current?.offsetHeight ?? 72;
    navHeightRef.current = navHeight;
    const sections: Array<{ id: string; element: HTMLElement; top: number; bottom: number }> = [];
    const seen = new Set<string>();

    const registerSection = (element: HTMLElement) => {
      if (!element?.id || seen.has(element.id)) return;
      const rect = element.getBoundingClientRect();
      const scrollY = window.scrollY;
      const top = rect.top + scrollY;
      const measuredHeight = rect.height || element.offsetHeight || element.scrollHeight || 0;
      const height = measuredHeight > 0 ? measuredHeight : 1;
      const bottom = top + height;
      sections.push({ id: element.id, element, top, bottom });
      seen.add(element.id);
    };

    navItems
      .filter((item) => item.href.startsWith("#"))
      .forEach((item) => {
        const element = document.getElementById(item.href.slice(1));
        if (element) {
          registerSection(element);

          const aliasTargets = Object.entries(SECTION_HIGHLIGHT_ALIAS)
            .filter(([key, value]) => value === item.href)
            .map(([key]) => key);
          aliasTargets.forEach((aliasId) => {
            const aliasEl = document.getElementById(aliasId);
            if (aliasEl) {
              registerSection(aliasEl);
            }
          });
        }
      });

    Object.keys(SECTION_HIGHLIGHT_ALIAS).forEach((id) => {
      const element = document.getElementById(id);
      if (element) {
        registerSection(element);
      }
    });

    sections.sort((a, b) => a.top - b.top);

    const documentHeight = Math.max(
      document.body.scrollHeight,
      document.documentElement.scrollHeight,
      sections.length ? sections[sections.length - 1].bottom : 0,
    );

    const computed: SectionInfo[] = sections.map((entry, index) => {
      const next = sections[index + 1];
      const rawEnd = next ? Math.max(entry.bottom, next.top) : Math.max(entry.bottom, documentHeight);
      const start = Math.max(0, entry.top);
      const end = Math.max(start + 1, rawEnd);
      return { id: entry.id, element: entry.element, start, end };
    });

    sectionsRef.current = computed;
    persistGeometryCache(navHeight, computed);
    setSectionsVersion((prev) => prev + 1);
  }, [navItems, persistGeometryCache]);

  const updateActiveSection = useCallback(() => {
    if (typeof window === "undefined") return;
    if (!isOnHome) return;
    const sections = sectionsRef.current;
    if (!sections.length) return;

    const scrollY = window.scrollY;
    const viewportHeight = window.innerHeight || 0;
    const navHeight = navHeightRef.current;
    const direction = scrollY >= lastScrollYRef.current ? "down" : "up";
    lastScrollYRef.current = scrollY;

    const dynamicOffset = viewportHeight ? Math.min(viewportHeight * 0.3, 280) : 180;
    const bias = direction === "down" ? 18 : -18;
    const anchor = scrollY + navHeight + dynamicOffset + bias;

    const documentHeight = Math.max(document.body.scrollHeight, document.documentElement.scrollHeight);
    const atBottom = scrollY + viewportHeight >= documentHeight - 2;

    let current = sections[0];
    for (const section of sections) {
      if (anchor >= section.start) {
        current = section;
      } else {
        break;
      }
    }

    if (atBottom) {
      current = sections[sections.length - 1];
    }

    const aliasHash = SECTION_HIGHLIGHT_ALIAS[current.id];
    const nextHash = aliasHash ?? `#${current.id}`;
    applyActiveHash(nextHash);
  }, [applyActiveHash, isOnHome]);

  useEffect(() => {
    if (!isOnHome) {
      applyActiveHash("", false);
      sectionsRef.current = [];
    }
  }, [applyActiveHash, isOnHome]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!isOnHome) return;
    if (geometryCacheLoadedRef.current) return;

    const cached = loadGeometryCache();
    if (!cached) return;

    const width = Math.round(window.innerWidth || 0);
    if (cached.width && Math.abs(width - cached.width) > 96) return;

    const targetNavHeight = containerRef.current?.offsetHeight ?? cached.navHeight ?? 72;
    const candidate: SectionInfo[] = [];
    let mismatch = false;

    cached.sections.forEach((section) => {
      const element = document.getElementById(section.id);
      if (!element) return;
      const rect = element.getBoundingClientRect();
      const actualTop = rect.top + window.scrollY;
      const measuredHeight = rect.height || element.offsetHeight || element.scrollHeight || 0;
      const actualBottom = actualTop + (measuredHeight > 0 ? measuredHeight : 1);
      if (Math.abs(actualTop - section.start) > 280) {
        mismatch = true;
      }
      candidate.push({
        id: section.id,
        element,
        start: Math.max(0, actualTop),
        end: Math.max(actualBottom, actualTop + 1),
      });
    });

    if (!candidate.length || mismatch) return;

    geometryCacheLoadedRef.current = true;
    navHeightRef.current = targetNavHeight;
    sectionsRef.current = candidate;
    setSectionsVersion((prev) => prev + 1);
  }, [isOnHome, loadGeometryCache]);

  useEffect(() => {
    collectSections();
    updateActiveSection();
  }, [collectSections, updateActiveSection]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!isOnHome) return;
    if (!("ResizeObserver" in window)) return;

    const observer = new ResizeObserver(() => {
      if (resizeRafRef.current !== null) {
        cancelAnimationFrame(resizeRafRef.current);
      }
      resizeRafRef.current = requestAnimationFrame(() => {
        resizeRafRef.current = null;
        collectSections();
        updateActiveSection();
      });
    });

    sectionsRef.current.forEach((section) => observer.observe(section.element));

    return () => {
      observer.disconnect();
      if (resizeRafRef.current !== null) {
        cancelAnimationFrame(resizeRafRef.current);
        resizeRafRef.current = null;
      }
    };
  }, [collectSections, isOnHome, sectionsVersion, updateActiveSection]);


  useEffect(() => {
    if (typeof window === "undefined") return;

    const runUpdate = () => {
      scrollTickingRef.current = false;
      updateActiveSection();
    };

    const handleScroll = () => {
      const currentScroll = window.scrollY;
      setScrolled(currentScroll > 48);

      if (!scrollTickingRef.current) {
        scrollTickingRef.current = true;
        requestAnimationFrame(runUpdate);
      }
    };

    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });

    return () => {
      window.removeEventListener("scroll", handleScroll);
      if (scrollTickingRef.current) {
        scrollTickingRef.current = false;
      }
    };
  }, [isOnHome, updateActiveSection]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.location.hash) {
      applyActiveHash(window.location.hash, false);
    }
  }, [applyActiveHash]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const handleResize = () => {
      collectSections();
      if (!scrollTickingRef.current) {
        scrollTickingRef.current = true;
        requestAnimationFrame(() => {
          scrollTickingRef.current = false;
          updateActiveSection();
        });
      }
    };

    window.addEventListener("resize", handleResize);
    window.addEventListener("orientationchange", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("orientationchange", handleResize);
    };
  }, [collectSections, updateActiveSection]);

  useEffect(() => {
    if (!streakModalOpen) {
      setPreviewDays(null);
    }
  }, [streakModalOpen]);

  const handleNavClick = useCallback(
    (event: MouseEvent<HTMLAnchorElement>, item: NavItem) => {
      if (!item.href.startsWith("#") || typeof window === "undefined") return;

      if (!isOnHome) {
        return;
      }

      const target = document.getElementById(item.href.slice(1));
      if (!target) return;

      event.preventDefault();
      const navHeight = containerRef.current?.offsetHeight ?? 72;
      const offset = navHeight + 20;
      const top = target.getBoundingClientRect().top + window.scrollY - offset;
      window.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
      const aliasHash = SECTION_HIGHLIGHT_ALIAS[item.href.slice(1)];
      applyActiveHash(aliasHash ?? item.href);
    },
    [applyActiveHash, isOnHome],
  );

  const handleWalletAction = useCallback(() => {
    if (!flowLinked) {
      if (!user) {
        window.location.href = "/register";
        return;
      }
      connect().catch(() => {});
      return;
    }

    window.open(TARYS_SIGNUP_URL, "_blank", "noopener,noreferrer");
  }, [connect, flowLinked, user]);

  return (
    <>
      <motion.nav
        id="site-nav"
        initial={{ y: -100, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.6, ease: "easeOut" }}
        className={cn(
          "fixed top-0 left-0 right-0 z-50 transition-colors duration-500",
          scrolled
            ? "bg-background/55 backdrop-blur-2xl"
            : "bg-gradient-to-b from-background/45 via-background/25 to-transparent",
        )}
      >
        <div
          ref={containerRef}
          className="mx-auto flex h-[4.25rem] w-full max-w-6xl items-center gap-3 px-4 sm:px-6 lg:px-8 xl:max-w-7xl"
        >
          <motion.a
              href="/"
              whileHover={{ scale: 1.04 }}
              className="flex shrink-0 items-center gap-3 rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
              onClick={(event) => {
                if (!isOnHome || typeof window === "undefined") return;
                event.preventDefault();
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
            >
              <img
                src={LogoImg}
                alt="ChainVerse Logo"
                className="h-9 w-auto select-none object-contain drop-shadow-sm md:h-10"
                loading="eager"
                decoding="async"
              />
              <span className="bg-gradient-to-r from-primary to-secondary bg-clip-text text-xl font-semibold tracking-tight text-transparent md:text-[1.35rem]">
                ChainVerse
              </span>
          </motion.a>

          <div className="hidden flex-1 items-center justify-center gap-1 lg:flex">
              {navItems.map((item, index) => {
                const resolvedHref = isOnHome
                  ? item.href
                  : item.href === "#top"
                    ? "/"
                    : `/${item.href}`;
                return (
                  <motion.a
                    layout
                    key={item.href}
                    href={resolvedHref}
                    initial={{ y: -18, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    transition={{ delay: 0.18 + index * 0.06 }}
                    onClick={(event) => handleNavClick(event, item)}
                    className={cn(
                      "group relative inline-flex items-center gap-1.5 overflow-visible rounded-full px-3 py-1.5 text-sm font-medium transition-all duration-300 will-change-transform",
                      isOnHome && activeHash === item.href
                        ? "text-primary"
                        : "text-muted-foreground/80 hover:bg-accent/40 hover:text-foreground",
                    )}
                  >
                    {isOnHome && activeHash === item.href && (
                      <>
                        <motion.span
                          layoutId="nav-pill-highlight"
                          className="absolute inset-0 rounded-full bg-primary/10 shadow-[0_12px_26px_-18px_rgba(129,140,248,0.7)]"
                          transition={{ type: "spring", stiffness: 240, damping: 28, mass: 0.18 }}
                        />
                        <motion.span
                          layoutId="nav-underline-highlight"
                          className="pointer-events-none absolute left-3 right-3 -bottom-[6px] h-[2px] rounded-full bg-gradient-to-r from-primary via-secondary to-accent shadow-[0_0_20px_-14px_rgba(99,102,241,0.9)]"
                          transition={{ type: "spring", stiffness: 170, damping: 26, mass: 0.12 }}
                          style={{ willChange: "transform,width" }}
                        />
                      </>
                    )}
                    <item.icon
                      className={cn(
                        "relative z-[1] h-4 w-4 transition-colors",
                        activeHash === item.href
                          ? "text-primary"
                          : "text-muted-foreground/70 group-hover:text-foreground",
                      )}
                    />
                    <span className="relative z-[1]">{item.name}</span>
                  </motion.a>
                );
              })}
          </div>

          <div className="hidden shrink-0 items-center gap-2 lg:flex">
              {user && (
                <div className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
                  <Trophy className="h-3.5 w-3.5" />
                  <span>{safePoints} pts</span>
                </div>
              )}

              {user && (
                <button
                  type="button"
                  onMouseEnter={() => setHoverStreak(true)}
                  onMouseLeave={() => setHoverStreak(false)}
                  onClick={() => setStreakModalOpen(true)}
                  className={cn(
                    "relative inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors",
                    currentTier.bg,
                    currentTier.border,
                    currentTier.color,
                    "hover:opacity-90",
                  )}
                  title={t("streak.modal.title")}
                >
                  <FlameStreak size={18} days={safeStreak} animate hover={hoverStreak} />
                  <span>{safeStreak}</span>
                  {hoverStreak && (
                    <span className="absolute -top-1 -right-1 h-1.5 w-1.5 rounded-full bg-current opacity-70 animate-ping" />
                  )}
                </button>
              )}

              <DropdownMenu open={walletMenuOpen} onOpenChange={setWalletMenuOpen}>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                      flowLinked
                        ? "border-emerald-400/50 bg-emerald-500/10 text-emerald-200"
                        : "border-primary/35 bg-primary/10 text-primary",
                      "hover:brightness-110",
                      walletMenuOpen && "brightness-110",
                    )}
                    title={flowLinked ? t("nav.flowLinked") : t("nav.flowNotLinked")}
                  >
                    <Wallet className="h-3.5 w-3.5" />
                    <span>{flowLinked ? flowDisplay : t("nav.flowNotLinked")}</span>
                    <ChevronDown
                      className={cn(
                        "h-3 w-3 text-current transition-transform duration-200",
                        walletMenuOpen && "rotate-180",
                      )}
                    />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="end"
                  className="w-72 border border-primary/15 bg-background/95 p-0 text-left shadow-xl shadow-primary/15 backdrop-blur-xl"
                >
                  {flowLinked ? (
                    <div className="space-y-4 p-4">
                      <div className="flex items-center gap-2 text-sm font-semibold text-primary">
                        <Wallet className="h-4 w-4" />
                        <span>{t("nav.flowLinked")}</span>
                      </div>
                      <div className="rounded-lg border border-emerald-400/30 bg-emerald-500/10 px-3 py-2 text-xs font-mono tracking-tight text-emerald-100">
                        {flowDisplay}
                      </div>
                      <p className="text-xs leading-relaxed text-muted-foreground">
                        {t("nav.tarysBody")}
                      </p>
                      <div className="flex flex-col gap-2">
                        <Button
                          size="sm"
                          className="w-full bg-primary/90 text-primary-foreground hover:bg-primary"
                          onClick={() => {
                            setWalletMenuOpen(false);
                            handleWalletAction();
                          }}
                        >
                          {t("nav.tarysConnect")}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="w-full border-primary/40 text-primary hover:bg-primary/10"
                          asChild
                        >
                          <a href={TARYS_SIGNUP_URL} target="_blank" rel="noreferrer">
                            {t("nav.tarysRegister")}
                          </a>
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-4 p-4">
                      <div className="flex items-center gap-2 text-sm font-semibold text-primary">
                        <Wallet className="h-4 w-4" />
                        <span>{t("nav.tarysHeading")}</span>
                      </div>
                      <p className="text-xs leading-relaxed text-muted-foreground">{t("nav.tarysBody")}</p>
                      <div className="space-y-2">
                        <Button
                          size="sm"
                          className="w-full bg-primary/90 text-primary-foreground hover:bg-primary"
                          onClick={() => {
                            setWalletMenuOpen(false);
                            handleWalletAction();
                          }}
                        >
                          {t("nav.tarysConnect")}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="w-full border-primary/40 text-primary hover:bg-primary/10"
                          asChild
                        >
                          <a href={TARYS_SIGNUP_URL} target="_blank" rel="noreferrer">
                            {t("nav.tarysRegister")}
                          </a>
                        </Button>
                      </div>
                    </div>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>

              <Button
                asChild
                variant="ghost"
                size="icon"
                className={cn(
                  "relative",
                  pathname.startsWith("/notifications") && "text-primary bg-primary/10",
                )}
              >
                <a href="/notifications" aria-label={t("notif.title")}>
                  <Bell className="h-4 w-4" />
                  {unread > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 flex min-h-[1.15rem] min-w-[1.15rem] items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground">
                      {unread}
                    </span>
                  )}
                </a>
              </Button>

              {user ? (
                <>
                  <Button
                    asChild
                    variant="ghost"
                    size="sm"
                    className={cn(
                      "px-3",
                      pathname.startsWith("/profile") && "bg-primary/10 text-primary",
                    )}
                  >
                    <a href="/profile">Profile</a>
                  </Button>
                  <Button asChild size="sm" className="bg-primary/90 text-primary-foreground hover:bg-primary">
                    <a href="/learn" className="inline-flex items-center gap-1.5">
                      <Play className="h-3.5 w-3.5" />
                      <span>Belajar</span>
                    </a>
                  </Button>
                </>
              ) : (
                <>
                  <Button asChild variant="ghost" size="sm" className="px-3 text-muted-foreground">
                    <a href="/login">{t("auth.signIn")}</a>
                  </Button>
                  <Button asChild size="sm" className="bg-gradient-to-r from-primary to-secondary text-primary-foreground shadow-sm shadow-primary/40">
                    <a href="/register">{t("nav.getStarted")}</a>
                  </Button>
                </>
              )}
          </div>

          <div className="ml-auto flex items-center gap-2 lg:hidden">
              <Button
                asChild
                variant="ghost"
                size="icon"
                className={cn(
                  "relative",
                  pathname.startsWith("/notifications") && "text-primary bg-primary/10",
                )}
              >
                <a href="/notifications" aria-label={t("notif.title")}>
                  <Bell className="h-4 w-4" />
                  {unread > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 flex min-h-[1rem] min-w-[1rem] items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground">
                      {unread}
                    </span>
                  )}
                </a>
              </Button>

              <Button
                asChild
                size="sm"
                className="bg-gradient-to-r from-primary to-secondary text-primary-foreground shadow-sm"
              >
                <a
                  href={user ? "/learn" : "/register"}
                  className="inline-flex items-center justify-center gap-1.5"
                >
                  {user ? (
                    <>
                      <Play className="h-3.5 w-3.5" />
                      <span>Belajar</span>
                    </>
                  ) : (
                    <span>{t("nav.getStarted")}</span>
                  )}
                </a>
              </Button>

              <motion.button
                whileTap={{ scale: 0.95 }}
                onClick={() => setMenuOpen((prev) => !prev)}
                className={cn(
                  "inline-flex h-10 w-10 items-center justify-center rounded-xl border border-border/50 text-muted-foreground transition-colors",
                  menuOpen ? "bg-primary/15 text-primary" : "hover:bg-accent/30 hover:text-foreground",
                )}
                aria-label="Toggle navigation menu"
              >
                {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </motion.button>
          </div>
        </div>

          <AnimatePresence>
            {menuOpen && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.28 }}
                className="mt-2 mb-4 overflow-hidden rounded-2xl border border-border/30 bg-background/90 backdrop-blur-xl shadow-lg shadow-primary/10 lg:hidden"
              >
                <div className="p-5">
                  <div className="grid grid-cols-2 gap-3">
                    {navItems.map((item, index) => {
                      const resolvedHref = isOnHome
                        ? item.href
                        : item.href === "#top"
                          ? "/"
                          : `/${item.href}`;
                      return (
                        <motion.a
                          key={item.href}
                          href={resolvedHref}
                          initial={{ y: 8, opacity: 0 }}
                          animate={{ y: 0, opacity: 1 }}
                          transition={{ delay: index * 0.05 }}
                          onClick={(event) => {
                            handleNavClick(event, item);
                            setMenuOpen(false);
                          }}
                          className={cn(
                            "relative flex items-center gap-2 rounded-xl border border-border/30 bg-card/40 p-3 text-sm font-medium transition",
                            "hover:border-primary/40 hover:bg-primary/10",
                            isOnHome && activeHash === item.href && "border-primary/40 bg-primary/10 shadow-[0_12px_28px_-16px_rgba(129,140,248,0.55)]",
                          )}
                        >
                          <item.icon className="h-5 w-5" />
                          <span>{item.name}</span>
                          {isOnHome && activeHash === item.href && (
                            <span className="absolute inset-x-3 -bottom-px h-px bg-gradient-to-r from-primary via-secondary to-accent" />
                          )}
                        </motion.a>
                      );
                    })}
                  </div>

                  <div className="mt-6 space-y-3 border-t border-border/30 pt-4">
                    {user ? (
                      <div className="flex flex-col gap-3">
                        <Button asChild variant="ghost" className="justify-between">
                          <a href="/profile">
                            <span>Profile</span>
                            <span className="text-xs text-muted-foreground">{safePoints} pts</span>
                          </a>
                        </Button>
                        <div className="flex items-center gap-2">
                          <div className="flex flex-1 items-center gap-1.5 rounded-lg border border-primary/30 bg-primary/10 px-3 py-2 text-xs font-medium text-primary">
                            <Trophy className="h-3.5 w-3.5" />
                            <span>{safePoints} pts</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setStreakModalOpen(true)}
                            className={cn(
                              "flex flex-1 items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold",
                              currentTier.bg,
                              currentTier.border,
                              currentTier.color,
                            )}
                          >
                            <FlameStreak size={18} days={safeStreak} animate hover={false} />
                            <span>{safeStreak}</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-col gap-3">
                        <Button asChild variant="ghost" className="justify-center">
                          <a href="/login">{t("auth.signIn")}</a>
                        </Button>
                        <Button asChild className="bg-gradient-to-r from-primary to-secondary text-primary-foreground shadow-sm">
                          <a href="/register">{t("nav.getStarted")}</a>
                        </Button>
                      </div>
                    )}

                    <Button
                      asChild
                      variant="outline"
                      className="flex items-center justify-center gap-2 border-primary/40 text-primary"
                    >
                      <a href={flowLinked ? "/profile" : "#wallet"} onClick={handleWalletAction}>
                        <Wallet className="h-4 w-4" />
                        <span>{flowLinked ? flowDisplay : t("nav.tarysConnect")}</span>
                      </a>
                    </Button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
      </motion.nav>

      <Dialog open={streakModalOpen} onOpenChange={setStreakModalOpen}>
        <DialogContent className="w-[95vw] max-w-2xl p-4 sm:max-w-xl sm:p-6 md:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="text-lg sm:text-xl">{t("streak.modal.title")}</DialogTitle>
            <DialogDescription className="text-sm sm:text-base">{t("streak.modal.desc")}</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-1 gap-4 sm:gap-6 md:grid-cols-2">
            <div className="rounded-xl border border-border/40 bg-card/40 p-3 sm:p-4">
              <div className="mb-2 flex items-center justify-between">
                <div className="text-sm font-medium">{t("streak.preview.title")}</div>
                <div className="hidden text-xs text-muted-foreground sm:block">{t("streak.preview.helper")}</div>
              </div>
              <div className="flex items-center gap-3 py-4 sm:gap-4 sm:py-6">
                <div className="shrink-0">
                  <FlameStreak size={48} days={previewDays ?? safeStreak} animate hover={false} />
                </div>
                <div className="flex-1">
                  <Slider
                    value={[previewDays ?? safeStreak]}
                    max={220}
                    min={1}
                    step={1}
                    onValueChange={(value) => setPreviewDays(value?.[0] ?? 1)}
                  />
                  <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
                    <span>{t("streak.preview.dayLabel").replace(":n", String(previewDays ?? safeStreak))}</span>
                    <span>
                      {t("streak.current")}: <span className="font-semibold text-primary">{safeStreak} {t("streak.days")}</span>
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="max-h-[52vh] space-y-2.5 overflow-y-auto pr-1 sm:space-y-3">
              <div className="flex items-center gap-3 rounded-lg border border-border/40 bg-card/40 p-2.5 sm:p-3">
                <FlameTier1Icon size={20} />
                <div className="text-sm">{t("streak.tier.1")}</div>
              </div>
              <div className="flex items-center gap-3 rounded-lg border border-border/40 bg-card/40 p-2.5 sm:p-3">
                <FlameTier10Icon size={20} />
                <div className="text-sm">{t("streak.tier.10")}</div>
              </div>
              <div className="flex items-center gap-3 rounded-lg border border-border/40 bg-card/40 p-2.5 sm:p-3">
                <FlameTier30Icon size={22} />
                <div className="text-sm">{t("streak.tier.30")}</div>
              </div>
              <div className="flex items-center gap-3 rounded-lg border border-border/40 bg-card/40 p-2.5 sm:p-3">
                <FlameTier100Icon size={24} />
                <div className="text-sm">{t("streak.tier.100")}</div>
              </div>
              <div className="flex items-center gap-3 rounded-lg border border-border/40 bg-card/40 p-2.5 sm:p-3">
                <FlameTier200Icon size={26} />
                <div className="text-sm">{t("streak.tier.200")}</div>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default Navbar;