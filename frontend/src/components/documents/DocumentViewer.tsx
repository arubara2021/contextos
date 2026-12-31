import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { Icon } from "../shared/Icon";
import { Button } from "../shared/Button";
import { Modal } from "../shared/Modal";
import { api } from "../../api";
import { useIsDesktop } from "../../hooks/useMediaQuery";
import { getDocColor, getDocExt } from "./DocumentList";
import { relativeTime, formatFull } from "../../utils/date";
import { formatBytes } from "../../utils/format";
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

    const head = line.match(/^#{1,2}\s+(.+)$/);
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
          className={cn("arc-hit", markCursor++ === safeActive && "is-active")}
        >
          {p.text}
        </mark>
      ) : (
        <span key={`t-${i}`}>{p.text}</span>
      )
    );

  const renderBlock = (b: VBlock, i: number) => {
    if (b.kind === "blank") return <div key={i} className="arc-dv-blank" />;
    if (b.kind === "page") {
      return <div key={i} className="arc-dv-pagebreak" aria-hidden="true" />;
    }
    if (b.kind === "h2") {
      return (
        <h3 key={i} id={b.id} className="arc-dv-h2">
          <span className="arc-dv-h2-rule" aria-hidden="true" />
          <span>{renderParts(b.parts || [{ text: b.text || "", hit: false }])}</span>
        </h3>
      );
    }
    return (
      <p key={i} className="arc-dv-p">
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
      accent: false,
    },
    {
      label: "Ingested text",
      value: contentLength != null ? formatBytes(contentLength) : "—",
      accent: false,
    },
    {
      label: "Words",
      value: words ? words.toLocaleString("en-US") : "—",
      accent: false,
    },
    {
      label: "Read time",
      value: words ? `${readMin} min` : "—",
      accent: true,
    },
  ];

  const hasAside = toc.length > 0;

  return (
    <Modal
      open={!!documentId}
      onClose={onClose}
      width="xl"
      scroll={false}
      bodyClassName="p-0"
    >
      <div className="arc-dv">
        {/* Folio header */}
        <div className="arc-dv-head">
          <div className="arc-dv-top">
            <span
              className="arc-dv-stamp"
              aria-hidden="true"
              style={{ "--doc-color": color } as CSSProperties}
            >
              {ext.replace(".", "")}
            </span>

            <div className="arc-dv-titles">
              <h2 className="arc-dv-name">{filename}</h2>
              <p className="arc-dv-meta">
                {uploadedAt
                  ? `ingested ${relativeTime(uploadedAt)} · ${formatFull(new Date(uploadedAt))}`
                  : "ingested document"}
                {toc.length > 0 ? ` · ${toc.length} sections` : ""}
              </p>
            </div>

            <button
              type="button"
              className="arc-icon-btn"
              onClick={onClose}
              aria-label="Close document"
            >
              <Icon name="close" size={16} />
            </button>
          </div>

          <div className="arc-dv-stats">
            {stats.map((s) => (
              <div key={s.label} className="arc-dv-stat">
                <p className="arc-dv-stat-label">{s.label}</p>
                <p
                  className={cn(
                    "arc-dv-stat-value",
                    s.accent && "is-accent"
                  )}
                >
                  {s.value}
                </p>
              </div>
            ))}
          </div>

          {shownMemories.length > 0 && (
            <div className="arc-dv-mems">
              <p className="arc-sec-label">
                <span>Memories extracted</span>
                <span>{shownMemories.length}</span>
              </p>
              <div className="arc-dv-chips">
                {shownMemories.map((m) => (
                  <span
                    key={m.bucketId}
                    className="arc-dv-chip"
                    style={
                      {
                        "--chip-color": `var(--concept-${m.conceptType})`,
                      } as CSSProperties
                    }
                  >
                    <span className="arc-dv-chip-dot" aria-hidden="true" />
                    <span>{m.canonical}</span>
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* In-document find bar */}
        <div className="arc-dv-find">
          <div className="arc-find-wrap">
            <span className="arc-find-icon" aria-hidden="true">
              <Icon name="search" size={14} />
            </span>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Find in document…"
              aria-label="Find in document"
              enterKeyHint="search"
              className="arc-input"
            />
          </div>

          <span className="arc-dv-count" aria-live="polite">
            {query ? `${matchCount > 0 ? safeActive + 1 : 0} / ${matchCount}` : ""}
          </span>

          <button
            type="button"
            className="arc-find-btn arc-find-prev"
            disabled={matchCount === 0}
            onClick={() => setActiveMatch((m) => (m - 1 + matchCount) % matchCount)}
            aria-label="Previous match"
          >
            <Icon name="chevron" size={14} />
          </button>

          <button
            type="button"
            className="arc-find-btn"
            disabled={matchCount === 0}
            onClick={() => setActiveMatch((m) => (m + 1) % matchCount)}
            aria-label="Next match"
          >
            <Icon name="chevron" size={14} />
          </button>

          {query && (
            <button
              type="button"
              className="arc-find-btn arc-find-clear"
              onClick={() => setQuery("")}
              aria-label="Clear search"
            >
              <Icon name="close" size={13} />
            </button>
          )}
        </div>

        {/* Reader + collapsible structure */}
        <div className="arc-dv-main">
          {hasAside && (
            <aside className="arc-dv-toc" aria-label="Document structure">
              <button
                type="button"
                className={cn("arc-dv-toc-toggle", tocOpen && "is-open")}
                onClick={() => setTocOpen((v) => !v)}
                aria-expanded={tocOpen}
              >
                <span>Structure · {toc.length}</span>
                <Icon name="chevron" size={13} />
              </button>

              <p className="arc-dv-toc-label">Structure</p>

              <nav
                className={cn(
                  "arc-dv-toc-nav",
                  !tocOpen && "is-collapsed"
                )}
              >
                {toc.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => goSection(t.id)}
                    className="arc-dv-toc-link"
                  >
                    {t.text}
                  </button>
                ))}
              </nav>
            </aside>
          )}

          <div className="arc-dv-reader">
            {loading && (
              <div className="arc-dv-sk" aria-hidden="true">
                {[0, 1, 2, 3, 4].map((i) => (
                  <div key={i} className="space-y-2.5">
                    {i === 0 && (
                      <div className="arc-skeleton arc-dv-sk-line is-head" />
                    )}
                    <div className="arc-skeleton arc-dv-sk-line w-full" />
                    <div className="arc-skeleton arc-dv-sk-line w-11/12" />
                    <div className="arc-skeleton arc-dv-sk-line w-4/5" />
                  </div>
                ))}
              </div>
            )}

            {!loading && error && (
              <div className="arc-dv-error" role="alert">
                <span className="arc-dv-error-mark" aria-hidden="true">
                  <Icon name="archive" size={22} />
                </span>
                <p className="arc-dv-error-title">Couldn’t open the document</p>
                <p className="arc-dv-error-copy">{error}</p>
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
              <div className="arc-dv-prose">
                {decorated.length === 0 ? (
                  <p className="arc-dv-empty">
                    This document has no extractable text.
                  </p>
                ) : (
                  decorated.map(renderBlock)
                )}
              </div>
            )}
          </div>
        </div>

        {/* Sticky safe-area footer */}
        <div className="arc-dv-foot">
          <p className="arc-dv-words">
            {content !== null ? `${words.toLocaleString("en-US")} words` : "—"}
          </p>

          <div className="arc-dv-actions">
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
