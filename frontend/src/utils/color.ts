import {
  CONCEPT_TYPES,
  STRENGTH_CATEGORIES,
} from "../constants";
import {
  getThemeMode,
  getThemePalette,
  subscribeThemeChange,
} from "../styles/themePalette";
import type { ConceptType, RelationshipType, StrengthCategory } from "../types";

export interface RGB {
  r: number;
  g: number;
  b: number;
}

export function clamp01(value: number): number {
  return value < 0 ? 0 : value > 1 ? 1 : value;
}

export function lerpScalar(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function hexToRgb(hex: string): RGB {
  let cleaned = hex.replace("#", "").trim();
  if (cleaned.length === 3) {
    cleaned = cleaned
      .split("")
      .map((c) => c + c)
      .join("");
  }
  const value = parseInt(cleaned, 16);
  return {
    r: Number.isFinite(value) ? (value >> 16) & 255 : 0,
    g: Number.isFinite(value) ? (value >> 8) & 255 : 0,
    b: Number.isFinite(value) ? value & 255 : 0,
  };
}

function toHex2(n: number): string {
  const clamped = Math.max(0, Math.min(255, Math.round(n)));
  return clamped.toString(16).padStart(2, "0");
}

export function rgbToHex(rgb: RGB): string {
  return `#${toHex2(rgb.r)}${toHex2(rgb.g)}${toHex2(rgb.b)}`;
}

export function rgbToCss(rgb: RGB, alpha = 1): string {
  return alpha >= 1
    ? `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`
    : `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${Math.round(clamp01(alpha) * 1000) / 1000})`;
}

export function withAlpha(hex: string, alpha: number): string {
  return rgbToCss(hexToRgb(hex), alpha);
}

export function mixHex(a: string, b: string, t: number): RGB {
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  const clamped = clamp01(t);
  return {
    r: Math.round(lerpScalar(ca.r, cb.r, clamped)),
    g: Math.round(lerpScalar(ca.g, cb.g, clamped)),
    b: Math.round(lerpScalar(ca.b, cb.b, clamped)),
  };
}

/* --------------------------------------------------------------------------
   Live ink palette — reads the semantic CSS tokens so the canvas, DOM and
   authored themes never drift apart. Cached per mode.
   -------------------------------------------------------------------------- */

const FALLBACK_HEX: Record<"light" | "dark", Record<string, string>> = {
  light: {
    "brand-primary": "#1f5a4f",
    "brand-primary-hover": "#174a41",
    "brand-primary-deep": "#103b34",
    "accent-refined": "#7a4e18",
    "accent-refined-hi": "#96642a",
    "state-success": "#2e684c",
    "state-warning": "#855811",
    "state-danger": "#963c3c",
    "state-info": "#365b70",
    "state-forgotten": "#6f7469",
    "bg-canvas": "#f1ebdd",
    "bg-surface": "#f8f3e9",
    "bg-elevated": "#fcf8f0",
    "bg-raised": "#f4eee2",
    "text-primary": "#1d221e",
    "text-secondary": "#4c534d",
    "text-tertiary": "#5f665f",
    "concept-decision": "#1f5a4f",
    "concept-problem": "#963c3c",
    "concept-fact": "#2e684c",
    "concept-code": "#6b5a1e",
    "concept-entity": "#8a5a1b",
    "concept-event": "#365b70",
    "concept-preference": "#6f4a7a",
  },
  dark: {
    "brand-primary": "#d6b174",
    "brand-primary-hover": "#e5c48d",
    "brand-primary-deep": "#b48b4e",
    "accent-refined": "#88b3a3",
    "accent-refined-hi": "#a3c8ba",
    "state-success": "#7fb394",
    "state-warning": "#d9aa64",
    "state-danger": "#e28d86",
    "state-info": "#8fb3c8",
    "state-forgotten": "#86887f",
    "bg-canvas": "#101614",
    "bg-surface": "#161d1a",
    "bg-elevated": "#1e2723",
    "bg-raised": "#25302b",
    "text-primary": "#ece6da",
    "text-secondary": "#b9b6aa",
    "text-tertiary": "#97988f",
    "concept-decision": "#7fb3a3",
    "concept-problem": "#e28d86",
    "concept-fact": "#8fbf9f",
    "concept-code": "#d3b46a",
    "concept-entity": "#d6a166",
    "concept-event": "#92b7cc",
    "concept-preference": "#b9a0c4",
  },
};

let inkCache: { mode: "light" | "dark"; tokens: Record<string, string> } | null = null;

function ink(mode: "light" | "dark"): Record<string, string> {
  if (inkCache?.mode === mode) return inkCache.tokens;
  const fallback = FALLBACK_HEX[mode];
  const tokens: Record<string, string> = { ...fallback };
  if (typeof document !== "undefined" && typeof window !== "undefined") {
    const styles = getComputedStyle(document.documentElement);
    for (const key of Object.keys(fallback)) {
      const raw = styles.getPropertyValue(`--${key}`).trim();
      if (raw.startsWith("#")) tokens[key] = raw;
    }
  }
  inkCache = { mode, tokens };
  return tokens;
}

export function resetInkCache(): void {
  inkCache = null;
}

subscribeThemeChange(() => {
  inkCache = null;
});

function tokenColor(name: string): string {
  const mode = getThemeMode();
  return ink(mode)[name] ?? FALLBACK_HEX[mode][name] ?? "#6f7469";
}

/* Curated strength gradient: forgotten → danger → amber → verdigris/brass */
const STRENGTH_STOPS: Array<{ at: number; token: string }> = [
  { at: 0, token: "state-forgotten" },
  { at: 0.1, token: "state-danger" },
  { at: 0.4, token: "state-warning" },
  { at: 0.7, token: "brand-primary" },
  { at: 1, token: "brand-primary-hover" },
];

export function strengthColor(strength: number): string {
  const s = clamp01(strength);
  for (let i = 0; i < STRENGTH_STOPS.length - 1; i++) {
    const from = STRENGTH_STOPS[i];
    const to = STRENGTH_STOPS[i + 1];
    if (s >= from.at && s <= to.at) {
      const t = to.at === from.at ? 0 : (s - from.at) / (to.at - from.at);
      const a = tokenColor(from.token);
      const b = tokenColor(to.token);
      return rgbToHex(mixHex(a, b, t));
    }
  }
  return tokenColor(STRENGTH_STOPS[STRENGTH_STOPS.length - 1].token);
}

export function strengthGlow(strength: number, alphaScale = 1): string {
  const isDark = getThemeMode() === "dark";
  const base = isDark ? 0.14 : 0.08;
  const range = isDark ? 0.34 : 0.16;
  const alpha = (base + clamp01(strength) * range) * alphaScale;
  return withAlpha(strengthColor(strength), alpha);
}

export interface NodePalette {
  core: string;
  rim: string;
  glow: string;
  label: string;
}

export function nodePalette(strength: number, conceptType?: string): NodePalette {
  const s = clamp01(strength);
  const theme = getThemePalette();
  const mode = theme.mode;
  const heat = strengthColor(s);
  const rim = conceptType
    ? rgbToHex(mixHex(heat, typeColor(conceptType as ConceptType), 0.26))
    : heat;
  const coreTarget = mode === "dark" ? tokenColor("bg-elevated") : "#fcf8f0";
  const coreMix = mode === "dark" ? 0.14 + s * 0.24 : 0.16 + s * 0.28;
  return {
    core: rgbToCss(mixHex(rim, coreTarget, coreMix)),
    rim,
    glow: withAlpha(rim, (mode === "dark" ? 0.18 : 0.12) + s * (mode === "dark" ? 0.42 : 0.2)),
    label: theme.fgPrimary,
  };
}

export function nodeRadius(importance: number): number {
  return 18 + Math.max(1, Math.min(10, importance)) * 3.5;
}

export function categoryColor(category: StrengthCategory): string {
  if (category === "strong") return tokenColor("brand-primary");
  if (category === "fading") return tokenColor("state-warning");
  if (category === "critical") return tokenColor("state-danger");
  return tokenColor("state-forgotten");
}

export function categoryGlow(category: StrengthCategory, alpha = 0.28): string {
  return withAlpha(categoryColor(category), alpha);
}

const CONCEPT_TOKENS: Record<ConceptType, string> = {
  decision: "concept-decision",
  problem: "concept-problem",
  fact: "concept-fact",
  code: "concept-code",
  entity: "concept-entity",
  event: "concept-event",
  preference: "concept-preference",
};

export function typeColor(type: ConceptType): string {
  return tokenColor(CONCEPT_TOKENS[type] ?? "text-secondary");
}

export function typeGlow(type: ConceptType, alpha = 0.28): string {
  return withAlpha(typeColor(type), alpha);
}

function cssTriplet(name: string, fallback: string): string {
  if (typeof document !== "undefined" && typeof window !== "undefined") {
    const raw = getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim();
    if (/^\d+\s+\d+\s+\d+$/.test(raw)) return raw;
  }
  return fallback;
}

function alphaToken(triplet: string, alpha: number): string {
  return `rgb(${triplet.replace(/\s+/g, ", ")} / ${alpha})`;
}

export function relationshipColor(type: RelationshipType): string {
  const mode = getThemeMode();
  const dark = mode === "dark";
  const edge = dark ? "236 230 218" : "29 34 30";
  if (type === "related_to") return alphaToken(edge, dark ? 0.26 : 0.22);
  if (type === "causes") {
    return alphaToken(cssTriplet("brand-primary-rgb", dark ? "214 177 116" : "31 90 79"), dark ? 0.56 : 0.5);
  }
  if (type === "evolves_into") {
    return alphaToken(cssTriplet("success-rgb", dark ? "127 179 148" : "46 104 76"), dark ? 0.54 : 0.48);
  }
  if (type === "replaces") {
    return alphaToken(cssTriplet("critical-rgb", dark ? "226 141 134" : "150 60 60"), dark ? 0.52 : 0.46);
  }
  if (type === "part_of") {
    return alphaToken(cssTriplet("accent-refined-rgb", dark ? "136 179 163" : "122 78 24"), dark ? 0.52 : 0.46);
  }
  if (type === "requires") {
    return alphaToken(cssTriplet("accent-refined-rgb", dark ? "136 179 163" : "122 78 24"), dark ? 0.44 : 0.38);
  }
  return alphaToken(edge, dark ? 0.26 : 0.22);
}

/* Keep legacy named strength colors coherent if referenced elsewhere */
export const STRENGTH_CONCEPT_COLORS = {
  strong: STRENGTH_CATEGORIES.strong,
  fading: STRENGTH_CATEGORIES.fading,
  critical: STRENGTH_CATEGORIES.critical,
  forgotten: STRENGTH_CATEGORIES.forgotten,
};

export function conceptColor(type: ConceptType): string {
  return CONCEPT_TYPES[type]?.color ?? tokenColor("text-secondary");
}
