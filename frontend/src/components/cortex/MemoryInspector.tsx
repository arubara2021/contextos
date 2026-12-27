import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  type PanInfo,
} from "framer-motion";
import { api } from "../../api";
import { useMemoryDetail } from "../../hooks/useMemoryDetail";
import { useReminders } from "../../hooks/useReminders";
import { useCortexBridge } from "../../hooks/useCortexBridge";
import { useIsMobile } from "../../hooks/useMediaQuery";
import { DecayCurveChart } from "./DecayCurveChart";
import { Icon } from "../shared/Icon";
import { Button } from "../shared/Button";
import {
  EASE_CINEMATIC,
  EASE_DRAWER,
  SPRING_SHEET,
} from "../shared/MotionPrimitives";
import {
  CONCEPT_TYPES,
  CONCEPT_TYPE_ORDER,
  RELATIONSHIP_TYPES,
} from "../../constants";
import type { ConceptType, StrengthCategory } from "../../types";
import { formatDay } from "../../utils/date";
import { cn } from "../../lib/utils";

interface MemoryInspectorProps {
  bucketId: string | null;
  onClose: () => void;
  onReignited: (bucketId: string) => void;
}

const TYPE_CHIP_STYLES: Record<ConceptType, string> = {
  fact: "border-mineral/35 bg-mineral-faint text-mineral",
  decision: "border-ember/35 bg-ember-faint text-ember",
  problem: "border-flare/35 bg-flare/10 text-flare",
  code: "border-moss/35 bg-moss/10 text-moss",
  entity: "border-warn/35 bg-warn/10 text-warn",
  event: "border-mineral/35 bg-mineral-faint text-mineral",
  preference: "border-flare/35 bg-flare/10 text-flare",
};

const CATEGORY_TEXT: Record<StrengthCategory, string> = {
  strong: "text-ember",
  fading: "text-warn",
  critical: "text-flare",
  forgotten: "text-faint",
};

const CATEGORY_BAR: Record<StrengthCategory, string> = {
  strong: "bg-gradient-to-r from-ember-deep to-ember",
  fading: "bg-warn",
  critical: "bg-flare",
  forgotten: "bg-faint",
};

export function MemoryInspector({
  bucketId,
  onClose,
  onReignited,
}: MemoryInspectorProps) {
  const open = bucketId !== null;
  const isMobile = useIsMobile();
  const reduced = useReducedMotion();
  const { detail, loading, refetch } = useMemoryDetail(bucketId);
  const bridge = useCortexBridge();
  const { reminders, boost, check } = useReminders();

  const [editing, setEditing] = useState(false);
  const [editCanonical, setEditCanonical] = useState("");
  const [editImportance, setEditImportance] = useState(5);
  const [editType, setEditType] = useState<ConceptType>("fact");
  const [reigniting, setReigniting] = useState(false);
  const [saving, setSaving] = useState(false);

  const lastDetailRef = useRef(detail);
  if (detail) lastDetailRef.current = detail;
  const shown = detail ?? lastDetailRef.current;

  useEffect(() => {
    if (!detail) return;
    setEditCanonical(detail.bucket.canonical);
    setEditImportance(detail.bucket.importance);
    setEditType(detail.bucket.conceptType);
    setEditing(false);
  }, [detail]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const handleDragEnd = (
    _event: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo
  ) => {
    if (!isMobile) return;
    if (info.offset.y > 110 || info.velocity.y > 420) {
      onClose();
    }
  };

  const eligibleReminder = bucketId
    ? reminders.find(
        (reminder) =>
          !reminder.dismissed &&
          reminder.memories.some((memory) => memory.bucketId === bucketId)
      ) ?? reminders.find((reminder) => !reminder.dismissed)
    : undefined;

  const handleReignite = async () => {
    if (!bucketId || reigniting || !eligibleReminder) return;
    setReigniting(true);
    try {
      await boost(eligibleReminder.reminderId, [bucketId]);
      onReignited(bucketId);
      await Promise.all([refetch(), check()]);
    } finally {
      setReigniting(false);
    }
  };

  const handleSave = async () => {
    if (!bucketId || saving) return;
    setSaving(true);
    try {
      await api.memories.update(bucketId, {
        canonical: editCanonical.trim() || undefined,
        importance: editImportance,
        conceptType: editType,
      });
      setEditing(false);
      await refetch();
    } finally {
      setSaving(false);
    }
  };

  const jumpTo = (rawName: string | undefined | null) => {
    const targetId = bridge.resolveId(rawName);
    if (!targetId) return;
    bridge.select(targetId);
    bridge.focus(targetId);
  };

  const strengthPct = shown ? Math.round(shown.bucket.strength * 100) : 0;
  const accessLabel = shown
    ? shown.bucket.daysSinceAccess < 1
      ? "accessed today"
      : `accessed ${Math.round(shown.bucket.daysSinceAccess)}d ago`
    : "";
  const primaryDefinition = shown?.items[0]?.definition ?? null;

  const bodyContent = (
    <>
      {isMobile && (
        <div className="flex flex-none cursor-grab justify-center pb-1 pt-2.5 active:cursor-grabbing">
          <span className="h-1 w-10 rounded-full bg-line-strong" aria-hidden="true" />
        </div>
      )}

      <div className="flex flex-none items-center gap-2.5 border-b border-line px-5 py-4">
        {shown ? (
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[12px] font-medium  tracking-[0.01em]",
              TYPE_CHIP_STYLES[shown.bucket.conceptType]
            )}
          >
            <span className="h-1.5 w-1.5 rounded-full bg-current" />
            {CONCEPT_TYPES[shown.bucket.conceptType]?.label ??
              shown.bucket.conceptType}
          </span>
        ) : (
          <span className="font-mono text-[12px]  tracking-[0.01em] text-stone">
            Memory inspector
          </span>
        )}

        {shown && (
          <span className="font-mono text-[12px]  tracking-[0.01em] text-faint tabular-nums">
            imp {shown.bucket.importance}/10
          </span>
        )}

        <button
          type="button"
          onClick={onClose}
          aria-label="Close memory panel"
          className="ml-auto grid h-9 w-9 flex-none place-items-center rounded-xl text-stone transition-colors hover:bg-soot hover:text-bone active:scale-[0.95] touch-manipulation"
        >
          <Icon name="close" size={16} />
        </button>
      </div>

      {shown ? (
        <>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5">
            {editing ? (
              <div className="space-y-4 rounded-2xl border border-line-strong bg-soot/65 p-4">
                <div>
                  <label
                    htmlFor="cortex-edit-canonical"
                    className="mb-1.5 block font-mono text-[12px]  tracking-[0.01em] text-stone"
                  >
                    Canonical name
                  </label>
                  <input
                    id="cortex-edit-canonical"
                    value={editCanonical}
                    onChange={(event) => setEditCanonical(event.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-line-strong bg-coal px-3.5 text-[16px] sm:text-[14px] text-bone focus:border-ember focus:outline-none"
                  />
                </div>

                <div>
                  <div className="mb-1.5 flex items-baseline justify-between">
                    <label
                      htmlFor="cortex-edit-importance"
                      className="font-mono text-[12px]  tracking-[0.01em] text-stone"
                    >
                      Importance
                    </label>
                    <span className="font-mono text-[12px] font-medium text-ember tabular-nums">
                      {editImportance}/10
                    </span>
                  </div>
                  <input
                    id="cortex-edit-importance"
                    type="range"
                    min={1}
                    max={10}
                    step={1}
                    value={editImportance}
                    onChange={(event) =>
                      setEditImportance(Number(event.target.value))
                    }
                    className="h-11 w-full cursor-pointer accent-ember"
                  />
                </div>

                <div>
                  <label
                    htmlFor="cortex-edit-type"
                    className="mb-1.5 block font-mono text-[12px]  tracking-[0.01em] text-stone"
                  >
                    Concept type
                  </label>
                  <select
                    id="cortex-edit-type"
                    value={editType}
                    onChange={(event) =>
                      setEditType(event.target.value as ConceptType)
                    }
                    className="min-h-[44px] w-full rounded-xl border border-line-strong bg-coal px-3.5 text-[16px] sm:text-[14px] text-bone focus:border-ember focus:outline-none"
                  >
                    {CONCEPT_TYPE_ORDER.map((type) => (
                      <option key={type} value={type}>
                        {CONCEPT_TYPES[type].label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex justify-end gap-2 pt-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setEditing(false)}
                    disabled={saving}
                  >
                    Cancel
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => void handleSave()}
                    loading={saving}
                  >
                    Save
                  </Button>
                </div>
              </div>
            ) : (
              <div className="mb-6">
                <p className="font-mono text-[12px]  tracking-[0.01em] text-faint">
                  Memory node
                </p>
                <h2 className="mt-1.5 font-display text-[clamp(22px,2.8vw,28px)] font-semibold leading-[1.12] tracking-[-0.02em] text-bone">
                  {shown.bucket.canonical}
                </h2>
                {primaryDefinition && (
                  <p className="mt-2.5 text-[14px] leading-relaxed text-stone">
                    {primaryDefinition}
                  </p>
                )}
              </div>
            )}

            <div className="space-y-6">
              <section className="rounded-2xl border border-line bg-soot/50 p-4">
                <div className="mb-2.5 flex items-baseline justify-between">
                  <span className="font-mono text-[12px]  tracking-[0.01em] text-faint">
                    Strength
                  </span>
                  <span className="font-mono text-[12px]  tracking-[0.01em] text-stone">
                    {shown.bucket.category}
                  </span>
                </div>

                <div className="mb-2.5 flex items-baseline justify-between">
                  <span
                    className={cn(
                      "font-mono text-[28px] font-semibold leading-none tabular-nums",
                      CATEGORY_TEXT[shown.bucket.category]
                    )}
                  >
                    {strengthPct}%
                  </span>
                  <span className="font-mono text-[12px]  tracking-[0.01em] text-faint tabular-nums">
                    {shown.bucket.accessCount} accesses
                  </span>
                </div>

                <div className="h-1.5 w-full overflow-hidden rounded-full bg-bark">
                  <div
                    className={cn(
                      "h-full rounded-full transition-[width] duration-500 ease-out-expo",
                      CATEGORY_BAR[shown.bucket.category]
                    )}
                    style={{ width: `${strengthPct}%` }}
                  />
                </div>

                <p className="mt-2.5 font-mono text-[12px]  tracking-[0.01em] text-faint">
                  {accessLabel}
                </p>
              </section>

              <section>
                <p className="mb-2.5 font-mono text-[12px]  tracking-[0.01em] text-faint">
                  Decay · 30 days
                </p>
                <DecayCurveChart
                  points={shown.decayCurve}
                  strength={shown.bucket.strength}
                  category={shown.bucket.category}
                />
              </section>

              {shown.relationships.length > 0 && (
                <section>
                  <p className="mb-2.5 font-mono text-[12px]  tracking-[0.01em] text-faint tabular-nums">
                    Connections · {shown.relationships.length}
                  </p>
                  <div className="flex flex-col gap-1.5">
                    {shown.relationships.map((relationship) => {
                      const meta = RELATIONSHIP_TYPES[relationship.relationType];
                      const displayName =
                        relationship.connectedBucketName ??
                        relationship.connectedBucketId ??
                        "Unknown";
                      return (
                        <button
                          key={relationship.relationshipId}
                          type="button"
                          onClick={() =>
                            jumpTo(
                              relationship.connectedBucketName ??
                                relationship.connectedBucketId
                            )
                          }
                          className="flex min-h-[44px] w-full items-center gap-3 rounded-xl border border-line bg-soot/45 px-3 py-2 text-left transition-colors hover:border-line-strong hover:bg-soot active:scale-[0.99] touch-manipulation"
                        >
                          <span
                            className={cn(
                              "grid h-7 w-7 flex-none place-items-center rounded-lg border border-mineral/30 bg-mineral-faint font-mono text-[12px] text-mineral",
                              relationship.direction === "incoming" && "-scale-x-100"
                            )}
                          >
                            {meta?.symbol ?? "?"}
                          </span>
                          <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium text-bone">
                            {displayName}
                          </span>
                          <span className="flex-none font-mono text-[12px]  tracking-[0.01em] text-faint">
                            {relationship.direction === "incoming"
                              ? meta?.inverseLabel
                              : meta?.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}

              {shown.items.length > 0 && (
                <section>
                  <p className="mb-2.5 font-mono text-[12px]  tracking-[0.01em] text-faint tabular-nums">
                    Sources · {shown.items.length}
                  </p>
                  <div className="flex flex-col gap-2">
                    {shown.items.map((item) => (
                      <div
                        key={item.itemId}
                        className="rounded-xl border border-line bg-soot/45 p-3.5"
                      >
                        <p className="text-[13.5px] font-medium text-bone">
                          {item.label}
                        </p>
                        {item.definition && (
                          <p className="mt-1 text-[12.5px] leading-relaxed text-stone">
                            {item.definition}
                          </p>
                        )}
                        <div className="mt-2.5 flex flex-wrap items-center gap-2">
                          {item.source && (
                            <span className="rounded-md border border-line bg-coal px-2 py-0.5 font-mono text-[12px] text-stone">
                              {item.source}
                            </span>
                          )}
                          <span className="font-mono text-[12px]  tracking-[0.01em] text-faint">
                            {formatDay(item.timestamp)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>
          </div>

          <div className="flex flex-none items-center gap-2 border-t border-line bg-soot/45 px-5 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))]">
            <Button
              variant="primary"
              className="flex-1"
              onClick={() => void handleReignite()}
              disabled={!eligibleReminder || reigniting}
              loading={reigniting}
              icon={<Icon name="refresh" size={15} />}
              title={
                eligibleReminder
                  ? "Boost this memory back to full strength"
                  : "Fading memories reignite when a reminder exists"
              }
            >
              {reigniting ? "Reigniting…" : "Reignite"}
            </Button>

            <button
              type="button"
              onClick={() => bridge.focus(shown.bucket.bucketId)}
              aria-label="Focus in graph"
              title="Focus in graph"
              className="grid h-11 w-11 flex-none place-items-center rounded-xl border border-line-strong bg-coal text-stone transition-colors hover:border-ember/35 hover:text-bone active:scale-[0.96] touch-manipulation"
            >
              <Icon name="search" size={16} />
            </button>

            <button
              type="button"
              onClick={() => setEditing((value) => !value)}
              aria-label="Edit memory"
              title="Edit memory"
              className={cn(
                "grid h-11 w-11 flex-none place-items-center rounded-xl border transition-colors active:scale-[0.96] touch-manipulation",
                editing
                  ? "border-ember/40 bg-ember-faint text-ember"
                  : "border-line-strong bg-coal text-stone hover:border-ember/35 hover:text-bone"
              )}
            >
              <Icon name="edit" size={16} />
            </button>
          </div>
        </>
      ) : loading ? (
        <div className="flex flex-1 flex-col gap-4 px-5 pt-6">
          <div className="h-5 w-24 rounded-full bg-soot/80" />
          <div className="h-8 w-3/4 rounded-lg bg-soot/80" />
          <div className="h-4 w-full rounded bg-soot/70" />
          <div className="h-28 w-full rounded-2xl bg-soot/70" />
        </div>
      ) : null}
    </>
  );

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          key="memory-inspector-scrim"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduced ? 0.08 : 0.22, ease: EASE_CINEMATIC }}
          className="fixed inset-0 z-[58] backdrop-blur-[2px]"
          style={{ background: "var(--scrim-bg)" }}
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      {open && !isMobile && (
        <motion.aside
          key="memory-inspector-desktop"
          role="dialog"
          aria-modal="true"
          aria-label={shown?.bucket.canonical ?? "Memory inspector"}
          data-dock-blocked="true"
          initial={reduced ? { opacity: 0 } : { x: "100%" }}
          animate={{ x: 0, opacity: 1 }}
          exit={reduced ? { opacity: 0 } : { x: "100%" }}
          transition={
            reduced
              ? { duration: 0.08 }
              : { duration: 0.34, ease: EASE_DRAWER }
          }
          className="fixed inset-y-0 right-0 z-[60] flex w-[min(420px,94vw)] flex-col overflow-hidden border-l border-line-strong bg-coal shadow-lift"
        >
          {bodyContent}
        </motion.aside>
      )}

      {open && isMobile && (
        <motion.aside
          key="memory-inspector-mobile"
          role="dialog"
          aria-modal="true"
          aria-label={shown?.bucket.canonical ?? "Memory inspector"}
          data-dock-blocked="true"
          initial={reduced ? { opacity: 0 } : { y: "100%" }}
          animate={{ y: 0, opacity: 1 }}
          exit={reduced ? { opacity: 0 } : { y: "100%" }}
          transition={reduced ? { duration: 0.08 } : SPRING_SHEET}
          drag={reduced ? false : "y"}
          dragConstraints={{ top: 0, bottom: 0 }}
          dragElastic={{ top: 0.06, bottom: 0.45 }}
          onDragEnd={handleDragEnd}
          style={{ bottom: "var(--kb, 0px)" }}
          className="fixed inset-x-0 bottom-0 z-[64] flex max-h-[88dvh] flex-col overflow-hidden rounded-t-[24px] border-t border-line-strong bg-coal shadow-lift"
        >
          {bodyContent}
        </motion.aside>
      )}
    </AnimatePresence>,
    document.body
  );
}
