import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArrowRight, TrendingUp, BookOpen } from "lucide-react";
import { motion, useScroll, useTransform } from "framer-motion";
import { useRef, useEffect, useState } from "react";
import { useI18n } from '@/context/i18n-context';
// (Optional legacy image import retained if you want a fallback static image behind the globe)
// import cryptoHero from "@/assets/crypto-hero.jpg";

const HeroSection = () => {
  const ref = useRef(null);
  const { t } = useI18n();
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start start", "end start"]
  });
  
  // Measure navbar height and expose it as a CSS variable to avoid overlap
  useEffect(() => {
    const root = document.documentElement;
    const setNavVars = (h?: number) => {
      try {
        const nav = document.querySelector('#site-nav') || document.querySelector('nav');
        const height = h ?? (nav ? Math.max(56, nav.getBoundingClientRect().height) : 80);
        root.style.setProperty('--site-nav-height', `${height}px`);
        const percent = Math.min(30, Math.max(10, Math.round((height / window.innerHeight) * 100 + 16)));
        root.style.setProperty('--hero-offset-percent', `${percent}%`);
      } catch (e) {}
    };

    setNavVars();

    // Observe nav size changes (e.g., mobile open) with ResizeObserver
    const navEl = document.querySelector('#site-nav') || document.querySelector('nav');
    let ro: ResizeObserver | null = null;
    if (navEl && (window as any).ResizeObserver) {
      ro = new ResizeObserver((entries) => {
        for (const entry of entries) {
          setNavVars(entry.contentRect.height);
        }
      });
      ro.observe(navEl as Element);
    }

    // fallback: window resize
    const onResize = () => setNavVars();
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      if (ro) ro.disconnect();
    };
  }, []);

  // interactive control for dev / fine-tuning the hero offset (visible on md+)
  const [heroOffset, setHeroOffset] = useState<number>(() => {
    try {
      const val = getComputedStyle(document.documentElement).getPropertyValue('--hero-offset-percent');
      return val ? parseInt(val) : 18;
    } catch (e) { return 18; }
  });

  useEffect(() => {
    try {
      document.documentElement.style.setProperty('--hero-offset-percent', `${heroOffset}%`);
    } catch (e) {}
  }, [heroOffset]);
  
  const y = useTransform(scrollYProgress, [0, 1], ["0%", "50%"]);
  const opacity = useTransform(scrollYProgress, [0, 1], [1, 0]);
  // Vanta/Three refs
  const vantaRef = useRef<HTMLDivElement | null>(null);
  const vantaInstanceRef = useRef<any>(null);
  const [_, setVantaDebug] = useState<{instance: boolean, canvasCount: number, canvases: Array<{w:number,h:number}>, rect?: {w:number,h:number}}>({ instance: false, canvasCount: 0, canvases: [] });

  // Initialize Vanta after CDN scripts are present
  useEffect(() => {
    let cancelled = false;
    let attempts = 0;
  const maxAttempts = 60; // up to ~6s
  let fallbackReinitScheduled = false;

    const updateDebug = () => {
      try {
        const host = vantaRef.current;
        const canvases = host ? Array.from(host.querySelectorAll('canvas')) as HTMLCanvasElement[] : [];
        setVantaDebug({
          instance: !!vantaInstanceRef.current,
          canvasCount: canvases.length,
          canvases: canvases.map(c => ({ w: c.width || c.clientWidth, h: c.height || c.clientHeight })),
          rect: (() => { if (!host) return undefined; const r = host.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height) }; })()
        });
      } catch {}
    };

    const watchdog = () => {
      if (cancelled) return;
      if (!vantaRef.current) return; // nothing to watch yet
      const hasCanvas = vantaRef.current.querySelector('canvas');
      if (!hasCanvas && vantaInstanceRef.current) {
        // keep watching a bit until canvas injected
        setTimeout(watchdog, 200);
      }
      updateDebug();
    };

    const init = () => {
      if (cancelled) return;
      attempts++;
      const el = vantaRef.current;
      const VANTA = (window as any).VANTA;
      if (!el) {
        if (attempts < maxAttempts) return setTimeout(init, 100);
        return;
      }
      const box = el.getBoundingClientRect();
      // Pastikan element sudah punya ukuran (height > 0)
      if (box.height === 0 || box.width === 0) {
        if (attempts < maxAttempts) return setTimeout(init, 100);
      }
      if (!VANTA || !VANTA.GLOBE) {
        if (attempts < maxAttempts) return setTimeout(init, 100);
        console.warn('[Vanta] GLOBE script not ready after retries');
        updateDebug();
        return;
      }
      if (vantaInstanceRef.current) return; // already
      const webglSupported = (() => {
        try { const c = document.createElement('canvas'); return !!(c.getContext('webgl') || c.getContext('experimental-webgl')); } catch { return false; }
      })();
      if (!webglSupported) {
        console.error('[Vanta] WebGL not supported in this browser / context');
        updateDebug();
        return;
      }

      const color1 = 0x7c3aed;
      const color2 = 0x60a5fa;
      // Derive background from CSS var --background (stored as 'H S% L%')
      const resolveBackgroundColor = () => {
        try {
          const raw = getComputedStyle(document.documentElement).getPropertyValue('--background').trim();
          // raw like: 222 84% 4.9%
          const parts = raw.split(/\s+/);
          if (parts.length >= 3) {
            const h = parseFloat(parts[0]);
            const s = parseFloat(parts[1].replace('%',''))/100;
            const l = parseFloat(parts[2].replace('%',''))/100;
            // hsl to rgb
            const hue2rgb = (p:number, q:number, t:number) => {
              if (t < 0) t += 1; if (t > 1) t -= 1;
              if (t < 1/6) return p + (q - p) * 6 * t;
              if (t < 1/2) return q;
              if (t < 2/3) return p + (q - p) * (2/3 - t) * 6;
              return p;
            };
            let r:number, g:number, b:number;
            if (s === 0) { r = g = b = l; }
            else {
              const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
              const p = 2 * l - q;
              const hk = (h % 360) / 360;
              r = hue2rgb(p, q, hk + 1/3);
              g = hue2rgb(p, q, hk);
              b = hue2rgb(p, q, hk - 1/3);
            }
            const R = Math.round(r * 255), G = Math.round(g * 255), B = Math.round(b * 255);
            return (R << 16) | (G << 8) | B;
          }
        } catch {}
        return 0x0f172a; // fallback #0F172A
      };
      const backgroundHex = resolveBackgroundColor();
      try {
        vantaInstanceRef.current = VANTA.GLOBE({
          el,
          THREE: (window as any).THREE,
          mouseControls: true,
          touchControls: true,
          gyroControls: false,
          minHeight: 200.0,
          minWidth: 200.0,
          scale: 1.0,
          scaleMobile: 1.0,
          color: color1,
          color2: color2,
          backgroundColor: backgroundHex,
          size: 1.2,
        });
        try {
          console.log('[Vanta] Instance created', vantaInstanceRef.current && Object.keys(vantaInstanceRef.current));
          console.log('[Vanta] Host children right after init', el.children.length, Array.from(el.children).map(c => c.tagName));
        } catch {}
        // First debug snapshot soon after
        setTimeout(watchdog, 250);
        // Schedule a fallback re-init if still no canvas after 1500ms
        if (!fallbackReinitScheduled) {
          fallbackReinitScheduled = true;
          setTimeout(() => {
            if (cancelled) return;
            if (!vantaRef.current) return;
            const canvasNow = vantaRef.current.querySelector('canvas');
            if (!canvasNow) {
              console.warn('[Vanta][Fallback] Re-initializing with minimal config');
              try {
                if (vantaInstanceRef.current?.destroy) vantaInstanceRef.current.destroy();
              } catch {}
              try {
                vantaInstanceRef.current = VANTA.GLOBE({
                  el: vantaRef.current,
                  THREE: (window as any).THREE,
                  mouseControls: false,
                  touchControls: false,
                  gyroControls: false,
                  scale: 1.0,
                  scaleMobile: 1.0,
                  color: color1,
                  color2: color2,
                  backgroundColor: backgroundHex,
                });
                setTimeout(watchdog, 250);
              } catch (e) {
                console.error('[Vanta][Fallback] Second init failed', e);
              }
            }
          }, 1500);
        }
      } catch (e) {
        console.error('Vanta init error', e);
      }
      updateDebug();
    };

    init();

    return () => {
      cancelled = true;
      try {
        if (vantaInstanceRef.current && typeof vantaInstanceRef.current.destroy === 'function') {
          vantaInstanceRef.current.destroy();
          vantaInstanceRef.current = null;
        }
      } catch {}
    };
  }, []);

  // Fallback diagnostic: if after several seconds masih tidak ada canvas, uji WebGL manual & inject test cube
  useEffect(() => {
    let timeout = setTimeout(() => {
      const host = vantaRef.current;
      if (!host) return;
      const hasCanvas = host.querySelector('canvas');
      if (!hasCanvas) {
        console.warn('[Vanta][Diag] Tidak ada canvas setelah timeout. Menjalankan test WebGL manual.');
        let webglOk = false;
        try {
          const testCanvas = document.createElement('canvas');
          const gl = testCanvas.getContext('webgl') || testCanvas.getContext('experimental-webgl');
          webglOk = !!gl;
          console.log('[Vanta][Diag] WebGL context test =>', webglOk);
        } catch (e) {
          console.error('[Vanta][Diag] WebGL context error', e);
        }
        if (webglOk) {
          // Try a tiny Three.js scene to verify rendering pipeline
          try {
            const THREE = (window as any).THREE;
            if (THREE && !host.querySelector('[data-test-three]')) {
              const scene = new THREE.Scene();
              const camera = new THREE.PerspectiveCamera(70, host.clientWidth / host.clientHeight, 0.1, 100);
              camera.position.z = 2;
              const renderer = new THREE.WebGLRenderer({ antialias: true });
              renderer.setSize(host.clientWidth || 400, host.clientHeight || 300);
              renderer.domElement.setAttribute('data-test-three','');
              host.appendChild(renderer.domElement);
              const geo = new THREE.BoxGeometry();
              const mat = new THREE.MeshNormalMaterial();
              const mesh = new THREE.Mesh(geo, mat);
              scene.add(mesh);
              const animate = () => {
                if (!renderer.domElement.isConnected) return; // stop if removed
                mesh.rotation.x += 0.01; mesh.rotation.y += 0.01;
                renderer.render(scene, camera);
                requestAnimationFrame(animate);
              };
              animate();
              console.warn('[Vanta][Diag] Test cube ditambahkan karena globe gagal muncul.');
            }
          } catch (e) {
            console.error('[Vanta][Diag] Gagal render test cube', e);
          }
        }
      }
    }, 5000);
    return () => clearTimeout(timeout);
  }, []);

  return (
  <section ref={ref} className="relative min-h-[65vh] sm:min-h-[70vh] flex items-center justify-center overflow-hidden pb-8 md:pb-12" style={{ paddingTop: 'var(--site-nav-height, 5rem)' }}>
      {/* Background: replaced static image with Vanta Globe (Three.js). The globe scripts are loaded dynamically in useEffect below. */}
      <motion.div 
        style={{ y, opacity }}
        className="absolute inset-0 overflow-hidden"
      >
  {/* Vanta container (fills the hero). pointer-events-none so foreground UI remains interactive. z-index set via stacking order: this block is behind the content (z-0) */}
  <div id="vanta-hero" ref={vantaRef} className="absolute inset-0 w-full h-full pointer-events-none" style={{ zIndex: 0 }} />

  {/* Darken/mix overlay with further reduced opacity to ensure globe visibility */}
  <div className="absolute inset-0" style={{ background: 'linear-gradient(180deg, rgba(7,10,13,0.28), rgba(7,10,13,0.08))' }} />

  {/* Subtle global blur + tint overlay to reduce visual clash with text */}
  <div
    className="absolute inset-0 pointer-events-none"
    style={{
      backdropFilter: 'blur(4px)',
      WebkitBackdropFilter: 'blur(4px)',
      background: 'rgba(15,23,42,0.28)',
      zIndex: 1
    }}
  />

  {/* Soft radial glow behind headline for better focal point (reduced on mobile) */}
  <div className="hidden sm:block absolute left-1/2 top-36 -translate-x-1/2 w-[28rem] h-[28rem] rounded-full blur-3xl opacity-70 pointer-events-none" style={{ background: 'radial-gradient(closest-side, rgba(124,58,237,0.18), rgba(96,165,250,0.08) 40%, transparent 65%)', zIndex: 2 }} />

  {/* Bottom fade to smoothly transition into next section */}
  <div
    className="absolute bottom-0 left-0 w-full h-48 pointer-events-none"
    style={{
      background: 'linear-gradient(to bottom, rgba(15,23,42,0) 0%, rgba(15,23,42,0.65) 55%, hsl(var(--background)) 100%)',
      zIndex: 2
    }}
  />
      </motion.div>
  {/* Debug badge removed for production */}
      
      {/* Floating crypto elements */}
  <div className="absolute inset-0 pointer-events-none hidden sm:block">
        {[
          { size: "w-8 h-8", pos: "top-20 left-20", delay: 0, gradient: "gradient-primary" },
          { size: "w-6 h-6", pos: "top-40 right-32", delay: 1, gradient: "gradient-secondary" },
          { size: "w-10 h-10", pos: "bottom-40 left-40", delay: 2, gradient: "gradient-accent" },
          { size: "w-7 h-7", pos: "bottom-32 right-20", delay: 3, gradient: "gradient-primary" },
        ].map((item, index) => (
          <motion.div
            key={index}
            // subtle long oscillation as a wrapper so scroll-based y still applies inside
            animate={{ y: [0, -12, 0] }}
            transition={{ delay: item.delay * 0.15, duration: 6 + index * 1.2, repeat: Infinity, repeatType: 'mirror', ease: 'easeInOut' }}
            className={`absolute ${item.pos} ${item.size} rounded-full`}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0 }}
              animate={{ opacity: 0.6, scale: 1 }}
              transition={{ delay: item.delay * 0.2, duration: 0.9 }}
              style={{ y: useTransform(scrollYProgress, [0, 1], [0, -100 * (index + 1)]) }}
              className={`crypto-float w-full h-full rounded-full ${item.gradient}`}
            />
          </motion.div>
        ))}
      </div>
      
      {/* Main content */}
      <motion.div 
        initial={{ opacity: 0, y: 50 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 1, delay: 0.5 }}
        className="relative z-10 max-w-6xl mx-auto px-6 text-center"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.8, delay: 0.7 }}
        >
          <Badge className="mt-2 mb-8 bg-primary/20 text-primary border-primary/30 text-lg px-6 py-2 glow-primary">
            🚀 {t('hero.badge')}
          </Badge>
        </motion.div>
        
        <motion.h1 
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1, delay: 0.9 }}
          className="text-[2.2rem] xs:text-[2.5rem] sm:text-[2.9rem] tab:text-[3.75rem] desk:text-[4.2rem] font-bold mb-6 md:mb-8 leading-[1.05] tracking-tight"
        >
          {t('hero.headline.part1')} {" "}
          <span className="text-gradient-crypto">Crypto</span>
          <br />
          <span className="text-gradient-primary">{t('hero.headline.part2')}</span>
        </motion.h1>
        
          <motion.p 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 1.1 }}
            className="text-sm xs:text-base sm:text-lg tab:text-xl desk:text-2xl text-muted-foreground mb-8 md:mb-12 max-w-3xl mx-auto leading-relaxed"
        >
          {t('hero.sub')}
        </motion.p>
        
          <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 1.3 }}
          className="flex flex-col sm:flex-row gap-6 justify-center items-center"
        >
          <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
            <Button className="btn-primary glow-primary group px-8 py-4 text-base sm:text-lg">
              <BookOpen className="mr-2 h-5 w-5" />
              {t('hero.startLearning')}
              <ArrowRight className="ml-2 h-5 w-5 group-hover:translate-x-1 transition-transform" />
            </Button>
          </motion.div>
          
          <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
            <Button className="btn-secondary group">
              <TrendingUp className="mr-2 h-5 w-5" />
              {t('hero.exploreMarket')}
              <ArrowRight className="ml-2 h-5 w-5 group-hover:translate-x-1 transition-transform" />
            </Button>
          </motion.div>
        </motion.div>

  {/* offset tuner hidden (removed from UI) */}
        
        {/* Stats */}
        <motion.div 
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 1.5 }}
          className="mt-12 grid grid-cols-2 md:grid-cols-4 gap-8 max-w-4xl mx-auto mb-6 md:mb-12"
        >
          {[
            { value: "100K+", label: t('hero.stats.students') },
            { value: "500+", label: t('hero.stats.lessons') },
            { value: "50+", label: t('hero.stats.countries') },
            { value: "4.9/5", label: t('hero.stats.rating') }
          ].map((stat, index) => (
            <motion.div 
              key={index} 
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5, delay: 1.7 + index * 0.1 }}
              whileHover={{ scale: 1.1, y: -5 }}
              className="text-center"
            >
              <div className="text-2xl md:text-3xl font-bold text-gradient-primary mb-2">
                {stat.value}
              </div>
              <div className="text-muted-foreground">{stat.label}</div>
            </motion.div>
          ))}
        </motion.div>
      </motion.div>
    </section>
  );
};

export default HeroSection;