import { useEffect, useRef } from 'react';
import { useTheme, type AppTheme } from '../context/ThemeContext';

interface ThemeAmbientCanvasProps {
  theme: AppTheme;
}

interface AmbientMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  color: string;
  phase: number;
  glyph?: string;
}

interface TrailSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
}

interface WebBurst {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  rotation: number;
  maxRadius: number;
}

const THEME_CONFIG: Record<
  AppTheme,
  {
    colors: string[];
    glowColor: string;
    glyphs?: string[];
    isRain?: boolean;
    isWebBurst?: boolean;
    isStarBurst?: boolean;
    isGoldBurst?: boolean;
    isDoraemonBurst?: boolean;
    moteCount: number;
  }
> = {
  'doraemon-gadget': {
    colors: ['#38bdf8', '#facc15', '#f472b6', '#7dd3fc', '#ffffff'],
    glowColor: 'rgba(56, 189, 248, 0.16)',
    glyphs: ['★', '✦', '•'],
    isDoraemonBurst: true,
    moteCount: 40,
  },
  'billionaire-vault': {
    colors: ['#f3d37a', '#d4af37', '#10b981', '#fef08a'],
    glowColor: 'rgba(212, 175, 55, 0.14)',
    glyphs: ['$', '✦', '•'],
    isGoldBurst: true,
    moteCount: 36,
  },
  'shin-kasukabe': {
    colors: ['#facc15', '#ef4444', '#10b981', '#38bdf8', '#fb7185'],
    glowColor: 'rgba(250, 204, 21, 0.16)',
    glyphs: ['★', '✦', '•'],
    isStarBurst: true,
    moteCount: 38,
  },
  'spidey-night': {
    colors: ['#fb7185', '#38bdf8', '#fbbf24', '#60a5fa', '#e11d48'],
    glowColor: 'rgba(225, 29, 72, 0.14)',
    isWebBurst: true,
    moteCount: 40,
  },
  'lotus-zen-sanctuary': {
    colors: ['#fef08a', '#f59e0b', '#d8b36a', '#fde68a'],
    glowColor: 'rgba(216, 179, 106, 0.14)',
    glyphs: ['🪷', '✦', '•'],
    moteCount: 38,
  },
  'hon-viet': {
    colors: ['#fef08a', '#f59e0b', '#ef4444', '#fbbf24'],
    glowColor: 'rgba(245, 158, 11, 0.14)',
    glyphs: ['✦', '❖', '•'],
    moteCount: 38,
  },
  'fantasy-academy': {
    colors: ['#34d399', '#fbbf24', '#6ee7b7', '#f59e0b'],
    glowColor: 'rgba(16, 185, 129, 0.15)',
    glyphs: ['ᚠ', 'ᚢ', 'ᚦ', 'ᚨ', 'ᚱ', '✦', '✧'],
    moteCount: 42,
  },
  'cozy-night': {
    colors: ['#38bdf8', '#818cf8', '#c084fc', '#f472b6', '#fef08a'],
    glowColor: 'rgba(56, 189, 248, 0.14)',
    isRain: true,
    moteCount: 46,
  },
  default: {
    colors: ['#6366f1', '#06b6d4', '#8b5cf6', '#3b82f6'],
    glowColor: 'rgba(99, 102, 241, 0.09)',
    moteCount: 28,
  },
};

export default function ThemeAmbientCanvas({ theme }: ThemeAmbientCanvasProps) {
  const { mouseEffectsEnabled } = useTheme();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!mouseEffectsEnabled) return;
    if (
      typeof window !== 'undefined'
      && typeof window.matchMedia === 'function'
      && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const isLowPowerViewport =
      window.innerWidth <= 1024
      || (typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches);

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const cfg = THEME_CONFIG[theme] || THEME_CONFIG.default;
    const activeMoteCount = isLowPowerViewport ? Math.max(10, Math.round(cfg.moteCount * 0.45)) : cfg.moteCount;

    // Initialize ambient motes
    const motes: AmbientMote[] = Array.from({ length: activeMoteCount }, (_, i) => {
      const color = cfg.colors[i % cfg.colors.length];
      const isRainDrop = cfg.isRain && i < activeMoteCount * 0.55;
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        vx: isRainDrop ? -0.65 : (Math.random() - 0.5) * 0.35,
        vy: isRainDrop ? 3.2 + Math.random() * 2.2 : -0.35 - Math.random() * 0.55,
        size: isRainDrop ? 1.5 : 2 + Math.random() * 3.2,
        alpha: 0.2 + Math.random() * 0.55,
        color,
        phase: Math.random() * Math.PI * 2,
        glyph:
          cfg.glyphs && i % 5 === 0
            ? cfg.glyphs[i % cfg.glyphs.length]
            : undefined,
      };
    });

    const trailSparks: TrailSpark[] = [];
    const webBursts: WebBurst[] = [];

    let mouseX = width * 0.5;
    let mouseY = height * 0.35;
    let smoothMouseX = mouseX;
    let smoothMouseY = mouseY;
    let lastSpawnX = mouseX;
    let lastSpawnY = mouseY;
    let isPointerActive = false;

    const spawnBurst = (bx: number, by: number, count = 22) => {
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.3;
        const speed = 1.6 + Math.random() * 4.2;
        trailSparks.push({
          x: bx,
          y: by,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 0.5,
          size: 2.2 + Math.random() * 3.2,
          life: 0,
          maxLife: 28 + Math.random() * 20,
          color: cfg.colors[i % cfg.colors.length],
        });
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      mouseX = e.clientX;
      mouseY = e.clientY;
      isPointerActive = true;

      const dx = mouseX - lastSpawnX;
      const dy = mouseY - lastSpawnY;
      if (dx * dx + dy * dy > 520) {
        lastSpawnX = mouseX;
        lastSpawnY = mouseY;
        if (trailSparks.length < 36) {
          trailSparks.push({
            x: mouseX + (Math.random() - 0.5) * 8,
            y: mouseY + (Math.random() - 0.5) * 8,
            vx: (Math.random() - 0.5) * 0.85,
            vy: -0.45 - Math.random() * 0.65,
            size: 1.4 + Math.random() * 1.6,
            life: 0,
            maxLife: 20 + Math.random() * 12,
            color: cfg.colors[Math.floor(Math.random() * cfg.colors.length)],
          });
        }
      }
    };

    const handlePointerDown = (e: PointerEvent) => {
      spawnBurst(e.clientX, e.clientY, cfg.isStarBurst || cfg.isGoldBurst || cfg.isDoraemonBurst ? 18 : 14);
      if ((cfg.isWebBurst || cfg.isStarBurst || cfg.isGoldBurst || cfg.isDoraemonBurst) && webBursts.length < 6) {
        webBursts.push({
          x: e.clientX,
          y: e.clientY,
          life: 0,
          maxLife: 28,
          rotation: Math.random() * Math.PI,
          maxRadius: 42 + Math.random() * 14,
        });
      }
    };

    const handleCustomBurst = () => {
      spawnBurst(smoothMouseX, smoothMouseY, 26);
      if ((cfg.isWebBurst || cfg.isStarBurst || cfg.isGoldBurst || cfg.isDoraemonBurst) && webBursts.length < 6) {
        webBursts.push({
          x: smoothMouseX,
          y: smoothMouseY,
          life: 0,
          maxLife: 32,
          rotation: Math.random() * Math.PI,
          maxRadius: 56,
        });
      }
    };

    const handleResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerdown', handlePointerDown, { passive: true });
    window.addEventListener('theme-particle-burst', handleCustomBurst);
    window.addEventListener('resize', handleResize);

    let frameId = 0;
    let tick = 0;
    let lastFrameTime = 0;
    let isRunning = false;
    let scrollPauseUntil = 0;

    const handleScroll = () => {
      scrollPauseUntil = performance.now() + 180;
    };
    window.addEventListener('scroll', handleScroll, { passive: true });

    const render = (now: number) => {
      if (document.hidden) {
        isRunning = false;
        frameId = 0;
        return;
      }
      frameId = requestAnimationFrame(render);

      // Pause canvas redraws while actively scrolling so compositor stays locked at 60fps
      if (now < scrollPauseUntil) {
        return;
      }

      // Throttle idle ambient frames on mobile/tablet to preserve smooth 60fps scrolling
      const hasInteractiveBurst = trailSparks.length > 0 || webBursts.length > 0;
      const minFrameInterval = isLowPowerViewport && !hasInteractiveBurst ? 33 : 0;
      if (minFrameInterval > 0 && now - lastFrameTime < minFrameInterval) {
        return;
      }
      lastFrameTime = now;
      tick += 0.016;

      ctx.clearRect(0, 0, width, height);

      // Smooth cursor follower
      smoothMouseX += (mouseX - smoothMouseX) * 0.14;
      smoothMouseY += (mouseY - smoothMouseY) * 0.14;

      if (isPointerActive && !isLowPowerViewport) {
        const cursorGrad = ctx.createRadialGradient(
          smoothMouseX,
          smoothMouseY,
          4,
          smoothMouseX,
          smoothMouseY,
          170
        );
        cursorGrad.addColorStop(0, cfg.glowColor);
        cursorGrad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = cursorGrad;
        ctx.beginPath();
        ctx.arc(smoothMouseX, smoothMouseY, 170, 0, Math.PI * 2);
        ctx.fill();
      }

      // Update & draw ambient motes
      for (let i = 0; i < motes.length; i++) {
        const m = motes[i];
        const isRainDrop = cfg.isRain && i < activeMoteCount * 0.55;

        // Gentle cursor repulsion/swirl
        const dx = m.x - smoothMouseX;
        const dy = m.y - smoothMouseY;
        const distSq = dx * dx + dy * dy;
        if (!isRainDrop && distSq < 19600 && distSq > 4) {
          const dist = Math.sqrt(distSq);
          const force = (140 - dist) / 140;
          m.x += (dx / dist) * force * 1.1;
          m.y += (dy / dist) * force * 1.1;
        }

        m.x += m.vx + (isRainDrop ? 0 : Math.sin(tick * 1.2 + m.phase) * 0.25);
        m.y += m.vy;

        if (m.y < -20) {
          m.y = height + 15;
          m.x = Math.random() * width;
        } else if (m.y > height + 20) {
          m.y = -15;
          m.x = Math.random() * width;
        }
        if (m.x < -20) m.x = width + 15;
        if (m.x > width + 20) m.x = -15;

        const pulseAlpha = m.alpha * (0.65 + 0.35 * Math.sin(tick * 2.2 + m.phase));
        ctx.save();
        ctx.globalAlpha = pulseAlpha;

        if (isRainDrop) {
          // Lofi diagonal rain streak
          ctx.strokeStyle = m.color;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(m.x, m.y);
          ctx.lineTo(m.x + m.vx * 4.5, m.y + m.vy * 4.5);
          ctx.stroke();
        } else if (m.glyph && m.glyph !== '🪷') {
          ctx.font = `${Math.round(m.size * 4.2)}px serif`;
          ctx.fillStyle = m.color;
          ctx.fillText(m.glyph, m.x, m.y);
        } else {
          ctx.fillStyle = m.color;
          if (!isLowPowerViewport) {
            ctx.shadowColor = m.color;
            ctx.shadowBlur = 8;
          }
          ctx.beginPath();
          ctx.arc(m.x, m.y, m.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Update & draw interactive cursor trail & burst sparks
      for (let i = trailSparks.length - 1; i >= 0; i--) {
        const s = trailSparks[i];
        s.life += 1;
        if (s.life >= s.maxLife) {
          trailSparks.splice(i, 1);
          continue;
        }
        s.x += s.vx;
        s.y += s.vy;
        s.vx *= 0.96;
        s.vy *= 0.96;

        const progress = s.life / s.maxLife;
        const alpha = (1 - progress) * 0.85;
        const radius = s.size * (1 - progress * 0.5);

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = s.color;
        ctx.shadowColor = s.color;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(s.x, s.y, Math.max(0.5, radius), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Draw expanding mini spider-webs (spidey-night) or ChocoBi stars (shin-kasukabe) on click
      for (let i = webBursts.length - 1; i >= 0; i--) {
        const wb = webBursts[i];
        wb.life += 1;
        if (wb.life >= wb.maxLife) {
          webBursts.splice(i, 1);
          continue;
        }
        const progress = wb.life / wb.maxLife;
        const ease = 1 - Math.pow(1 - progress, 3);
        const radius = wb.maxRadius * ease;
        const alpha = (1 - progress) * 0.72;

        ctx.save();
        ctx.translate(wb.x, wb.y);
        ctx.rotate(wb.rotation + (cfg.isStarBurst ? progress * 0.9 : 0));
        ctx.globalAlpha = alpha;

        if (cfg.isDoraemonBurst) {
          // 4D Pocket cyan halo + golden bell starlight burst
          ctx.strokeStyle = '#38bdf8';
          ctx.shadowColor = '#7dd3fc';
          ctx.shadowBlur = 12;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 0, radius, 0, Math.PI * 2);
          ctx.stroke();

          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 1.6;
          const rIn = radius * 0.35;
          ctx.beginPath();
          for (let s = 0; s < 8; s++) {
            const rad = s % 2 === 0 ? radius * 0.85 : rIn;
            const a = (s / 8) * Math.PI * 2;
            const px = Math.cos(a) * rad;
            const py = Math.sin(a) * rad;
            if (s === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.stroke();
        } else if (cfg.isGoldBurst) {
          // Luxury champagne gold concentric ring + Art-Deco diamond outline
          ctx.strokeStyle = '#f3d37a';
          ctx.shadowColor = '#d4af37';
          ctx.shadowBlur = 10;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(0, 0, radius, 0, Math.PI * 2);
          ctx.stroke();

          const d = radius * 0.72;
          ctx.strokeStyle = 'rgba(52, 211, 153, 0.85)';
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.moveTo(0, -d);
          ctx.lineTo(d, 0);
          ctx.lineTo(0, d);
          ctx.lineTo(-d, 0);
          ctx.closePath();
          ctx.stroke();
        } else if (cfg.isStarBurst) {
          // Expanding golden ChocoBi 5-point star outline
          const spikes = 5;
          const innerR = radius * 0.45;
          ctx.strokeStyle = '#facc15';
          ctx.shadowColor = '#10b981';
          ctx.shadowBlur = 10;
          ctx.lineWidth = 2;
          ctx.beginPath();
          for (let s = 0; s < spikes * 2; s++) {
            const r = s % 2 === 0 ? radius : innerR;
            const a = (s / (spikes * 2)) * Math.PI * 2 - Math.PI / 2;
            const px = Math.cos(a) * r;
            const py = Math.sin(a) * r;
            if (s === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.stroke();
        } else {
          const spokes = 8;
          ctx.strokeStyle = 'rgba(248, 250, 252, 0.9)';
          ctx.shadowColor = '#38bdf8';
          ctx.shadowBlur = 8;
          ctx.lineWidth = 1.1;

          for (let s = 0; s < spokes; s++) {
            const a = (s / spokes) * Math.PI * 2;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(Math.cos(a) * radius, Math.sin(a) * radius);
            ctx.stroke();
          }

          [0.45, 0.82].forEach((ringScale) => {
            const r = radius * ringScale;
            ctx.beginPath();
            for (let s = 0; s <= spokes; s++) {
              const a = (s / spokes) * Math.PI * 2;
              const px = Math.cos(a) * r;
              const py = Math.sin(a) * r;
              if (s === 0) ctx.moveTo(px, py);
              else ctx.lineTo(px, py);
            }
            ctx.stroke();
          });
        }
        ctx.restore();
      }
    };

    const startLoop = () => {
      if (isRunning || document.hidden) return;
      isRunning = true;
      frameId = requestAnimationFrame(render);
    };

    const stopLoop = () => {
      if (!isRunning) return;
      isRunning = false;
      cancelAnimationFrame(frameId);
      frameId = 0;
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        stopLoop();
      } else {
        startLoop();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    startLoop();

    return () => {
      stopLoop();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('theme-particle-burst', handleCustomBurst);
      window.removeEventListener('resize', handleResize);
    };
  }, [theme, mouseEffectsEnabled]);

  if (!mouseEffectsEnabled) {
    return null;
  }

  return (
    <canvas
      ref={canvasRef}
      className="theme-ambient-canvas"
      aria-hidden="true"
      style={{
        position: 'fixed',
        inset: 0,
        width: '100vw',
        height: '100vh',
        pointerEvents: 'none',
        zIndex: 45,
      }}
    />
  );
}
