import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { KeyboardEvent as ReactKeyboardEvent } from "react";
import { motion, useReducedMotion, type PanInfo } from "framer-motion";
import { Icon } from "../shared/Icon";
import { CONCEPT_TYPES } from "../../constants";
import { matchesQuery } from "../../utils/search";
import { typeColor } from "../../utils/color";
import { useIsMobile } from "../../hooks/useMediaQuery";
import { SPRING_SHEET } from "../shared/MotionPrimitives";
import type { MemorySummary } from "../../types";
import { cn } from "../../lib/utils";

interface SearchDocument {
  documentId: string;
  filename: string;
  conceptCount?: number;
}

interface CortexSearchProps {
  open: boolean;
  query: string;
  searching: boolean;
  memories: MemorySummary[];
  documents: SearchDocument[];
  onQueryChange: (value: string) => void;
  onClose: () => void;
  onSelectMemory: (bucketId: string) => void;
  onSelectDocument: (documentId: string) => void;
}

type SearchItem =
  | { kind: "document"; document: SearchDocument }
  | { kind: "memory"; memory: MemorySummary };

export function CortexSearch({
  open,
  query,
  searching,
  memories,
  documents,
  onQueryChange,
  onClose,
  onSelectMemory,
  onSelectDocument,
}: CortexSearchProps) {
  const isMobile = useIsMobile();
  const reduced = useReducedMotion();
  const inputRef = useRef<HTMLInputElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const term = query.trim();

  const documentMatches = useMemo(() => {
    const seen = new Set<string>();
    return documents
      .filter((doc) => !term || matchesQuery(doc.filename, term))
      .filter((doc) => {
        if (seen.has(doc.documentId)) return false;
        seen.add(doc.documentId);
        return true;
      })
      .slice(0, 6);
  }, [documents, term]);

  const memoryMatches = useMemo(() => {
    const seen = new Set<string>();
    return memories.filter((memory) => {
      if (seen.has(memory.bucketId)) return false;
      seen.add(memory.bucketId);
      return true;
    });
  }, [memories]);

  const items = useMemo<SearchItem[]>(
    () => [
      ...documentMatches.map((document) => ({
        kind: "document" as const,
        document,
      })),
      ...(term ? memoryMatches : []).map((memory) => ({
        kind: "memory" as const,
        memory,
      })),
    ],
    [documentMatches, memoryMatches, term]
  );

  // Instant focus on open (keyboard-triggered actions open with zero delay)
  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
  }, [open]);

  useEffect(() => {
    setActive(0);
  }, [term, open]);

  useEffect(() => {
    setActive((current) => Math.min(current, Math.max(0, items.length - 1)));
  }, [items.length]);

  useEffect(() => {
    bodyRef.current
      ?.querySelector(`[data-idx="${active}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const selectItem = (item: SearchItem) => {
    if (item.kind === "document") onSelectDocument(item.document.documentId);
    else onSelectMemory(item.memory.bucketId);
  };

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((current) =>
        Math.min(current + 1, Math.max(0, items.length - 1))
      );
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((current) => Math.max(current - 1, 0));
    } else if (event.key === "Enter") {
      const item = items[active] ?? items[0];
      if (item) {
        event.preventDefault();
        selectItem(item);
      }
    } else if (event.key === "Escape") {
      event.preventDefault();
      onClose();
    }
  };

  const handleDragEnd = (
    _event: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo
  ) => {
    if (info.offset.y > 100 || info.velocity.y > 400) {
      onClose();
    }
  };

  // Zero entrance delay on open for keyboard-driven command search
  if (!open) return null;

  let cursor = -1;

  const listContent = (
    <>
      {searching && (
        <div className="cx-search-status" role="status">
          <span className="cx-search-pulse" aria-hidden="true" />
          Scanning memory field…
        </div>
      )}

      {!term && !searching && (
        <p className="cx-search-hint">
          Jump into a document, or type to search every memory.
        </p>
      )}

      {documentMatches.length > 0 && (
        <div className="cx-search-group">
          <p className="cx-search-group-label">
            {term ? "Documents" : "Your documents"}
          </p>
          {documentMatches.map((doc) => {
            cursor += 1;
            const idx = cursor;
            const isSelected = active === idx;
            return (
              <button
                key={doc.documentId}
                type="button"
                data-idx={idx}
                className={cn("cx-result", isSelected && "is-active")}
                onMouseEnter={() => setActive(idx)}
                onClick={() => onSelectDocument(doc.documentId)}
              >
                <span className="cx-result-icon">
                  <Icon name="archive" size={15} />
                </span>
                <span className="cx-result-title">{doc.filename}</span>
                <span className="cx-result-meta">
                  {doc.conceptCount ?? 0} memories
                </span>
              </button>
            );
          })}
        </div>
      )}

      {term && memoryMatches.length > 0 && (
        <div className="cx-search-group">
          <p className="cx-search-group-label">
            Memories · {memories.length}
          </p>
          {memoryMatches.map((memory) => {
            cursor += 1;
            const idx = cursor;
            const isSelected = active === idx;
            return (
              <button
                key={memory.bucketId}
                type="button"
                data-idx={idx}
                className={cn("cx-result", isSelected && "is-active")}
                onMouseEnter={() => setActive(idx)}
                onClick={() => onSelectMemory(memory.bucketId)}
              >
                <span
                  className="cx-result-dot"
                  style={{ background: typeColor(memory.conceptType) }}
                  aria-hidden="true"
                />
                <span className="cx-result-title">{memory.canonical}</span>
                <span className="cx-result-type">
                  {CONCEPT_TYPES[memory.conceptType]?.label ??
                    memory.conceptType}
                </span>
                <span className="cx-result-pct">
                  {Math.round(memory.strength * 100)}%
                </span>
              </button>
            );
          })}
        </div>
      )}

      {term &&
        !searching &&
        memoryMatches.length === 0 &&
        documentMatches.length === 0 && (
          <div className="cx-search-empty">
            <span className="cx-search-empty-icon">
              <Icon name="search" size={18} />
            </span>
            <p>No memories match &ldquo;{term}&rdquo; yet</p>
          </div>
        )}
    </>
  );

  return createPortal(
    <>
      <div
        className="cx-scrim cx-scrim--search"
        style={{ background: "var(--scrim-bg)" }}
        onClick={onClose}
        aria-hidden="true"
      />

      {isMobile ? (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Search your knowledge graph"
          data-dock-blocked="true"
          initial={reduced ? { opacity: 0 } : { y: "100%" }}
          animate={{ y: 0, opacity: 1 }}
          transition={reduced ? { duration: 0.12 } : SPRING_SHEET}
          drag={reduced ? false : "y"}
          dragConstraints={{ top: 0 }}
          dragElastic={{ top: 0.08, bottom: 0.55 }}
          onDragEnd={handleDragEnd}
          style={{ bottom: "var(--kb, 0px)" }}
          className="cx-sheet cx-sheet--search"
        >
          <div className="cx-grabber-wrap" aria-hidden="true">
            <span className="cx-grabber" />
          </div>

          <div className="cx-search-mhead">
            <button
              type="button"
              onClick={onClose}
              className="cx-search-back"
              aria-label="Close search"
            >
              <Icon name="back" size={18} />
            </button>
            <input
              ref={inputRef}
              value={query}
              onChange={(event) => onQueryChange(event.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Search memories, documents…"
              aria-label="Search memories"
              enterKeyHint="search"
              className="cx-search-input"
            />
            {term && (
              <button
                type="button"
                onClick={() => {
                  onQueryChange("");
                  inputRef.current?.focus();
                }}
                className="cx-search-mclear"
                aria-label="Clear search"
              >
                <Icon name="close" size={15} />
              </button>
            )}
          </div>

          <div ref={bodyRef} className="cx-search-body">
            {listContent}
          </div>
        </motion.div>
      ) : (
        <div className="cx-search-layer">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Search your knowledge graph"
            className="cx-search"
          >
            <div className="cx-search-bar">
              <span className="cx-search-icon">
                <Icon name="search" size={18} />
              </span>
              <input
                ref={inputRef}
                value={query}
                onChange={(event) => onQueryChange(event.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Search memories, documents, concepts…"
                aria-label="Search memories"
                enterKeyHint="search"
                className="cx-search-input"
              />
              {term ? (
                <button
                  type="button"
                  onClick={() => {
                    onQueryChange("");
                    inputRef.current?.focus();
                  }}
                  className="cx-search-clear"
                  aria-label="Clear search"
                >
                  <Icon name="close" size={14} />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onClose}
                  className="cx-search-esc"
                  aria-label="Close search"
                >
                  esc
                </button>
              )}
            </div>

            <div ref={bodyRef} className="cx-search-body">
              {listContent}
            </div>

            <div className="cx-search-foot">
              <span>
                <kbd>↑↓</kbd>
                navigate
              </span>
              <span>
                <kbd>↵</kbd>
                select
              </span>
              <span>
                <kbd>esc</kbd>
                close
              </span>
            </div>
          </div>
        </div>
      )}
    </>,
    document.body
  );
}
