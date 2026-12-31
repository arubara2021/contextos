import { useEffect, useId, useState } from "react";
import { createPortal } from "react-dom";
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
      className="arc-mini-chart"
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
        stroke="rgb(var(--line-rgb) / 0.2)"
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
        fontWeight="600"
        fill="var(--text-tertiary)"
        fontFamily="var(--font-body)"
      >
        NOW
      </text>
      <text
        x="310"
        y="99"
        fontSize="8"
        fontWeight="600"
        fill="var(--text-tertiary)"
        fontFamily="var(--font-body)"
        textAnchor="end"
      >
        +{maxDay}D
      </text>
      <text
        x="310"
        y={Math.max(12, py(projected) - 6)}
        fontSize="10"
        fontWeight="650"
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

  if (typeof document === "undefined") return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <div data-dock-blocked="true" className="arc-dr-veil">
          {/* Scrim */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduced ? 0.08 : 0.22, ease: EASE_CINEMATIC }}
            className="arc-dr-scrim"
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
            className="arc-dr"
          >
            {/* Mobile grabber handle */}
            {isMobile && (
              <div className="arc-dr-grab" aria-hidden="true">
                <span />
              </div>
            )}

            {/* Header */}
            <div className="arc-dr-head">
              <div className="arc-dr-head-meta">
                {bucket ? (
                  <TypeBadge type={bucket.conceptType} size="sm" />
                ) : (
                  <span className="arc-sec-label">Memory detail</span>
                )}
                {bucket && (
                  <span className="arc-dr-imp">imp {bucket.importance}/10</span>
                )}
              </div>

              <div className="arc-dr-head-actions">
                {bucket && (
                  <button
                    type="button"
                    onClick={() => setEditing((v) => !v)}
                    aria-label={editing ? "Cancel editing" : "Edit memory"}
                    className={cn("arc-icon-btn", editing && "is-active")}
                  >
                    <Icon name="edit" size={16} />
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close memory drawer"
                  className="arc-icon-btn"
                >
                  <Icon name="close" size={16} />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="arc-dr-body">
              {loading && !detail ? (
                <div className="space-y-4" aria-hidden="true">
                  <div className="arc-skeleton h-7 w-3/4" />
                  <div className="arc-skeleton h-4 w-full" />
                  <div className="arc-skeleton h-4 w-5/6" />
                  <div className="arc-skeleton h-24 w-full !rounded-2xl" />
                </div>
              ) : error ? (
                <div role="alert" className="arc-alert">
                  {error}
                </div>
              ) : detail && bucket ? (
                <div className="arc-dr-sections">
                  {editing ? (
                    <div className="arc-edit">
                      <div className="arc-field">
                        <label htmlFor="archive-edit-canonical">Memory label</label>
                        <input
                          id="archive-edit-canonical"
                          value={editCanonical}
                          onChange={(e) => setEditCanonical(e.target.value)}
                          className="arc-input"
                        />
                      </div>

                      <div className="arc-field">
                        <label htmlFor="archive-edit-type">Concept type</label>
                        <select
                          id="archive-edit-type"
                          value={editType}
                          onChange={(e) => setEditType(e.target.value as ConceptType)}
                          className="arc-input"
                        >
                          {CONCEPT_TYPE_ORDER.map((ct) => (
                            <option key={ct} value={ct}>
                              {CONCEPT_TYPES[ct].label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="arc-field">
                        <div className="arc-field-row">
                          <label htmlFor="archive-edit-importance">Importance</label>
                          <span className="arc-range-val">{editImportance} / 10</span>
                        </div>
                        <input
                          id="archive-edit-importance"
                          type="range"
                          min={1}
                          max={10}
                          step={1}
                          value={editImportance}
                          onChange={(e) => setEditImportance(Number(e.target.value))}
                          className="arc-range"
                        />
                      </div>

                      <div className="arc-edit-actions">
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
                      <h2 className="arc-dr-title">{bucket.canonical}</h2>
                      {primaryDef && <p className="arc-dr-def">{primaryDef}</p>}
                    </div>
                  )}

                  {/* Retention & Decay */}
                  <section className="arc-retention" aria-label="Retention and forecast">
                    <div className="arc-ret-head">
                      <span className="arc-ret-title">Retention &amp; forecast</span>
                      <span className="arc-ret-count">
                        {bucket.accessCount}{" "}
                        {bucket.accessCount === 1 ? "recall" : "recalls"}
                      </span>
                    </div>
                    <StrengthBar strength={bucket.strength} category={bucket.category} />
                    <MiniDecayChart
                      points={detail.decayCurve}
                      strength={bucket.strength}
                      category={bucket.category}
                    />
                    <div className="arc-ret-meta">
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
                      <p className="arc-sec-label">
                        <span>Synapses</span>
                        <span>{detail.relationships.length}</span>
                      </p>
                      <div className="arc-rel-list" style={{ marginTop: 9 }}>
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
                              className="arc-rel-row"
                            >
                              <span className="arc-rel-sym" aria-hidden="true">
                                {meta.symbol}
                              </span>
                              <span className="arc-rel-name">
                                {rel.connectedBucketName ?? rel.connectedBucketId}
                              </span>
                              <span className="arc-rel-type">{label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </section>
                  )}

                  {/* Source items */}
                  {detail.items.length > 0 && (
                    <section>
                      <p className="arc-sec-label">
                        <span>Extracted evidence</span>
                        <span>{detail.items.length}</span>
                      </p>
                      <div className="arc-ev-list" style={{ marginTop: 9 }}>
                        {detail.items.map((item) => (
                          <div key={item.itemId} className="arc-ev">
                            <div className="arc-ev-head">
                              <p className="arc-ev-label">{item.label}</p>
                              {item.source && (
                                <span className="arc-ev-source">{item.source}</span>
                              )}
                            </div>
                            {item.definition && (
                              <p className="arc-ev-def">{item.definition}</p>
                            )}
                          </div>
                        ))}
                      </div>
                    </section>
                  )}

                  {/* Danger zone */}
                  <div className="arc-danger-zone">
                    <button
                      type="button"
                      disabled={deleting}
                      onClick={() => void handleDelete()}
                      className={cn("arc-danger-btn", confirmDelete && "is-confirming")}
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
              <div className="arc-dr-foot">
                <Button
                  variant="primary"
                  className="arc-dr-reignite"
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
    </AnimatePresence>,
    document.body
  );
}
