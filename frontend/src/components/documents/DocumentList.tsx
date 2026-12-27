import { useState } from "react";
import { Icon } from "../shared/Icon";
import { EmptyState } from "../shared/EmptyState";
import { cn } from "../../lib/utils";
import { formatBytes } from "../../utils/format";
import { relativeTime } from "../../utils/date";
import type { DocumentSummary } from "../../types";

interface DocumentListProps {
  documents: DocumentSummary[];
  storage: { totalSizeBytes: number; totalSizeMB: number; objectCount: number } | null;
  loading: boolean;
  onDelete: (documentId: string) => void;
  onOpen: (documentId: string) => void;
  onOpenInCortex?: (documentId: string) => void;
  activeId: string | null;
}

export const TYPE_COLORS: Record<string, string> = {
  ".pdf": "var(--ember)",
  ".docx": "var(--mineral)",
  ".doc": "var(--mineral)",
  ".md": "var(--mineral)",
  ".markdown": "var(--mineral)",
  ".txt": "var(--stone)",
  ".json": "var(--warn)",
  ".csv": "var(--moss)",
  ".html": "var(--flare)",
  ".py": "var(--moss)",
  ".ts": "var(--mineral)",
  ".js": "var(--warn)",
};

export function getDocExt(fileType: string): string {
  const e =
    fileType && fileType.startsWith(".")
      ? fileType.toLowerCase()
      : `.${(fileType || "").toLowerCase()}`;
  return e && e.length > 1 ? e : ".file";
}

export function getDocColor(fileType: string): string {
  return TYPE_COLORS[getDocExt(fileType)] ?? "var(--stone)";
}

export function DocumentList({
  documents,
  storage,
  loading,
  onDelete,
  onOpen,
  onOpenInCortex,
  activeId,
}: DocumentListProps) {
  const [confirmingId, setConfirmingId] = useState<string | null>(null);

  const handleDelete = (documentId: string) => {
    if (confirmingId === documentId) {
      onDelete(documentId);
      setConfirmingId(null);
      return;
    }
    setConfirmingId(documentId);
    window.setTimeout(
      () => setConfirmingId((current) => (current === documentId ? null : current)),
      3000
    );
  };

  return (
    <section className="overflow-hidden rounded-2xl border border-line bg-coal/90 shadow-soft">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3.5 sm:px-6">
        <span className="font-mono text-[12px] font-medium  tracking-[0.01em] text-stone tabular-nums">
          The vault · {documents.length}
        </span>
        {storage && (
          <span className="font-mono text-[12px]  tracking-[0.01em] text-faint tabular-nums">
            {formatBytes(storage.totalSizeBytes)} · {storage.objectCount} objects
          </span>
        )}
      </div>

      {loading ? (
        <div className="space-y-4 px-5 py-5">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex items-center gap-4">
              <span className="h-10 w-10 flex-none rounded-xl bg-soot/80" />
              <div className="flex-1 space-y-2">
                <div className="h-3.5 w-1/3 rounded bg-soot/80" />
                <div className="h-2.5 w-1/5 rounded bg-soot/70" />
              </div>
            </div>
          ))}
        </div>
      ) : documents.length === 0 ? (
        <EmptyState
          compact
          icon="archive"
          title="The vault is empty"
          sub="Every document you ingest becomes a constellation of connected memories in the graph."
        />
      ) : (
        <div className="divide-y divide-line">
          {documents.map((doc) => {
            const ext = getDocExt(doc.fileType);
            const color = getDocColor(doc.fileType);
            const confirming = confirmingId === doc.documentId;
            const isActive = activeId === doc.documentId;

            return (
              <div
                key={doc.documentId}
                className={cn(
                  "group relative flex items-center gap-3 px-4 py-3 transition-colors duration-150 sm:gap-4 sm:px-6 sm:py-3.5",
                  isActive ? "bg-ember-faint/60" : "hover:bg-soot/65"
                )}
              >
                {/* Extension spine marker */}
                <span
                  aria-hidden="true"
                  className={cn(
                    "absolute bottom-2 left-0 top-2 w-[3px] rounded-r-full transition-opacity duration-150",
                    isActive ? "opacity-100" : "opacity-45 group-hover:opacity-100"
                  )}
                  style={{ background: color }}
                />

                <button
                  type="button"
                  onClick={() => onOpen(doc.documentId)}
                  aria-label={`Inspect ${doc.filename}`}
                  className="flex min-h-[44px] min-w-0 flex-1 items-center gap-3 text-left active:scale-[0.99] sm:gap-3.5"
                >
                  <span
                    className="flex h-9 w-9 flex-none items-center justify-center rounded-xl border border-line-strong bg-soot/70 font-mono text-[12px] font-medium "
                    style={{ color }}
                  >
                    {ext.replace(".", "")}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-medium text-bone">
                      {doc.filename}
                    </p>
                    <p className="mt-0.5 font-mono text-[12px]  tracking-[0.01em] text-faint">
                      ingested {relativeTime(doc.uploadedAt)}
                    </p>
                  </div>
                </button>

                <div className="flex flex-none items-center gap-1.5">
                  {onOpenInCortex && (
                    <button
                      type="button"
                      onClick={() => onOpenInCortex(doc.documentId)}
                      title="Open in Cortex"
                      aria-label={`Open ${doc.filename} in Cortex`}
                      className="hidden h-9 items-center gap-1.5 rounded-xl border border-line-strong bg-soot/60 px-2.5 font-mono text-[12px]  tracking-[0.01em] text-stone transition-colors hover:border-ember/40 hover:text-ember sm:inline-flex"
                    >
                      <Icon name="cortex" size={13} />
                      <span>Cortex</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onOpen(doc.documentId)}
                    aria-label={`Open ${doc.filename}`}
                    className="grid h-10 w-10 place-items-center rounded-xl border border-transparent text-stone transition-colors hover:border-line-strong hover:bg-coal hover:text-bone"
                  >
                    <Icon name="chevron" size={15} className="-rotate-90" />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDelete(doc.documentId)}
                    aria-label={
                      confirming ? `Confirm delete ${doc.filename}` : `Delete ${doc.filename}`
                    }
                    className={cn(
                      "inline-flex h-10 min-w-[40px] items-center justify-center gap-1.5 rounded-xl border px-2.5 text-[12px] font-medium transition-[opacity,background-color,border-color,color] duration-150",
                      confirming
                        ? "border-flare/40 bg-flare/10 text-flare opacity-100"
                        : "border-transparent text-faint opacity-80 hover:border-flare/30 hover:bg-flare/10 hover:text-flare md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100"
                    )}
                  >
                    <Icon name="trash" size={13} />
                    {confirming && <span>Sure?</span>}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
