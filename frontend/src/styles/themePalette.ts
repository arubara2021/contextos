export type ThemeMode = "light" | "dark";

export interface ThemePalette {
  mode: ThemeMode;
  canvas: string;
  canvas2: string;
  surface1: string;
  surface2: string;
  surface3: string;
  surface4: string;
  fgPrimary: string;
  fgSecondary: string;
  fgFaint: string;
  accent: string;
  accentHi: string;
  accentDeep: string;
  accent2: string;
  accent2Hi: string;
  accent2Deep: string;
  warn: string;
  critical: string;
  success: string;
  onAccent: string;
  edgeNeutral: string;
  nodeCoreHighlight: string;
  nodeCoreDark: string;
  labelHalo: string;
  starPrimary: string;
  starSecondary: string;
  accentRgb: [number, number, number];
  accentHiRgb: [number, number, number];
  accentDeepRgb: [number, number, number];
  accent2Rgb: [number, number, number];
  accent2HiRgb: [number, number, number];
  accent2DeepRgb: [number, number, number];
  surface3Rgb: [number, number, number];
  surface4Rgb: [number, number, number];
  fgPrimaryRgb: [number, number, number];
  fgSecondaryRgb: [number, number, number];
  surface1Rgb: [number, number, number];
  surface2Rgb: [number, number, number];
  criticalRgb: [number, number, number];
  canvasRgb: [number, number, number];
}

type Rgb = [number, number, number];

const FALLBACK_LIGHT: Omit<ThemePalette, "edgeNeutral" | "nodeCoreHighlight" | "nodeCoreDark" | "labelHalo" | "starPrimary" | "starSecondary"> = {
  mode: "light",
  canvas: "#F1EBDD",
  canvas2: "#E8DFCD",
  surface1: "#F8F3E9",
  surface2: "#FCF8F0",
  surface3: "#F4EEE2",
  surface4: "#E6DCC9",
  fgPrimary: "#1D221E",
  fgSecondary: "#4C534D",
  fgFaint: "#5F665F",
  accent: "#1F5A4F",
  accentHi: "#2E7063",
  accentDeep: "#103B34",
  accent2: "#7A4E18",
  accent2Hi: "#96642A",
  accent2Deep: "#5F3B10",
  warn: "#855811",
  critical: "#963C3C",
  success: "#2E684C",
  onAccent: "#F8F3E9",
  accentRgb: [31, 90, 79],
  accentHiRgb: [46, 112, 99],
  accentDeepRgb: [16, 59, 52],
  accent2Rgb: [122, 78, 24],
  accent2HiRgb: [150, 100, 42],
  accent2DeepRgb: [95, 59, 16],
  fgPrimaryRgb: [29, 34, 30],
  fgSecondaryRgb: [76, 83, 77],
  surface1Rgb: [248, 243, 233],
  surface2Rgb: [252, 248, 240],
  surface3Rgb: [244, 238, 226],
  surface4Rgb: [230, 220, 201],
  criticalRgb: [150, 60, 60],
  canvasRgb: [241, 235, 221],
};

const FALLBACK_DARK: typeof FALLBACK_LIGHT = {
  mode: "dark",
  canvas: "#101614",
  canvas2: "#0A0F0D",
  surface1: "#161D1A",
  surface2: "#1E2723",
  surface3: "#25302B",
  surface4: "#2D3A34",
  fgPrimary: "#ECE6DA",
  fgSecondary: "#B9B6AA",
  fgFaint: "#97988F",
  accent: "#D6B174",
  accentHi: "#E5C48D",
  accentDeep: "#B48B4E",
  accent2: "#88B3A3",
  accent2Hi: "#A3C8BA",
  accent2Deep: "#699687",
  warn: "#D9AA64",
  critical: "#E28D86",
  success: "#7FB394",
  onAccent: "#1A1812",
  accentRgb: [214, 177, 116],
  accentHiRgb: [229, 196, 141],
  accentDeepRgb: [180, 139, 78],
  accent2Rgb: [136, 179, 163],
  accent2HiRgb: [163, 200, 186],
  accent2DeepRgb: [105, 150, 135],
  fgPrimaryRgb: [236, 230, 218],
  fgSecondaryRgb: [185, 182, 170],
  surface1Rgb: [22, 29, 26],
  surface2Rgb: [30, 39, 35],
  surface3Rgb: [37, 48, 43],
  surface4Rgb: [45, 58, 52],
  criticalRgb: [226, 141, 134],
  canvasRgb: [16, 22, 20],
};

type ThemeListener = (mode: ThemeMode, palette: ThemePalette) => void;
const listeners = new Set<ThemeListener>();

export function getThemeMode(): ThemeMode {
  if (typeof document === "undefined") return "dark";
  return document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark";
}

function parseRgbTriplet(raw: string, fallback: Rgb): Rgb {
  const cleaned = raw.trim().replace(/\s+/g, " ");
  const space = cleaned.split(" ").map(Number);
  if (space.length === 3 && space.every((n) => Number.isFinite(n))) {
    return [space[0], space[1], space[2]];
  }
  const commas = cleaned.split(",").map((n) => Number(n.trim()));
  if (commas.length === 3 && commas.every((n) => Number.isFinite(n))) {
    return [commas[0], commas[1], commas[2]];
  }
  return fallback;
}

function rgbCss(rgb: Rgb, alpha = 1): string {
  return alpha >= 1
    ? `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`
    : `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha})`;
}

function readCssVar(styles: CSSStyleDeclaration, name: string): string {
  return styles.getPropertyValue(name).trim();
}

let cachedPalette: { mode: ThemeMode; palette: ThemePalette } | null = null;

export function resetPaletteCache(): void {
  cachedPalette = null;
}

/**
 * Reads the live theme from CSS custom properties. The CSS token file is the
 * single source of truth, so canvas rendering and DOM never drift apart.
 */
export function getThemePalette(mode?: ThemeMode): ThemePalette {
  const active = mode ?? getThemeMode();
  if (!mode && cachedPalette?.mode === active) return cachedPalette.palette;
  const base = active === "dark" ? FALLBACK_DARK : FALLBACK_LIGHT;

  if (typeof document === "undefined" || typeof window === "undefined") {
    return withDerived(base);
  }

  const styles = getComputedStyle(document.documentElement);
  const rgb = (name: string, fallback: Rgb) => parseRgbTriplet(readCssVar(styles, name), fallback);

  const accentRgb = rgb("--brand-primary-rgb", base.accentRgb);
  const accentHiRgb = rgb("--accent-hi-rgb", base.accentHiRgb);
  const accentDeepRgb = rgb("--accent-deep-rgb", base.accentDeepRgb);
  const accent2Rgb = rgb("--accent-refined-rgb", base.accent2Rgb);
  const accent2HiRgb = rgb("--accent-refined-hi-rgb", base.accent2HiRgb);
  const accent2DeepRgb = rgb("--accent-refined-deep-rgb", base.accent2DeepRgb);
  const fgPrimaryRgb = rgb("--fg-primary-rgb", base.fgPrimaryRgb);
  const fgSecondaryRgb = rgb("--fg-secondary-rgb", base.fgSecondaryRgb);
  const surface1Rgb = rgb("--bg-surface-rgb", base.surface1Rgb);
  const surface2Rgb = rgb("--bg-elevated-rgb", base.surface2Rgb);
  const criticalRgb = rgb("--critical-rgb", base.criticalRgb);
  const canvasRgb = rgb("--bg-canvas-rgb", base.canvasRgb);
  const surface3Rgb = rgb("--bg-raised-rgb", base.surface3Rgb ?? base.surface2Rgb);
  const surface4Rgb = rgb("--bg-recessed-rgb", base.surface4Rgb);
  const fgFaintRgb = rgb("--fg-faint-rgb", [95, 102, 95]);
  const warnRgb = rgb("--warn-rgb", [133, 88, 17]);
  const successRgb = rgb("--success-rgb", [46, 104, 76]);
  const onAccentRgb = rgb("--on-accent-rgb", [248, 243, 233]);

  const palette: ThemePalette = {
    mode: active,
    canvas: rgbCss(canvasRgb),
    canvas2: rgbCss(rgb("--bg-recessed-rgb", [10, 15, 13])),
    surface1: rgbCss(surface1Rgb),
    surface2: rgbCss(surface2Rgb),
    surface3: rgbCss(surface3Rgb),
    surface4: rgbCss(surface4Rgb),
    fgPrimary: rgbCss(fgPrimaryRgb),
    fgSecondary: rgbCss(fgSecondaryRgb),
    fgFaint: rgbCss(fgFaintRgb),
    accent: rgbCss(accentRgb),
    accentHi: rgbCss(accentHiRgb),
    accentDeep: rgbCss(accentDeepRgb),
    accent2: rgbCss(accent2Rgb),
    accent2Hi: rgbCss(accent2HiRgb),
    accent2Deep: rgbCss(accent2DeepRgb),
    warn: rgbCss(warnRgb),
    critical: rgbCss(criticalRgb),
    success: rgbCss(successRgb),
    onAccent: rgbCss(onAccentRgb),
    edgeNeutral: rgbCss(fgPrimaryRgb, 0.24),
    nodeCoreHighlight: rgbCss(surface2Rgb),
    nodeCoreDark: rgbCss(canvasRgb),
    labelHalo: rgbCss(canvasRgb, 0.92),
    starPrimary: rgbCss(accent2Rgb, 0.48),
    starSecondary: rgbCss(accentRgb, 0.42),
    accentRgb,
    accentHiRgb,
    accentDeepRgb,
    accent2Rgb,
    accent2HiRgb: rgb("--accent-refined-hi-rgb", accent2HiRgb),
    accent2DeepRgb,
    surface3Rgb,
    surface4Rgb,
    fgPrimaryRgb,
    fgSecondaryRgb,
    surface1Rgb,
    surface2Rgb,
    criticalRgb,
    canvasRgb,
  };
  if (!mode) cachedPalette = { mode: active, palette };
  return palette;
}

function withDerived(base: typeof FALLBACK_LIGHT): ThemePalette {
  const edge = base.mode === "dark" ? "rgba(236, 230, 218, 0.24)" : "rgba(29, 34, 30, 0.24)";
  return {
    ...base,
    edgeNeutral: edge,
    nodeCoreHighlight: base.surface2,
    nodeCoreDark: base.canvas,
    labelHalo:
      base.mode === "dark" ? "rgba(16, 22, 20, 0.92)" : "rgba(241, 235, 221, 0.92)",
    starPrimary:
      base.mode === "dark" ? "rgba(136, 179, 163, 0.48)" : "rgba(122, 78, 24, 0.42)",
    starSecondary:
      base.mode === "dark" ? "rgba(214, 177, 116, 0.46)" : "rgba(31, 90, 79, 0.4)",
  };
}

export function subscribeThemeChange(listener: ThemeListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function notifyThemeChange(mode: ThemeMode): void {
  cachedPalette = null;
  const palette = getThemePalette(mode);
  for (const listener of listeners) {
    listener(mode, palette);
  }
}

export function rgba(rgb: [number, number, number], alpha: number): string {
  return `rgb(${rgb[0]} ${rgb[1]} ${rgb[2]} / ${alpha})`;
}
