import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type RefObject,
} from "react";
import { useLocation } from "react-router-dom";
import { Icon } from "../shared/Icon";
import { api } from "../../api";
import { useCortexBridge } from "../../hooks/useCortexBridge";
import { useDebounce } from "../../hooks/useDebounce";
import { useIsMobile } from "../../hooks/useMediaQuery";
import { CONCEPT_TYPES, ROUTES } from "../../constants";
import { typeColor } from "../../utils/color";
import { cn } from "../../lib/utils";
import type { DocumentSummary, MemorySummary } from "../../types";

interface CommandBarProps {
  onJumpToMemory: (bucketId: string) => void;
  onJumpToDocument?: (documentId: string) => void;
  open?: boolean;
  onOpen?: () => void;
  onClose?: () => void;
}

type SearchResult =
  | {
      kind: "document";
      id: string;
      title: string;
      subtitle: string;
    }
  | {
      kind: "memory";
      id: string;
      title: string;
      subtitle: string;
      conceptType: MemorySummary["conceptType"];
      strength: number;
    };

export function CommandBar({
  onJumpToMemory,
  onJumpToDocument,
  open,
  onOpen,
  onClose,
}: CommandBarProps) {
  const location = useLocation();
  const suppressedOnCortex = location.pathname.startsWith(ROUTES.cortex);
  const controlled = typeof open === "boolean";
  const isMobile = useIsMobile();

  const { highlight, clearHighlight, setRetrieving } = useCortexBridge();

  const [selfOpen, setSelfOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [memoryResults, setMemoryResults] = useState<MemorySummary[]>([]);
  const [documents, setDocuments] = useState<DocumentSummary[]>([]);
  const [searching, setSearching] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  const desktopInputRef = useRef<HTMLInputElement>(null);
  const mobileInputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const debounced = useDebounce(query, 220);
  const visible = !suppressedOnCortex && (controlled ? Boolean(open) : selfOpen);

  const requestOpen = useCallback(() => {
    if (suppressedOnCortex) return;
    if (controlled) onOpen?.();
    else setSelfOpen(true);
  }, [suppressedOnCortex, controlled, onOpen]);

  const requestClose = useCallback(() => {
    if (controlled) onClose?.();
    else setSelfOpen(false);

    setQuery("");
    setMemoryResults([]);
    clearHighlight();
    desktopInputRef.current?.blur();
    mobileInputRef.current?.blur();
  }, [controlled, onClose, clearHighlight]);

  // Close automatically if navigated onto /cortex
  useEffect(() => {
    if (suppressedOnCortex && (controlled ? open : selfOpen)) {
      requestClose();
    }
  }, [suppressedOnCortex, controlled, open, selfOpen, requestClose]);

  // Refresh documents whenever CommandBar opens (never eagerly on mount while closed)
  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    api.documents
      .list()
      .then((response) => {
        if (!cancelled) {
          setDocuments(response.documents);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [visible]);

  // Global keyboard shortcut: yield Cmd/Ctrl+K and / when on /cortex (owned by CortexSearch)
  useEffect(() => {
    if (suppressedOnCortex) return;

    const onKey = (event: globalThis.KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.isContentEditable;

      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (visible) requestClose();
        else requestOpen();
      } else if (event.key === "/" && !typing && !visible) {
        event.preventDefault();
        requestOpen();
      } else if (event.key === "Escape" && visible) {
        event.preventDefault();
        requestClose();
      }
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [suppressedOnCortex, visible, requestOpen, requestClose]);

  useEffect(() => {
    if (!visible) return;
    const term = debounced.trim();
    if (!term) {
      setMemoryResults([]);
      setSearching(false);
      setRetrieving(false);
      clearHighlight();
      return;
    }

    let cancelled = false;
    setSearching(true);
    setRetrieving(true);

    api.memories
      .list({ search: term, limit: 6 })
      .then((response) => {
        if (cancelled) return;
        setMemoryResults(response.memories);
        highlight(response.memories.map((memory) => memory.bucketId));
      })
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) {
          setSearching(false);
          setRetrieving(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [visible, debounced, highlight, clearHighlight, setRetrieving]);

  // Instant focus on open (zero entrance animation delay for keyboard action)
  useEffect(() => {
    if (!visible) return;
    const raf = window.requestAnimationFrame(() => {
      if (isMobile) mobileInputRef.current?.focus();
      else desktopInputRef.current?.focus();
    });
    return () => window.cancelAnimationFrame(raf);
  }, [visible, isMobile]);

  const documentResults = useMemo<SearchResult[]>(() => {
    const term = debounced.trim().toLowerCase();
    if (!onJumpToDocument) return [];
    const list = term
      ? documents.filter((doc) => doc.filename.toLowerCase().includes(term))
      : documents;
    return list.slice(0, 4).map((document) => ({
      kind: "document",
      id: document.documentId,
      title: document.filename,
      subtitle: `${document.fileType.toUpperCase()} document`,
    }));
  }, [documents, debounced, onJumpToDocument]);

  const memorySearchResults = useMemo<SearchResult[]>(
    () =>
      memoryResults.map((memory) => ({
        kind: "memory",
        id: memory.bucketId,
        title: memory.canonical,
        subtitle: `${CONCEPT_TYPES[memory.conceptType]?.label ?? memory.conceptType} · ${Math.round(
          memory.strength * 100
        )}%`,
        conceptType: memory.conceptType,
        strength: memory.strength,
      })),
    [memoryResults]
  );

  const flatResults = useMemo(
    () => [...documentResults, ...memorySearchResults],
    [documentResults, memorySearchResults]
  );

  useEffect(() => {
    setActiveIndex(0);
  }, [flatResults.length]);

  useEffect(() => {
    if (!visible) return;
    const element = listRef.current?.children[activeIndex] as HTMLElement | undefined;
    element?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, visible, flatResults.length]);

  const commit = useCallback(
    (result: SearchResult) => {
      if (result.kind === "document") onJumpToDocument?.(result.id);
      else onJumpToMemory(result.id);
      requestClose();
    },
    [onJumpToDocument, onJumpToMemory, requestClose]
  );

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLInputElement>) => {
      if (event.key === "Enter") {
        event.preventDefault();
        const target = flatResults[activeIndex] ?? flatResults[0];
        if (target) commit(target);
        return;
      }
      if (event.key === "Escape") {
        requestClose();
        return;
      }
      if (event.key === "ArrowDown") {
        event.preventDefault();
        setActiveIndex((current) => Math.min(flatResults.length - 1, current + 1));
        return;
      }
      if (event.key === "ArrowUp") {
        event.preventDefault();
        setActiveIndex((current) => Math.max(0, current - 1));
      }
    },
    [flatResults, activeIndex, commit, requestClose]
  );

  const renderInput = (inputRef: RefObject<HTMLInputElement>) => (
    <div className="flex items-center gap-3 rounded-xl border border-line-strong bg-soot/80 px-3.5 py-2.5 focus-within:border-ember/55 focus-within:bg-coal focus-within:ring-4 focus-within:ring-ember/10">
      <span className="flex-none text-stone">
        <Icon name="search" size={17} />
      </span>

      <input
        ref={inputRef}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="Search documents and memories…"
        aria-label="Search documents and memories"
        enterKeyHint="search"
        autoCapitalize="none"
        autoCorrect="off"
        className="w-full min-w-0 flex-1 border-none bg-transparent text-[16px] sm:text-[15px] text-bone outline-none placeholder:text-faint"
      />

      {query.length > 0 && (
        <button
          type="button"
          onClick={() => setQuery("")}
          className="grid h-7 w-7 flex-none place-items-center rounded-lg text-stone hover:bg-bark hover:text-bone touch-manipulation"
          aria-label="Clear search"
        >
          <Icon name="close" size={13} />
        </button>
      )}

      {searching && (
        <span className="font-mono flex-none text-[12px] font-medium  tracking-[0.01em] text-mineral">
          scanning
        </span>
      )}

      <span className="hidden flex-none rounded-md border border-line bg-coal px-1.5 py-0.5 font-mono text-[12px] font-medium text-faint sm:inline-block">
        ⌘K
      </span>
    </div>
  );

  const resultsBody = (
    <>
      {flatResults.length > 0 ? (
        <div ref={listRef} className="max-h-[340px] overflow-y-auto overscroll-contain p-2">
          {flatResults.map((result, index) => {
            const active = index === activeIndex;

            return (
              <button
                type="button"
                key={`${result.kind}:${result.id}`}
                className={cn(
                  "group flex min-h-[48px] w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left touch-manipulation",
                  active
                    ? "border-ember/25 bg-ember-faint"
                    : "border-transparent hover:bg-soot"
                )}
                onMouseEnter={() => setActiveIndex(index)}
                onClick={() => commit(result)}
              >
                {result.kind === "document" ? (
                  <span className="grid h-9 w-9 flex-none place-items-center rounded-lg border border-line bg-soot text-ember">
                    <Icon name="archive" size={16} />
                  </span>
                ) : (
                  <span className="grid h-9 w-9 flex-none place-items-center rounded-lg border border-line bg-soot">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ background: typeColor(result.conceptType) }}
                    />
                  </span>
                )}

                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13.5px] font-medium text-bone">
                    {result.title}
                  </span>
                  <span className="mt-0.5 block font-mono text-[12px]  tracking-[0.01em] text-stone tabular-nums">
                    {result.subtitle}
                  </span>
                </span>

                <Icon
                  name="send"
                  size={14}
                  className={cn(
                    active ? "text-ember opacity-100" : "text-stone opacity-0"
                  )}
                />
              </button>
            );
          })}
        </div>
      ) : searching ? (
        <div className="flex items-center justify-center gap-3 px-5 py-8">
          <span className="h-2 w-2 rounded-full bg-mineral" />
          <span className="font-mono text-[12px]  tracking-[0.01em] text-mineral">
            scanning graph
          </span>
        </div>
      ) : (
        <div className="px-6 py-10 text-center">
          <p className="font-display text-base font-semibold text-bone">
            {query.trim() ? "No matches" : "Search your memory graph"}
          </p>
          <p className="mt-1.5 text-[13px] leading-relaxed text-stone">
            {query.trim()
              ? "No document or memory matches this query yet."
              : "Find documents and concepts, then jump straight to them in Cortex."}
          </p>
        </div>
      )}
    </>
  );

  if (!visible) return null;

  if (isMobile) {
    return (
      <div data-dock-blocked="true" className="fixed inset-0 z-command md:hidden">
        <div
          className="absolute inset-0 backdrop-blur-[3px]"
          style={{ background: "var(--scrim-bg)" }}
          onClick={requestClose}
          aria-hidden="true"
        />

        <aside
          className="fixed inset-x-0 z-command flex max-h-[82dvh] flex-col gap-3 rounded-t-[24px] border-t border-line-strong bg-coal px-4 pb-[calc(16px+env(safe-area-inset-bottom))] pt-2.5 shadow-lift"
          style={{ bottom: "var(--kb, 0px)" }}
          role="dialog"
          aria-modal="true"
          aria-label="Search dialog"
        >
          <span className="mx-auto h-1 w-10 flex-none rounded-full bg-line-strong" />

          <div className="flex items-center justify-between gap-3">
            <span className="font-mono text-[12px] font-medium  tracking-[0.01em] text-stone">
              Memory search
            </span>

            <button
              type="button"
              className="grid h-11 w-11 place-items-center rounded-xl text-stone hover:bg-soot hover:text-bone touch-manipulation"
              onClick={requestClose}
              aria-label="Close search"
            >
              <Icon name="close" size={16} />
            </button>
          </div>

          {renderInput(mobileInputRef)}

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            {resultsBody}
          </div>
        </aside>
      </div>
    );
  }

  return (
    <div
      data-dock-blocked="true"
      className="fixed inset-0 z-command hidden items-start justify-center pt-[14vh] md:flex"
    >
      <div
        className="absolute inset-0 backdrop-blur-[2px]"
        style={{ background: "var(--scrim-bg)" }}
        onClick={requestClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Memory search"
        className="relative w-[min(620px,calc(100vw-48px))] overflow-hidden rounded-2xl border border-line-strong bg-coal/95 shadow-lift backdrop-blur-2xl"
      >
        <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-2.5">
          <span className="font-mono text-[12px] font-medium  tracking-[0.01em] text-stone">
            Memory search
          </span>

          {searching ? (
            <span className="flex items-center gap-2 font-mono text-[12px]  tracking-[0.01em] text-mineral">
              <span className="h-1.5 w-1.5 rounded-full bg-mineral" />
              scanning
            </span>
          ) : (
            <button
              type="button"
              className="rounded-md border border-line bg-soot px-2 py-0.5 font-mono text-[12px] font-medium  text-stone hover:text-bone"
              onClick={requestClose}
            >
              esc
            </button>
          )}
        </div>

        <div className="p-2.5">{renderInput(desktopInputRef)}</div>

        {resultsBody}
      </div>
    </div>
  );
}
