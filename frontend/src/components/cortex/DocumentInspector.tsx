import { useEffect, useRef, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  type PanInfo,
} from "framer-motion";
import { useIsMobile } from "../../hooks/useMediaQuery";
import { Icon } from "../shared/Icon";
import { Button } from "../shared/Button";
import {
  EASE_CINEMATIC,
  EASE_DRAWER,
  SPRING_SHEET,
} from "../shared/MotionPrimitives";
import type { CortexDocumentNode } from "../../types";
import { formatFull } from "../../utils/date";
import { cn } from "../../lib/utils";

interface DocumentInspectorProps {
  document: CortexDocumentNode | null;
  onClose: () => void;
  onOpenDocument: (documentId: string) => void;
  onJumpToConcept?: (bucketId: string) => void;
  onJumpToDocument?: (documentId: string) => void;
}

function StatTile({
  label,
  value,
  accent,
}: {
  label: string;
  value: string | number;
  accent?: boolean;
}) {
  return (
    <div className={cn("cx-stat", accent && "is-accent")}>
      <p className="cx-stat-label">{label}</p>
      <p className="cx-stat-value">{value}</p>
    </div>
  );
}

export function DocumentInspector({
  document: docNode,
  onClose,
  onOpenDocument,
  onJumpToConcept,
  onJumpToDocument,
}: DocumentInspectorProps) {
  const open = docNode !== null;
  const isMobile = useIsMobile();
  const reduced = useReducedMotion();

  const lastDocumentRef = useRef(docNode);
  if (docNode) lastDocumentRef.current = docNode;
  const shown = docNode ?? lastDocumentRef.current;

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

  if (typeof window === "undefined") return null;

  const content = shown ? (
    <>
      {isMobile && (
        <div className="cx-grabber-wrap" aria-hidden="true">
          <span className="cx-grabber" />
        </div>
      )}

      <div className="cx-dr-head">
        <span
          className="cx-dr-chip"
          style={{ "--cx-chip-color": "var(--accent-refined)" } as CSSProperties}
        >
          <span className="cx-dr-chip-dot" aria-hidden="true" />
          Document
        </span>
        <span className="cx-dr-meta">{shown.fileType.toUpperCase()}</span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close document panel"
          className="cx-dr-close"
        >
          <Icon name="close" size={16} />
        </button>
      </div>

      <div className="cx-dr-body">
        <div className="cx-dr-title-block">
          <p className="cx-dr-kicker">Document node</p>
          <h2 className="cx-dr-title">{shown.filename}</h2>
          <p className="cx-dr-def">Uploaded {formatFull(shown.uploadedAt)}</p>
        </div>

        <div className="cx-dr-stack">
          <section>
            <p className="cx-dr-section-label">Field summary</p>
            <div className="cx-stats-grid">
              <StatTile label="Memories" value={shown.conceptCount} />
              <StatTile
                label="Linked"
                value={shown.connectedConceptCount}
                accent
              />
              <StatTile label="Islands" value={shown.isolatedConceptCount} />
              <StatTile
                label="Related files"
                value={shown.relatedDocuments.length}
              />
            </div>
          </section>

          {shown.solo && (
            <section>
              <p className="cx-dr-section-label">Solo document</p>
              <p className="cx-note">
                This document has no cross-document links yet. Upload related
                documents or chat about this file to grow connections.
              </p>
            </section>
          )}

          {shown.topConcepts.length > 0 && (
            <section>
              <p className="cx-dr-section-label">Top concepts</p>
              <div className="cx-row-list">
                {shown.topConcepts.map((concept, index) => (
                  <button
                    key={concept.bucketId}
                    type="button"
                    onClick={() => onJumpToConcept?.(concept.bucketId)}
                    className="cx-row"
                  >
                    <span className="cx-row-num" aria-hidden="true">
                      {index + 1}
                    </span>
                    <span className="cx-row-title">{concept.canonical}</span>
                    <span className="cx-row-meta">open</span>
                  </button>
                ))}
              </div>
            </section>
          )}

          {shown.relatedDocuments.length > 0 && (
            <section>
              <p className="cx-dr-section-label">Related documents</p>
              <div className="cx-row-list">
                {shown.relatedDocuments.map((related) => (
                  <button
                    key={related.documentId}
                    type="button"
                    onClick={() => onJumpToDocument?.(related.documentId)}
                    className="cx-row"
                  >
                    <span className="cx-row-symbol" aria-hidden="true">
                      ↔
                    </span>
                    <span className="cx-row-title">{related.filename}</span>
                    <span className="cx-row-meta">
                      {related.sharedConcepts} shared
                    </span>
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>

      <div className="cx-dr-actions">
        <Button
          variant="primary"
          className="cx-dr-open"
          onClick={() => onOpenDocument(shown.documentId)}
          icon={<Icon name="cortex" size={15} />}
        >
          Open document graph
        </Button>
        <Button variant="ghost" onClick={onClose}>
          Close
        </Button>
      </div>
    </>
  ) : null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          key="document-inspector-scrim"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduced ? 0.08 : 0.22, ease: EASE_CINEMATIC }}
          className="cx-scrim"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      {open && !isMobile && shown && (
        <motion.aside
          key="document-inspector-desktop"
          role="dialog"
          aria-modal="true"
          aria-label={shown.filename}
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
          {content}
        </motion.aside>
      )}

      {open && isMobile && shown && (
        <motion.aside
          key="document-inspector-mobile"
          role="dialog"
          aria-modal="true"
          aria-label={shown.filename}
          data-dock-blocked="true"
          initial={reduced ? { opacity: 0 } : { y: "100%" }}
          animate={{ y: 0, opacity: 1 }}
          exit={reduced ? { opacity: 0 } : { y: "100%" }}
          transition={reduced ? { duration: 0.08 } : SPRING_SHEET}
          drag={reduced ? false : "y"}
          dragConstraints={{ top: 0, bottom: 0 }}
          dragElastic={{ top: 0.06, bottom: 0.45 }}
          onDragEnd={handleDragEnd}
          className="cx-sheet cx-sheet--inspector"
        >
          {content}
        </motion.aside>
      )}
    </AnimatePresence>,
    window.document.body
  );
}
