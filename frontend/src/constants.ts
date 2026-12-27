import type {
  ConceptType,
  CortexDocumentState,
  CortexFilterMode,
  CortexMemoryLinkState,
  CortexViewMode,
  RelationshipType,
  StrengthCategory,
} from "./types";

export const APP_NAME = "ContextOS";

export const ROUTES = {
  cortex: "/cortex",
  dive: "/dive",
  archive: "/archive",
  settings: "/settings",
  onboarding: "/onboarding",
  login: "/login",
  signup: "/signup",
} as const;

export const STORAGE_KEYS = {
  token: "contextos.token",
  user: "contextos.user",
  lastSession: "contextos.lastSession",
  cortexLayout: "contextos.cortexLayout",
  cortexView: "contextos.cortexView",
  cortexActiveDocument: "contextos.cortexActiveDocument",
  cortexLinkFilter: "contextos.cortexLinkFilter",
  cortexFilters: "contextos.cortexFilters",
} as const;

export const CORTEX_LAYOUTS = ["constellation", "orbit", "timeline"] as const;
export type CortexLayout = (typeof CORTEX_LAYOUTS)[number];

export const CORTEX_VIEW_MODES: readonly CortexViewMode[] = [
  "core",
  "document",
] as const;

export const CORTEX_FILTER_MODES: readonly CortexFilterMode[] = [
  "all",
  "linked",
  "islands",
] as const;

export const CORTEX_CORE_NODE_ID = "core:main";
export const CORTEX_DOCUMENT_NODE_PREFIX = "doc:";

export const CORTEX_DOCUMENT_STATE_LABELS: Record<CortexDocumentState, string> = {
  connected: "Connected",
  solo: "Solo",
  processing: "Processing",
  empty: "Empty",
};

export const CORTEX_MEMORY_LINK_LABELS: Record<CortexMemoryLinkState, string> = {
  linked: "Linked",
  island: "Island",
};

export const CORTEX_FILTER_LABELS: Record<CortexFilterMode, string> = {
  all: "All",
  linked: "Linked",
  islands: "Islands",
};

export const STRENGTH_CATEGORIES: Record<
  StrengthCategory,
  { label: string; min: number; color: string; glow: string }
> = {
  strong: {
    label: "Strong",
    min: 0.7,
    color: "#1D4FFF",
    glow: "rgba(29, 79, 255, 0.3)",
  },
  fading: {
    label: "Fading",
    min: 0.4,
    color: "#B56900",
    glow: "rgba(181, 105, 0, 0.28)",
  },
  critical: {
    label: "Critical",
    min: 0.1,
    color: "#DC264A",
    glow: "rgba(220, 38, 74, 0.3)",
  },
  forgotten: {
    label: "Forgotten",
    min: 0,
    color: "#7A8699",
    glow: "rgba(122, 134, 153, 0.18)",
  },
};

export const CATEGORY_ORDER: StrengthCategory[] = [
  "strong",
  "fading",
  "critical",
  "forgotten",
];

export function strengthCategory(strength: number): StrengthCategory {
  if (strength >= STRENGTH_CATEGORIES.strong.min) return "strong";
  if (strength >= STRENGTH_CATEGORIES.fading.min) return "fading";
  if (strength >= STRENGTH_CATEGORIES.critical.min) return "critical";
  return "forgotten";
}

export const CONCEPT_TYPES: Record<
  ConceptType,
  { label: string; color: string; priority: number }
> = {
  decision: { label: "Decision", color: "#1D4FFF", priority: 1 },
  problem: { label: "Problem", color: "#DC264A", priority: 2 },
  fact: { label: "Fact", color: "#0C8F62", priority: 3 },
  code: { label: "Code", color: "#5E8C00", priority: 4 },
  entity: { label: "Entity", color: "#B56900", priority: 5 },
  event: { label: "Event", color: "#0E7C9E", priority: 6 },
  preference: { label: "Preference", color: "#7C3AED", priority: 7 },
};

export const CONCEPT_TYPE_ORDER: ConceptType[] = [
  "fact",
  "decision",
  "problem",
  "code",
  "entity",
  "event",
  "preference",
];

export const RELATIONSHIP_TYPES: Record<
  RelationshipType,
  {
    label: string;
    inverseLabel: string;
    symbol: string;
    directed: boolean;
    dash: number[];
    color: string;
  }
> = {
  causes: {
    label: "Causes",
    inverseLabel: "Caused by",
    symbol: "\u2192",
    directed: true,
    dash: [],
    color: "rgba(29, 79, 255, 0.5)",
  },
  evolves_into: {
    label: "Evolves into",
    inverseLabel: "Evolved from",
    symbol: "\u21A6",
    directed: true,
    dash: [8, 5],
    color: "rgba(12, 143, 98, 0.5)",
  },
  replaces: {
    label: "Replaces",
    inverseLabel: "Replaced by",
    symbol: "\u21C4",
    directed: true,
    dash: [3, 3],
    color: "rgba(220, 38, 74, 0.48)",
  },
  part_of: {
    label: "Part of",
    inverseLabel: "Contains",
    symbol: "\u2282",
    directed: true,
    dash: [12, 4, 2, 4],
    color: "rgba(181, 105, 0, 0.48)",
  },
  requires: {
    label: "Requires",
    inverseLabel: "Required by",
    symbol: "\u21E2",
    directed: true,
    dash: [2, 3],
    color: "rgba(124, 58, 237, 0.46)",
  },
  related_to: {
    label: "Related to",
    inverseLabel: "Related to",
    symbol: "\u2194",
    directed: false,
    dash: [2, 5],
    color: "rgba(10, 18, 34, 0.34)",
  },
};

export const DECAY_THRESHOLDS = {
  strong: 0.7,
  fading: 0.4,
  forgotten: 0.1,
  retainWeight: 0.7,
  accessBoostWeight: 0.3,
} as const;

export const FORGETTING_BUDGET_MAX = 20;
export const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;
export const JOB_POLL_INTERVAL_MS = 3000;
export const REMINDER_POLL_INTERVAL_MS = 60000;
export const STATS_REFRESH_INTERVAL_MS = 30000;
