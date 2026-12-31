import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { CortexSearch } from "../components/cortex/CortexSearch";
import {
  CortexCanvas,
  type CortexCanvasControls,
} from "../components/cortex/CortexCanvas";
import { CortexToolbar } from "../components/cortex/CortexToolbar";
import { CortexStatusBar } from "../components/cortex/CortexStatusBar";
import { MemoryInspector } from "../components/cortex/MemoryInspector";
import { DocumentInspector } from "../components/cortex/DocumentInspector";
import { GraphFilters } from "../components/cortex/GraphFilters";
import { GraphLegend } from "../components/cortex/GraphLegend";
import { NeuralSpinner } from "../components/shared/NeuralSpinner";
import { Icon } from "../components/shared/Icon";
import { Button } from "../components/shared/Button";
import {
  CinematicReveal,
  EASE_CINEMATIC,
} from "../components/shared/MotionPrimitives";
import { api, normalizeRelationType } from "../api";
import { useCortexBridge, normalizeCanonical } from "../hooks/useCortexBridge";
import { useCortexMap } from "../hooks/useCortexMap";
import { useDebounce } from "../hooks/useDebounce";
import { createGraphNode, createGraphEdge } from "../cortex/types";
import type { GraphEdge, GraphNode, LayoutMode } from "../cortex/types";
import {
  ROUTES,
  STORAGE_KEYS,
  strengthCategory,
} from "../constants";
import { daysSince } from "../utils/date";
import type {
  ConceptType,
  CortexDocumentNode,
  MemorySummary,
  RelationshipType,
  StrengthCategory,
} from "../types";

type CortexNodeKind = "core" | "domain" | "document" | "concept";
type CortexSceneMode = "core" | "document" | "graph";
type CortexLinkFilter = "all" | "linked" | "islands";

interface CortexGraphNode extends GraphNode {
  kind?: CortexNodeKind;
  documentId?: string | null;
  conceptCount?: number;
  connectedConceptCount?: number;
  isolatedConceptCount?: number;
  relatedDocumentCount?: number;
  solo?: boolean;
  island?: boolean;
  expanded?: boolean;
  boxWidth?: number;
  boxHeight?: number;
}

interface CortexCoreLike {
  totalMemories?: number;
  averageStrength?: number;
  criticalCount?: number;
  documentCount?: number;
  totalRelationships?: number;
}

interface CortexRelatedDocumentLike {
  documentId?: string;
  filename?: string;
  sharedConcepts?: number;
  correlation?: number;
}

interface CortexDocumentNodeLike {
  documentId: string;
  filename: string;
  fileType?: string;
  uploadedAt: string;
  conceptCount?: number;
  averageStrength?: number;
  criticalCount?: number;
  connectedConceptCount?: number;
  isolatedConceptCount?: number;
  relatedDocuments?: CortexRelatedDocumentLike[];
  topConcepts?: Array<{ bucketId?: string; canonical?: string }>;
  solo?: boolean;
}

interface CortexConceptLike {
  bucketId: string;
  canonical: string;
  strength: number;
  category: StrengthCategory;
  importance: number;
  conceptType: ConceptType;
  accessCount: number;
  daysSinceAccess: number;
  createdAt: string | number;
  documentId: string | null;
}

interface CortexRelationshipLike {
  relationshipId: string;
  sourceBucket: string;
  targetBucket: string;
  relationType: string;
  confidence: number;
}

interface CortexMapLike {
  core?: CortexCoreLike | null;
  documents?: CortexDocumentNodeLike[];
  concepts?: CortexConceptLike[];
  relationships?: CortexRelationshipLike[];
  conceptDegree?: Record<string, number>;
  bucketDocumentMap?: Record<string, string | null>;
}

const EMPTY_DOCUMENTS: CortexDocumentNodeLike[] = [];
const EMPTY_CONCEPTS: CortexConceptLike[] = [];
const EMPTY_RELATIONSHIPS: CortexRelationshipLike[] = [];
const EMPTY_GRAPH_NODES: CortexGraphNode[] = [];
const EMPTY_DEGREE: Record<string, number> = {};
const EMPTY_BUCKET_DOCUMENT_MAP: Record<string, string | null> = {};

// Survives React 18 <StrictMode> simulated unmount -> remount without wiping incoming CommandBar jumps
let pendingBridgeResetTimer: number | null = null;

function toTimestamp(value: string | number): number {
  const parsed = typeof value === "number" ? value : new Date(value).getTime();
  return Number.isFinite(parsed) ? parsed : Date.now();
}

function formatDomainLabel(domain: string): string {
  return (
    domain
      .split(/[-_\s]+/)
      .filter((part) => part.length > 0)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(" ") || "General"
  );
}

function toInspectorDocument(doc: CortexDocumentNodeLike): CortexDocumentNode {
  const related = (doc.relatedDocuments ?? [])
    .filter((entry): entry is CortexRelatedDocumentLike & { documentId: string; filename: string } =>
      Boolean(entry.documentId && entry.filename)
    )
    .map((entry) => ({
      documentId: entry.documentId,
      filename: entry.filename,
      sharedConcepts: entry.sharedConcepts ?? 0,
      correlation: entry.correlation,
    }));

  const topConcepts = (doc.topConcepts ?? [])
    .filter((entry): entry is { bucketId: string; canonical: string } =>
      Boolean(entry.bucketId && entry.canonical)
    );

  return {
    documentId: doc.documentId,
    filename: doc.filename,
    fileType: doc.fileType ?? "txt",
    uploadedAt: doc.uploadedAt,
    conceptCount: doc.conceptCount ?? 0,
    averageStrength: doc.averageStrength ?? 0,
    criticalCount: doc.criticalCount ?? 0,
    connectedConceptCount: doc.connectedConceptCount ?? 0,
    isolatedConceptCount: doc.isolatedConceptCount ?? 0,
    relatedDocuments: related,
    topConcepts,
    solo: doc.solo ?? related.length === 0,
  };
}

function createCortexNode(input: {
  id: string;
  label: string;
  conceptType: ConceptType;
  importance: number;
  strength: number;
  category: StrengthCategory;
  accessCount: number;
  daysSinceAccess: number;
  createdAt: number;
  kind: CortexNodeKind;
  domain?: string | null;
  documentId?: string | null;
  conceptCount?: number;
  connectedConceptCount?: number;
  isolatedConceptCount?: number;
  relatedDocumentCount?: number;
  solo?: boolean;
  island?: boolean;
  expanded?: boolean;
  boxWidth?: number;
  boxHeight?: number;
}): CortexGraphNode {
  const base = createGraphNode({
    id: input.id,
    label: input.label,
    conceptType: input.conceptType,
    importance: input.importance,
    strength: input.strength,
    category: input.category,
    accessCount: input.accessCount,
    daysSinceAccess: input.daysSinceAccess,
    createdAt: input.createdAt,
  });
  return {
    ...base,
    kind: input.kind,
    domain: input.domain ?? null,
    documentId: input.documentId ?? null,
    conceptCount: input.conceptCount,
    connectedConceptCount: input.connectedConceptCount,
    isolatedConceptCount: input.isolatedConceptCount,
    relatedDocumentCount: input.relatedDocumentCount,
    solo: input.solo,
    island: input.island,
    expanded: input.expanded,
    boxWidth: input.boxWidth,
    boxHeight: input.boxHeight,
  };
}

function createCortexEdge(input: {
  id: string;
  source: string;
  target: string;
  type: RelationshipType;
  confidence: number;
  edgeKind?: string;
  crossDocument?: boolean;
}): GraphEdge {
  const base = createGraphEdge({
    id: input.id,
    source: input.source,
    target: input.target,
    type: input.type,
    confidence: input.confidence,
  });
  return {
    ...base,
    edgeKind: input.edgeKind,
    crossDocument: input.crossDocument ?? false,
  } as GraphEdge;
}

export function CortexPage() {
  const bridge = useCortexBridge();
  const {
    highlightedIds,
    selectedId,
    focusedId,
    pulseIds,
    retrieving,
    viewMode,
    selectedDocumentId,
    coreExpanded,
    highlight,
    clearHighlight,
    select,
    focus,
    pulse,
    setIdMap,
    openDocument,
    closeDocument,
    expandCore,
    collapseCore,
    reset,
  } = bridge;

  const map = useCortexMap();
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<MemorySummary[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [legendOpen, setLegendOpen] = useState(false);
  const [inspectedDocumentId, setInspectedDocumentId] = useState<string | null>(
    () => (viewMode === "document" && selectedDocumentId && !selectedId ? selectedDocumentId : null)
  );
  const [activeTypes, setActiveTypes] = useState<ConceptType[]>([]);
  const [linkFilter, setLinkFilter] = useState<CortexLinkFilter>("all");
  const [layout, setLayout] = useState<LayoutMode>(
    () => (localStorage.getItem(STORAGE_KEYS.cortexLayout) as LayoutMode) || "constellation"
  );
  const [selectedDomain, setSelectedDomain] = useState<string | null>(null);
  const [showBridges, setShowBridges] = useState(false);
  const [fitSignal, setFitSignal] = useState(0);
  const [statusIdle, setStatusIdle] = useState(true);
  const statusTimerRef = useRef<number | null>(null);
  const controlsRef = useRef<CortexCanvasControls | null>(null);
  const debouncedSearch = useDebounce(searchQuery, 260);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.cortexLayout, layout);
  }, [layout]);

  const data = useMemo(() => (map.data ?? null) as CortexMapLike | null, [map.data]);
  const documents = useMemo(() => data?.documents ?? EMPTY_DOCUMENTS, [data]);
  const concepts = useMemo(() => data?.concepts ?? EMPTY_CONCEPTS, [data]);
  const relationships = useMemo(() => data?.relationships ?? EMPTY_RELATIONSHIPS, [data]);
  const conceptDegree = useMemo(() => data?.conceptDegree ?? EMPTY_DEGREE, [data]);
  const bucketDocumentMap = useMemo(
    () => data?.bucketDocumentMap ?? EMPTY_BUCKET_DOCUMENT_MAP,
    [data]
  );
  const documentDomainById = useMemo(() => {
    const m = new Map<string, string>();
    for (const d of documents) {
      m.set(d.documentId, String((d as { domain?: string }).domain ?? "general") || "general");
    }
    return m;
  }, [documents]);
  const core = data?.core ?? null;
  const isEmpty = !map.loading && !map.error && documents.length === 0 && concepts.length === 0;

  useEffect(() => {
    const onActivity = () => {
      setStatusIdle(false);
      if (statusTimerRef.current !== null) window.clearTimeout(statusTimerRef.current);
      statusTimerRef.current = window.setTimeout(() => {
        setStatusIdle(true);
      }, 2500);
    };
    const events: Array<keyof WindowEventMap> = ["pointerdown", "pointermove", "touchstart", "wheel", "keydown"];
    for (const eventName of events) window.addEventListener(eventName, onActivity, { passive: true });
    return () => {
      for (const eventName of events) window.removeEventListener(eventName, onActivity);
      if (statusTimerRef.current !== null) window.clearTimeout(statusTimerRef.current);
    };
  }, []);

  useEffect(() => {
    setFitSignal((current) => current + 1);
  }, [viewMode, selectedDocumentId, searchOpen, filtersOpen, legendOpen, coreExpanded, selectedDomain]);

  useEffect(() => {
    const term = debouncedSearch.trim();
    if (!term) {
      setSearchResults([]);
      setSearching(false);
      clearHighlight();
      return;
    }
    let cancelled = false;
    setSearchResults([]);
    setSearching(true);
    api.memories
      .list({ search: term, limit: 12 })
      .then((response) => {
        if (cancelled) return;
        setSearchResults(response.memories);
        highlight(response.memories.map((memory) => memory.bucketId));
      })
      .catch(() => {
        if (!cancelled) setSearchResults([]);
      })
      .finally(() => {
        if (!cancelled) setSearching(false);
      });
    return () => {
      cancelled = true;
    };
  }, [debouncedSearch, clearHighlight, highlight]);

  const closeSearch = useCallback(() => {
    setSearchOpen(false);
    setSearchQuery("");
    setSearchResults([]);
    clearHighlight();
  }, [clearHighlight]);

  const openSearch = useCallback(() => {
    setFiltersOpen(false);
    setLegendOpen(false);
    setInspectedDocumentId(null);
    select(null);
    focus(null);
    setSearchOpen(true);
  }, [select, focus]);

  // Global keyboard shortcuts on /cortex: Cmd/Ctrl+K and / toggle CortexSearch, Escape closes overlays
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.tagName === "SELECT" ||
        target?.isContentEditable;

      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (searchOpen) closeSearch();
        else openSearch();
        return;
      }

      if (event.key === "/" && !typing && !searchOpen) {
        event.preventDefault();
        openSearch();
        return;
      }

      if (event.key === "Escape") {
        if (searchOpen) closeSearch();
        if (filtersOpen) setFiltersOpen(false);
        if (legendOpen) setLegendOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [searchOpen, filtersOpen, legendOpen, openSearch, closeSearch]);

  // Reset bridge state only when truly navigating away from /cortex
  useEffect(() => {
    if (pendingBridgeResetTimer !== null) {
      window.clearTimeout(pendingBridgeResetTimer);
      pendingBridgeResetTimer = null;
    }
    return () => {
      pendingBridgeResetTimer = window.setTimeout(() => {
        pendingBridgeResetTimer = null;
        reset();
      }, 0);
    };
  }, [reset]);

  const canonicalToId = useMemo(() => {
    const idMap = new Map<string, string>();
    for (const concept of concepts) {
      idMap.set(concept.canonical, concept.bucketId);
      idMap.set(normalizeCanonical(concept.canonical), concept.bucketId);
    }
    return idMap;
  }, [concepts]);

  useEffect(() => {
    setIdMap(canonicalToId);
  }, [canonicalToId, setIdMap]);

  const activeDocument = useMemo(
    () => documents.find((document) => document.documentId === selectedDocumentId) ?? null,
    [documents, selectedDocumentId]
  );

  const inspectedDocument = useMemo(() => {
    if (!inspectedDocumentId) return null;
    const found = documents.find((doc) => doc.documentId === inspectedDocumentId);
    return found ? toInspectorDocument(found) : null;
  }, [documents, inspectedDocumentId]);

  const inDocumentView = viewMode === "document" && activeDocument !== null;
  const inDomainView = selectedDomain !== null && !inDocumentView;
  const inCoreExpanded = coreExpanded && !inDocumentView && !inDomainView;
  const inDeepView = inDocumentView || inCoreExpanded || inDomainView;

  const coreNodes = useMemo<CortexGraphNode[]>(() => {
    const nodes: CortexGraphNode[] = [];

    const docsByDomain = new Map<string, CortexDocumentNodeLike[]>();
    for (const document of documents) {
      const domain = String((document as { domain?: string }).domain ?? "general") || "general";
      const list = docsByDomain.get(domain) ?? [];
      list.push(document);
      docsByDomain.set(domain, list);
    }
    const domainEntries = Array.from(docsByDomain.entries()).sort((a, b) =>
      a[0].localeCompare(b[0])
    );
    for (const [domain, docs] of domainEntries) {
      const totalMemories = docs.reduce((sum, d) => sum + (d.conceptCount ?? 0), 0);
      const strengthSum = docs.reduce(
        (sum, d) => sum + (d.averageStrength ?? 0) * (d.conceptCount ?? 0),
        0
      );
      const averageStrength = totalMemories > 0 ? strengthSum / totalMemories : 0;
      nodes.push(
        createCortexNode({
          id: `domain:${domain}`,
          label: formatDomainLabel(domain),
          conceptType: "entity",
          importance: 10,
          strength: averageStrength,
          category: strengthCategory(averageStrength),
          accessCount: totalMemories,
          daysSinceAccess: 0,
          createdAt: Date.now(),
          kind: "domain",
          domain,
        })
      );
    }

    for (const document of documents) {
      const conceptCount = document.conceptCount ?? 0;
      const averageDocumentStrength = document.averageStrength ?? 0;
      const uploadedAt = toTimestamp(document.uploadedAt);
      const relatedDocumentCount = document.relatedDocuments?.length ?? 0;
      nodes.push(
        createCortexNode({
          id: `doc:${document.documentId}`,
          label: document.filename,
          conceptType: "entity",
          importance: Math.max(3, Math.min(10, Math.round(conceptCount / 6) + 3)),
          strength: averageDocumentStrength,
          category: strengthCategory(averageDocumentStrength),
          accessCount: conceptCount,
          daysSinceAccess: daysSince(new Date(uploadedAt)),
          createdAt: uploadedAt,
          kind: "document",
          domain: (document as { domain?: string }).domain ?? null,
          documentId: document.documentId,
          conceptCount,
          connectedConceptCount: document.connectedConceptCount ?? 0,
          isolatedConceptCount: document.isolatedConceptCount ?? 0,
          relatedDocumentCount,
          solo: document.solo ?? relatedDocumentCount === 0,
        })
      );
    }
    return nodes;
  }, [documents]);

  const coreEdges = useMemo<GraphEdge[]>(
    () =>
      documents.map((document) => {
        const domain = String((document as { domain?: string }).domain ?? "general") || "general";
        return createCortexEdge({
          id: `domain-doc-${document.documentId}`,
          source: `domain:${domain}`,
          target: `doc:${document.documentId}`,
          type: "part_of",
          confidence: 1,
          edgeKind: "core-document",
        });
      }),
    [documents]
  );

  const fallbackNodes = useMemo<CortexGraphNode[]>(() => {
    if (documents.length > 0) return EMPTY_GRAPH_NODES;
    return concepts.map((concept) =>
      createCortexNode({
        id: concept.bucketId,
        label: concept.canonical,
        conceptType: concept.conceptType,
        importance: concept.importance,
        strength: concept.strength,
        category: concept.category,
        accessCount: concept.accessCount,
        daysSinceAccess: concept.daysSinceAccess,
        createdAt: toTimestamp(concept.createdAt),
        kind: "concept",
        documentId: concept.documentId,
        island: (conceptDegree[concept.bucketId] ?? 0) === 0,
      })
    );
  }, [documents.length, concepts, conceptDegree]);

  const fallbackNodeIds = useMemo(() => new Set(fallbackNodes.map((node) => node.id)), [fallbackNodes]);

  const fallbackEdges = useMemo<GraphEdge[]>(() => {
    if (documents.length > 0) return [];
    return relationships
      .filter(
        (relationship) =>
          fallbackNodeIds.has(relationship.sourceBucket) &&
          fallbackNodeIds.has(relationship.targetBucket) &&
          relationship.sourceBucket !== relationship.targetBucket
      )
      .map((relationship) =>
        createCortexEdge({
          id: relationship.relationshipId,
          source: relationship.sourceBucket,
          target: relationship.targetBucket,
          type: normalizeRelationType(relationship.relationType),
          confidence: relationship.confidence,
          edgeKind: "concept-concept",
        })
      );
  }, [documents.length, relationships, fallbackNodeIds]);

  const documentConcepts = useMemo(() => {
    if (!activeDocument) return EMPTY_CONCEPTS;
    return concepts.filter((concept) => concept.documentId === activeDocument.documentId);
  }, [activeDocument, concepts]);

  const domainConcepts = useMemo(() => {
    if (!selectedDomain) return EMPTY_CONCEPTS;
    return concepts.filter((concept) => {
      if (!concept.documentId) return false;
      return (documentDomainById.get(concept.documentId) ?? "general") === selectedDomain;
    });
  }, [selectedDomain, concepts, documentDomainById]);

  const scopedConcepts = inDocumentView
    ? documentConcepts
    : inDomainView
      ? domainConcepts
      : concepts;

  const visibleConcepts = useMemo(
    () =>
      scopedConcepts.filter((concept) => {
        const typeVisible = activeTypes.length === 0 || activeTypes.includes(concept.conceptType);
        const degree = conceptDegree[concept.bucketId] ?? 0;
        const linkVisible =
          linkFilter === "all" ? true : linkFilter === "linked" ? degree > 0 : degree === 0;
        return typeVisible && linkVisible;
      }),
    [scopedConcepts, activeTypes, linkFilter, conceptDegree]
  );

  const conceptNodes = useMemo<CortexGraphNode[]>(
    () =>
      visibleConcepts.map((concept) =>
        createCortexNode({
          id: concept.bucketId,
          label: concept.canonical,
          conceptType: concept.conceptType,
          importance: concept.importance,
          strength: concept.strength,
          category: concept.category,
          accessCount: concept.accessCount,
          daysSinceAccess: concept.daysSinceAccess,
          createdAt: toTimestamp(concept.createdAt),
          kind: "concept",
          documentId: concept.documentId,
          island: (conceptDegree[concept.bucketId] ?? 0) === 0,
        })
      ),
    [visibleConcepts, conceptDegree]
  );

  const visibleConceptIds = useMemo(() => new Set(conceptNodes.map((node) => node.id)), [conceptNodes]);

  const conceptEdges = useMemo<GraphEdge[]>(() => {
    return relationships
      .filter((relationship) => {
        if (
          !visibleConceptIds.has(relationship.sourceBucket) ||
          !visibleConceptIds.has(relationship.targetBucket) ||
          relationship.sourceBucket === relationship.targetBucket
        ) {
          return false;
        }
        const sourceDocument = bucketDocumentMap[relationship.sourceBucket] ?? null;
        const targetDocument = bucketDocumentMap[relationship.targetBucket] ?? null;
        const isCrossDocument = Boolean(
          sourceDocument && targetDocument && sourceDocument !== targetDocument
        );
        if (isCrossDocument) {
          const sourceDomain = sourceDocument
            ? documentDomainById.get(sourceDocument) ?? "general"
            : "general";
          const targetDomain = targetDocument
            ? documentDomainById.get(targetDocument) ?? "general"
            : "general";
          if (sourceDomain !== targetDomain && !showBridges) {
            return false;
          }
        }
        return true;
      })
      .map((relationship) => {
        const sourceDocument = bucketDocumentMap[relationship.sourceBucket] ?? null;
        const targetDocument = bucketDocumentMap[relationship.targetBucket] ?? null;
        return createCortexEdge({
          id: relationship.relationshipId,
          source: relationship.sourceBucket,
          target: relationship.targetBucket,
          type: normalizeRelationType(relationship.relationType),
          confidence: relationship.confidence,
          edgeKind: "concept-concept",
          crossDocument: Boolean(
            sourceDocument && targetDocument && sourceDocument !== targetDocument
          ),
        });
      });
  }, [relationships, visibleConceptIds, bucketDocumentMap, documentDomainById, showBridges]);

  const domainCoreNodes = useMemo<CortexGraphNode[]>(() => {
    if (!selectedDomain) return coreNodes;
    return coreNodes.filter((node) => {
      if (node.kind === "domain") return node.domain === selectedDomain;
      if (node.kind === "document") {
        return (
          (documentDomainById.get(node.documentId ?? "") ?? "general") ===
          selectedDomain
        );
      }
      return true;
    });
  }, [selectedDomain, coreNodes, documentDomainById]);

  const domainCoreEdges = useMemo<GraphEdge[]>(() => {
    if (!selectedDomain) return coreEdges;
    return coreEdges.filter((edge) => edge.source === `domain:${selectedDomain}`);
  }, [selectedDomain, coreEdges]);

  const currentNodes = inDocumentView
    ? conceptNodes
    : inDomainView
      ? [...domainCoreNodes, ...conceptNodes]
      : inCoreExpanded
        ? [...coreNodes, ...conceptNodes]
        : documents.length > 0
          ? coreNodes
          : fallbackNodes;

  const currentEdges = inDocumentView
    ? conceptEdges
    : inDomainView
      ? [...domainCoreEdges, ...conceptEdges]
      : inCoreExpanded
        ? [...coreEdges, ...conceptEdges]
        : documents.length > 0
          ? coreEdges
          : fallbackEdges;

  const sceneMode: CortexSceneMode = inDocumentView
    ? "document"
    : inCoreExpanded || inDomainView
      ? "core"
      : documents.length > 0
        ? "core"
        : "graph";

  const inspectorOpen = selectedId !== null || inspectedDocument !== null;
  const sheetOpen = searchOpen || filtersOpen || legendOpen || inspectorOpen;

  const conceptTypeCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const concept of scopedConcepts) {
      counts[concept.conceptType] = (counts[concept.conceptType] ?? 0) + 1;
    }
    return counts;
  }, [scopedConcepts]);

  const activeFilterCount =
    activeTypes.length +
    (linkFilter !== "all" ? 1 : 0) +
    (layout !== "constellation" ? 1 : 0) +
    (showBridges ? 1 : 0);

  const showFilterButton = !isEmpty || concepts.length > 0;

  const toggleType = (type: ConceptType) => {
    setActiveTypes((current) =>
      current.includes(type) ? current.filter((entry) => entry !== type) : [...current, type]
    );
  };

  const commitSearch = (bucketId: string) => {
    const documentId = bucketDocumentMap[bucketId] ?? null;
    if (documentId) openDocument(documentId);
    setInspectedDocumentId(null);
    select(bucketId);
    highlight([bucketId]);
    pulse([bucketId]);
    focus(bucketId);
    setSearchOpen(false);
    setFiltersOpen(false);
    setLegendOpen(false);
    setSearchQuery("");
    setSearchResults([]);
    setFitSignal((current) => current + 1);
  };

  const handleCoreClick = () => {
    clearHighlight();
    setInspectedDocumentId(null);
    select(null);
    focus(null);
    expandCore();
  };

  const handleDomainClick = (node: GraphNode) => {
    const cortexNode = node as CortexGraphNode;
    const domain =
      cortexNode.domain ??
      (node.id.startsWith("domain:") ? node.id.slice(7) : null);
    if (!domain) return;
    clearHighlight();
    setInspectedDocumentId(null);
    select(null);
    focus(null);
    collapseCore();
    setSelectedDomain(domain);
  };

  const handleDocumentClick = (node: GraphNode) => {
    const cortexNode = node as CortexGraphNode;
    const documentId = cortexNode.documentId ?? (node.id.startsWith("doc:") ? node.id.slice(4) : null);
    if (!documentId) return;
    select(null);
    setInspectedDocumentId(documentId);
  };

  const handleDocumentOpen = (node: GraphNode) => {
    const cortexNode = node as CortexGraphNode;
    const documentId = cortexNode.documentId ?? (node.id.startsWith("doc:") ? node.id.slice(4) : null);
    if (!documentId) return;
    setInspectedDocumentId(null);
    openDocument(documentId);
  };

  const handleConceptClick = (node: GraphNode) => {
    clearHighlight();
    setInspectedDocumentId(null);
    select(node.id);
  };

  const handleBackgroundClick = () => {
    clearHighlight();
    setInspectedDocumentId(null);
    select(null);
    focus(null);
  };

  const handleBack = () => {
    setInspectedDocumentId(null);
    if (inDocumentView) {
      closeDocument();
      return;
    }
    if (inCoreExpanded) {
      collapseCore();
      return;
    }
    if (inDomainView) {
      setSelectedDomain(null);
    }
  };

  const customStatusLabel = inDomainView
    ? `${formatDomainLabel(selectedDomain ?? "")} island · ${scopedConcepts.length} memories · ${conceptEdges.length} links`
    : inCoreExpanded
      ? `${concepts.length} memories in view · ${relationships.length} links`
      : undefined;

  return (
    <div className="cx-root">
      <CortexCanvas
        nodes={currentNodes as GraphNode[]}
        edges={currentEdges}
        layout={layout}
        sceneMode={sceneMode}
        highlightedIds={highlightedIds}
        selectedId={selectedId}
        focusedId={focusedId}
        pulseIds={pulseIds}
        retrieving={retrieving}
        panelsHidden={true}
        fitSignal={fitSignal}
        drawerOpen={inspectorOpen}
        sheetOpen={sheetOpen}
        onControlsReady={(controls) => {
          controlsRef.current = controls;
        }}
        onCoreClick={handleCoreClick}
        onDomainClick={handleDomainClick}
        onDocumentClick={handleDocumentClick}
        onDocumentOpen={handleDocumentOpen}
        onConceptClick={handleConceptClick}
        onBackgroundClick={handleBackgroundClick}
      />

      {!isEmpty && (
        <div className="cx-atlas-mark" aria-hidden="true">
          <span className="cx-atlas-seal">
            <span className="cx-atlas-mono">M</span>
          </span>
          <span className="cx-atlas-copy">
            <span className="cx-atlas-name">Memory Atlas</span>
            <span className="cx-atlas-sub">
              {documents.length} files · {concepts.length} memories
            </span>
          </span>
        </div>
      )}

      {!isEmpty && (
        <CortexToolbar
          canGoBack={inDeepView}
          backLabel="Core"
          onBack={handleBack}
          layout={layout}
          onLayoutChange={setLayout}
          onSearch={openSearch}
          onFilters={() => {
            setLegendOpen(false);
            setFiltersOpen((current) => !current);
          }}
          onLegend={() => {
            setFiltersOpen(false);
            setLegendOpen((current) => !current);
          }}
          onFit={() => controlsRef.current?.fit()}
          onZoomIn={() => controlsRef.current?.zoomIn()}
          onZoomOut={() => controlsRef.current?.zoomOut()}
          searchActive={searchOpen}
          filtersActive={filtersOpen}
          legendActive={legendOpen}
          activeFilterCount={activeFilterCount}
          isInsideDocument={inDocumentView}
          showFilterButton={showFilterButton}
        />
      )}

      {!isEmpty && (
        <CortexStatusBar
          totalMemories={core?.totalMemories ?? concepts.length}
          averageStrength={core?.averageStrength ?? 0}
          criticalCount={core?.criticalCount ?? 0}
          documentCount={core?.documentCount ?? documents.length}
          activeDocument={
            activeDocument
              ? {
                  filename: activeDocument.filename,
                  conceptCount: activeDocument.conceptCount ?? 0,
                  connectedConceptCount: activeDocument.connectedConceptCount ?? 0,
                  isolatedConceptCount: activeDocument.isolatedConceptCount ?? 0,
                }
              : null
          }
          customLabel={customStatusLabel}
          idle={statusIdle}
        />
      )}

      <AnimatePresence>
        {retrieving && (
          <motion.div
            key="retrieval-pill"
            className="cx-retrieving-wrap"
            role="status"
            aria-live="polite"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: EASE_CINEMATIC }}
          >
            <motion.div
              className="cx-retrieving"
              initial={{ y: -6, scale: 0.96 }}
              animate={{ y: 0, scale: 1 }}
              transition={{ duration: 0.26, ease: EASE_CINEMATIC }}
            >
              <span className="cx-retrieving-dot" aria-hidden="true" />
              <span>Gathering related memories…</span>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {map.loading && !map.data && (
        <div className="cx-veil" aria-live="polite">
          <NeuralSpinner size={52} />
          <div className="cx-veil-copy">
            <p className="cx-veil-title">Unrolling the atlas</p>
            <p className="cx-veil-sub">
              Gathering files, memories and threads of connection.
            </p>
          </div>
        </div>
      )}

      {map.error && (
        <div className="cx-veil cx-veil--error">
          <div className="cx-error-card" role="alert">
            <p className="cx-error-title">The atlas wouldn’t open.</p>
            <p className="cx-error-copy">{map.error}</p>
            <Button
              variant="primary"
              className="cx-error-btn"
              onClick={() => void map.refetch()}
              icon={<Icon name="refresh" size={15} />}
            >
              Retry
            </Button>
          </div>
        </div>
      )}

      {isEmpty && (
        <div className="cx-empty-wrap">
          <CinematicReveal className="cx-empty">
            <p className="cx-empty-kicker">Tabula rasa</p>
            <h2 className="cx-empty-title">
              Your mind is <em>empty.</em>
            </h2>
            <p className="cx-empty-copy">
              Upload a document and it becomes a living memory node. Every file
              connects to your core, and every concept inside it can grow
              relationships.
            </p>
            <div className="cx-empty-actions">
              <Link to={ROUTES.archive} className="btn-orbit btn-orbit--primary">
                Feed it a document
              </Link>
              <Link to={ROUTES.dive} className="btn-orbit btn-orbit--ghost">
                Start a conversation
              </Link>
            </div>
          </CinematicReveal>
        </div>
      )}

      <CortexSearch
        open={searchOpen}
        query={searchQuery}
        searching={searching}
        memories={searchResults}
        documents={documents}
        onQueryChange={setSearchQuery}
        onClose={closeSearch}
        onSelectMemory={commitSearch}
        onSelectDocument={(documentId) => {
          openDocument(documentId);
          setInspectedDocumentId(documentId);
          closeSearch();
        }}
      />

      <GraphFilters
        variant="overlay"
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        layout={layout}
        onLayoutChange={setLayout}
        activeTypes={activeTypes}
        onToggleType={toggleType}
        onShowAll={() => setActiveTypes([])}
        counts={conceptTypeCounts}
        linkFilter={linkFilter}
        onLinkFilterChange={setLinkFilter}
        showBridges={showBridges}
        onToggleBridges={() => setShowBridges((value) => !value)}
        showLayoutSwitcher={false}
        visibleCount={visibleConcepts.length}
        totalCount={scopedConcepts.length}
      />

      <GraphLegend
        variant="overlay"
        open={legendOpen}
        onClose={() => setLegendOpen(false)}
      />

      <DocumentInspector
        document={inspectedDocument}
        onClose={() => setInspectedDocumentId(null)}
        onOpenDocument={(documentId) => {
          setInspectedDocumentId(null);
          openDocument(documentId);
        }}
        onJumpToConcept={(bucketId) => {
          setInspectedDocumentId(null);
          select(bucketId);
          focus(bucketId);
        }}
        onJumpToDocument={(documentId) => {
          setInspectedDocumentId(documentId);
        }}
      />

      <MemoryInspector
        bucketId={selectedId}
        onClose={() => select(null)}
        onReignited={(bucketId) => pulse([bucketId])}
      />
    </div>
  );
}
