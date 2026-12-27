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
  fgPrimaryRgb: [number, number, number];
  fgSecondaryRgb: [number, number, number];
  surface1Rgb: [number, number, number];
  surface2Rgb: [number, number, number];
  criticalRgb: [number, number, number];
  canvasRgb: [number, number, number];
}

/**
 * Single source of truth for canvas/graph colours. Keep in sync with the
 * RGB triplets in styles/variables.css (Midnight Felt & Parchment).
 */
const LIGHT_PALETTE: ThemePalette = {
  mode: "light",
  canvas: "#EFE7DA",
  canvas2: "#E2D1BD",
  surface1: "#FAF6EF",
  surface2: "#F5EFE4",
  surface3: "#EAE1D3",
  surface4: "#DDD1BE",
  fgPrimary: "#03122B",
  fgSecondary: "#2A3950",
  fgFaint: "#485164",
  accent: "#1D4FFF",
  accentHi: "#4C70FF",
  accentDeep: "#0E33C4",
  accent2: "#365C00",
  accent2Hi: "#5C8A06",
  accent2Deep: "#274400",
  warn: "#B56900",
  critical: "#DC264A",
  success: "#0C8F62",
  onAccent: "#FFFFFF",
  edgeNeutral: "rgba(3, 18, 43, 0.26)",
  nodeCoreHighlight: "#FAF6EF",
  nodeCoreDark: "#03122B",
  labelHalo: "rgba(239, 231, 218, 0.92)",
  starPrimary: "rgba(29, 79, 255, 0.48)",
  starSecondary: "rgba(54, 92, 0, 0.4)",
  accentRgb: [29, 79, 255],
  accentHiRgb: [76, 112, 255],
  accentDeepRgb: [14, 51, 196],
  accent2Rgb: [54, 92, 0],
  accent2HiRgb: [92, 138, 6],
  surface1Rgb: [250, 246, 239],
  surface2Rgb: [245, 239, 228],
  criticalRgb: [220, 38, 74],
  fgPrimaryRgb: [3, 18, 43],
  fgSecondaryRgb: [42, 57, 80],
  canvasRgb: [239, 231, 218],
};

const DARK_PALETTE: ThemePalette = {
  mode: "dark",
  canvas: "#020D24",
  canvas2: "#01091A",
  surface1: "#07172E",
  surface2: "#0B1E3B",
  surface3: "#11284B",
  surface4: "#1A355E",
  fgPrimary: "#F4EFE6",
  fgSecondary: "#C4B8A6",
  fgFaint: "#9E9487",
  accent: "#6285FF",
  accentHi: "#8EA9FF",
  accentDeep: "#3A5CE0",
  accent2: "#CCF44F",
  accent2Hi: "#E2FF84",
  accent2Deep: "#98BE2C",
  warn: "#F2B44C",
  critical: "#FF6680",
  success: "#3ED59A",
  onAccent: "#020D24",
  edgeNeutral: "rgba(226, 209, 189, 0.3)",
  nodeCoreHighlight: "#F4EFE6",
  nodeCoreDark: "#020D24",
  labelHalo: "rgba(2, 13, 36, 0.92)",
  starPrimary: "rgba(226, 209, 189, 0.56)",
  starSecondary: "rgba(142, 169, 255, 0.5)",
  accentRgb: [98, 133, 255],
  accentHiRgb: [142, 169, 255],
  accentDeepRgb: [58, 92, 224],
  accent2Rgb: [204, 244, 79],
  accent2HiRgb: [226, 255, 132],
  surface1Rgb: [7, 23, 46],
  surface2Rgb: [11, 30, 59],
  criticalRgb: [255, 102, 128],
  fgPrimaryRgb: [244, 239, 230],
  fgSecondaryRgb: [196, 184, 166],
  canvasRgb: [2, 13, 36],
};

type ThemeListener = (mode: ThemeMode, palette: ThemePalette) => void;
const listeners = new Set<ThemeListener>();

export function getThemeMode(): ThemeMode {
  if (typeof document === "undefined") return "dark";
  return document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark";
}

export function getThemePalette(mode?: ThemeMode): ThemePalette {
  const active = mode ?? getThemeMode();
  return active === "dark" ? DARK_PALETTE : LIGHT_PALETTE;
}

export function subscribeThemeChange(listener: ThemeListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function notifyThemeChange(mode: ThemeMode): void {
  const palette = getThemePalette(mode);
  for (const listener of listeners) {
    listener(mode, palette);
  }
}

export function rgba(rgb: [number, number, number], alpha: number): string {
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha})`;
}
