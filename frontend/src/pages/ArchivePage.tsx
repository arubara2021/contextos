import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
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
import { EmptyState } from "../components/shared/EmptyState";
import {
  AnimatedMetric,
  CinematicReveal,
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
    total: memoriesTotal,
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

  const kpis = [
    {
      label: "Documents",
      value: documents.length,
      tone: "text-bone",
      accent: "bg-mineral",
    },
    {
      label: "Memories",
      value: stats?.totalBuckets ?? memoriesTotal,
      tone: "text-ember",
      accent: "bg-ember",
    },
    {
      label: "Synapses",
      value: stats?.totalRelationships ?? 0,
      tone: "text-mineral",
      accent: "bg-mineral",
    },
    {
      label: "Vault weight",
      valueText: storage ? formatBytes(storage.totalSizeBytes) : "—",
      tone: "text-bone",
      accent: "bg-stone",
    },
  ];

  const tabs: Array<{ id: VaultTab; label: string; count: number }> = [
    { id: "documents", label: "Documents", count: documents.length },
    { id: "memories", label: "Memories", count: activeMemories.length },
    { id: "forgotten", label: "Forgotten", count: forgottenMemories.length },
  ];

  return (
    <div className="h-full overflow-y-auto overscroll-contain px-4 pt-[calc(var(--hud-height)+env(safe-area-inset-top,0px)+18px)] pb-[calc(88px+env(safe-area-inset-bottom))] sm:px-7 lg:px-10 lg:pb-16">
      <div className="mx-auto w-full max-w-[1140px]">
        {/* Blueprint Header */}
        <CinematicReveal distance={14}>
          <header className="mb-7">
            <div className="mb-3 flex items-center gap-3">
              <span className="h-px w-8 bg-ember" aria-hidden="true" />
              <span className="font-mono text-[12px] font-medium  tracking-[0.01em] text-ember">
                Archive &amp; Context Explorer
              </span>
            </div>
            <h1 className="font-display text-[clamp(1.85rem,3.4vw,2.75rem)] font-semibold leading-[1.08] tracking-[-0.025em] text-bone text-balance">
              Feed the living graph.
            </h1>
            <p className="mt-2.5 max-w-[60ch] text-[14.5px] leading-relaxed text-stone">
              Ingest documents in one extraction pass, browse distilled concept memories,
              and rescue fading knowledge before it drops into cold storage.
            </p>
          </header>
        </CinematicReveal>

        {/* 4-Column KPI Ribbon (2x2 on mobile) */}
        <section
          aria-label="Vault telemetry"
          className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4"
        >
          {kpis.map((tile) => (
            <div
              key={tile.label}
              className="relative overflow-hidden rounded-2xl border border-line bg-coal/90 px-4 py-4 shadow-soft sm:px-5"
            >
              <div className="mb-2 flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className={cn("h-1.5 w-1.5 rounded-full", tile.accent)}
                />
                <span className="font-mono text-[12px]  tracking-[0.01em] text-faint">
                  {tile.label}
                </span>
              </div>
              <p
                className={cn(
                  "font-display text-[26px] font-semibold leading-none tracking-[-0.02em] tabular-nums sm:text-[30px]",
                  tile.tone
                )}
              >
                {"valueText" in tile ? (
                  tile.valueText
                ) : (
                  <AnimatedMetric value={tile.value} duration={700} />
                )}
              </p>
            </div>
          ))}
        </section>

        {/* 2-Column Ingestion Stage */}
        <section
          aria-label="Document ingestion"
          className="mb-7 grid gap-4 lg:grid-cols-2"
        >
          <DocumentUpload onUploaded={handleUploaded} upload={upload} />
          <div className="flex flex-col rounded-2xl border border-line bg-coal/90 p-5 shadow-soft">
            <div className="mb-3.5 flex items-center justify-between gap-2">
              <span className="font-mono text-[12px] font-medium  tracking-[0.01em] text-stone">
                Ingestion pipeline
              </span>
              <span className="font-mono text-[12px]  tracking-[0.01em] text-faint">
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

        {/* Segmented Vault Switcher */}
        <section aria-label="Vault contents" className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div
              role="tablist"
              aria-label="Archive vault tabs"
              className="no-scrollbar inline-flex w-full max-w-full items-center gap-1 overflow-x-auto rounded-[10px] border border-line-strong bg-soot p-1 sm:w-auto sm:overflow-visible"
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
                    className={cn(
                      "relative flex h-[34px] flex-1 select-none items-center justify-center gap-1.5 whitespace-nowrap rounded-[7px] px-3 text-[13px] font-medium transition-colors duration-150 sm:flex-initial sm:gap-2 sm:px-3.5",
                      active ? "text-[var(--btn-primary-fg)] font-semibold" : "text-stone hover:text-bone"
                    )}
                  >
                    {active && (
                      <motion.span
                        layoutId="archive-tab-pill"
                        transition={reduced ? { duration: 0 } : SPRING_CRISP}
                        className="absolute inset-0 rounded-[7px] bg-[image:var(--btn-primary-bg)] shadow-soft"
                      />
                    )}
                    <span className="relative z-10">{tab.label}</span>
                    <span
                      className={cn(
                        "relative z-10 flex-none rounded-full px-1.5 py-0.5 font-mono text-[12px] tabular-nums",
                        active
                          ? "bg-white/20 text-[var(--btn-primary-fg)] dark:bg-black/15"
                          : "bg-coal/70 text-faint"
                      )}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>

            {activeTab === "memories" && (
              <ContextBudgetIndicator used={budgetUsed} max={FORGETTING_BUDGET_MAX} />
            )}
          </div>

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
            <div className="space-y-4">
              {/* Search + Type Filters */}
              <div className="rounded-2xl border border-line bg-coal/90 p-4 shadow-soft">
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
                  <div className="relative flex-1">
                    <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-faint">
                      <Icon name="search" size={15} />
                    </span>
                    <input
                      type="search"
                      value={filters.search ?? ""}
                      onChange={(e) => setSearch(e.target.value || undefined)}
                      placeholder="Search memories, concepts, or definitions…"
                      enterKeyHint="search"
                      className="min-h-[44px] w-full rounded-xl border border-line-strong bg-soot/60 py-2 pl-10 pr-9 text-[16px] sm:text-[14px] text-bone placeholder:text-faint focus:border-ember focus:bg-coal focus:outline-none"
                    />
                    {filters.search && (
                      <button
                        type="button"
                        onClick={() => setSearch(undefined)}
                        aria-label="Clear memory search"
                        className="absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-stone hover:text-bone"
                      >
                        <Icon name="close" size={13} />
                      </button>
                    )}
                  </div>

                  <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
                    <button
                      type="button"
                      onClick={() => setType(undefined)}
                      className={cn(
                        "min-h-[38px] flex-none rounded-full border px-3.5 font-mono text-[12px]  tracking-[0.01em] transition-colors",
                        !filters.type
                          ? "border-ember/40 bg-ember-faint text-ember"
                          : "border-line-strong bg-soot/60 text-stone hover:text-bone"
                      )}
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
                          className={cn(
                            "inline-flex min-h-[38px] flex-none items-center gap-1.5 rounded-full border px-3 font-mono text-[12px]  tracking-[0.01em] transition-colors",
                            selected
                              ? "border-ember/40 bg-ember-faint text-ember"
                              : "border-line-strong bg-soot/60 text-stone hover:text-bone"
                          )}
                        >
                          <span
                            className="h-1.5 w-1.5 rounded-full"
                            style={{ background: CONCEPT_TYPES[ct].color }}
                          />
                          <span>{CONCEPT_TYPES[ct].label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Memory Grid */}
              {memoriesLoading ? (
                <div className="grid gap-3.5 md:grid-cols-2 xl:grid-cols-3">
                  {[0, 1, 2, 3, 4, 5].map((i) => (
                    <div
                      key={i}
                      className="h-44 rounded-2xl border border-line bg-coal/80 p-5"
                    />
                  ))}
                </div>
              ) : activeMemories.length === 0 ? (
                <div className="rounded-2xl border border-line bg-coal/90 shadow-soft">
                  <EmptyState
                    compact
                    icon="cortex"
                    title="No matching memories"
                    sub={
                      filters.search || filters.type
                        ? "Try clearing your search or switching concept type filters."
                        : "Ingest a document above to extract your first concept memories."
                    }
                    action={
                      (filters.search || filters.type) && (
                        <button
                          type="button"
                          onClick={() => {
                            setSearch(undefined);
                            setType(undefined);
                          }}
                          className="inline-flex min-h-[40px] items-center rounded-xl border border-line-strong bg-soot px-4 text-[13px] font-medium text-bone hover:border-ember/40"
                        >
                          Reset filters
                        </button>
                      )
                    }
                  />
                </div>
              ) : (
                <div className="grid gap-3.5 md:grid-cols-2 xl:grid-cols-3">
                  {activeMemories.map((memory) => (
                    <MemoryCard
                      key={memory.bucketId}
                      memory={memory}
                      active={activeMemoryId === memory.bucketId}
                      onClick={(id) => setActiveMemoryId(id)}
                    />
                  ))}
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
