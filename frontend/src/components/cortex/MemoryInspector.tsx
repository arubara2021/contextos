import { useEffect, useRef, useState, type CSSProperties } from "react";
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
import type { ConceptType } from "../../types";
import { formatDay } from "../../utils/date";
import { categoryColor, typeColor } from "../../utils/color";
import { cn } from "../../lib/utils";

interface MemoryInspectorProps {
  bucketId: string | null;
  onClose: () => void;
  onReignited: (bucketId: string) => void;
}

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
  const chipColor = shown ? typeColor(shown.bucket.conceptType) : undefined;
  const strengthColor = shown ? categoryColor(shown.bucket.category) : undefined;

  const bodyContent = (
    <>
      {isMobile && (
        <div className="cx-grabber-wrap" aria-hidden="true">
          <span className="cx-grabber" />
        </div>
      )}

      <div className="cx-dr-head">
        {shown ? (
          <span
            className="cx-dr-chip"
            style={{ "--cx-chip-color": chipColor } as CSSProperties}
          >
            <span className="cx-dr-chip-dot" aria-hidden="true" />
            {CONCEPT_TYPES[shown.bucket.conceptType]?.label ??
              shown.bucket.conceptType}
          </span>
        ) : (
          <span className="cx-dr-meta">Memory inspector</span>
        )}

        {shown && (
          <span className="cx-dr-meta">
            imp {shown.bucket.importance}/10
          </span>
        )}

        <button
          type="button"
          onClick={onClose}
          aria-label="Close memory panel"
          className="cx-dr-close"
        >
          <Icon name="close" size={16} />
        </button>
      </div>

      {shown ? (
        <>
          <div className="cx-dr-body">
            {editing ? (
              <div className="cx-edit-form">
                <div className="cx-field">
                  <label htmlFor="cortex-edit-canonical" className="cx-field-label">
                    Canonical name
                  </label>
                  <input
                    id="cortex-edit-canonical"
                    value={editCanonical}
                    onChange={(event) => setEditCanonical(event.target.value)}
                    className="cx-input"
                  />
                </div>

                <div className="cx-field">
                  <div className="cx-field-label">
                    <label htmlFor="cortex-edit-importance">Importance</label>
                    <span className="cx-field-value">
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
                    className="cx-range"
                  />
                </div>

                <div className="cx-field">
                  <label htmlFor="cortex-edit-type" className="cx-field-label">
                    Concept type
                  </label>
                  <select
                    id="cortex-edit-type"
                    value={editType}
                    onChange={(event) =>
                      setEditType(event.target.value as ConceptType)
                    }
                    className="cx-input cx-select"
                  >
                    {CONCEPT_TYPE_ORDER.map((type) => (
                      <option key={type} value={type}>
                        {CONCEPT_TYPES[type].label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="cx-edit-actions">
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
              <div className="cx-dr-title-block">
                <p className="cx-dr-kicker">Memory node</p>
                <h2 className="cx-dr-title">{shown.bucket.canonical}</h2>
                {primaryDefinition && (
                  <p className="cx-dr-def">{primaryDefinition}</p>
                )}
              </div>
            )}

            <div className="cx-dr-stack">
              <section className="cx-card">
                <div className="cx-strength-top">
                  <span>Strength</span>
                  <span
                    className="cx-strength-category"
                    style={{ color: strengthColor }}
                  >
                    {shown.bucket.category}
                  </span>
                </div>

                <div className="cx-strength-row">
                  <span
                    className="cx-strength-value"
                    style={{ color: strengthColor }}
                  >
                    {strengthPct}%
                  </span>
                  <span className="cx-strength-access">
                    {shown.bucket.accessCount} accesses
                  </span>
                </div>

                <div
                  className="cx-meter"
                  role="meter"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={strengthPct}
                  aria-label="Memory strength"
                >
                  <div
                    className="cx-meter-fill"
                    style={{
                      width: `${strengthPct}%`,
                      background: strengthColor,
                    }}
                  />
                </div>

                <p className="cx-strength-foot">{accessLabel}</p>
              </section>

              <section>
                <p className="cx-dr-section-label">Decay · 30 days</p>
                <DecayCurveChart
                  points={shown.decayCurve}
                  strength={shown.bucket.strength}
                  category={shown.bucket.category}
                />
              </section>

              {shown.relationships.length > 0 && (
                <section>
                  <p className="cx-dr-section-label">
                    <span>Connections</span>
                    <span>{shown.relationships.length}</span>
                  </p>
                  <div className="cx-row-list">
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
                          className="cx-row"
                        >
                          <span
                            className={cn(
                              "cx-row-symbol",
                              relationship.direction === "incoming" &&
                                "is-incoming"
                            )}
                            aria-hidden="true"
                          >
                            {meta?.symbol ?? "?"}
                          </span>
                          <span className="cx-row-title">{displayName}</span>
                          <span className="cx-row-meta">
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
                  <p className="cx-dr-section-label">
                    <span>Sources</span>
                    <span>{shown.items.length}</span>
                  </p>
                  <div className="cx-source-list">
                    {shown.items.map((item) => (
                      <div key={item.itemId} className="cx-source-card">
                        <p className="cx-source-title">{item.label}</p>
                        {item.definition && (
                          <p className="cx-source-def">{item.definition}</p>
                        )}
                        <div className="cx-source-meta">
                          {item.source && (
                            <span className="cx-source-tag">{item.source}</span>
                          )}
                          <span className="cx-source-date">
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

          <div className="cx-dr-actions">
            <Button
              variant="primary"
              className="cx-dr-reignite"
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
              className="cx-icon-btn"
            >
              <Icon name="search" size={16} />
            </button>

            <button
              type="button"
              onClick={() => setEditing((value) => !value)}
              aria-label="Edit memory"
              title="Edit memory"
              aria-pressed={editing}
              className={cn("cx-icon-btn", editing && "is-active")}
            >
              <Icon name="edit" size={16} />
            </button>
          </div>
        </>
      ) : loading ? (
        <div className="cx-dr-skeleton" aria-hidden="true">
          <div className="cx-sk-chip cx-sk-shimmer" />
          <div className="cx-sk-title cx-sk-shimmer" />
          <div className="cx-sk-line cx-sk-shimmer" />
          <div className="cx-sk-line cx-sk-line--short cx-sk-shimmer" />
          <div className="cx-sk-block cx-sk-shimmer" />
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
          className="cx-scrim"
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
          className="cx-drawer"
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
          className="cx-sheet cx-sheet--inspector"
        >
          {bodyContent}
        </motion.aside>
      )}
    </AnimatePresence>,
    document.body
  );
}
