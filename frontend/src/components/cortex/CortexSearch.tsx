import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { KeyboardEvent as ReactKeyboardEvent } from "react";
import { motion, useReducedMotion, type PanInfo } from "framer-motion";
import { Icon } from "../shared/Icon";
import { CONCEPT_TYPES } from "../../constants";
import { matchesQuery } from "../../utils/search";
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

  // Zero entrance delay on open for keyboard-driven command search (emil-design-eng)
  if (!open) return null;

  let cursor = -1;

  const listContent = (
    <>
      {searching && (
        <div className="flex items-center gap-2 px-3 py-2 font-mono text-[12px]  tracking-[0.01em] text-mineral">
          <span className="h-1.5 w-1.5 rounded-full bg-mineral" />
          Scanning memory field…
        </div>
      )}

      {!term && !searching && (
        <p className="px-3 py-2 text-[12.5px] text-stone">
          Jump into a document, or type to search every memory.
        </p>
      )}

      {documentMatches.length > 0 && (
        <div className="mt-1">
          <p className="px-3 py-1.5 font-mono text-[12px] font-medium  tracking-[0.01em] text-faint">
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
                className={cn(
                  "flex min-h-[44px] w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors duration-100",
                  isSelected
                    ? "border-ember/30 bg-ember-faint"
                    : "border-transparent hover:bg-soot"
                )}
                onMouseEnter={() => setActive(idx)}
                onClick={() => onSelectDocument(doc.documentId)}
              >
                <span className="grid h-8 w-8 flex-none place-items-center rounded-lg border border-ember/25 bg-ember-faint text-ember">
                  <Icon name="archive" size={15} />
                </span>
                <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium text-bone">
                  {doc.filename}
                </span>
                <span className="font-mono text-[12px]  tracking-[0.01em] text-faint tabular-nums">
                  {doc.conceptCount ?? 0} mem
                </span>
              </button>
            );
          })}
        </div>
      )}

      {term && memoryMatches.length > 0 && (
        <div className="mt-2">
          <p className="px-3 py-1.5 font-mono text-[12px] font-medium  tracking-[0.01em] text-faint tabular-nums">
            Memories · {memories.length}
          </p>
          {memoryMatches.map((memory) => {
            cursor += 1;
            const idx = cursor;
            const isSelected = active === idx;
            const color =
              CONCEPT_TYPES[memory.conceptType]?.color ?? "#7A8699";
            return (
              <button
                key={memory.bucketId}
                type="button"
                data-idx={idx}
                className={cn(
                  "flex min-h-[44px] w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors duration-100",
                  isSelected
                    ? "border-ember/30 bg-ember-faint"
                    : "border-transparent hover:bg-soot"
                )}
                onMouseEnter={() => setActive(idx)}
                onClick={() => onSelectMemory(memory.bucketId)}
              >
                <span
                  className="h-2.5 w-2.5 flex-none rounded-full"
                  style={{ background: color }}
                />
                <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium text-bone">
                  {memory.canonical}
                </span>
                <span className="hidden rounded-full border border-line bg-soot px-2 py-0.5 font-mono text-[12px]  tracking-[0.01em] text-stone sm:inline-block">
                  {CONCEPT_TYPES[memory.conceptType]?.label ??
                    memory.conceptType}
                </span>
                <span className="font-mono text-[12px] font-medium text-ember tabular-nums">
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
          <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
            <span className="grid h-10 w-10 place-items-center rounded-xl border border-line bg-soot text-stone">
              <Icon name="search" size={18} />
            </span>
            <p className="text-[13.5px] text-stone">
              No memories match &ldquo;{term}&rdquo; yet
            </p>
          </div>
        )}
    </>
  );

  return createPortal(
    <>
      <div
        className="fixed inset-0 z-[67] backdrop-blur-[3px]"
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
          transition={SPRING_SHEET}
          drag={reduced ? false : "y"}
          dragConstraints={{ top: 0 }}
          dragElastic={{ top: 0.08, bottom: 0.55 }}
          onDragEnd={handleDragEnd}
          style={{ bottom: "var(--kb, 0px)" }}
          className="fixed inset-x-0 bottom-0 z-[68] flex max-h-[84vh] flex-col rounded-t-[24px] border-t border-line-strong bg-coal pb-[calc(16px+env(safe-area-inset-bottom))] pt-2 shadow-lift"
        >
          <div className="flex flex-none cursor-grab justify-center py-1.5 active:cursor-grabbing">
            <span className="h-1 w-10 rounded-full bg-line-strong" />
          </div>

          <div className="flex flex-none items-center gap-2 border-b border-line px-3 pb-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="grid h-11 w-11 flex-none place-items-center rounded-xl text-stone active:scale-[0.96]"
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
              className="min-w-0 flex-1 border-none bg-transparent text-[16px] text-bone outline-none placeholder:text-faint"
            />
            {term && (
              <button
                type="button"
                onClick={() => {
                  onQueryChange("");
                  inputRef.current?.focus();
                }}
                className="grid h-10 w-10 flex-none place-items-center rounded-xl text-stone active:scale-[0.95]"
                aria-label="Clear search"
              >
                <Icon name="close" size={15} />
              </button>
            )}
          </div>

          <div
            ref={bodyRef}
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2"
          >
            {listContent}
          </div>
        </motion.div>
      ) : (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Search your knowledge graph"
          className="fixed left-1/2 top-[13vh] z-[68] flex max-h-[68vh] w-[min(620px,calc(100vw-48px))] -translate-x-1/2 flex-col overflow-hidden rounded-2xl border border-line-strong bg-coal/98 shadow-lift backdrop-blur-2xl"
        >
          <div className="flex flex-none items-center gap-3 border-b border-line px-4 py-3.5">
            <span className="text-ember">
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
              className="min-w-0 flex-1 border-none bg-transparent text-[15.5px] text-bone outline-none placeholder:text-faint"
            />
            {term ? (
              <button
                type="button"
                onClick={() => {
                  onQueryChange("");
                  inputRef.current?.focus();
                }}
                className="grid h-8 w-8 flex-none place-items-center rounded-lg text-stone hover:bg-soot hover:text-bone"
                aria-label="Clear search"
              >
                <Icon name="close" size={14} />
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="rounded-md border border-line bg-soot px-2 py-0.5 font-mono text-[12px]  tracking-[0.08em] text-faint hover:text-bone"
              >
                esc
              </button>
            )}
          </div>

          <div
            ref={bodyRef}
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2"
          >
            {listContent}
          </div>

          <div className="flex flex-none items-center gap-5 border-t border-line bg-soot/60 px-4 py-2.5 font-mono text-[12px]  tracking-[0.01em] text-faint">
            <span>
              <kbd className="mr-1 rounded border border-line bg-coal px-1.5 py-0.5 text-stone">
                ↑↓
              </kbd>
              navigate
            </span>
            <span>
              <kbd className="mr-1 rounded border border-line bg-coal px-1.5 py-0.5 text-stone">
                ↵
              </kbd>
              select
            </span>
            <span className="ml-auto">
              <kbd className="mr-1 rounded border border-line bg-coal px-1.5 py-0.5 text-stone">
                esc
              </kbd>
              close
            </span>
          </div>
        </div>
      )}
    </>,
    document.body
  );
}
