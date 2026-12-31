import { useEffect, useRef } from "react";
import {
  getThemePalette,
  subscribeThemeChange,
  type ThemePalette,
} from "../../styles/themePalette";

interface MiniNode {
  nx: number;
  ny: number;
  r: number;
  label: string;
  accent?: boolean;
}

const NODES_INIT: MiniNode[] = [
  { nx: 0.5, ny: 0.5, r: 8, label: "Context Core", accent: true },
  { nx: 0.2, ny: 0.28, r: 5, label: "Cache LRU" },
  { nx: 0.78, ny: 0.26, r: 5.5, label: "Vector Index" },
  { nx: 0.26, ny: 0.76, r: 4.5, label: "Orders API" },
  { nx: 0.76, ny: 0.74, r: 5, label: "Decay Curve", accent: true },
  { nx: 0.5, ny: 0.14, r: 4, label: "CockroachDB" },
  { nx: 0.87, ny: 0.52, r: 4, label: "Prompt Budget" },
  { nx: 0.12, ny: 0.54, r: 4, label: "GRPO Notes" },
];

const EDGES: Array<[number, number]> = [
  [0, 1],
  [0, 2],
  [0, 3],
  [0, 4],
  [0, 5],
  [1, 5],
  [2, 5],
  [2, 6],
  [4, 6],
  [3, 7],
  [0, 7],
  [1, 3],
];

const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(max, value));

type Rgb = [number, number, number];
const tri = (rgb: Rgb, alpha: number) => `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha})`;

/**
 * Draggable constellation map rendered from the live theme palette. Flat,
 * engraved catalog marks — no glossy spheres, no hard-coded colors.
 */
export function MiniGraph() {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let theme: ThemePalette = getThemePalette();
    let W = 1;
    let H = 1;
    let dpr = 1;
    let raf = 0;
    let drag = -1;
    let hover = -1;
    let moved = false;
    let dragOffsetX = 0;
    let dragOffsetY = 0;

    const nodes: MiniNode[] = NODES_INIT.map((n) => ({ ...n }));
    const toCanvas = (nx: number, ny: number) => ({ x: nx * W, y: ny * H });

    const hit = (x: number, y: number) => {
      for (let i = nodes.length - 1; i >= 0; i--) {
        const p = toCanvas(nodes[i].nx, nodes[i].ny);
        if (Math.hypot(x - p.x, y - p.y) <= nodes[i].r + 16) return i;
      }
      return -1;
    };

    const localXY = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      return { x: event.clientX - rect.left, y: event.clientY - rect.top };
    };

    const draw = () => {
      const ink = theme.fgPrimaryRgb;
      const brand = theme.accentRgb;
      const patina = theme.accent2Rgb;
      const nodeFill = theme.surface2;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      // Engraved orbit rings
      ctx.strokeStyle = tri(ink, 0.08);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(W * 0.5, H * 0.5, W * 0.37, H * 0.34, -0.18, 0, Math.PI * 2);
      ctx.stroke();

      ctx.setLineDash([2, 7]);
      ctx.beginPath();
      ctx.ellipse(W * 0.5, H * 0.5, W * 0.22, H * 0.2, 0.22, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      const activeIdx = drag >= 0 ? drag : hover >= 0 ? hover : 0;

      // Straight architectural edges
      for (const [a, b] of EDGES) {
        const p = toCanvas(nodes[a].nx, nodes[a].ny);
        const q = toCanvas(nodes[b].nx, nodes[b].ny);
        const hot = a === activeIdx || b === activeIdx;
        ctx.strokeStyle = hot ? tri(brand, 0.72) : tri(ink, 0.15);
        ctx.lineWidth = hot ? 1.4 : 0.9;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(q.x, q.y);
        ctx.stroke();
      }

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const compact = W < 260;
      const labelSize = W < 380 ? 10.2 : 11.5;

      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        const p = toCanvas(n.nx, n.ny);
        const isActive = i === activeIdx;
        const linked = EDGES.some(
          ([a, b]) => (a === activeIdx && b === i) || (b === activeIdx && a === i)
        );

        // Soft lamplight halo behind the selected node
        if (isActive) {
          const halo = ctx.createRadialGradient(p.x, p.y, n.r, p.x, p.y, n.r + 26);
          halo.addColorStop(0, tri(brand, 0.18));
          halo.addColorStop(1, tri(brand, 0));
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(p.x, p.y, n.r + 26, 0, Math.PI * 2);
          ctx.fill();
        }

        // Outer ring
        ctx.beginPath();
        ctx.arc(p.x, p.y, n.r + (isActive ? 6 : 3.5), 0, Math.PI * 2);
        ctx.fillStyle = nodeFill;
        ctx.fill();
        ctx.strokeStyle = isActive || n.accent
          ? tri(brand, isActive ? 0.95 : 0.58)
          : tri(ink, linked ? 0.48 : 0.24);
        ctx.lineWidth = isActive ? 1.4 : 1;
        ctx.stroke();

        // Inner dot
        ctx.beginPath();
        ctx.arc(p.x, p.y, n.r * 0.62, 0, Math.PI * 2);
        ctx.fillStyle = n.accent
          ? tri(brand, 0.95)
          : isActive
            ? tri(patina, 0.95)
            : tri(ink, linked ? 0.86 : 0.48);
        ctx.fill();

        if (!compact || isActive || i === 0) {
          ctx.font = `${isActive ? 600 : 500} ${labelSize}px "Instrument Sans Variable", "Segoe UI", system-ui, sans-serif`;
          ctx.lineJoin = "round";
          ctx.lineWidth = 3;
          ctx.strokeStyle = nodeFill;
          const offsetY = n.ny > 0.72 ? -(n.r + 17) : n.r + 17;
          ctx.strokeText(n.label, p.x, p.y + offsetY);
          ctx.fillStyle = tri(ink, isActive ? 0.96 : 0.66);
          ctx.fillText(n.label, p.x, p.y + offsetY);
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

    const resize = () => {
      const rect = wrap.getBoundingClientRect();
      W = Math.max(1, rect.width);
      H = Math.max(1, rect.height);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      draw();
    };

    const onDown = (event: PointerEvent) => {
      const { x, y } = localXY(event);
      const target = hit(x, y);
      if (target >= 0) {
        drag = target;
        moved = false;
        const p = toCanvas(nodes[target].nx, nodes[target].ny);
        dragOffsetX = x - p.x;
        dragOffsetY = y - p.y;
        canvas.setPointerCapture(event.pointerId);
        canvas.style.cursor = "grabbing";
        schedule();
      }
    };

    const onMove = (event: PointerEvent) => {
      const { x, y } = localXY(event);
      if (drag >= 0) {
        nodes[drag].nx = clamp((x - dragOffsetX) / W, 0.09, 0.91);
        nodes[drag].ny = clamp((y - dragOffsetY) / H, 0.12, 0.88);
        moved = true;
        schedule();
        return;
      }
      const target = hit(x, y);
      if (target !== hover) {
        hover = target;
        canvas.style.cursor = target >= 0 ? "grab" : "default";
        schedule();
      }
    };

    const onUp = (event: PointerEvent) => {
      if (drag >= 0) {
        if (!moved) {
          // A plain tap nudges the node slightly so touch users see feedback.
          nodes[drag].ny = clamp(nodes[drag].ny + 0.012, 0.12, 0.88);
        }
        drag = -1;
        canvas.style.cursor = "grab";
        if (canvas.hasPointerCapture(event.pointerId)) {
          canvas.releasePointerCapture(event.pointerId);
        }
        schedule();
      }
    };

    const onLeave = () => {
      if (drag < 0 && hover !== -1) {
        hover = -1;
        schedule();
      }
    };

    const unsub = subscribeThemeChange((_, nextPalette) => {
      theme = nextPalette;
      schedule();
    });

    const ro = new ResizeObserver(resize);
    ro.observe(wrap);
    resize();

    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onUp);
    canvas.addEventListener("pointerleave", onLeave);

    return () => {
      if (raf) cancelAnimationFrame(raf);
      unsub();
      ro.disconnect();
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
      canvas.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  return (
    <div ref={wrapRef} className="lp-constellation">
      <canvas
        ref={canvasRef}
        role="img"
        aria-label="Interactive memory graph with eight connected concepts. Drag a node, or tap one, to rearrange the constellation."
      />
      <span className="lp-constellation-hint">Drag nodes to rearrange</span>
    </div>
  );
}
