import React from 'react';
import { motion } from 'framer-motion';

type Tier = 1 | 10 | 30 | 100 | 200;

export interface FlameStreakProps {
  size?: number; // px
  days?: number; // streak days to infer tier
  animate?: boolean; // idle flicker
  hover?: boolean; // amplify wobble/flicker
}

const tierFromDays = (d: number): Tier => {
  if (d >= 200) return 200;
  if (d >= 100) return 100;
  if (d >= 30) return 30;
  if (d >= 10) return 10;
  return 1;
};

const paletteFor = (tier: Tier) => {
  // Colors tuned to resemble the reference: amber (3d), deep orange/red (10d), warm to pink (30d), pink (100d), purple (200d)
  switch (tier) {
    case 200:
      return {
        outer: '#8B5CF6', // top (purple)
        inner: '#C4B5FD', // bottom (lavender)
        core: '#F5F3FF',
        glow: 'rgba(139,92,246,0.60)'
      };
    case 100:
      return {
        outer: '#EC4899', // top (pink)
        inner: '#FBCFE8', // bottom (light pink)
        core: '#FFF1F2',
        glow: 'rgba(236,72,153,0.58)'
      };
    case 30:
      return {
        outer: '#F97316', // top (warm orange)
        inner: '#FDE68A', // bottom (soft amber)
        core: '#FFF7ED',
        glow: 'rgba(249,115,22,0.55)'
      };
    case 10:
      return {
        outer: '#F97316', // top (orange)
        inner: '#FDBA74', // bottom (deep orange)
        core: '#FFF7ED',
        glow: 'rgba(249,115,22,0.50)'
      };
    default:
      return {
        outer: '#F59E0B', // top (amber)
        inner: '#FDE047', // bottom (yellow)
        core: '#FFFFFF',
        glow: 'rgba(245,158,11,0.45)'
      };
  }
};

const FlameStreak: React.FC<FlameStreakProps> = ({ size = 18, days = 1, animate = true, hover = false }) => {
  const tier = tierFromDays(days);
  const pal = paletteFor(tier);
  const id = React.useId();
  const flicker = animate || hover;
  const wobble = hover;
  const [bursting, setBursting] = React.useState(false);
  const [burstKey, setBurstKey] = React.useState(0);
  const [burstCfg, setBurstCfg] = React.useState<{
    ox: number; // origin offset px from center
    oy: number;
    ringSize: number;
    particles: { dx: number; dy: number; dur: number; size: number }[];
  } | null>(null);

  // Tier-based geometry: distinct silhouettes and elements per tier
  const shape = React.useMemo(() => {
    // Base/default outer & inner (day 1)
    let outer = "M12 2c1.9 2.9 4.7 4.3 5.6 7.1.9 2.9-.4 6.3-3.6 7.9-3.2 1.6-7.1.1-8.6-2.9-1.3-2.7.1-5.7 2.2-7.5C8.7 5.6 9.4 4.2 9.7 2.5 10.4 3.8 11.1 4.7 12 6c.4-1.2.6-2.4 0-4z";
    let inner = "M12 6.2c.9 1.4 2.1 2.1 2.6 3.4.5 1.3.1 3.1-1.7 3.9-1.8.8-3.9-.1-4.3-1.9-.4-1.7 1.2-2.8 2.1-3.6.5-.4.8-1.2 1.3-1.8z";
  let droplet: string | null = null;
  let accentTop: string | null = null; // small red lobe for 10d
  const notches: Array<{ cx: number; cy: number; r: number }> = []; // circular notches removed via mask
  const wedgePaths: string[] = []; // sharp triangular cutouts for spiky look
  const lobes: Array<{ d: string; opacity?: number }> = []; // small positive flame branches for 100d/200d

    if (tier >= 10 && tier < 30) {
      // Day 10: slightly taller, with a small red top accent
      outer = "M12 1.8c2 3.1 5 4.5 5.9 7.5.9 3-.6 6.6-3.9 8.2-3.4 1.6-7.3 0-8.8-3.2-1.2-2.8.2-5.8 2.5-7.7 1-.8 1.6-2 2.1-4.1.7 1.3 1.3 2.2 2.2 3.5.4-1.3.6-2.6 0-4.2z";
      inner = "M12 5.9c1 1.5 2.2 2.3 2.7 3.6.5 1.2.1 2.9-1.6 3.6-1.7.7-3.7 0-4.1-1.7-.4-1.7 1.1-2.7 2-3.4.4-.3.7-1 .9-2.1z";
      accentTop = "M12 1.4c.7 1 .9 1.7 1.8 2.6.6.6 1.1 1 1.4 1.7-.7-.2-1.5-.5-2.2-.9-.8.5-1.7.8-2.5.7.4-.7.9-1.3 1.3-1.9.2-.3.3-.9.2-2.2z";
      // add a tiny top-right notch and a very small lobe for early spikiness
  notches.push({ cx: 14.0, cy: 2.8, r: 0.45 });
  // small wedge near right tip
  wedgePaths.push("M14.8 2 L16 3.5 L13.6 3.6 Z");
      lobes.push({ d: "M10.9 3.0c.3.4.5.9.4 1.3-.1.4-.6.7-1 .6 0-.5.1-1 .3-1.4.1-.2.1-.3.3-.5z", opacity: 0.85 });
    } else if (tier >= 30 && tier < 100) {
      // Day 30: fuller belly and smooth top, plus inner droplet
      outer = "M12 1.6c2.2 3.2 5.4 4.9 6.4 8.3 1 3.3-.8 7.3-4.6 8.9-3.9 1.7-8.2-.2-9.8-3.7-1.3-3 .4-6.4 2.7-8.4 1.3-1.1 2-2.5 2.4-4.9.8 1.4 1.5 2.5 2.5 3.9.4-1.4.6-2.9 0-4.1z";
      inner = "M12 6c1 1.5 2.3 2.4 2.8 3.8.6 1.4.1 3.2-1.8 4-1.9.8-4-.2-4.4-2-.4-1.8 1.2-2.8 2.1-3.5.5-.4.8-1.3 1.3-2.3z";
      droplet = "M12 15c1.4-1.9 2.8-3.3 2.8-4.9 0-1.2-1-2.2-2.8-2.2s-2.8 1-2.8 2.2c0 1.6 1.4 3 2.8 4.9z";
      // shallow center notch and two subtle side notches to hint branching
  notches.push({ cx: 12, cy: 2.5, r: 0.55 }, { cx: 10.4, cy: 2.8, r: 0.45 }, { cx: 13.6, cy: 2.8, r: 0.45 });
  // center wedge to emphasize middle spike
  wedgePaths.push("M11.6 2.1 L12.4 2.1 L12.0 4.0 Z");
      // small lobe accent
      lobes.push({ d: "M13.0 3.1c.3.5.5 1 .5 1.4-.1.5-.7.9-1.2.8-.1-.6 0-1.1.3-1.6.1-.2.2-.4.4-.6z", opacity: 0.88 });
    } else if (tier >= 100 && tier < 200) {
      // Day 100: taller silhouette with a single notch on top-right, clear droplet
      outer = "M12 1.5c2.3 3.3 5.6 5 6.6 8.6 1.1 3.5-.9 7.6-4.9 9.2-4.2 1.8-8.8-.3-10.3-4-1.3-3.1.6-6.7 2.9-8.7 1.5-1.3 2.2-2.8 2.6-5 .9 1.5 1.6 2.7 2.7 4.2.4-1.5.6-3.1 0-4.3z";
      inner = "M12 5.7c1.2 1.7 2.6 2.6 3.2 4.1.7 1.6.1 3.5-1.9 4.4-2 .9-4.3-.3-4.9-2.3-.6-2.1 1.4-3.1 2.4-4 .6-.5.9-1.4 1.2-2.2z";
      droplet = "M12 15.2c1.6-2.1 3.2-3.7 3.2-5.5 0-1.4-1.1-2.5-3.2-2.5s-3.2 1.1-3.2 2.5c0 1.8 1.6 3.4 3.2 5.5z";
      // five notches to suggest clear branching, slightly larger
  notches.push(
        { cx: 8.9, cy: 2.6, r: 0.95 },
        { cx: 10.8, cy: 2.2, r: 0.7 },
        { cx: 12.6, cy: 2.1, r: 0.7 },
        { cx: 14.3, cy: 2.5, r: 0.95 },
        { cx: 11.6, cy: 2.9, r: 0.55 },
      );
  // twin wedges to sharpen crown
  wedgePaths.push("M9.2 2.2 L10.2 3.9 L8.5 3.7 Z");
  wedgePaths.push("M14.8 2.2 L15.8 3.9 L14.1 3.7 Z");
      // three lobe accents near top
      lobes.push(
        { d: "M9.9 3.0c.4.5.7 1.1.6 1.6-.1.5-.7.9-1.2.9-.1-.6.1-1.3.4-1.8.1-.2.1-.4.2-.7z", opacity: 0.92 },
        { d: "M12.0 2.8c.4.5.6 1 .6 1.6 0 .6-.6 1.1-1.2 1.1-.1-.6 0-1.2.3-1.8.1-.3.2-.5.3-.9z", opacity: 0.92 },
        { d: "M14.0 3.0c.4.6.6 1.2.6 1.7-.1.6-.8 1.1-1.4 1.1-.1-.6 0-1.3.3-1.9.1-.3.3-.6.5-.9z", opacity: 0.92 },
      );
    } else if (tier >= 200) {
      // Day 200: tallest, with two top notches and soft droplet
      outer = "M12 1.3c2.5 3.5 6 5.3 7 9 .9 3.6-1.1 8-5.3 9.6-4.5 1.7-9.3-.6-10.8-4.5-1.3-3.3.8-7.2 3.2-9.2 1.6-1.3 2.3-3 2.8-5.2 1 1.7 1.8 3 3 4.7.4-1.6.6-3.4.1-4.4z";
      inner = "M12 5.5c1.3 1.8 2.8 2.9 3.5 4.5.8 1.8.1 3.9-2.2 4.8-2.3.9-4.7-.4-5.3-2.5-.7-2.2 1.5-3.4 2.5-4.3.6-.5.9-1.5 1.5-2.5z";
      droplet = "M12 15.5c1.8-2.2 3.5-4 3.5-6 0-1.5-1.2-2.8-3.5-2.8s-3.5 1.3-3.5 2.8c0 2 1.7 3.8 3.5 6z";
      // six notches for the spikiest crown
      notches.push(
        { cx: 8.2, cy: 2.7, r: 1.05 },
        { cx: 9.9, cy: 2.2, r: 0.85 },
        { cx: 11.6, cy: 2.0, r: 0.85 },
        { cx: 13.2, cy: 2.1, r: 0.95 },
        { cx: 14.8, cy: 2.5, r: 1.05 },
        { cx: 16.4, cy: 3.0, r: 1.05 },
      );
      // three wedges for the spikiest crown
      wedgePaths.push(
        "M8.6 2.2 L9.8 4.1 L7.9 3.9 Z",
        "M11.8 1.9 L12.6 3.9 L10.8 3.8 Z",
        "M15.0 2.2 L16.2 4.1 L14.3 3.9 Z",
      );
      // add four lobe accents
      lobes.push(
        { d: "M9.0 3.0c.5.7.7 1.5.5 2-.2.7-1 .9-1.7.8 0-.8.2-1.6.6-2.3.1-.2.3-.4.6-.5z", opacity: 0.97 },
        { d: "M11.0 2.6c.4.6.6 1.3.5 1.8-.1.6-.8 1.1-1.4 1-.1-.7.1-1.4.4-2 .1-.3.3-.5.5-.8z", opacity: 0.97 },
        { d: "M13.3 2.8c.5.6.7 1.3.6 1.9-.1.6-.8 1.1-1.5 1.1-.1-.7 0-1.4.3-2 .2-.3.3-.6.6-1z", opacity: 0.97 },
        { d: "M15.6 3.1c.5.6.7 1.3.6 1.9-.1.6-.8 1.1-1.5 1.1-.1-.7 0-1.4.3-2 .2-.3.3-.6.6-1z", opacity: 0.97 },
      );
    }
    return { outer, inner, droplet, accentTop, notches, lobes, wedgePaths } as {
      outer: string; inner: string; droplet: string | null; accentTop: string | null; notches: Array<{ cx: number; cy: number; r: number }>; lobes: Array<{ d: string; opacity?: number }>; wedgePaths: string[];
    };
  }, [tier]);

  const handleClick = () => {
    const ox = (Math.random() - 0.5) * (size * 0.4);
    const oy = (Math.random() - 0.5) * (size * 0.4);
    const count = 8 + Math.floor(Math.random() * 5); // 8-12
    const particles = Array.from({ length: count }).map(() => {
      const theta = Math.random() * Math.PI * 2;
      const radius = size * (0.7 + Math.random() * 1.0) * (tier >= 200 ? 1.15 : tier >= 100 ? 1.05 : 1);
      const dx = Math.cos(theta) * radius;
      const dy = -Math.sin(theta) * radius; // upward bias
      const dur = 0.5 + Math.random() * 0.4;
      const s = 0.7 + Math.random() * 0.6;
      return { dx, dy, dur, size: s };
    });
    const ringSize = size * (1.0 + Math.random() * 0.4);
    setBurstCfg({ ox, oy, ringSize, particles });
    setBurstKey((k) => k + 1);
    setBursting(true);
    window.setTimeout(() => setBursting(false), 700);
  };

  const heatLift = tier >= 200 ? 1.6 : tier >= 100 ? 1.3 : tier >= 30 ? 1.05 : 0.9;
  const sweepPhase = React.useMemo(() => Math.random(), []);
  const useLinearOuter = tier >= 100; // vertical gradient for 100+
  const outerGradId = useLinearOuter ? `flame-outer-linear-${id}` : `flame-outer-radial-${id}`;

  return (
    <div style={{ width: size, height: size }} className="relative inline-block" onClick={handleClick}>
      {/* Glow */}
      <motion.span
        className="absolute inset-0 rounded-full blur-sm"
        style={{ background: pal.glow }}
        initial={{ opacity: 0.45, scale: 1 }}
        animate={flicker ? { opacity: [0.35, 0.55, 0.4], scale: [1, 1.06, 0.98] } : {}}
        transition={{ duration: 0.9, repeat: Infinity, ease: 'easeInOut' }}
      />
      {/* Stronger halo for 100+ tiers */}
      {tier >= 100 && (
        <motion.span
          className="absolute inset-0 rounded-full blur-md"
          style={{ boxShadow: `0 0 ${Math.max(10, size * 0.9)}px ${pal.glow}` }}
          initial={{ opacity: 0.35 }}
          animate={flicker ? { opacity: [0.25, 0.45, 0.3] } : {}}
          transition={{ duration: 1.1, repeat: Infinity, ease: 'easeInOut' }}
        />
      )}
      {/* Base ember glow for 30+ tiers */}
      {tier >= 30 && (
        <span
          className="absolute left-1/2 bottom-0 -translate-x-1/2 translate-y-1/3 blur-[2px]"
          style={{ width: size * 0.9, height: size * 0.28, background: pal.glow, borderRadius: '999px', opacity: 0.6 }}
        />
      )}

      <motion.svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        initial={{ rotate: 0, scaleY: 1 }}
        animate={flicker ? { scaleY: [1, 1.05, 0.97, 1], rotate: wobble ? [0, -3, 2, -1, 0] : 0 } : {}}
        transition={{ duration: 0.9, repeat: Infinity, ease: 'easeInOut' }}
      >
        <defs>
          {/* Outer gradient: radial for lower tiers, vertical linear for 100+ */}
          <radialGradient id={`flame-outer-radial-${id}`} cx="50%" cy="40%" r="60%">
            <stop offset="0%" stopColor={pal.inner} />
            <stop offset="65%" stopColor={pal.outer} />
            <stop offset="100%" stopColor={pal.outer} />
          </radialGradient>
          <linearGradient id={`flame-outer-linear-${id}`} x1="0" y1="0" x2="0" y2="24" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={pal.outer} />
            <stop offset="100%" stopColor={pal.inner} />
          </linearGradient>
          <radialGradient id={`flame-core-${id}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={pal.core} />
            <stop offset="100%" stopColor={pal.inner} />
          </radialGradient>
          <radialGradient id={`flame-drop-${id}`} cx="50%" cy="50%" r="60%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.9" />
            <stop offset="100%" stopColor={pal.inner} stopOpacity="0.7" />
          </radialGradient>
          {/* Mask to create top notches on 100d/200d */}
          <mask id={`flame-mask-${id}`} maskUnits="userSpaceOnUse">
            <rect x="0" y="0" width="24" height="24" fill="black" />
            <path d={shape.outer} fill="white" />
            {shape.notches.map((n, i) => (
              <circle key={i} cx={n.cx} cy={n.cy} r={n.r} fill="black" />
            ))}
            {shape.wedgePaths.map((d, i) => (
              <path key={`wedge-${i}`} d={d} fill="black" />
            ))}
          </mask>
          {/* Sweep gradient for high tiers */}
          <linearGradient id={`flame-sweep-${id}`} x1="0" y1="0" x2="24" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0" />
            <stop offset="50%" stopColor="#ffffff" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Masked flame group so notches cut the whole flame */}
        <g mask={`url(#flame-mask-${id})`}>
          {/* Outer flame */}
          <path d={shape.outer} fill={`url(#${outerGradId})`} />
          {/* Inner flame */}
          <motion.path
            d={shape.inner}
            fill={`url(#flame-core-${id})`}
            initial={{ opacity: 0.95 }}
            animate={flicker ? { opacity: [0.8, 1, 0.85] } : {}}
            transition={{ duration: 0.9, repeat: Infinity, ease: 'easeInOut' }}
          />
          {/* Inner droplet for 30d+ tiers */}
          {shape.droplet && (
            <motion.path
              d={shape.droplet}
              fill={`url(#flame-drop-${id})`}
              initial={{ opacity: 0.9 }}
              animate={flicker ? { opacity: [0.75, 1, 0.8] } : {}}
              transition={{ duration: 1.1, repeat: Infinity, ease: 'easeInOut' }}
            />
          )}
          {/* Small red top accent for 10d */}
          {shape.accentTop && (
            <motion.path
              d={shape.accentTop}
              fill={pal.outer}
              initial={{ opacity: 0.95 }}
              animate={flicker ? { opacity: [0.8, 1, 0.85] } : {}}
              transition={{ duration: 1.2, repeat: Infinity, ease: 'easeInOut' }}
            />
          )}
          {/* Lobe accents for 100d/200d (positive branches) */}
          {shape.lobes.map((l, idx) => (
            <motion.path
              key={`lobe-${idx}`}
              d={l.d}
              fill={pal.outer}
              initial={{ opacity: l.opacity ?? 0.9, translateY: 0 }}
              animate={flicker ? { opacity: [(l.opacity ?? 0.9) - 0.1, (l.opacity ?? 0.9) + 0.1, (l.opacity ?? 0.9)], translateY: [-0.2, -0.6, -0.2] } : {}}
              transition={{ duration: 1.2, repeat: Infinity, ease: 'easeInOut' }}
            />
          ))}

          {/* Subtle gradient sweep for 100+ tiers */}
          {tier >= 100 && (
            <g style={{ pointerEvents: 'none' }}>
              <motion.rect
                x={-24 - 12 * sweepPhase}
                y={0}
                width={12}
                height={24}
                fill={`url(#flame-sweep-${id})`}
                animate={{ x: [-24 - 12 * sweepPhase, 36 - 12 * sweepPhase] }}
                transition={{ duration: tier >= 200 ? 1.4 : 1.8, repeat: Infinity, ease: 'easeInOut' }}
              />
            </g>
          )}
          {/* One-shot flash inside flame */}
          {bursting && burstCfg && (
            <motion.circle
              key={`flash-${burstKey}`}
              cx={12 + burstCfg.ox * (24 / size)}
              cy={12 + burstCfg.oy * (24 / size)}
              r={6}
              fill="#fff"
              initial={{ opacity: 0.22 }}
              animate={{ opacity: 0 }}
              transition={{ duration: 0.25, ease: 'easeOut' }}
            />
          )}
        </g>

        {/* Subtle gradient sweep for 100+ tiers */}
    {tier >= 100 && (
          <g clipPath={`url(#flame-clip-${id})`} style={{ pointerEvents: 'none' }}>
            <motion.rect
              x={-24 - 12 * sweepPhase}
              y={0}
              width={12}
              height={24}
              fill={`url(#flame-sweep-${id})`}
      animate={{ x: [-24 - 12 * sweepPhase, 36 - 12 * sweepPhase] }}
      transition={{ duration: tier >= 200 ? 1.4 : 1.8, repeat: Infinity, ease: 'easeInOut' }}
            />
          </g>
        )}

        {/* One-shot flash inside flame at random offset */}
        {bursting && burstCfg && (
          <g clipPath={`url(#flame-clip-${id})`}>
            <motion.circle
              key={`flash-${burstKey}`}
              cx={12 + burstCfg.ox * (24 / size)}
              cy={12 + burstCfg.oy * (24 / size)}
              r={6}
              fill="#fff"
              initial={{ opacity: 0.22 }}
              animate={{ opacity: 0 }}
              transition={{ duration: 0.25, ease: 'easeOut' }}
            />
          </g>
        )}
      </motion.svg>

      {/* Sparks on hover with randomized origins */}
      {hover && (
        <>
          {[...Array(tier >= 200 ? 8 : tier >= 100 ? 6 : tier >= 30 ? 5 : 4)].map((_, i) => {
            const x0 = (Math.random() - 0.5) * (size * 0.6);
            const y0 = (Math.random() - 0.5) * (size * 0.2);
            const x1 = x0 + (Math.random() - 0.5) * (size * 0.6);
            const y1 = y0 - size * (heatLift + Math.random() * 0.6);
            const dur = 0.9 + Math.random() * 0.4;
            return (
              <motion.span
                key={i}
                className="absolute left-1/2 top-1/2 w-1 h-1 rounded-full"
                style={{ background: pal.outer }}
                initial={{ opacity: 0, scale: 0, x: x0, y: y0 }}
                animate={{ opacity: [0, 1, 0], scale: [0, 1, 0.2], x: x1, y: y1 }}
                transition={{ duration: dur }}
              />
            );
          })}
        </>
      )}

      {/* One-shot flare burst on click with randomized origin */}
      {bursting && burstCfg && (
        <>
          {/* Burst sparks */}
          {burstCfg.particles.map((p, i) => (
            <motion.span
              key={`bs-${burstKey}-${i}`}
              className="absolute left-1/2 top-1/2 rounded-full"
              style={{ background: pal.outer, width: 4, height: 4 }}
              initial={{ opacity: 1, scale: 0.7 * p.size, x: burstCfg.ox, y: burstCfg.oy }}
              animate={{ opacity: 0, scale: 0.2, x: burstCfg.ox + p.dx, y: burstCfg.oy + p.dy }}
              transition={{ duration: p.dur, ease: 'easeOut' }}
            />
          ))}
        </>
      )}
    </div>
  );
};

export default FlameStreak;
