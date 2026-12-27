import { useEffect, useId, useState } from "react";
import { AnimatePresence, motion, useReducedMotion, type PanInfo } from "framer-motion";
import { api } from "../../api";
import { useMemoryDetail } from "../../hooks/useMemoryDetail";
import { useIsMobile } from "../../hooks/useMediaQuery";
import {
  CONCEPT_TYPE_ORDER,
  CONCEPT_TYPES,
  RELATIONSHIP_TYPES,
} from "../../constants";
import { categoryColor } from "../../utils/color";
import { formatDay } from "../../utils/date";
import type { ConceptType, DecayCurvePoint, RelationshipType, StrengthCategory } from "../../types";
import { cn } from "../../lib/utils";
import { Icon } from "../shared/Icon";
import { Button } from "../shared/Button";
import { EASE_CINEMATIC, EASE_DRAWER, SPRING_SHEET } from "../shared/MotionPrimitives";
import { TypeBadge } from "./TypeBadge";
import { StrengthBar } from "./StrengthBar";

interface ArchiveMemoryDrawerProps {
  bucketId: string | null;
  onClose: () => void;
  onUpdated?: (bucketId: string) => void;
  onDeleted?: (bucketId: string) => void;
  onJumpToCortex?: (bucketId: string) => void;
  onSelectMemory?: (bucketId: string) => void;
}

function MiniDecayChart({
  points,
  strength,
  category,
}: {
  points: DecayCurvePoint[];
  strength: number;
  category: StrengthCategory;
}) {
  const gradientId = useId();
  if (points.length < 2) return null;

  const maxDay = points[points.length - 1].day || 1;
  const px = (day: number) => 10 + (day / maxDay) * 300;
  const py = (value: number) => 84 - Math.max(0, Math.min(1, value)) * 72;
  const line = points
    .map(
      (point, idx) =>
        `${idx === 0 ? "M" : "L"}${px(point.day).toFixed(1)} ${py(point.strength).toFixed(1)}`
    )
    .join(" ");
  const area = `${line} L${px(maxDay).toFixed(1)} 84 L10 84 Z`;
  const projected = points[points.length - 1].strength;
  const stroke = categoryColor(category);

  return (
    <svg
      className="h-[104px] w-full"
      viewBox="0 0 320 104"
      role="img"
      aria-label="30-day memory decay forecast"
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={stroke} stopOpacity="0.22" />
          <stop offset="100%" stopColor={stroke} stopOpacity="0" />
        </linearGradient>
      </defs>
      <line
        x1="10"
        y1="84"
        x2="310"
        y2="84"
        stroke="var(--line-strong)"
        strokeWidth="1"
        strokeDasharray="3 5"
      />
      <line
        x1="10"
        y1={py(0.1)}
        x2="310"
        y2={py(0.1)}
        stroke="rgb(var(--critical-rgb) / 0.35)"
        strokeWidth="1"
        strokeDasharray="2 4"
      />
      <path d={area} fill={`url(#${gradientId})`} />
      <path d={line} fill="none" stroke={stroke} strokeWidth="2" strokeLinecap="round" />
      <circle cx={px(0)} cy={py(strength)} r="3.5" fill={stroke} />
      <text
        x="10"
        y="99"
        fontSize="8"
        fill="var(--faint)"
        fontFamily="var(--font-mono)"
        letterSpacing="1"
      >
        NOW
      </text>
      <text
        x="310"
        y="99"
        fontSize="8"
        fill="var(--faint)"
        fontFamily="var(--font-mono)"
        letterSpacing="1"
        textAnchor="end"
      >
        +{maxDay}D
      </text>
      <text
        x="310"
        y={Math.max(12, py(projected) - 6)}
        fontSize="8.5"
        fill={stroke}
        fontFamily="var(--font-mono)"
        textAnchor="end"
      >
        {Math.round(projected * 100)}%
      </text>
    </svg>
  );
}

export function ArchiveMemoryDrawer({
  bucketId,
  onClose,
  onUpdated,
  onDeleted,
  onJumpToCortex,
  onSelectMemory,
}: ArchiveMemoryDrawerProps) {
  const open = bucketId !== null;
  const isMobile = useIsMobile();
  const reduced = useReducedMotion();
  const { detail, loading, error, refetch } = useMemoryDetail(bucketId);

  const [editing, setEditing] = useState(false);
  const [editCanonical, setEditCanonical] = useState("");
  const [editImportance, setEditImportance] = useState(5);
  const [editType, setEditType] = useState<ConceptType>("fact");
  const [saving, setSaving] = useState(false);
  const [reigniting, setReigniting] = useState(false);
  const [reignitedFlash, setReignitedFlash] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!detail) return;
    setEditCanonical(detail.bucket.canonical);
    setEditImportance(detail.bucket.importance);
    setEditType(detail.bucket.conceptType);
    setEditing(false);
    setConfirmDelete(false);
  }, [detail]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const handleReignite = async () => {
    if (!bucketId || !detail || reigniting) return;
    setReigniting(true);
    try {
      await api.memories.update(bucketId, {
        importance: Math.min(10, Math.max(detail.bucket.importance, 6)),
      });
      await refetch();
      onUpdated?.(bucketId);
      setReignitedFlash(true);
      window.setTimeout(() => setReignitedFlash(false), 1800);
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
      onUpdated?.(bucketId);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!bucketId || deleting) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      window.setTimeout(() => setConfirmDelete(false), 3200);
      return;
    }
    setDeleting(true);
    try {
      await api.memories.remove(bucketId);
      onDeleted?.(bucketId);
      onClose();
    } finally {
      setDeleting(false);
    }
  };

  const handleDragEnd = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (!isMobile) return;
    if (info.offset.y > 110 || info.velocity.y > 420) {
      onClose();
    }
  };

  const bucket = detail?.bucket;
  const primaryDef = detail?.items[0]?.definition ?? null;

  return (
    <AnimatePresence>
      {open && (
        <div
          data-dock-blocked="true"
          className="fixed inset-0 z-drawer flex items-end justify-end md:items-stretch"
        >
          {/* Scrim */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduced ? 0.08 : 0.22, ease: EASE_CINEMATIC }}
            className="absolute inset-0 backdrop-blur-sm"
            style={{ background: "var(--scrim-bg)" }}
            onClick={onClose}
          />

          {/* Drawer (desktop) / Drag sheet (mobile) */}
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label={bucket?.canonical ?? "Memory inspector"}
            drag={isMobile && !reduced ? "y" : false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0.06, bottom: 0.4 }}
            onDragEnd={handleDragEnd}
            initial={
              reduced
                ? { opacity: 0 }
                : isMobile
                  ? { y: "100%" }
                  : { x: "100%" }
            }
            animate={{ x: 0, y: 0, opacity: 1 }}
            exit={
              reduced
                ? { opacity: 0 }
                : isMobile
                  ? { y: "100%" }
                  : { x: "100%" }
            }
            transition={
              reduced
                ? { duration: 0.08 }
                : isMobile
                  ? SPRING_SHEET
                  : { duration: 0.34, ease: EASE_DRAWER }
            }
            className={cn(
              "relative z-10 flex w-full flex-col overflow-hidden border-line-strong bg-coal shadow-lift",
              isMobile
                ? "max-h-[90dvh] rounded-t-[24px] border-t pb-[env(safe-area-inset-bottom,0px)]"
                : "h-full max-w-[440px] border-l"
            )}
          >
            {/* Mobile grabber handle */}
            {isMobile && (
              <div className="flex shrink-0 justify-center pb-1 pt-3">
                <span className="h-1 w-10 rounded-full bg-stone/30" aria-hidden="true" />
              </div>
            )}

            {/* Header */}
            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-line px-5 py-4">
              <div className="flex min-w-0 items-center gap-2.5">
                {bucket ? (
                  <TypeBadge type={bucket.conceptType} size="sm" />
                ) : (
                  <span className="font-mono text-[12px]  tracking-[0.01em] text-stone">
                    Memory detail
                  </span>
                )}
                {bucket && (
                  <span className="font-mono text-[12px]  tracking-[0.01em] text-faint tabular-nums">
                    imp {bucket.importance}/10
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                {bucket && (
                  <button
                    type="button"
                    onClick={() => setEditing((v) => !v)}
                    aria-label={editing ? "Cancel editing" : "Edit memory"}
                    className={cn(
                      "grid h-10 w-10 place-items-center rounded-xl border transition-colors",
                      editing
                        ? "border-ember/40 bg-ember-faint text-ember"
                        : "border-transparent text-stone hover:bg-soot hover:text-bone"
                    )}
                  >
                    <Icon name="edit" size={16} />
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close memory drawer"
                  className="grid h-10 w-10 place-items-center rounded-xl text-stone transition-colors hover:bg-soot hover:text-bone"
                >
                  <Icon name="close" size={16} />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5">
              {loading && !detail ? (
                <div className="space-y-4">
                  <div className="h-7 w-3/4 rounded-lg bg-soot/80" />
                  <div className="h-4 w-full rounded-lg bg-soot/60" />
                  <div className="h-24 w-full rounded-xl bg-soot/60" />
                </div>
              ) : error ? (
                <div className="rounded-xl border border-flare/30 bg-flare/10 p-4 text-[13.5px] text-flare">
                  {error}
                </div>
              ) : detail && bucket ? (
                <div className="space-y-6">
                  {editing ? (
                    <div className="space-y-4 rounded-2xl border border-line-strong bg-soot/60 p-4">
                      <div>
                        <label
                          htmlFor="archive-edit-canonical"
                          className="mb-1.5 block font-mono text-[12px]  tracking-[0.01em] text-stone"
                        >
                          Memory label
                        </label>
                        <input
                          id="archive-edit-canonical"
                          value={editCanonical}
                          onChange={(e) => setEditCanonical(e.target.value)}
                          className="min-h-[44px] w-full rounded-xl border border-line-strong bg-coal px-3.5 text-[16px] sm:text-[14px] text-bone focus:border-ember focus:outline-none"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="archive-edit-type"
                          className="mb-1.5 block font-mono text-[12px]  tracking-[0.01em] text-stone"
                        >
                          Concept type
                        </label>
                        <select
                          id="archive-edit-type"
                          value={editType}
                          onChange={(e) => setEditType(e.target.value as ConceptType)}
                          className="min-h-[44px] w-full rounded-xl border border-line-strong bg-coal px-3.5 text-[16px] sm:text-[14px] text-bone focus:border-ember focus:outline-none"
                        >
                          {CONCEPT_TYPE_ORDER.map((ct) => (
                            <option key={ct} value={ct}>
                              {CONCEPT_TYPES[ct].label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <div className="mb-1.5 flex items-center justify-between font-mono text-[12px]  tracking-[0.01em] text-stone">
                          <label htmlFor="archive-edit-importance">Importance</label>
                          <span className="text-ember tabular-nums">{editImportance} / 10</span>
                        </div>
                        <input
                          id="archive-edit-importance"
                          type="range"
                          min={1}
                          max={10}
                          step={1}
                          value={editImportance}
                          onChange={(e) => setEditImportance(Number(e.target.value))}
                          className="h-11 w-full cursor-pointer accent-ember"
                        />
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
                          Save changes
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div>
                      <h2 className="font-display text-2xl font-semibold leading-tight tracking-[-0.02em] text-bone">
                        {bucket.canonical}
                      </h2>
                      {primaryDef && (
                        <p className="mt-2.5 text-[14px] leading-relaxed text-stone">
                          {primaryDef}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Retention & Decay */}
                  <section className="rounded-2xl border border-line bg-soot/50 p-4">
                    <div className="mb-3 flex items-center justify-between">
                      <span className="font-mono text-[12px]  tracking-[0.01em] text-stone">
                        Retention &amp; forecast
                      </span>
                      <span className="font-mono text-[12px]  tracking-[0.01em] text-faint tabular-nums">
                        {bucket.accessCount} {bucket.accessCount === 1 ? "recall" : "recalls"}
                      </span>
                    </div>
                    <StrengthBar strength={bucket.strength} category={bucket.category} />
                    <div className="mt-3">
                      <MiniDecayChart
                        points={detail.decayCurve}
                        strength={bucket.strength}
                        category={bucket.category}
                      />
                    </div>
                    <div className="mt-2 flex items-center justify-between font-mono text-[12px]  tracking-[0.01em] text-faint">
                      <span>
                        {bucket.daysSinceAccess < 1
                          ? "Accessed today"
                          : `Idle ${Math.round(bucket.daysSinceAccess)}d`}
                      </span>
                      <span>Created {formatDay(bucket.createdAt)}</span>
                    </div>
                  </section>

                  {/* Relationships */}
                  {detail.relationships.length > 0 && (
                    <section>
                      <p className="mb-2.5 font-mono text-[12px]  tracking-[0.01em] text-stone">
                        Synapses · {detail.relationships.length}
                      </p>
                      <div className="space-y-1.5">
                        {detail.relationships.map((rel) => {
                          const meta =
                            RELATIONSHIP_TYPES[rel.relationType as RelationshipType] ??
                            RELATIONSHIP_TYPES.related_to;
                          const label =
                            rel.direction === "incoming" ? meta.inverseLabel : meta.label;
                          return (
                            <button
                              key={rel.relationshipId}
                              type="button"
                              onClick={() => onSelectMemory?.(rel.connectedBucketId)}
                              className="flex min-h-[44px] w-full items-center gap-3 rounded-xl border border-line bg-soot/40 px-3 py-2 text-left transition-colors hover:border-line-strong hover:bg-soot"
                            >
                              <span className="grid h-7 w-7 flex-none place-items-center rounded-lg border border-mineral/30 bg-mineral/10 font-mono text-[12px] text-mineral">
                                {meta.symbol}
                              </span>
                              <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium text-bone">
                                {rel.connectedBucketName ?? rel.connectedBucketId}
                              </span>
                              <span className="flex-none font-mono text-[12px]  tracking-[0.01em] text-faint">
                                {label}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </section>
                  )}

                  {/* Source items */}
                  {detail.items.length > 0 && (
                    <section>
                      <p className="mb-2.5 font-mono text-[12px]  tracking-[0.01em] text-stone">
                        Extracted evidence · {detail.items.length}
                      </p>
                      <div className="space-y-2">
                        {detail.items.map((item) => (
                          <div
                            key={item.itemId}
                            className="rounded-xl border border-line bg-soot/40 p-3.5"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <p className="text-[13.5px] font-medium text-bone">
                                {item.label}
                              </p>
                              {item.source && (
                                <span className="flex-none rounded-md border border-line bg-coal px-2 py-0.5 font-mono text-[12px]  tracking-[0.01em] text-faint">
                                  {item.source}
                                </span>
                              )}
                            </div>
                            {item.definition && (
                              <p className="mt-1.5 text-[12.5px] leading-relaxed text-stone">
                                {item.definition}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    </section>
                  )}

                  {/* Danger zone */}
                  <div className="border-t border-line pt-4">
                    <button
                      type="button"
                      disabled={deleting}
                      onClick={() => void handleDelete()}
                      className={cn(
                        "inline-flex min-h-[40px] items-center gap-2 rounded-xl border px-3.5 text-[12.5px] font-medium transition-colors",
                        confirmDelete
                          ? "border-flare/40 bg-flare/10 text-flare"
                          : "border-line bg-transparent text-faint hover:border-flare/30 hover:text-flare"
                      )}
                    >
                      <Icon name="trash" size={13} />
                      <span>
                        {deleting
                          ? "Removing…"
                          : confirmDelete
                            ? "Click again to delete permanently"
                            : "Remove from archive"}
                      </span>
                    </button>
                  </div>
                </div>
              ) : null}
            </div>

            {/* Footer */}
            {bucket && (
              <div className="flex shrink-0 items-center gap-2.5 border-t border-line bg-soot/40 px-5 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))]">
                <Button
                  variant="primary"
                  className="flex-1"
                  onClick={() => void handleReignite()}
                  loading={reigniting}
                  icon={<Icon name={reignitedFlash ? "check" : "spark"} size={15} />}
                >
                  {reignitedFlash ? "Reignited" : "Reignite"}
                </Button>
                {onJumpToCortex && (
                  <Button
                    variant="ghost"
                    onClick={() => {
                      onJumpToCortex(bucket.bucketId);
                      onClose();
                    }}
                    icon={<Icon name="cortex" size={15} />}
                  >
                    Cortex
                  </Button>
                )}
              </div>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
