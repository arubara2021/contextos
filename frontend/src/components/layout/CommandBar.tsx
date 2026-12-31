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

  // Refresh documents whenever the palette opens (never eagerly while closed)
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

  // Global keyboard shortcuts; /cortex owns its own search.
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

  // Instant focus on open (zero entrance delay for keyboard action)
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
    <div className="cbar-input">
      <Icon name="search" size={17} />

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
      />

      {query.length > 0 && (
        <button
          type="button"
          onClick={() => setQuery("")}
          className="cbar-clear"
          aria-label="Clear search"
        >
          <Icon name="close" size={13} />
        </button>
      )}

      {searching && (
        <span className="cbar-scan-state">
          <span className="cbar-scan-dot" aria-hidden="true" />
          Searching
        </span>
      )}

      <kbd className="shell-kbd">⌘K</kbd>
    </div>
  );

  const resultsBody = (
    <>
      {flatResults.length > 0 ? (
        <div ref={listRef} className="cbar-list">
          {flatResults.map((result, index) => {
            const active = index === activeIndex;

            return (
              <button
                type="button"
                key={`${result.kind}:${result.id}`}
                className={cn("cbar-result", active && "is-active")}
                onMouseEnter={() => setActiveIndex(index)}
                onClick={() => commit(result)}
              >
                <span className="cbar-result-icon">
                  {result.kind === "document" ? (
                    <Icon name="archive" size={16} />
                  ) : (
                    <span
                      className="cbar-concept-dot"
                      style={{ background: typeColor(result.conceptType) }}
                    />
                  )}
                </span>

                <span className="cbar-result-copy">
                  <span className="cbar-result-title">{result.title}</span>
                  <span className="cbar-result-sub">{result.subtitle}</span>
                </span>

                <Icon
                  name="send"
                  size={14}
                  className="cbar-result-arrow"
                />
              </button>
            );
          })}
        </div>
      ) : searching ? (
        <div className="cbar-scanning">
          <span className="cbar-scan-dot" aria-hidden="true" />
          <span>Searching memories and documents…</span>
        </div>
      ) : (
        <div className="cbar-empty">
          <span className="cbar-empty-mark" aria-hidden="true">
            <Icon name={query.trim() ? "search" : "spark"} size={21} />
          </span>
          <p className="cbar-empty-title">
            {query.trim() ? "Nothing matches yet" : "Search the archive"}
          </p>
          <p className="cbar-empty-copy">
            {query.trim()
              ? "No document or memory matches this query. Try a broader phrase or a concept name."
              : "Find documents and concepts, then jump straight to them in Cortex."}
          </p>
        </div>
      )}
    </>
  );

  if (!visible) return null;

  if (isMobile) {
    return (
      <div data-dock-blocked="true" className="cbar cbar--mobile">
        <div
          className="cbar-scrim"
          onClick={requestClose}
          aria-hidden="true"
        />

        <aside
          className="cbar-sheet"
          style={{ bottom: "var(--kb, 0px)" }}
          role="dialog"
          aria-modal="true"
          aria-label="Search dialog"
        >
          <span className="cbar-handle" aria-hidden="true" />

          <div className="cbar-sheet-head">
            <span className="cbar-sheet-title">Search the archive</span>
            <button
              type="button"
              className="cbar-close"
              onClick={requestClose}
              aria-label="Close search"
            >
              <Icon name="close" size={18} />
            </button>
          </div>

          <div className="cbar-input-wrap">{renderInput(mobileInputRef)}</div>

          <div className="cbar-results">{resultsBody}</div>
        </aside>
      </div>
    );
  }

  return (
    <div data-dock-blocked="true" className="cbar cbar--desktop">
      <div className="cbar-scrim" onClick={requestClose} aria-hidden="true" />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Memory search"
        className="cbar-dialog"
      >
        <div className="cbar-head">
          <span className="cbar-kicker">Search the archive</span>

          {searching ? (
            <span className="cbar-scan-state">
              <span className="cbar-scan-dot" aria-hidden="true" />
              Searching
            </span>
          ) : (
            <button
              type="button"
              className="cbar-esc"
              onClick={requestClose}
              aria-label="Close search"
            >
              esc
            </button>
          )}
        </div>

        <div className="cbar-input-wrap">{renderInput(desktopInputRef)}</div>

        <div className="cbar-results">{resultsBody}</div>

        <footer className="cbar-foot">
          <span>
            <kbd>↑</kbd>
            <kbd>↓</kbd>
            to move
          </span>
          <span>
            <kbd>↵</kbd>
            to open
          </span>
          <span>
            <kbd>esc</kbd>
            to close
          </span>
        </footer>
      </div>
    </div>
  );
}
