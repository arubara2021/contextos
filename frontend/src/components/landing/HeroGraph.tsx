import { useEffect, useRef } from "react";
import {
  getThemePalette,
  rgba,
  subscribeThemeChange,
  type ThemePalette,
} from "../../styles/themePalette";

interface Star {
  nx: number;
  ny: number;
  s: number;
  seed: number;
  cold: boolean;
}
interface NodeDef {
  nx: number;
  ny: number;
  r: number;
  heat: number;
  phase: number;
}
interface EdgeDef {
  a: number;
  b: number;
  w: number;
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const NODES: NodeDef[] = [
  { nx: 0.5, ny: 0.36, r: 6.2, heat: 1, phase: 0 },
  { nx: 0.26, ny: 0.24, r: 3.9, heat: 0.85, phase: 1.1 },
  { nx: 0.74, ny: 0.22, r: 3.5, heat: 0.72, phase: 2.2 },
  { nx: 0.14, ny: 0.48, r: 2.9, heat: 0.5, phase: 3.1 },
  { nx: 0.86, ny: 0.46, r: 3.1, heat: 0.55, phase: 4.2 },
  { nx: 0.34, ny: 0.54, r: 2.7, heat: 0.42, phase: 5.1 },
  { nx: 0.66, ny: 0.56, r: 2.8, heat: 0.46, phase: 0.6 },
  { nx: 0.4, ny: 0.13, r: 2.4, heat: 0.34, phase: 1.8 },
  { nx: 0.62, ny: 0.1, r: 2.2, heat: 0.3, phase: 2.9 },
  { nx: 0.08, ny: 0.3, r: 2.0, heat: 0.24, phase: 3.8 },
  { nx: 0.92, ny: 0.28, r: 2.0, heat: 0.24, phase: 4.7 },
  { nx: 0.26, ny: 0.72, r: 2.3, heat: 0.3, phase: 5.6 },
  { nx: 0.74, ny: 0.74, r: 2.4, heat: 0.33, phase: 0.3 },
  { nx: 0.5, ny: 0.78, r: 2.0, heat: 0.22, phase: 1.4 },
];

const EDGES: EdgeDef[] = [
  { a: 0, b: 1, w: 0.95 },
  { a: 0, b: 2, w: 0.9 },
  { a: 0, b: 5, w: 0.75 },
  { a: 0, b: 6, w: 0.75 },
  { a: 1, b: 7, w: 0.55 },
  { a: 2, b: 8, w: 0.5 },
  { a: 1, b: 3, w: 0.6 },
  { a: 2, b: 4, w: 0.6 },
  { a: 3, b: 5, w: 0.5 },
  { a: 4, b: 6, w: 0.5 },
  { a: 5, b: 11, w: 0.42 },
  { a: 6, b: 12, w: 0.42 },
  { a: 11, b: 13, w: 0.35 },
  { a: 12, b: 13, w: 0.35 },
  { a: 7, b: 8, w: 0.4 },
  { a: 3, b: 9, w: 0.35 },
  { a: 4, b: 10, w: 0.35 },
  { a: 1, b: 2, w: 0.5 },
  { a: 5, b: 6, w: 0.45 },
];

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function nodeColorRgb(heat: number, theme: ThemePalette): [number, number, number] {
  return [
    Math.round(lerp(theme.accent2Rgb[0], theme.accentRgb[0], heat)),
    Math.round(lerp(theme.accent2Rgb[1], theme.accentRgb[1], heat)),
    Math.round(lerp(theme.accent2Rgb[2], theme.accentRgb[2], heat)),
  ];
}

/**
 * Static, pointer-reactive memory field rendered on canvas. Paints once and
 * only repaints on pointer parallax, resize, or theme change — no rAF loop.
 */
export function HeroGraph() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const coarse = window.matchMedia("(pointer: coarse)").matches;

    let theme = getThemePalette();
    let W = 1;
    let H = 1;
    let dpr = 1;
    let stars: Star[] = [];
    let pointerX = 0.5;
    let pointerY = 0.5;
    let raf = 0;

    const build = () => {
      const rect = wrap.getBoundingClientRect();
      W = Math.max(1, rect.width);
      H = Math.max(1, rect.height);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      const rnd = mulberry32(20260807);
      const starCount = W < 640 ? 34 : 58;
      stars = [];
      for (let i = 0; i < starCount; i++) {
        stars.push({
          nx: rnd(),
          ny: rnd(),
          s: 0.7 + rnd() * 1.1,
          seed: rnd() * 1000,
          cold: rnd() > 0.55,
        });
      }
    };

    const draw = () => {
      const isLight = theme.mode === "light";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      const parX = coarse || reduced ? 0 : (pointerX - 0.5) * 14;
      const parY = coarse || reduced ? 0 : (pointerY - 0.5) * 10;

      // Soft warm atmospheric washes
      const washes = [
        { x: 0.24, y: 0.18, r: 0.68, rgb: theme.accentRgb, a: isLight ? 0.07 : 0.1 },
        { x: 0.8, y: 0.3, r: 0.6, rgb: theme.accent2Rgb, a: isLight ? 0.085 : 0.08 },
        { x: 0.52, y: 0.94, r: 0.72, rgb: theme.accentDeepRgb, a: isLight ? 0.05 : 0.075 },
      ];
      for (const rb of washes) {
        const g = ctx.createRadialGradient(
          rb.x * W,
          rb.y * H,
          0,
          rb.x * W,
          rb.y * H,
          Math.max(W, H) * rb.r
        );
        g.addColorStop(0, rgba(rb.rgb, rb.a));
        g.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
      }

      // Faint constellation dust
      for (const st of stars) {
        const tw = 0.55 + 0.45 * Math.sin(st.seed);
        ctx.globalAlpha = Math.max(0.1, tw * (isLight ? 0.5 : 0.7));
        ctx.fillStyle = st.cold ? theme.starSecondary : theme.starPrimary;
        ctx.beginPath();
        ctx.arc(st.nx * W + parX * 0.3, st.ny * H + parY * 0.3, st.s, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      const pos = NODES.map((n) => ({
        x: n.nx * W + parX * (0.5 + n.heat * 0.5),
        y: n.ny * H + parY * (0.5 + n.heat * 0.5),
      }));

      // Synaptic cords
      for (let i = 0; i < EDGES.length; i++) {
        const e = EDGES[i];
        const a = pos[e.a];
        const b = pos[e.b];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.max(Math.hypot(dx, dy), 1);
        const cx = (a.x + b.x) / 2 + (-dy / dist) * dist * 0.13;
        const cy = (a.y + b.y) / 2 + (dx / dist) * dist * 0.13;
        const c1 = nodeColorRgb(NODES[e.a].heat, theme);
        const c2 = nodeColorRgb(NODES[e.b].heat, theme);
        const base = isLight ? 0.15 : 0.16;
        const weight = isLight ? 0.24 : 0.28;
        const grad = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
        grad.addColorStop(0, rgba(c1, base + e.w * weight));
        grad.addColorStop(1, rgba(c2, base + e.w * weight));
        ctx.strokeStyle = grad;
        ctx.lineWidth = 0.9 + e.w * 0.9;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.quadraticCurveTo(cx, cy, b.x, b.y);
        ctx.stroke();
      }

      // Concept nodes
      for (let i = 0; i < NODES.length; i++) {
        const n = NODES[i];
        const p = pos[i];
        const c = nodeColorRgb(n.heat, theme);
        const rad = n.r;

        const halo = ctx.createRadialGradient(p.x, p.y, rad * 0.4, p.x, p.y, rad * 3.8);
        halo.addColorStop(0, rgba(c, isLight ? 0.2 : 0.34));
        halo.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(p.x, p.y, rad * 3.8, 0, Math.PI * 2);
        ctx.fill();

        const core = ctx.createRadialGradient(
          p.x - rad * 0.28,
          p.y - rad * 0.32,
          rad * 0.1,
          p.x,
          p.y,
          rad
        );
        core.addColorStop(0, isLight ? "#FFFFFF" : theme.nodeCoreHighlight);
        core.addColorStop(1, rgba(c, 1));
        ctx.fillStyle = core;
        ctx.beginPath();
        ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = rgba(c, isLight ? 0.3 : 0.4);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(p.x, p.y, rad + 3.2, 0, Math.PI * 2);
        ctx.stroke();

        if (i === 0) {
          ctx.strokeStyle = rgba(theme.accent2Rgb, isLight ? 0.42 : 0.46);
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.ellipse(p.x, p.y, rad * 2.7, rad * 1.02, 0.45, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = rgba(theme.accentRgb, isLight ? 0.3 : 0.34);
          ctx.setLineDash([3, 6]);
          ctx.beginPath();
          ctx.ellipse(p.x, p.y, rad * 3.5, rad * 1.35, -0.5, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }
    };

    const schedule = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        draw();
      });
    };

    const onMove = (e: PointerEvent) => {
      if (coarse) return;
      const rect = canvas.getBoundingClientRect();
      pointerX = (e.clientX - rect.left) / rect.width;
      pointerY = (e.clientY - rect.top) / rect.height;
      schedule();
    };
    const onLeave = () => {
      pointerX = 0.5;
      pointerY = 0.5;
      schedule();
    };

    const unsub = subscribeThemeChange((_, nextPalette) => {
      theme = nextPalette;
      draw();
    });

    build();
    draw();
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerleave", onLeave);
    const ro = new ResizeObserver(() => {
      build();
      draw();
    });
    ro.observe(wrap);

    return () => {
      if (raf) cancelAnimationFrame(raf);
      unsub();
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerleave", onLeave);
      ro.disconnect();
    };
  }, []);

  return (
    <div ref={wrapRef} className="hero-sky-wrap">
      <canvas ref={canvasRef} className="hero-sky-canvas" aria-hidden="true" />
    </div>
  );
}
