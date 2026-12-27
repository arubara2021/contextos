import { useEffect, useRef } from "react";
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
    <div className="rounded-xl border border-line bg-soot/55 px-3.5 py-3">
      <p className="text-[12px] font-medium text-faint">
        {label}
      </p>
      <p
        className={cn(
          "mt-1 font-display text-xl font-semibold tabular-nums",
          accent ? "text-[#8C6D3F] dark:text-[#C8A97E]" : "text-bone"
        )}
      >
        {value}
      </p>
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
        <div className="flex flex-none cursor-grab justify-center pb-1 pt-2.5 active:cursor-grabbing">
          <span className="h-1 w-10 rounded-full bg-line-strong" aria-hidden="true" />
        </div>
      )}

      <div className="flex flex-none items-center gap-2.5 border-b border-line px-5 py-4">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#8C6D3F]/35 bg-[#8C6D3F]/10 px-3 py-1 text-[12px] font-medium text-[#8C6D3F] dark:border-[#C8A97E]/35 dark:bg-[#C8A97E]/15 dark:text-[#C8A97E]">
          <span className="h-1.5 w-1.5 rounded-full bg-current" />
          Document
        </span>
        <span className="font-mono text-[12px]  tracking-[0.01em] text-faint">
          {shown.fileType.toUpperCase()}
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close document panel"
          className="ml-auto grid h-9 w-9 flex-none place-items-center rounded-xl text-stone transition-colors hover:bg-soot hover:text-bone active:scale-[0.95] touch-manipulation"
        >
          <Icon name="close" size={16} />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5">
        <div className="mb-6">
          <p className="font-mono text-[12px]  tracking-[0.01em] text-faint">
            Document node
          </p>
          <h2 className="mt-1.5 break-words font-display text-[clamp(21px,2.6vw,26px)] font-semibold leading-[1.15] tracking-[-0.02em] text-bone">
            {shown.filename}
          </h2>
          <p className="mt-2 text-[13.5px] text-stone">
            Uploaded {formatFull(shown.uploadedAt)}
          </p>
        </div>

        <div className="space-y-6">
          <section>
            <p className="mb-2.5 font-mono text-[12px]  tracking-[0.01em] text-faint">
              Field summary
            </p>
            <div className="grid grid-cols-2 gap-2.5">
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
              <p className="mb-2 font-mono text-[12px]  tracking-[0.01em] text-faint">
                Solo document
              </p>
              <div className="rounded-2xl border border-dashed border-line-strong bg-soot/45 px-4 py-3.5">
                <p className="text-[13px] leading-relaxed text-stone">
                  This document has no cross-document links yet. Upload related
                  documents or chat about this file to grow connections.
                </p>
              </div>
            </section>
          )}

          {shown.topConcepts.length > 0 && (
            <section>
              <p className="mb-2.5 font-mono text-[12px]  tracking-[0.01em] text-faint">
                Top concepts
              </p>
              <div className="flex flex-col gap-1.5">
                {shown.topConcepts.map((concept, index) => (
                  <button
                    key={concept.bucketId}
                    type="button"
                    onClick={() => onJumpToConcept?.(concept.bucketId)}
                    className="flex min-h-[44px] w-full items-center gap-3 rounded-xl border border-line bg-soot/45 px-3 py-2 text-left transition-colors hover:border-line-strong hover:bg-soot active:scale-[0.99] touch-manipulation"
                  >
                    <span className="grid h-7 w-7 flex-none place-items-center rounded-lg border border-ember/25 bg-ember-faint font-mono text-[12px] font-medium text-ember tabular-nums">
                      {index + 1}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium text-bone">
                      {concept.canonical}
                    </span>
                    <span className="flex-none font-mono text-[12px]  tracking-[0.01em] text-faint">
                      open
                    </span>
                  </button>
                ))}
              </div>
            </section>
          )}

          {shown.relatedDocuments.length > 0 && (
            <section>
              <p className="mb-2.5 font-mono text-[12px]  tracking-[0.01em] text-faint">
                Related documents
              </p>
              <div className="flex flex-col gap-1.5">
                {shown.relatedDocuments.map((related) => (
                  <button
                    key={related.documentId}
                    type="button"
                    onClick={() => onJumpToDocument?.(related.documentId)}
                    className="flex min-h-[44px] w-full items-center gap-3 rounded-xl border border-line bg-soot/45 px-3 py-2 text-left transition-colors hover:border-line-strong hover:bg-soot active:scale-[0.99] touch-manipulation"
                  >
                    <span className="grid h-7 w-7 flex-none place-items-center rounded-lg border border-mineral/30 bg-mineral-faint font-mono text-[12px] text-mineral">
                      ↔
                    </span>
                    <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium text-bone">
                      {related.filename}
                    </span>
                    <span className="flex-none font-mono text-[12px]  tracking-[0.01em] text-faint tabular-nums">
                      {related.sharedConcepts} shared
                    </span>
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>

      <div className="flex flex-none items-center gap-2.5 border-t border-line bg-soot/45 px-5 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))]">
        <Button
          variant="primary"
          className="flex-1"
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
          className="fixed inset-0 z-[58] backdrop-blur-[2px]"
          style={{ background: "var(--scrim-bg)" }}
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
          className="fixed inset-y-0 right-0 z-[60] flex w-[min(420px,94vw)] flex-col overflow-hidden border-l border-line-strong bg-coal shadow-lift"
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
          className="fixed inset-x-0 bottom-0 z-[64] flex max-h-[88dvh] flex-col overflow-hidden rounded-t-[24px] border-t border-line-strong bg-coal pb-[env(safe-area-inset-bottom,0px)] shadow-lift"
        >
          {content}
        </motion.aside>
      )}
    </AnimatePresence>,
    window.document.body
  );
}
