import {
  CONCEPT_TYPES,
  STRENGTH_CATEGORIES,
} from "../constants";
import { getThemeMode, getThemePalette } from "../styles/themePalette";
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
  let cleaned = hex.replace("#", "");
  if (cleaned.length === 3) {
    cleaned = cleaned
      .split("")
      .map((c) => c + c)
      .join("");
  }
  const value = parseInt(cleaned, 16);
  return { r: (value >> 16) & 255, g: (value >> 8) & 255, b: value & 255 };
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

const STRENGTH_STOPS_LIGHT: Array<{ at: number; hex: string }> = [
  { at: 0, hex: "#7A8699" },
  { at: 0.08, hex: "#C0203E" },
  { at: 0.18, hex: "#DC264A" },
  { at: 0.35, hex: "#B56900" },
  { at: 0.5, hex: "#8C7A00" },
  { at: 0.68, hex: "#567A00" },
  { at: 0.85, hex: "#467600" },
  { at: 1, hex: "#2F5A00" },
];

const STRENGTH_STOPS_DARK: Array<{ at: number; hex: string }> = [
  { at: 0, hex: "#5B6880" },
  { at: 0.08, hex: "#FF7C92" },
  { at: 0.18, hex: "#FF6680" },
  { at: 0.35, hex: "#F2B44C" },
  { at: 0.5, hex: "#E0D25A" },
  { at: 0.68, hex: "#D4F272" },
  { at: 0.85, hex: "#CCF44F" },
  { at: 1, hex: "#E2FF84" },
];

export function strengthColor(strength: number): string {
  const s = clamp01(strength);
  const stops = getThemeMode() === "dark" ? STRENGTH_STOPS_DARK : STRENGTH_STOPS_LIGHT;
  for (let i = 0; i < stops.length - 1; i++) {
    const from = stops[i];
    const to = stops[i + 1];
    if (s >= from.at && s <= to.at) {
      const t = to.at === from.at ? 0 : (s - from.at) / (to.at - from.at);
      return rgbToHex(mixHex(from.hex, to.hex, t));
    }
  }
  return stops[stops.length - 1].hex;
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
  const heat = strengthColor(s);
  const rim = conceptType
    ? rgbToHex(mixHex(heat, typeColor(conceptType as ConceptType), 0.26))
    : heat;
  const coreTarget =
    theme.mode === "dark"
      ? s > 0.35
        ? theme.nodeCoreHighlight
        : theme.canvas
      : s > 0.35
        ? "#FFFFFF"
        : "#D9E4FA";
  const coreMix = theme.mode === "dark" ? 0.14 + s * 0.24 : 0.16 + s * 0.28;
  return {
    core: rgbToCss(mixHex(rim, coreTarget, coreMix)),
    rim,
    glow: withAlpha(rim, (theme.mode === "dark" ? 0.18 : 0.12) + s * (theme.mode === "dark" ? 0.42 : 0.2)),
    label: theme.fgPrimary,
  };
}

export function nodeRadius(importance: number): number {
  return 18 + Math.max(1, Math.min(10, importance)) * 3.5;
}

export function categoryColor(category: StrengthCategory): string {
  const theme = getThemePalette();
  if (category === "strong") return theme.accent;
  if (category === "fading") return theme.warn;
  if (category === "critical") return theme.critical;
  return theme.fgFaint;
}

export function categoryGlow(category: StrengthCategory, alpha = 0.28): string {
  return withAlpha(categoryColor(category), alpha);
}

const DARK_CONCEPT_COLORS: Record<ConceptType, string> = {
  decision: "#8FA8FF",
  problem: "#FF7C92",
  fact: "#4FE0A6",
  code: "#D4F272",
  entity: "#FFB36B",
  event: "#7DD9F2",
  preference: "#C9A6FF",
};

export function typeColor(type: ConceptType): string {
  if (getThemeMode() === "dark") {
    return DARK_CONCEPT_COLORS[type] ?? getThemePalette().fgSecondary;
  }
  return CONCEPT_TYPES[type]?.color ?? STRENGTH_CATEGORIES.forgotten.color;
}

export function typeGlow(type: ConceptType, alpha = 0.28): string {
  return withAlpha(typeColor(type), alpha);
}

export function relationshipColor(type: RelationshipType): string {
  const theme = getThemePalette();
  if (type === "related_to") return theme.edgeNeutral;
  if (type === "causes") return withAlpha(theme.accent, theme.mode === "dark" ? 0.56 : 0.5);
  if (type === "evolves_into") return withAlpha(theme.success, theme.mode === "dark" ? 0.54 : 0.48);
  if (type === "replaces") return withAlpha(theme.critical, theme.mode === "dark" ? 0.52 : 0.46);
  if (type === "part_of") return withAlpha(theme.accent2, theme.mode === "dark" ? 0.52 : 0.46);
  if (type === "requires") {
    return withAlpha(theme.mode === "dark" ? "#C4B5FD" : "#7C3AED", theme.mode === "dark" ? 0.52 : 0.46);
  }
  return theme.edgeNeutral;
}
