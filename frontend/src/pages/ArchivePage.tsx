import { useMemo, useState, type CSSProperties } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { api } from "../api";
import {
  CONCEPT_TYPE_ORDER,
  CONCEPT_TYPES,
  FORGETTING_BUDGET_MAX,
  ROUTES,
} from "../constants";
import { useCortexBridge } from "../hooks/useCortexBridge";
import { useDocuments } from "../hooks/useDocuments";
import { useJobPolling } from "../hooks/useJobPolling";
import { useMemories } from "../hooks/useMemories";
import { useStats } from "../hooks/useStats";
import { cn } from "../lib/utils";
import type { ConceptType, UploadAccepted } from "../types";
import { formatBytes } from "../utils/format";
import { Icon } from "../components/shared/Icon";
import { Button } from "../components/shared/Button";
import { EmptyState } from "../components/shared/EmptyState";
import {
  AnimatedMetric,
  CinematicReveal,
  EASE_CINEMATIC,
  SPRING_CRISP,
} from "../components/shared/MotionPrimitives";
import { DocumentUpload } from "../components/documents/DocumentUpload";
import {
  DormantPipelineRail,
  PipelineRail,
} from "../components/documents/PipelineRail";
import { DocumentList } from "../components/documents/DocumentList";
import { DocumentViewer } from "../components/documents/DocumentViewer";
import { ContextBudgetIndicator } from "../components/context/ContextBudgetIndicator";
import { ForgottenMemories } from "../components/context/ForgottenMemories";
import { MemoryCard } from "../components/context/MemoryCard";
import { ArchiveMemoryDrawer } from "../components/context/ArchiveMemoryDrawer";

type VaultTab = "documents" | "memories" | "forgotten";

export function ArchivePage() {
  const navigate = useNavigate();
  const reduced = useReducedMotion();
  const bridge = useCortexBridge();

  const {
    documents,
    storage,
    loading: docsLoading,
    upload,
    remove: removeDocument,
    refetch: refetchDocs,
  } = useDocuments();

  const {
    memories,
    filters,
    loading: memoriesLoading,
    refetch: refetchMemories,
    setType,
    setSearch,
  } = useMemories({ limit: 200 });

  const {
    memories: forgottenMemories,
    refetch: refetchForgotten,
  } = useMemories({ maxStrength: 0.099, limit: 100 });

  const { stats, refetch: refetchStats } = useStats();

  const [activeTab, setActiveTab] = useState<VaultTab>("documents");
  const [jobId, setJobId] = useState<string | null>(null);
  const [activeDocId, setActiveDocId] = useState<string | null>(null);
  const [activeMemoryId, setActiveMemoryId] = useState<string | null>(null);
  const [reignitingId, setReignitingId] = useState<string | null>(null);

  const { job, polling } = useJobPolling(jobId, (finished) => {
    if (finished.status === "complete" || finished.status === "duplicate") {
      void Promise.all([
        refetchDocs(),
        refetchMemories(),
        refetchForgotten(),
        refetchStats(),
      ]);
    }
  });

  const handleUploaded = (accepted: UploadAccepted) => {
    setJobId(accepted.jobId);
  };

  const handleDeleteDocument = (documentId: string) => {
    if (activeDocId === documentId) setActiveDocId(null);
    void removeDocument(documentId).then(() => {
      void Promise.all([refetchMemories(), refetchForgotten(), refetchStats()]);
    });
  };

  const handleOpenDocumentInCortex = (documentId: string) => {
    bridge.openDocument(documentId);
    navigate(ROUTES.cortex);
  };

  const handleOpenMemoryInCortex = (bucketId: string) => {
    bridge.select(bucketId);
    bridge.focus(bucketId);
    navigate(ROUTES.cortex);
  };

  const refreshMemoryViews = () => {
    void Promise.all([refetchMemories(), refetchForgotten(), refetchStats()]);
  };

  const handleReigniteCold = async (bucketId: string) => {
    if (reignitingId) return;
    setReignitingId(bucketId);
    try {
      const target = forgottenMemories.find((m) => m.bucketId === bucketId);
      await api.memories.update(bucketId, {
        importance: Math.min(10, Math.max(target?.importance ?? 5, 7)),
      });
      refreshMemoryViews();
    } finally {
      setReignitingId(null);
    }
  };

  const activeSummary = useMemo(
    () => documents.find((d) => d.documentId === activeDocId) ?? null,
    [documents, activeDocId]
  );

  const activeMemories = useMemo(
    () => memories.filter((m) => m.category !== "forgotten"),
    [memories]
  );

  const budgetUsed = useMemo(() => {
    if (!stats) return Math.min(activeMemories.length, FORGETTING_BUDGET_MAX);
    return Math.min(
      stats.strongCount + stats.fadingCount,
      FORGETTING_BUDGET_MAX
    );
  }, [stats, activeMemories.length]);

  const activeMemoryTotal = stats
    ? Math.max(0, stats.totalBuckets - stats.forgottenCount)
    : activeMemories.length;
  const forgottenTotal = stats?.forgottenCount ?? forgottenMemories.length;
  const totalMemories = stats?.totalBuckets ?? memories.length;

  const kpis: Array<{
    label: string;
    value?: number;
    valueText?: string;
    accent: string;
    index: string;
  }> = [
    {
      label: "Documents",
      value: documents.length,
      accent: "var(--brand-primary)",
      index: "01",
    },
    {
      label: "Memories",
      value: totalMemories,
      accent: "var(--accent-refined)",
      index: "02",
    },
    {
      label: "Synapses",
      value: stats?.totalRelationships ?? 0,
      accent: "var(--state-info)",
      index: "03",
    },
    {
      label: "Vault weight",
      valueText: storage ? formatBytes(storage.totalSizeBytes) : "—",
      accent: "var(--state-success)",
      index: "04",
    },
  ];

  const tabs: Array<{ id: VaultTab; label: string; count: number }> = [
    { id: "documents", label: "Documents", count: documents.length },
    { id: "memories", label: "Memories", count: activeMemoryTotal },
    { id: "forgotten", label: "Forgotten", count: forgottenTotal },
  ];

  const hasMemoryFilters = Boolean(filters.search || filters.type);
  const cataloguedCount =
    documents.length + activeMemoryTotal + forgottenTotal;

  return (
    <div className="arc-page">
      <div className="arc-shell">
        {/* Masthead */}
        <CinematicReveal distance={14}>
          <header className="arc-masthead">
            <div className="arc-kicker-row">
              <span className="arc-rule" aria-hidden="true" />
              <span className="arc-kicker">Archive &amp; Context Explorer</span>
              <span className="arc-folio">
                {cataloguedCount} entries catalogued
              </span>
            </div>
            <div className="arc-headline-row">
              <h1 className="arc-title">
                Feed the <em>living</em> graph.
              </h1>
              <p className="arc-lede">
                Ingest documents in one extraction pass, browse distilled concept
                memories, and rescue fading knowledge before it drops into cold
                storage.
              </p>
            </div>
          </header>
        </CinematicReveal>

        {/* Vault ledger */}
        <CinematicReveal delay={0.08}>
          <section className="arc-ledger" aria-label="Vault telemetry">
            {kpis.map((tile) => (
              <div
                key={tile.label}
                className="arc-tile"
                style={{ "--tile-accent": tile.accent } as CSSProperties}
              >
                <div className="arc-tile-head">
                  <span className="arc-tile-dot" aria-hidden="true" />
                  <span className="arc-tile-label">{tile.label}</span>
                  <span className="arc-tile-index" aria-hidden="true">
                    {tile.index}
                  </span>
                </div>
                <p className="arc-tile-value">
                  {tile.valueText !== undefined ? (
                    tile.valueText
                  ) : (
                    <AnimatedMetric value={tile.value ?? 0} duration={0.7} />
                  )}
                </p>
              </div>
            ))}
          </section>
        </CinematicReveal>

        {/* Acquisitions desk: upload tray + ingestion press */}
        <CinematicReveal delay={0.14}>
          <section className="arc-desk" aria-label="Document ingestion">
            <DocumentUpload onUploaded={handleUploaded} upload={upload} />
            <div className="arc-panel arc-pipe">
              <div className="arc-panel-head">
                <h2 className="arc-panel-title">Ingestion press</h2>
                <span className="arc-panel-meta">
                  {job ? job.format || "active" : "standby"}
                </span>
              </div>
              <div className="flex-1">
                {job ? (
                  <PipelineRail job={job} polling={polling} />
                ) : (
                  <DormantPipelineRail />
                )}
              </div>
            </div>
          </section>
        </CinematicReveal>

        {/* Vault contents */}
        <section className="arc-vault" aria-label="Vault contents">
          <div className="arc-vault-bar">
            <div
              role="tablist"
              aria-label="Archive vault tabs"
              className="arc-tabs"
            >
              {tabs.map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    role="tab"
                    type="button"
                    aria-selected={active}
                    onClick={() => setActiveTab(tab.id)}
                    className={cn("arc-tab", active && "is-active")}
                  >
                    {active && (
                      <motion.span
                        layoutId="archive-tab-pill"
                        transition={reduced ? { duration: 0 } : SPRING_CRISP}
                        className="arc-tab-pill"
                      />
                    )}
                    <span>{tab.label}</span>
                    <span className="arc-tab-count">{tab.count}</span>
                  </button>
                );
              })}
            </div>

            {activeTab === "memories" && (
              <ContextBudgetIndicator used={budgetUsed} max={FORGETTING_BUDGET_MAX} />
            )}
          </div>

          <div key={activeTab} className="arc-vault-panel">
            <motion.div
              initial={reduced ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={
                reduced ? { duration: 0 } : { duration: 0.46, ease: EASE_CINEMATIC }
              }
            >
              {/* Tab Panel: Documents */}
              {activeTab === "documents" && (
                <DocumentList
                  documents={documents}
                  storage={storage}
                  loading={docsLoading}
                  onDelete={handleDeleteDocument}
                  onOpen={setActiveDocId}
                  onOpenInCortex={handleOpenDocumentInCortex}
                  activeId={activeDocId}
                />
              )}

              {/* Tab Panel: Memories */}
              {activeTab === "memories" && (
                <div className="arc-mem-panel">
                  <div className="arc-panel arc-mem-toolbar">
                    <div className="arc-search">
                      <span className="arc-search-icon" aria-hidden="true">
                        <Icon name="search" size={15} />
                      </span>
                      <input
                        type="search"
                        value={filters.search ?? ""}
                        onChange={(e) =>
                          setSearch(e.target.value || undefined)
                        }
                        placeholder="Search memories…"
                        aria-label="Search memories"
                        enterKeyHint="search"
                        className="arc-input"
                      />
                      {filters.search && (
                        <button
                          type="button"
                          onClick={() => setSearch(undefined)}
                          aria-label="Clear memory search"
                          className="arc-search-clear"
                        >
                          <Icon name="close" size={13} />
                        </button>
                      )}
                    </div>

                    <div
                      className="arc-chips"
                      role="group"
                      aria-label="Filter by concept type"
                    >
                      <button
                        type="button"
                        onClick={() => setType(undefined)}
                        aria-pressed={!filters.type}
                        className={cn("arc-chip", !filters.type && "is-active")}
                      >
                        All types
                      </button>
                      {CONCEPT_TYPE_ORDER.map((ct: ConceptType) => {
                        const selected = filters.type === ct;
                        return (
                          <button
                            key={ct}
                            type="button"
                            onClick={() => setType(selected ? undefined : ct)}
                            aria-pressed={selected}
                            className={cn("arc-chip", selected && "is-active")}
                            style={
                              {
                                "--chip-color": `var(--concept-${ct})`,
                              } as CSSProperties
                            }
                          >
                            <span
                              className="arc-chip-dot"
                              aria-hidden="true"
                            />
                            <span>{CONCEPT_TYPES[ct].label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {memoriesLoading ? (
                    <div className="arc-mem-grid" aria-hidden="true">
                      {[0, 1, 2, 3, 4, 5].map((i) => (
                        <div key={i} className="arc-mem-skel">
                          <div className="arc-mem-skel-row">
                            <div className="arc-skeleton h-5 w-20" />
                            <div className="arc-skeleton h-3 w-16" />
                          </div>
                          <div className="space-y-2">
                            <div className="arc-skeleton h-6 w-5/6" />
                            <div className="arc-skeleton h-6 w-3/5" />
                          </div>
                          <div className="space-y-2 pt-1">
                            <div className="arc-skeleton h-3 w-2/3" />
                            <div className="arc-skeleton h-1.5 w-full" />
                          </div>
                          <div className="arc-skeleton h-3 w-1/2" />
                        </div>
                      ))}
                    </div>
                  ) : activeMemories.length === 0 ? (
                    <EmptyState
                      compact
                      icon="cortex"
                      title="No matching memories"
                      sub={
                        hasMemoryFilters
                          ? "Try clearing your search or switching concept type filters."
                          : "Ingest a document above to extract your first concept memories."
                      }
                      action={
                        hasMemoryFilters ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setSearch(undefined);
                              setType(undefined);
                            }}
                          >
                            Reset filters
                          </Button>
                        ) : undefined
                      }
                    />
                  ) : (
                    <div className="arc-mem-grid">
                      <AnimatePresence mode="popLayout" initial={false}>
                        {activeMemories.map((memory) => (
                          <motion.div
                            key={memory.bucketId}
                            layout
                            className="arc-mem-cell"
                            initial={
                              reduced ? false : { opacity: 0, y: 14, scale: 0.97 }
                            }
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={
                              reduced
                                ? { opacity: 0, transition: { duration: 0 } }
                                : {
                                    opacity: 0,
                                    scale: 0.95,
                                    transition: {
                                      duration: 0.22,
                                      ease: EASE_CINEMATIC,
                                    },
                                  }
                            }
                            transition={
                              reduced
                                ? { duration: 0 }
                                : {
                                    layout: SPRING_CRISP,
                                    opacity: { duration: 0.28, ease: EASE_CINEMATIC },
                                    y: { duration: 0.36, ease: EASE_CINEMATIC },
                                    scale: { duration: 0.3, ease: EASE_CINEMATIC },
                                  }
                            }
                          >
                            <MemoryCard
                              memory={memory}
                              active={activeMemoryId === memory.bucketId}
                              onClick={(id) => setActiveMemoryId(id)}
                            />
                          </motion.div>
                        ))}
                      </AnimatePresence>
                    </div>
                  )}
                </div>
              )}

              {/* Tab Panel: Forgotten */}
              {activeTab === "forgotten" && (
                <ForgottenMemories
                  memories={forgottenMemories}
                  onInspect={(id) => setActiveMemoryId(id)}
                  onReignite={(id) => void handleReigniteCold(id)}
                  reignitingId={reignitingId}
                />
              )}
            </motion.div>
          </div>
        </section>
      </div>

      {/* Document Viewer Modal / Sheet */}
      <DocumentViewer
        documentId={activeDocId}
        summary={activeSummary}
        onClose={() => setActiveDocId(null)}
        onOpenInCortex={handleOpenDocumentInCortex}
      />

      {/* Self-contained Memory Drawer / Mobile Sheet */}
      <ArchiveMemoryDrawer
        bucketId={activeMemoryId}
        onClose={() => setActiveMemoryId(null)}
        onUpdated={() => refreshMemoryViews()}
        onDeleted={() => refreshMemoryViews()}
        onJumpToCortex={handleOpenMemoryInCortex}
        onSelectMemory={(id) => setActiveMemoryId(id)}
      />
    </div>
  );
}
