import { getThemePalette } from "../styles/themePalette";
import type { Camera } from "./camera";
import type { SignalSystem } from "./signals";
import type { GraphNode, RenderOptions, Scene } from "./types";
import { RING_LABELS } from "./layouts";
import { RELATIONSHIP_TYPES } from "../constants";
import { clampScalar } from "../utils/vec";

const SANS_FONT = '"Instrument Sans Variable", "Instrument Sans", "Avenir Next", system-ui, sans-serif';
const DISPLAY_FONT = '"Newsreader Variable", "Newsreader", "Iowan Old Style", Georgia, serif';
const MONO_FONT = 'ui-monospace, "Cascadia Mono", "SF Mono", Consolas, monospace';

interface ArchivalPalette {
  dark: boolean;
  canvas: string;
  surface1: string;
  surface2: string;
  ink: string;
  inkRgb: [number, number, number];
  muted: string;
  faint: string;
  brass: string;
  brassRgb: [number, number, number];
  amber: string;
  rose: string;
  slate: string;
  line: string;
  lineStrong: string;
  edgeCore: string;
  shadow: string;
  onBrass: string;
  coreFace: string;
  coreInk: string;
  coreDot: string;
}

type Triplet = [number, number, number];

function readTriplet(styles: CSSStyleDeclaration, name: string, fallback: Triplet): Triplet {
  const raw = styles.getPropertyValue(name).trim();
  const parts = raw.split(/[\s,]+/).map(Number);
  if (parts.length === 3 && parts.every((n) => Number.isFinite(n))) {
    return [parts[0], parts[1], parts[2]];
  }
  return fallback;
}

function readHex(styles: CSSStyleDeclaration, name: string, fallback: string): string {
  const raw = styles.getPropertyValue(name).trim();
  return raw.startsWith("#") ? raw : fallback;
}

let archivalCache: { mode: string; palette: ArchivalPalette } | null = null;

function getArchival(): ArchivalPalette {
  const theme = getThemePalette();
  const dark = theme.mode === "dark";
  if (archivalCache?.mode === theme.mode) return archivalCache.palette;

  const fallback: ArchivalPalette = dark
    ? {
        dark: true,
        canvas: "#101614",
        surface1: "#1e2723",
        surface2: "#161d1a",
        ink: "#ece6da",
        inkRgb: [236, 230, 218],
        muted: "#b9b6aa",
        faint: "#97988f",
        brass: "#d6b174",
        brassRgb: [214, 177, 116],
        amber: "#d9aa64",
        rose: "#e28d86",
        slate: "#86887f",
        line: "rgba(236, 230, 218, 0.12)",
        lineStrong: "rgba(236, 230, 218, 0.24)",
        edgeCore: "rgba(236, 230, 218, 0.22)",
        shadow: "rgba(0, 3, 2, 0.55)",
        onBrass: "#1a1812",
        coreFace: "#1e2723",
        coreInk: "rgba(236, 230, 218, 0.52)",
        coreDot: "#d6b174",
      }
    : {
        dark: false,
        canvas: "#f1ebdd",
        surface1: "#fcf8f0",
        surface2: "#f8f3e9",
        ink: "#1d221e",
        inkRgb: [29, 34, 30],
        muted: "#4c534d",
        faint: "#5f665f",
        brass: "#1f5a4f",
        brassRgb: [31, 90, 79],
        amber: "#855811",
        rose: "#963c3c",
        slate: "#6f7469",
        line: "rgba(29, 34, 30, 0.12)",
        lineStrong: "rgba(29, 34, 30, 0.24)",
        edgeCore: "rgba(29, 34, 30, 0.22)",
        shadow: "rgba(42, 34, 22, 0.16)",
        onBrass: "#f8f3e9",
        coreFace: "#1d221e",
        coreInk: "rgba(246, 241, 231, 0.5)",
        coreDot: "#e8d4b4",
      };

  if (typeof document === "undefined" || typeof window === "undefined") {
    return fallback;
  }

  const styles = getComputedStyle(document.documentElement);
  const brassRgb = readTriplet(styles, "--brand-primary-rgb", fallback.brassRgb);
  const inkRgb = readTriplet(styles, "--fg-primary-rgb", fallback.inkRgb);
  const shadowRgb = readTriplet(styles, "--shadow-rgb", dark ? [0, 3, 2] : [42, 34, 22]);
  const lineRgb = readTriplet(styles, "--line-rgb", dark ? [214, 204, 186] : [48, 42, 32]);

  const palette: ArchivalPalette = {
    dark,
    canvas: readHex(styles, "--bg-canvas", fallback.canvas),
    surface1: readHex(styles, "--bg-elevated", fallback.surface1),
    surface2: readHex(styles, "--bg-surface", fallback.surface2),
    ink: readHex(styles, "--text-primary", fallback.ink),
    inkRgb,
    muted: readHex(styles, "--text-secondary", fallback.muted),
    faint: readHex(styles, "--text-tertiary", fallback.faint),
    brass: readHex(styles, "--brand-primary", fallback.brass),
    brassRgb,
    amber: readHex(styles, "--state-warning", fallback.amber),
    rose: readHex(styles, "--state-danger", fallback.rose),
    slate: readHex(styles, "--state-forgotten", fallback.slate),
    line: rgbaOf(lineRgb, 0.12),
    lineStrong: rgbaOf(lineRgb, 0.24),
    edgeCore: rgbaOf(inkRgb, dark ? 0.22 : 0.2),
    shadow: rgbaOf(shadowRgb, dark ? 0.55 : 0.16),
    onBrass: readHex(styles, "--brand-on-primary", fallback.onBrass),
    coreFace: dark
      ? readHex(styles, "--bg-elevated", fallback.coreFace)
      : readHex(styles, "--text-primary", fallback.coreFace),
    coreInk: dark ? rgbaOf(inkRgb, 0.52) : "rgba(246, 241, 231, 0.5)",
    coreDot: dark ? readHex(styles, "--brand-primary", fallback.coreDot) : "#e8d4b4",
  };
  archivalCache = { mode: theme.mode, palette };
  return palette;
}

function rgbaOf(rgb: [number, number, number], alpha: number): string {
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha})`;
}

function categoryTint(category: string, p: ArchivalPalette): string {
  if (category === "strong") return p.brass;
  if (category === "fading") return p.amber;
  if (category === "critical") return p.rose;
  return p.slate;
}

interface Emphasis {
  active: Set<string> | null;
  activeEdges: Set<string> | null;
}

interface LabelCandidate {
  x0: number;
  top: number;
  cardW: number;
  cardH: number;
  dotX: number;
  dotY: number;
  dotR: number;
  name: string;
  nameX: number;
  nameY: number;
  nameSize: number;
  meta: string | null;
  metaX: number;
  metaY: number;
  metaSize: number;
  screenRect: Rect;
  priority: number;
  forced: boolean;
  bright: boolean;
  dot: string;
  borderW: number;
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

function overlaps(a: Rect, b: Rect): boolean {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

/**
 * Archival Cartography renderer for ContextOS Cortex.
 * Fixed world-space card proportions so cards never explode or clip on mobile
 * zoom; solid tonal concept discs (zero eyeball artifacts); crisp contrast.
 */
export class CortexRenderer {
  private ctx: CanvasRenderingContext2D;
  private pulseStarts = new Map<string, number>();

  constructor(ctx: CanvasRenderingContext2D) {
    this.ctx = ctx;
  }

  render(
    scene: Scene,
    camera: Camera,
    signals: SignalSystem,
    options: RenderOptions,
    width: number,
    height: number
  ): void {
    const { ctx } = this;
    const p = getArchival();
    ctx.setTransform(options.dpr, 0, 0, options.dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    this.drawCartographyField(camera, width, height, p);
    if (scene.nodes.length === 0) {
      this.drawEmptyNexus(options.time, width, height, options.reducedMotion, p);
    }

    ctx.save();
    ctx.translate(width / 2, height / 2);
    ctx.rotate(camera.rotation);
    ctx.scale(camera.zoom, camera.zoom);
    ctx.translate(-camera.x, -camera.y);

    this.syncPulses(options.pulseIds, options.time);
    const emphasis = this.computeEmphasis(scene, options);
    this.drawScaffold(scene, emphasis, options, camera, p);
    this.drawDocumentHull(scene, emphasis, options, camera, p);
    this.drawEdges(scene, emphasis, options.time, options.reducedMotion, p);
    this.drawSignals(signals, scene.nodeById, p);
    this.drawNodes(scene, emphasis, options, p);
    this.drawLabels(scene, emphasis, options, camera, width, height, p);

    ctx.restore();
    if (options.retrieving) {
      this.drawRetrievalBreath(options.time, width, height, options.reducedMotion, p);
    }
  }

  private drawCartographyField(
    camera: Camera,
    width: number,
    height: number,
    p: ArchivalPalette
  ): void {
    const { ctx } = this;

    // Quiet drafting dot-matrix shifting softly with camera parallax
    const step = 44;
    const ox = (camera.x * 0.08) % step;
    const oy = (camera.y * 0.08) % step;
    ctx.fillStyle = rgbaOf(p.inkRgb, p.dark ? 0.09 : 0.09);
    for (let x = -ox; x < width + step; x += step) {
      for (let y = -oy; y < height + step; y += step) {
        ctx.fillRect(x - 0.7, y - 0.7, 1.4, 1.4);
      }
    }

    // Subtle fixed compass backdrop rings
    const cx = width / 2;
    const cy = height / 2;
    const baseR = Math.min(width, height) * 0.43;
    ctx.save();
    ctx.strokeStyle = rgbaOf(p.brassRgb, p.dark ? 0.1 : 0.13);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, baseR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.setLineDash([3, 10]);
    ctx.strokeStyle = rgbaOf(p.inkRgb, p.dark ? 0.065 : 0.08);
    ctx.beginPath();
    ctx.arc(cx, cy, baseR * 0.66, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  private drawEmptyNexus(
    time: number,
    width: number,
    height: number,
    reduced: boolean,
    p: ArchivalPalette
  ): void {
    const { ctx } = this;
    const cx = width / 2;
    const cy = height / 2;
    const breathe = reduced ? 1 : 0.96 + 0.04 * Math.sin(time * 0.00075);

    const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, 240 * breathe);
    glow.addColorStop(0, rgbaOf(p.brassRgb, p.dark ? 0.14 : 0.12));
    glow.addColorStop(1, rgbaOf(p.brassRgb, 0));
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, 240 * breathe, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = rgbaOf(p.brassRgb, 0.3);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, 88 * breathe, 0, Math.PI * 2);
    ctx.stroke();

    ctx.setLineDash([3, 8]);
    ctx.strokeStyle = rgbaOf(p.inkRgb, 0.18);
    ctx.beginPath();
    ctx.arc(cx, cy, 138, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  private syncPulses(pulseIds: Set<string>, time: number): void {
    for (const id of pulseIds) {
      if (!this.pulseStarts.has(id)) this.pulseStarts.set(id, time);
    }
    for (const [id, start] of this.pulseStarts) {
      if (time - start > 950) this.pulseStarts.delete(id);
    }
  }

  private computeEmphasis(scene: Scene, options: RenderOptions): Emphasis {
    const hasFocus =
      options.highlightedIds.size > 0 || options.hover?.nodeId != null;
    if (!hasFocus) return { active: null, activeEdges: null };
    const active = new Set<string>(options.highlightedIds);
    if (options.hover?.nodeId) active.add(options.hover.nodeId);
    const activeEdges = new Set<string>();
    for (const edge of scene.edges) {
      if (active.has(edge.source) || active.has(edge.target)) {
        activeEdges.add(edge.id);
        active.add(edge.source);
        active.add(edge.target);
      }
    }
    return { active, activeEdges };
  }

  private drawScaffold(
    scene: Scene,
    emphasis: Emphasis,
    options: RenderOptions,
    camera: Camera,
    p: ArchivalPalette
  ): void {
    const dim = emphasis.active !== null ? 0.35 : 1;
    if (options.layout === "orbit") this.drawOrbitScaffold(scene, dim, p);
    else if (options.layout === "timeline")
      this.drawTimelineScaffold(scene, dim, p);
    else this.drawConstellationScaffold(scene, dim, camera, p);
  }

  private drawConstellationScaffold(
    scene: Scene,
    dim: number,
    camera: Camera,
    p: ArchivalPalette
  ): void {
    const { ctx } = this;
    const counts = new Map<string, number>();
    const centers = new Map<
      string,
      { x: number; y: number; r: number; label: string; count: number }
    >();
    for (const node of scene.nodes) {
      if (node.clusterId == null) continue;
      counts.set(node.clusterId, (counts.get(node.clusterId) ?? 0) + 1);
      if (!node.clusterAnchor) continue;
      centers.set(node.clusterId, {
        x: node.clusterCenterX ?? node.x,
        y: node.clusterCenterY ?? node.y,
        r: node.clusterRadius ?? 60,
        label: node.conceptType,
        count: 0,
      });
    }
    const zoom = camera.zoom;
    for (const [id, c] of centers) {
      c.count = counts.get(id) ?? 0;
      ctx.strokeStyle = rgbaOf(p.brassRgb, 0.22 * dim);
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 7]);
      ctx.beginPath();
      ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      const size = clampScalar(11 / zoom, 4, 15);
      ctx.font = `600 ${size}px ${SANS_FONT}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "bottom";
      ctx.fillStyle = rgbaOf(p.inkRgb, 0.72 * dim);
      ctx.fillText(
        `${c.label[0].toUpperCase()}${c.label.slice(1)} · ${c.count}`,
        c.x,
        c.y - c.r - 10 / zoom
      );
    }
  }

  private drawOrbitScaffold(
    scene: Scene,
    dim: number,
    p: ArchivalPalette
  ): void {
    const { ctx } = this;
    const ringRadii = new Map<number, number>();
    const spokes = new Map<number, string>();
    for (const node of scene.nodes) {
      if (
        node.ring != null &&
        node.orbitRadius != null &&
        !ringRadii.has(node.ring)
      ) {
        ringRadii.set(node.ring, node.orbitRadius);
      }
      if (
        node.wedgeAngle != null &&
        node.wedgeLabel &&
        !spokes.has(Math.round(node.wedgeAngle * 1000))
      ) {
        spokes.set(Math.round(node.wedgeAngle * 1000), node.wedgeLabel);
      }
    }
    const radii = [...ringRadii.values()];
    if (radii.length === 0) return;
    const minR = Math.min(...radii);
    const maxR = Math.max(...radii);

    const rings = [...ringRadii.keys()].sort((a, b) => a - b);
    for (const r of rings) {
      const rad = ringRadii.get(r)!;
      ctx.strokeStyle = rgbaOf(
        r === 0 ? p.brassRgb : p.inkRgb,
        (r === 0 ? 0.38 : 0.16) * dim
      );
      ctx.lineWidth = 1;
      ctx.setLineDash(r === 0 ? [] : [3, 7]);
      ctx.beginPath();
      ctx.arc(0, 0, rad, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = rgbaOf(p.inkRgb, 0.65 * dim);
      ctx.font = `600 10.5px ${MONO_FONT}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "bottom";
      ctx.fillText(RING_LABELS[r] ?? "", 0, -rad - 4);
    }

    for (const [key, label] of spokes) {
      const angle = key / 1000;
      const inner = minR * 0.55;
      const outer = maxR + 28;
      ctx.strokeStyle = rgbaOf(p.inkRgb, 0.11 * dim);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(Math.cos(angle) * inner, Math.sin(angle) * inner);
      ctx.lineTo(Math.cos(angle) * outer, Math.sin(angle) * outer);
      ctx.stroke();

      ctx.fillStyle = rgbaOf(p.inkRgb, 0.72 * dim);
      ctx.font = `600 11px ${SANS_FONT}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(
        label[0].toUpperCase() + label.slice(1),
        Math.cos(angle) * (outer + 20),
        Math.sin(angle) * (outer + 20)
      );
    }
  }

  private drawTimelineScaffold(
    scene: Scene,
    dim: number,
    p: ArchivalPalette
  ): void {
    const { ctx } = this;
    if (scene.nodes.length === 0) return;
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    const rows = new Set<number>();
    for (const node of scene.nodes) {
      const halfW = Math.max(node.radius, (node.boxWidth ?? 0) / 2);
      const halfH = Math.max(node.radius, (node.boxHeight ?? 0) / 2);
      if (node.x - halfW < minX) minX = node.x - halfW;
      if (node.x + halfW > maxX) maxX = node.x + halfW;
      if (node.y - halfH < minY) minY = node.y - halfH;
      if (node.y + halfH > maxY) maxY = node.y + halfH;
      rows.add(Math.round(node.y));
    }

    const nowX = maxX + 52;
    for (const ry of rows) {
      ctx.strokeStyle = rgbaOf(p.inkRgb, 0.06 * dim);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(minX - 28, ry);
      ctx.lineTo(nowX, ry);
      ctx.stroke();
    }

    const trackY = maxY + 38;
    ctx.strokeStyle = rgbaOf(p.inkRgb, 0.22 * dim);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(minX - 20, trackY);
    ctx.lineTo(nowX, trackY);
    ctx.stroke();

    const grad = ctx.createLinearGradient(nowX, minY - 18, nowX, trackY);
    grad.addColorStop(0, rgbaOf(p.brassRgb, 0));
    grad.addColorStop(0.5, rgbaOf(p.brassRgb, 0.5 * dim));
    grad.addColorStop(1, rgbaOf(p.brassRgb, 0.3 * dim));
    ctx.strokeStyle = grad;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(nowX, minY - 18);
    ctx.lineTo(nowX, trackY);
    ctx.stroke();

    ctx.fillStyle = p.brass;
    ctx.globalAlpha = 0.95 * dim;
    ctx.beginPath();
    ctx.arc(nowX, trackY, 3.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = rgbaOf(p.inkRgb, 0.6 * dim);
    ctx.beginPath();
    ctx.arc(minX - 20, trackY, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = `600 12px ${MONO_FONT}`;
    ctx.fillStyle = p.brass;
    ctx.textAlign = "right";
    ctx.textBaseline = "bottom";
    ctx.fillText("NOW", nowX, trackY - 8);

    ctx.fillStyle = p.faint;
    ctx.textAlign = "left";
    ctx.textBaseline = "bottom";
    ctx.fillText("PAST", minX - 20, trackY - 8);
    ctx.globalAlpha = 1;
  }

  private drawDocumentHull(
    scene: Scene,
    emphasis: Emphasis,
    options: RenderOptions,
    camera: Camera,
    p: ArchivalPalette
  ): void {
    if ((options.sceneMode ?? "graph") !== "document") return;
    const expanded = scene.nodes.find(
      (node) => (node.kind ?? "concept") === "document" && node.expanded
    );
    if (!expanded) return;
    const members = scene.nodes.filter(
      (node) => (node.kind ?? "concept") === "concept"
    );
    if (members.length === 0) return;

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const node of members) {
      const r = node.radius || 10;
      if (node.x - r < minX) minX = node.x - r;
      if (node.y - r < minY) minY = node.y - r;
      if (node.x + r > maxX) maxX = node.x + r;
      if (node.y + r > maxY) maxY = node.y + r;
    }

    const pad = 76;
    const x = minX - pad;
    const y = minY - pad;
    const w = maxX - minX + pad * 2;
    const h = maxY - minY + pad * 2;
    const dim = emphasis.active !== null ? 0.45 : 1;
    const { ctx } = this;

    ctx.fillStyle = rgbaOf(p.brassRgb, (p.dark ? 0.05 : 0.06) * dim);
    this.roundRect(x, y, w, h, 20);
    ctx.fill();

    ctx.setLineDash([6, 8]);
    ctx.strokeStyle = rgbaOf(p.brassRgb, 0.34 * dim);
    ctx.lineWidth = 1.2;
    this.roundRect(x, y, w, h, 20);
    ctx.stroke();
    ctx.setLineDash([]);

    const labelSize = clampScalar(11.5 / camera.zoom, 6, 18);
    ctx.font = `600 ${labelSize}px ${SANS_FONT}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillStyle = rgbaOf(p.inkRgb, 0.72 * dim);
    ctx.fillText(expanded.label, x + 20, y + 16);
  }

  private drawEdges(
    scene: Scene,
    emphasis: Emphasis,
    time: number,
    reduced: boolean,
    p: ArchivalPalette
  ): void {
    const { ctx } = this;
    const isMobile = typeof window !== "undefined" && window.innerWidth < 768;
    const lwScale = isMobile ? 1.5 : 1;

    const bezierPoint = (
      ax: number,
      ay: number,
      cpx: number,
      cpy: number,
      bx: number,
      by: number,
      t: number
    ) => {
      const mt = 1 - t;
      return {
        x: mt * mt * ax + 2 * mt * t * cpx + t * t * bx,
        y: mt * mt * ay + 2 * mt * t * cpy + t * t * by,
      };
    };

    for (const edge of scene.edges) {
      const a = scene.nodeById.get(edge.source);
      const b = scene.nodeById.get(edge.target);
      if (!a || !b) continue;
      const emphasized = emphasis.activeEdges?.has(edge.id) ?? false;
      const dimmed = emphasis.active !== null && !emphasized;
      const isCoreEdge =
        edge.edgeKind === "core-document" ||
        (a.kind ?? "concept") === "core" ||
        (b.kind ?? "concept") === "core" ||
        (a.kind ?? "concept") === "domain" ||
        (b.kind ?? "concept") === "domain";
      const isBridge =
        edge.edgeKind === "document-bridge" || edge.crossDocument === true;

      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.max(Math.hypot(dx, dy), 1);
      const bend = Math.min(dist * 0.11, 28);
      const cpx = (a.x + b.x) / 2 + (-dy / dist) * bend;
      const cpy = (a.y + b.y) / 2 + (dx / dist) * bend;

      const drawPath = () => {
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.quadraticCurveTo(cpx, cpy, b.x, b.y);
      };

      if (isCoreEdge) {
        drawPath();
        ctx.globalAlpha = dimmed ? 0.15 : emphasized ? 0.9 : 0.72;
        ctx.strokeStyle = emphasized ? p.brass : p.edgeCore;
        ctx.lineWidth = (emphasized ? 2 : 1.4) * lwScale;
        ctx.setLineDash([]);
        ctx.stroke();

        if (!dimmed && !reduced) {
          const offset = (hashSeed(edge.id) % 100) / 100;
          const pt = (time * 0.00018 + offset) % 1;
          const pos = bezierPoint(a.x, a.y, cpx, cpy, b.x, b.y, pt);
          ctx.globalAlpha = 0.92;
          ctx.fillStyle = p.brass;
          ctx.beginPath();
          ctx.arc(pos.x, pos.y, (emphasized ? 3.2 : 2.5) * lwScale, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
        continue;
      }

      if (isBridge) {
        drawPath();
        ctx.globalAlpha = dimmed ? 0.1 : 0.65;
        ctx.strokeStyle = p.brass;
        ctx.lineWidth = 1.4 * lwScale;
        ctx.setLineDash([5, 6]);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;
        continue;
      }

      const meta =
        RELATIONSHIP_TYPES[edge.type] ?? RELATIONSHIP_TYPES.related_to;
      const isContra = edge.type === "replaces";
      drawPath();
      ctx.globalAlpha = dimmed ? 0.12 : emphasized ? 0.9 : 0.52;
      ctx.strokeStyle = isContra
        ? p.rose
        : emphasized
          ? p.brass
          : rgbaOf(p.inkRgb, p.dark ? 0.36 : 0.34);
      ctx.lineWidth = (emphasized ? 1.8 : 1.25) * lwScale;
      if (edge.type === "evolves_into") {
        ctx.setLineDash([5, 5]);
      } else if (edge.type === "related_to") {
        ctx.setLineDash([2, 5]);
      } else {
        ctx.setLineDash([]);
      }
      ctx.stroke();
      ctx.setLineDash([]);

      if (meta.directed && !dimmed) {
        const tx = b.x - cpx;
        const ty = b.y - cpy;
        const tl = Math.max(Math.hypot(tx, ty), 1);
        const ux = tx / tl;
        const uy = ty / tl;
        const tipX = b.x - ux * (b.radius + 6);
        const tipY = b.y - uy * (b.radius + 6);
        const sz = (emphasized ? 6.5 : 5) * lwScale;
        ctx.fillStyle = isContra ? p.rose : emphasized ? p.brass : p.muted;
        ctx.globalAlpha = 0.72;
        ctx.beginPath();
        ctx.moveTo(tipX, tipY);
        ctx.lineTo(
          tipX - ux * sz - uy * sz * 0.55,
          tipY - uy * sz + ux * sz * 0.55
        );
        ctx.lineTo(
          tipX - ux * sz + uy * sz * 0.55,
          tipY - uy * sz - ux * sz * 0.55
        );
        ctx.closePath();
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }

  private drawSignals(
    signals: SignalSystem,
    nodeById: Map<string, GraphNode>,
    p: ArchivalPalette
  ): void {
    const { ctx } = this;
    for (const signal of signals.signals) {
      const pos = signals.positionOf(signal, nodeById);
      if (!pos) continue;
      const fade = Math.sin(Math.PI * clampScalar(signal.progress, 0, 1));
      ctx.globalAlpha = fade * 0.9;
      ctx.fillStyle = p.brass;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = p.surface1;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  private drawNodes(
    scene: Scene,
    emphasis: Emphasis,
    options: RenderOptions,
    p: ArchivalPalette
  ): void {
    for (const node of scene.nodes) {
      const kind = node.kind ?? "concept";
      if (kind === "core" || kind === "domain") {
        this.drawCoreNode(node, emphasis, options, p);
        continue;
      }
      if (kind === "document") {
        this.drawDocumentNode(node, emphasis, options, p);
        continue;
      }
      this.drawConceptNode(node, emphasis, options, p);
    }
  }

  /**
   * Precision-drafted Archival Compass Medallion (fixed world-space proportions).
   */
  private drawCoreNode(
    node: GraphNode,
    emphasis: Emphasis,
    options: RenderOptions,
    p: ArchivalPalette
  ): void {
    const { ctx } = this;
    const dimmed = emphasis.active !== null && !emphasis.active.has(node.id);
    const isSelected = options.selectedId === node.id;
    const isHovered = options.hover?.nodeId === node.id;
    const isHighlighted = options.highlightedIds.has(node.id);
    const pulseStart = this.pulseStarts.get(node.id);
    const r = Math.max(node.radius || 38, 34);
    const time = options.time;
    const reduced = options.reducedMotion;
    const seed = hashSeed(node.id);

    ctx.globalAlpha = dimmed ? 0.5 : 1;
    ctx.save();
    ctx.translate(node.x, node.y);

    // Subtle warm aura
    const aura = ctx.createRadialGradient(0, 0, r * 0.4, 0, 0, r * 2.1);
    aura.addColorStop(0, rgbaOf(p.brassRgb, p.dark ? 0.18 : 0.15));
    aura.addColorStop(1, rgbaOf(p.brassRgb, 0));
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, r * 2.1, 0, Math.PI * 2);
    ctx.fill();

    // Rotating hairline degree ticks
    const tickRot = reduced ? 0 : time * 0.00008;
    for (let i = 0; i < 24; i++) {
      const ang = (i / 24) * Math.PI * 2 + tickRot;
      const major = i % 6 === 0;
      const inner = r + 5;
      const outer = r + (major ? 12 : 8);
      ctx.strokeStyle = major ? p.brass : rgbaOf(p.inkRgb, 0.28);
      ctx.lineWidth = major ? 1.4 : 0.9;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang) * inner, Math.sin(ang) * inner);
      ctx.lineTo(Math.cos(ang) * outer, Math.sin(ang) * outer);
      ctx.stroke();
    }

    // Outer calibrated ring
    ctx.strokeStyle = rgbaOf(p.inkRgb, isHovered || isSelected ? 0.5 : 0.28);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, r + 2, 0, Math.PI * 2);
    ctx.stroke();

    // Counter-rotating champagne brass horizon arcs
    const sweep = reduced ? 0.5 : time * 0.00038 + seed;
    ctx.strokeStyle = p.brass;
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(0, 0, r - 3, sweep, sweep + 1.2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, r - 3, sweep + Math.PI, sweep + Math.PI + 1.2);
    ctx.stroke();
    ctx.lineCap = "butt";

    // Flat crisp medallion disc
    ctx.fillStyle = p.coreFace;
    ctx.beginPath();
    ctx.arc(0, 0, r - 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = p.brass;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Inner octagon iris
    const octR = (r - 9) * 0.56;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + (reduced ? 0 : -time * 0.00018);
      const px = Math.cos(a) * octR;
      const py = Math.sin(a) * octR;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.strokeStyle = p.coreInk;
    ctx.lineWidth = 1;
    ctx.stroke();

    // Calm center dot
    ctx.fillStyle = p.coreDot;
    ctx.beginPath();
    ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
    ctx.fill();

    if (isSelected || isHighlighted) {
      ctx.beginPath();
      ctx.arc(0, 0, r + 15, 0, Math.PI * 2);
      ctx.strokeStyle = p.brass;
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }

    if (pulseStart !== undefined) {
      const t = (options.time - pulseStart) / 900;
      if (t < 1) {
        ctx.beginPath();
        ctx.arc(0, 0, r + 10 + t * 50, 0, Math.PI * 2);
        ctx.strokeStyle = rgbaOf(p.brassRgb, 0.6 * (1 - t));
        ctx.lineWidth = 1.8 * (1 - t) + 0.5;
        ctx.stroke();
      }
    }

    ctx.restore();

    // Fixed world-space label below medallion (never explodes on mobile zoom!)
    ctx.font = `500 19px ${DISPLAY_FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillStyle = p.ink;
    ctx.fillText(node.label, node.x, node.y + r + 18);

    ctx.font = `500 13px ${SANS_FONT}`;
    ctx.fillStyle = p.faint;
    ctx.fillText(`${node.accessCount ?? 0} memories`, node.x, node.y + r + 40);
    ctx.globalAlpha = 1;
  }

  /**
   * Fixed world-space Document Card: scales identically like a crisp vector
   * graphic at EVERY zoom level — zero overflowing badges or clipped text!
   */
  private drawDocumentNode(
    node: GraphNode,
    emphasis: Emphasis,
    options: RenderOptions,
    p: ArchivalPalette
  ): void {
    const { ctx } = this;
    const dimmed = emphasis.active !== null && !emphasis.active.has(node.id);
    const isSelected = options.selectedId === node.id;
    const isHovered = options.hover?.nodeId === node.id;
    const isHighlighted = options.highlightedIds.has(node.id);
    const pulseStart = this.pulseStarts.get(node.id);
    const solo = node.solo === true || node.documentState === "solo";
    const w = node.boxWidth ?? 276;
    const h = node.boxHeight ?? 88;
    const x = node.x - w / 2;
    const y = node.y - h / 2;
    const radius = 14;

    ctx.globalAlpha = dimmed ? 0.45 : 1;

    // Crisp elevated card face (#FFFFFF in light mode, #0B1F3E in dark mode)
    ctx.save();
    ctx.shadowColor = p.shadow;
    ctx.shadowBlur = isHovered || isSelected ? 26 : 18;
    ctx.shadowOffsetY = isHovered || isSelected ? 8 : 5;
    this.roundRect(x, y, w, h, radius);
    ctx.fillStyle = p.surface1;
    ctx.fill();
    ctx.restore();

    // Firm crisp border (dashed only on solo files)
    ctx.setLineDash(solo ? [5, 5] : []);
    ctx.lineWidth = isSelected || isHighlighted ? 2.2 : 1.4;
    ctx.strokeStyle =
      isSelected || isHighlighted
        ? p.brass
        : isHovered
          ? p.lineStrong
          : solo
            ? rgbaOf(p.inkRgb, 0.28)
            : p.line;
    this.roundRect(x, y, w, h, radius);
    ctx.stroke();
    ctx.setLineDash([]);

    const padX = 18;
    const count = node.conceptCount ?? 0;
    const linked = node.connectedConceptCount ?? 0;
    const linkedRatio = count > 0 ? Math.min(1, linked / count) : 0;

    // Row 1: status dot + full filename + crisp count pill (ALL fixed world px!)
    const row1Y = y + h * 0.35;
    ctx.fillStyle = solo ? p.slate : p.brass;
    ctx.beginPath();
    ctx.arc(x + padX + 4, row1Y, 4, 0, Math.PI * 2);
    ctx.fill();

    const badgeText = String(count);
    ctx.font = `600 12px ${MONO_FONT}`;
    const badgeW = Math.max(28, ctx.measureText(badgeText).width + 14);
    const badgeH = 22;
    const bx = x + w - padX - badgeW;
    const by = row1Y - badgeH / 2;

    this.roundRect(bx, by, badgeW, badgeH, 7);
    ctx.fillStyle = solo
      ? rgbaOf(p.inkRgb, p.dark ? 0.14 : 0.08)
      : p.dark
        ? rgbaOf(p.brassRgb, 0.22)
        : p.coreFace;
    ctx.fill();

    ctx.fillStyle = solo ? p.muted : p.dark ? p.ink : p.onBrass;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(badgeText, bx + badgeW / 2, by + badgeH / 2 + 0.5);

    ctx.font = `600 13.5px ${SANS_FONT}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    const titleX = x + padX + 16;
    const maxTitleW = Math.max(40, bx - titleX - 10);
    ctx.fillStyle = solo ? p.muted : p.ink;
    ctx.fillText(this.fitText(node.label, maxTitleW), titleX, row1Y);

    // Row 2: metadata subtitle
    ctx.font = `500 12px ${SANS_FONT}`;
    const meta = solo
      ? `${count} memories · solo`
      : `${count} memories · ${linked} linked`;
    ctx.fillStyle = p.faint;
    ctx.fillText(this.fitText(meta, w - padX * 2), x + padX, y + h * 0.65);

    // Row 3: linked-ratio micro bar
    const trackX = x + padX;
    const trackY = y + h - 13;
    const trackW = w - padX * 2;
    ctx.fillStyle = rgbaOf(p.inkRgb, p.dark ? 0.14 : 0.1);
    this.roundRect(trackX, trackY, trackW, 3.5, 2);
    ctx.fill();
    if (linkedRatio > 0) {
      ctx.fillStyle = solo ? p.slate : p.brass;
      this.roundRect(trackX, trackY, Math.max(8, trackW * linkedRatio), 3.5, 2);
      ctx.fill();
    }

    if (isSelected || isHighlighted) {
      this.roundRect(x - 5, y - 5, w + 10, h + 10, radius + 4);
      ctx.strokeStyle = rgbaOf(p.brassRgb, 0.72);
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }

    if (pulseStart !== undefined) {
      const t = (options.time - pulseStart) / 900;
      if (t < 1) {
        ctx.globalAlpha = (1 - t) * 0.6;
        this.roundRect(
          x - t * 14,
          y - t * 14,
          w + t * 28,
          h + t * 28,
          radius + t * 8
        );
        ctx.strokeStyle = p.brass;
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }
    }

    ctx.globalAlpha = 1;
  }

  /**
   * Solid tonal editorial concept nodes — crisp strength ring + colored jewel
   * fill (zero white-circle + dark-pupil "eyeball" look!).
   */
  private drawConceptNode(
    node: GraphNode,
    emphasis: Emphasis,
    options: RenderOptions,
    p: ArchivalPalette
  ): void {
    const { ctx } = this;
    const dimmed = emphasis.active !== null && !emphasis.active.has(node.id);
    const isForgotten = node.category === "forgotten";
    const isIsland = node.island === true;
    const r = Math.max(node.radius, 11);
    const isSelected = options.selectedId === node.id;
    const isHovered = options.hover?.nodeId === node.id;
    const isHighlighted = options.highlightedIds.has(node.id);
    const pulseStart = this.pulseStarts.get(node.id);
    const tint = categoryTint(node.category, p);

    ctx.globalAlpha = (dimmed ? 0.35 : 1) * (isIsland ? 0.88 : 1);

    // Soft outer contact shadow for figure-ground separation
    ctx.save();
    ctx.beginPath();
    ctx.arc(node.x, node.y, r, 0, Math.PI * 2);
    ctx.fillStyle = p.surface1;
    ctx.shadowColor = p.shadow;
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 2;
    ctx.fill();
    ctx.restore();

    // Base soft tonal disc fill (colored by memory strength — NOT white + black pupil!)
    ctx.beginPath();
    ctx.arc(node.x, node.y, r - 2.5, 0, Math.PI * 2);
    ctx.fillStyle = tint;
    ctx.globalAlpha = (dimmed ? 0.3 : 1) * (isForgotten ? 0.45 : 0.88);
    ctx.fill();
    ctx.globalAlpha = (dimmed ? 0.35 : 1) * (isIsland ? 0.88 : 1);

    // Subtle crisp inner highlight pin (gives tactile machined token feel)
    ctx.beginPath();
    ctx.arc(node.x, node.y, Math.max(2.6, r * 0.24), 0, Math.PI * 2);
    ctx.fillStyle = p.dark ? rgbaOf(p.inkRgb, 0.42) : rgbaOf([252, 248, 240], 0.72);
    ctx.fill();

    // Outer strength track ring
    ctx.strokeStyle = rgbaOf(p.inkRgb, 0.14);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(node.x, node.y, r + 2, 0, Math.PI * 2);
    ctx.stroke();

    // Active strength progress arc
    ctx.strokeStyle = tint;
    ctx.lineWidth = 2.4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(
      node.x,
      node.y,
      r + 2,
      -Math.PI / 2,
      -Math.PI / 2 + Math.max(0.06, node.strength) * Math.PI * 2
    );
    ctx.stroke();
    ctx.lineCap = "butt";

    if (isIsland) {
      ctx.setLineDash([3, 4]);
      ctx.strokeStyle = rgbaOf(p.inkRgb, 0.3);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(node.x, node.y, r + 7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    if (isSelected || isHighlighted || isHovered) {
      ctx.beginPath();
      ctx.arc(node.x, node.y, r + 7, 0, Math.PI * 2);
      ctx.strokeStyle = p.ink;
      ctx.lineWidth = isSelected || isHighlighted ? 2 : 1.3;
      ctx.stroke();
    }

    if (pulseStart !== undefined) {
      const t = (options.time - pulseStart) / 900;
      if (t < 1) {
        ctx.beginPath();
        ctx.arc(node.x, node.y, r + t * 38, 0, Math.PI * 2);
        ctx.strokeStyle = rgbaOf(p.brassRgb, 0.65 * (1 - t));
        ctx.lineWidth = 1.8 * (1 - t) + 0.5;
        ctx.stroke();
      }
    }

    ctx.globalAlpha = 1;
  }

  private drawLabels(
    scene: Scene,
    emphasis: Emphasis,
    options: RenderOptions,
    camera: Camera,
    width: number,
    height: number,
    p: ArchivalPalette
  ): void {
    if (!options.showLabels) return;
    const zoom = camera.zoom;
    const { ctx } = this;
    const forceLabels = emphasis.active;
    const hasForced = forceLabels !== null && forceLabels.size > 0;
    if (!hasForced && zoom < 1.2) return;

    const s = 1 / zoom;
    const labelSize = clampScalar(11.5 * s, 4, 24);
    const metaSize = labelSize * 0.84;
    const showMeta = zoom >= 0.85;

    const degree = new Map<string, number>();
    for (const edge of scene.edges) {
      degree.set(edge.source, (degree.get(edge.source) ?? 0) + 1);
      degree.set(edge.target, (degree.get(edge.target) ?? 0) + 1);
    }

    const zoomFade = clampScalar((zoom - 1.2) / 0.45, 0, 1);
    const maxLabels = hasForced
      ? Math.max(20, Math.round((width * height) / 12000))
      : Math.max(6, Math.min(60, Math.round((width * height) / 18000)));

    const candidates: LabelCandidate[] = [];
    for (const node of scene.nodes) {
      if ((node.kind ?? "concept") !== "concept") continue;
      const isHovered = options.hover?.nodeId === node.id;
      const isSelected = options.selectedId === node.id;
      const isHighlighted = options.highlightedIds.has(node.id);
      const isForced = hasForced && forceLabels!.has(node.id);
      if (!isForced) {
        if (zoom < 1.2) continue;
        if (zoom < 1.6 && node.importance < 8) continue;
        if (zoom < 1.9 && node.importance < 6) continue;
        if (zoom < 2.3 && node.importance < 4) continue;
      }

      const screen = camera.worldToScreen(node.x, node.y, width, height);
      if (
        screen.x < -80 ||
        screen.x > width + 80 ||
        screen.y < -80 ||
        screen.y > height + 80
      )
        continue;

      const name = truncateLabel(node.label);
      ctx.font = `600 ${labelSize}px ${SANS_FONT}`;
      const nameW = ctx.measureText(name).width;

      const meta = showMeta
        ? `${Math.round(node.strength * 100)}% · ${degree.get(node.id) ?? 0} links`
        : null;
      let metaW = 0;
      if (meta !== null) {
        ctx.font = `500 ${metaSize}px ${MONO_FONT}`;
        metaW = ctx.measureText(meta).width;
      }

      const padX = 9 * s;
      const padTop = 5.5 * s;
      const padBottom = 5.5 * s;
      const dotR = Math.max(2 * s, labelSize * 0.16);
      const innerLeft = padX + dotR + 6 * s;
      const textW = Math.max(nameW, metaW);
      const cardW = innerLeft + textW + padX;
      const line1H = labelSize * 1.25;
      const line2H = meta !== null ? metaSize * 1.35 : 0;
      const cardH = padTop + line1H + line2H + padBottom;
      const top = node.y + node.radius + 9;
      const x0 = node.x - cardW / 2;

      let priority =
        (isForced ? 1e9 : 0) +
        (isHovered ? 1e8 : 0) +
        (isSelected ? 1e7 : 0) +
        (isHighlighted ? 1e6 : 0) +
        (node.clusterAnchor ? 1e5 : 0) +
        node.strength * 1000 +
        node.importance * 20;
      if (node.island) priority -= 50000;

      candidates.push({
        x0,
        top,
        cardW,
        cardH,
        dotX: x0 + padX + dotR,
        dotY: top + padTop + line1H / 2,
        dotR,
        name,
        nameX: x0 + innerLeft,
        nameY: top + padTop + line1H / 2,
        nameSize: labelSize,
        meta,
        metaX: x0 + innerLeft,
        metaY: top + padTop + line1H + line2H / 2,
        metaSize,
        screenRect: {
          x: screen.x - (cardW * zoom) / 2 - 3,
          y: screen.y + node.radius * zoom + 9 * zoom - 3,
          w: cardW * zoom + 6,
          h: cardH * zoom + 6,
        },
        priority,
        forced: isForced,
        bright: isForced || isHovered || isSelected || isHighlighted,
        dot: categoryTint(node.category, p),
        borderW: s,
      });
    }

    candidates.sort((a, b) => b.priority - a.priority);
    const placed: Rect[] = [];
    let shown = 0;
    for (const c of candidates) {
      if (!c.forced && (shown >= maxLabels || placed.some((r) => overlaps(c.screenRect, r))))
        continue;
      this.drawLabel(c, c.forced ? 1 : zoomFade, p);
      placed.push(c.screenRect);
      if (!c.forced) shown++;
    }
  }

  private drawLabel(c: LabelCandidate, fade: number, p: ArchivalPalette): void {
    const { ctx } = this;
    ctx.globalAlpha = fade;
    const radius = Math.min(8 * c.borderW, c.cardH / 2);
    ctx.fillStyle = p.surface1;
    this.roundRect(c.x0, c.top, c.cardW, c.cardH, radius);
    ctx.fill();
    ctx.strokeStyle = c.bright ? p.brass : p.line;
    ctx.lineWidth = c.borderW;
    ctx.stroke();

    ctx.fillStyle = c.dot;
    ctx.beginPath();
    ctx.arc(c.dotX, c.dotY, c.dotR, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = `600 ${c.nameSize}px ${SANS_FONT}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = c.bright ? p.ink : p.muted;
    ctx.fillText(c.name, c.nameX, c.nameY);

    if (c.meta !== null) {
      ctx.font = `500 ${c.metaSize}px ${MONO_FONT}`;
      ctx.fillStyle = p.faint;
      ctx.fillText(c.meta, c.metaX, c.metaY);
    }
    ctx.globalAlpha = 1;
  }

  private fitText(text: string, maxWidth: number): string {
    if (maxWidth <= 0) return "";
    const { ctx } = this;
    if (ctx.measureText(text).width <= maxWidth) return text;
    let value = text;
    while (value.length > 1 && ctx.measureText(`${value}…`).width > maxWidth) {
      value = value.slice(0, -1);
    }
    return `${value}…`;
  }

  private roundRect(x: number, y: number, w: number, h: number, r: number): void {
    const { ctx } = this;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  private drawRetrievalBreath(
    time: number,
    width: number,
    height: number,
    reduced: boolean,
    p: ArchivalPalette
  ): void {
    const { ctx } = this;
    const breath = reduced ? 0.5 : (Math.sin(time * 0.0021) + 1) / 2;
    const cx = width / 2;
    const cy = height / 2;
    const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.hypot(width, height) * 0.55);
    glow.addColorStop(0, rgbaOf(p.brassRgb, (p.dark ? 0.13 : 0.09) + 0.05 * breath));
    glow.addColorStop(0.55, rgbaOf(p.brassRgb, 0.04));
    glow.addColorStop(1, rgbaOf(p.brassRgb, 0));
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = rgbaOf(p.brassRgb, 0.16);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, Math.min(width, height) * (0.24 + 0.08 * breath), 0, Math.PI * 2);
    ctx.stroke();
  }
}

function hashSeed(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) {
    h = (h * 31 + id.charCodeAt(i)) % 997;
  }
  return h;
}

function truncateLabel(label: string): string {
  return label.length > 26 ? `${label.substring(0, 24)}…` : label;
}
