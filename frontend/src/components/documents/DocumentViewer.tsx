import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "../shared/Icon";
import { Button } from "../shared/Button";
import { Modal } from "../shared/Modal";
import { api } from "../../api";
import { useIsDesktop } from "../../hooks/useMediaQuery";
import { getDocColor, getDocExt } from "./DocumentList";
import { relativeTime, formatFull } from "../../utils/date";
import { formatBytes } from "../../utils/format";
import { CONCEPT_TYPES } from "../../constants";
import { cn } from "../../lib/utils";
import type { DocumentMemoryRef, DocumentSummary } from "../../types";

interface Part {
  text: string;
  hit: boolean;
}

interface VBlock {
  kind: string;
  text?: string;
  id?: string;
  parts?: Part[];
}

interface DocumentViewerProps {
  documentId: string | null;
  summary?: DocumentSummary | null;
  onClose: () => void;
  memories?: DocumentMemoryRef[];
  onOpenInCortex?: (documentId: string) => void;
}

function parseBlocks(text: string): VBlock[] {
  const lines = text.split("\n");
  const out: VBlock[] = [];
  let sec = 0;

  for (const line of lines) {
    if (/^\[Page\s+\d+\]\s*$/.test(line)) {
      out.push({ kind: "page" });
      continue;
    }

    const head = line.match(/^##\s+(.+)$/);
    if (head) {
      out.push({ kind: "h2", text: head[1].trim(), id: `doc-sec-${sec++}` });
      continue;
    }

    if (line.trim() === "") {
      out.push({ kind: "blank" });
      continue;
    }

    out.push({ kind: "p", text: line });
  }

  return out;
}

function splitParts(text: string, query: string): Part[] {
  if (!query) return [{ text, hit: false }];

  const low = text.toLowerCase();
  const ql = query.toLowerCase();
  const parts: Part[] = [];

  let i = 0;
  let idx = low.indexOf(ql, 0);

  while (idx !== -1) {
    if (idx > i) parts.push({ text: text.slice(i, idx), hit: false });
    parts.push({ text: text.slice(idx, idx + ql.length), hit: true });
    i = idx + ql.length;
    idx = low.indexOf(ql, i);
  }

  if (i < text.length) parts.push({ text: text.slice(i), hit: false });
  if (parts.length === 0) parts.push({ text, hit: false });

  return parts;
}

export function DocumentViewer({
  documentId,
  summary,
  onClose,
  memories,
  onOpenInCortex,
}: DocumentViewerProps) {
  const [content, setContent] = useState<string | null>(null);
  const [fetchedMemories, setFetchedMemories] = useState<DocumentMemoryRef[]>([]);
  const [storedIn, setStoredIn] = useState<string | null>(null);
  const [contentLength, setContentLength] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [activeMatch, setActiveMatch] = useState(0);
  const [tocOpen, setTocOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const isDesktop = useIsDesktop();

  const activeMarkRef = useRef<HTMLElement | null>(null);

  const setActiveMarkElement = useCallback((el: HTMLElement | null) => {
    activeMarkRef.current = el;
  }, []);

  const load = useCallback(
    async (id: string) => {
      setLoading(true);
      setError(null);
      setContent(null);
      setFetchedMemories([]);

      try {
        const [contentRes, memRes] = await Promise.allSettled([
          api.documents.content(id),
          memories ? Promise.resolve(null) : api.documents.memories(id),
        ]);

        if (contentRes.status === "rejected") {
          throw contentRes.reason;
        }

        const body = contentRes.value.content || "";
        setContent(body);
        setStoredIn(contentRes.value.storedIn || null);
        setContentLength(
          typeof contentRes.value.contentLength === "number"
            ? contentRes.value.contentLength
            : body.length
        );

        if (memRes.status === "fulfilled" && memRes.value) {
          setFetchedMemories(memRes.value.memories ?? []);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load document");
      } finally {
        setLoading(false);
      }
    },
    [memories]
  );

  useEffect(() => {
    if (!documentId) {
      setContent(null);
      setFetchedMemories([]);
      setStoredIn(null);
      setContentLength(null);
      setError(null);
      setQuery("");
      return;
    }

    setQuery("");
    setTocOpen(false);
    setActiveMatch(0);
    setCopied(false);

    void load(documentId);
  }, [documentId, load]);

  useEffect(() => {
    setActiveMatch(0);
  }, [query]);

  const shownMemories = memories ?? fetchedMemories;
  const filename = summary?.filename ?? "(document)";
  const fileType = summary?.fileType ?? "";
  const uploadedAt = summary?.uploadedAt ?? null;
  const ext = getDocExt(fileType);
  const color = getDocColor(fileType);

  const blocks = useMemo<VBlock[]>(
    () => (content ? parseBlocks(content) : []),
    [content]
  );

  const toc = useMemo(() => blocks.filter((b) => b.kind === "h2"), [blocks]);

  const decorated = useMemo<VBlock[]>(
    () =>
      blocks.map((b) =>
        b.kind === "h2" || b.kind === "p"
          ? { ...b, parts: splitParts(b.text || "", query) }
          : b
      ),
    [blocks, query]
  );

  const matchCount = useMemo(
    () =>
      decorated.reduce(
        (n, b) => n + (b.parts ? b.parts.filter((p) => p.hit).length : 0),
        0
      ),
    [decorated]
  );

  const safeActive = matchCount > 0 ? Math.min(activeMatch, matchCount - 1) : -1;

  useEffect(() => {
    if (safeActive >= 0 && activeMarkRef.current) {
      activeMarkRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [safeActive, matchCount]);

  const words = useMemo(
    () =>
      content
        ? content
            .trim()
            .split(/\s+/)
            .filter((w) => w.length > 0).length
        : 0,
    [content]
  );

  const readMin = Math.max(1, Math.round(words / 200));

  const goSection = (id?: string) => {
    if (!id) return;
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    if (!isDesktop) setTocOpen(false);
  };

  const copyText = async () => {
    if (!content) return;
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      /* clipboard permission denied */
    }
  };

  let markCursor = 0;

  const renderParts = (parts: Part[]) =>
    parts.map((p, i) =>
      p.hit ? (
        <mark
          key={`m-${i}`}
          ref={markCursor === safeActive ? setActiveMarkElement : undefined}
          className={cn(
            "rounded px-0.5",
            markCursor++ === safeActive
              ? "bg-ember text-on-accent"
              : "bg-ember/20 text-ember"
          )}
        >
          {p.text}
        </mark>
      ) : (
        <span key={`t-${i}`}>{p.text}</span>
      )
    );

  const renderBlock = (b: VBlock, i: number) => {
    if (b.kind === "blank") return <div key={i} className="h-3" />;
    if (b.kind === "page") {
      return (
        <div
          key={i}
          className="my-5 h-px bg-gradient-to-r from-transparent via-line-strong to-transparent"
          aria-hidden="true"
        />
      );
    }
    if (b.kind === "h2") {
      return (
        <h3
          key={i}
          id={b.id}
          className="mt-6 mb-2 flex scroll-mt-4 items-center gap-2.5 font-display text-[17px] font-semibold tracking-[-0.015em] text-bone"
        >
          <span className="h-px w-3.5 flex-none bg-ember" aria-hidden="true" />
          <span>{renderParts(b.parts || [{ text: b.text || "", hit: false }])}</span>
        </h3>
      );
    }
    return (
      <p key={i} className="text-[14.5px] leading-[1.7] text-bone/85">
        {renderParts(b.parts || [{ text: b.text || "", hit: false }])}
      </p>
    );
  };

  const stats = [
    {
      label: "Stored in",
      value:
        storedIn === "s3"
          ? "S3"
          : storedIn === "database"
            ? "CockroachDB"
            : storedIn || "—",
      tone: "text-bone",
    },
    {
      label: "Ingested text",
      value: contentLength != null ? formatBytes(contentLength) : "—",
      tone: "text-mineral",
    },
    {
      label: "Words",
      value: words ? words.toLocaleString("en-US") : "—",
      tone: "text-bone",
    },
    {
      label: "Read time",
      value: words ? `${readMin} min` : "—",
      tone: "text-ember",
    },
  ];

  const hasAside = toc.length > 0;

  return (
    <Modal open={!!documentId} onClose={onClose} width="xl" scroll={false} bodyClassName="p-0">
      <div className="flex min-h-0 flex-1 flex-col">
        {/* Header */}
        <div className="shrink-0 border-b border-line px-4 pb-4 pt-[max(1rem,env(safe-area-inset-top))] sm:px-6 sm:py-5">
          <div className="flex items-start gap-3">
            <span
              className="mt-0.5 flex h-10 w-10 flex-none items-center justify-center rounded-xl border border-line-strong bg-soot font-mono text-[12px] font-medium "
              style={{ color }}
            >
              {ext.replace(".", "")}
            </span>

            <div className="min-w-0 flex-1">
              <h2 className="truncate font-display text-lg font-semibold tracking-[-0.015em] text-bone sm:text-xl">
                {filename}
              </h2>
              <p className="mt-1 font-mono text-[12px]  tracking-[0.01em] text-faint">
                {uploadedAt
                  ? `ingested ${relativeTime(uploadedAt)} · ${formatFull(new Date(uploadedAt))}`
                  : "ingested document"}
                {toc.length > 0 ? ` · ${toc.length} sections` : ""}
              </p>
            </div>

            <button
              type="button"
              className="grid h-10 w-10 flex-none place-items-center rounded-xl text-stone transition-colors hover:bg-soot hover:text-bone"
              onClick={onClose}
              aria-label="Close document"
            >
              <Icon name="close" size={16} />
            </button>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {stats.map((s) => (
              <div
                key={s.label}
                className="rounded-xl border border-line bg-soot/60 px-3.5 py-2.5"
              >
                <p className="font-mono text-[12px]  tracking-[0.01em] text-faint">
                  {s.label}
                </p>
                <p
                  className={cn(
                    "mt-1 font-display text-[17px] font-semibold leading-none tabular-nums",
                    s.tone
                  )}
                >
                  {s.value}
                </p>
              </div>
            ))}
          </div>

          {shownMemories.length > 0 && (
            <div className="mt-4">
              <p className="mb-2 font-mono text-[12px]  tracking-[0.01em] text-faint">
                Memories extracted · {shownMemories.length}
              </p>
              <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
                {shownMemories.map((m) => (
                  <span
                    key={m.bucketId}
                    className="inline-flex flex-none items-center gap-2 rounded-full border border-line-strong bg-soot px-3 py-1 font-mono text-[12px]  tracking-[0.01em] text-bone/85"
                  >
                    <span
                      className="h-1.5 w-1.5 flex-none rounded-full"
                      style={{
                        background: CONCEPT_TYPES[m.conceptType]?.color ?? "var(--stone)",
                      }}
                    />
                    <span>{m.canonical}</span>
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* In-document find bar */}
        <div className="flex shrink-0 items-center gap-2 border-b border-line bg-soot/35 px-4 py-2.5 sm:px-6">
          <div className="relative flex-1">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint">
              <Icon name="search" size={14} />
            </span>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Find in document…"
              enterKeyHint="search"
              className="min-h-[40px] w-full rounded-xl border border-line-strong bg-coal py-1.5 pl-9 pr-3 text-[16px] sm:text-[13.5px] text-bone outline-none transition-colors placeholder:text-faint focus:border-ember"
            />
          </div>

          <span className="hidden flex-none font-mono text-[12px] tabular-nums tracking-[0.01em] text-stone sm:inline">
            {query ? `${matchCount > 0 ? safeActive + 1 : 0} / ${matchCount}` : ""}
          </span>

          <button
            type="button"
            className="grid h-10 w-10 flex-none place-items-center rounded-xl border border-line-strong bg-coal text-stone transition-colors hover:text-bone disabled:opacity-35"
            disabled={matchCount === 0}
            onClick={() => setActiveMatch((m) => (m - 1 + matchCount) % matchCount)}
            aria-label="Previous match"
          >
            <Icon name="chevron" size={14} className="rotate-180" />
          </button>

          <button
            type="button"
            className="grid h-10 w-10 flex-none place-items-center rounded-xl border border-line-strong bg-coal text-stone transition-colors hover:text-bone disabled:opacity-35"
            disabled={matchCount === 0}
            onClick={() => setActiveMatch((m) => (m + 1) % matchCount)}
            aria-label="Next match"
          >
            <Icon name="chevron" size={14} />
          </button>

          {query && (
            <button
              type="button"
              className="grid h-10 w-10 flex-none place-items-center rounded-xl text-stone transition-colors hover:bg-soot hover:text-bone"
              onClick={() => setQuery("")}
              aria-label="Clear search"
            >
              <Icon name="close" size={13} />
            </button>
          )}
        </div>

        {/* Reader + Collapsible TOC */}
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain lg:flex-row lg:overflow-hidden">
          {hasAside && (
            <aside className="shrink-0 border-b border-line bg-soot/25 px-4 py-3 lg:w-56 lg:overflow-y-auto lg:border-b-0 lg:border-r lg:py-5">
              <button
                type="button"
                className="flex min-h-[40px] w-full items-center justify-between rounded-xl px-2 py-1.5 font-mono text-[12px]  tracking-[0.01em] text-stone transition-colors hover:text-bone lg:hidden"
                onClick={() => setTocOpen((v) => !v)}
              >
                <span>Structure · {toc.length}</span>
                <Icon
                  name="chevron"
                  size={13}
                  className={cn("transition-transform", tocOpen && "rotate-180")}
                />
              </button>

              <p className="mb-3 hidden px-2 font-mono text-[12px]  tracking-[0.01em] text-faint lg:block">
                Structure
              </p>

              <nav className={cn("flex flex-col gap-1", tocOpen ? "mt-1 flex" : "hidden lg:flex")}>
                {toc.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => goSection(t.id)}
                    className="rounded-lg px-2.5 py-2 text-left font-mono text-[12px] leading-snug text-stone transition-colors hover:bg-soot hover:text-bone"
                  >
                    {t.text}
                  </button>
                ))}
              </nav>
            </aside>
          )}

          <div className="min-h-0 flex-1 px-4 py-5 lg:overflow-y-auto lg:px-8 lg:py-6">
            {loading && (
              <div className="space-y-3">
                {[0, 1, 2, 3, 4].map((i) => (
                  <div key={i} className="space-y-2">
                    <div className="h-3.5 w-2/3 rounded bg-soot/80" />
                    <div className="h-3 w-full rounded bg-soot/60" />
                    <div className="h-3 w-5/6 rounded bg-soot/60" />
                  </div>
                ))}
              </div>
            )}

            {!loading && error && (
              <div className="flex flex-col items-center gap-3 py-14 text-center">
                <span className="grid h-12 w-12 place-items-center rounded-2xl border border-line-strong bg-soot text-faint">
                  <Icon name="archive" size={22} />
                </span>
                <p className="font-display text-lg font-semibold text-bone">
                  Couldn’t open the document
                </p>
                <p className="max-w-xs text-[13px] text-stone">{error}</p>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => documentId && void load(documentId)}
                  icon={<Icon name="refresh" size={13} />}
                >
                  Retry
                </Button>
              </div>
            )}

            {!loading && !error && content !== null && (
              <div className="mx-auto max-w-[68ch] space-y-1 break-words">
                {decorated.length === 0 ? (
                  <p className="text-[14px] text-stone">
                    This document has no extractable text.
                  </p>
                ) : (
                  decorated.map(renderBlock)
                )}
              </div>
            )}
          </div>
        </div>

        {/* Sticky Safe-Area Footer */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-line bg-soot/45 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6">
          <p className="font-mono text-[12px]  tracking-[0.01em] text-faint tabular-nums">
            {content !== null ? `${words.toLocaleString("en-US")} words` : "—"}
          </p>

          <div className="flex items-center gap-2">
            {onOpenInCortex && documentId && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  onOpenInCortex(documentId);
                  onClose();
                }}
                icon={<Icon name="cortex" size={13} />}
              >
                Cortex
              </Button>
            )}
            <Button
              variant="ghost"
              size="sm"
              onClick={copyText}
              disabled={!content}
              icon={<Icon name={copied ? "check" : "copy"} size={13} />}
            >
              {copied ? "Copied" : "Copy text"}
            </Button>
            <Button variant="primary" size="sm" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
