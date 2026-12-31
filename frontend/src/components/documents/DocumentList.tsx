import { useState, type CSSProperties } from "react";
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
  ".pdf": "var(--state-danger)",
  ".docx": "var(--state-info)",
  ".doc": "var(--state-info)",
  ".md": "var(--brand-primary)",
  ".markdown": "var(--brand-primary)",
  ".txt": "var(--text-secondary)",
  ".json": "var(--state-warning)",
  ".csv": "var(--state-success)",
  ".html": "var(--accent-refined)",
  ".py": "var(--state-success)",
  ".ts": "var(--state-info)",
  ".js": "var(--state-warning)",
};

export function getDocExt(fileType: string): string {
  const e =
    fileType && fileType.startsWith(".")
      ? fileType.toLowerCase()
      : `.${(fileType || "").toLowerCase()}`;
  return e && e.length > 1 ? e : ".file";
}

export function getDocColor(fileType: string): string {
  return TYPE_COLORS[getDocExt(fileType)] ?? "var(--text-tertiary)";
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
    <section className="arc-panel arc-shelf" aria-label="Document vault">
      <div className="arc-shelf-head">
        <div className="arc-shelf-title">
          <h2>The vault</h2>
          <span className="arc-shelf-count">
            {documents.length} {documents.length === 1 ? "document" : "documents"}
          </span>
        </div>
        {storage && (
          <span className="arc-shelf-meta">
            {formatBytes(storage.totalSizeBytes)} · {storage.objectCount} objects
          </span>
        )}
      </div>

      {loading ? (
        <div aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="arc-sk-row">
              <div className="arc-skeleton arc-sk-stamp" />
              <div className="arc-sk-lines">
                <div className="arc-skeleton arc-sk-line is-title" />
                <div className="arc-skeleton arc-sk-line is-meta" />
              </div>
              <div className="arc-skeleton arc-sk-actions" />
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
        <div className="arc-doc-list">
          {documents.map((doc) => {
            const ext = getDocExt(doc.fileType);
            const color = getDocColor(doc.fileType);
            const confirming = confirmingId === doc.documentId;
            const isActive = activeId === doc.documentId;

            return (
              <div
                key={doc.documentId}
                className={cn("arc-doc", isActive && "is-active")}
                style={{ "--doc-color": color } as CSSProperties}
              >
                <span aria-hidden="true" className="arc-doc-spine" />

                <button
                  type="button"
                  onClick={() => onOpen(doc.documentId)}
                  aria-label={`Inspect ${doc.filename}`}
                  className="arc-doc-main"
                >
                  <span className="arc-doc-stamp" aria-hidden="true">
                    {ext.replace(".", "")}
                  </span>
                  <div className="arc-doc-info">
                    <p className="arc-doc-name">{doc.filename}</p>
                    <p className="arc-doc-meta">
                      <span>{ext.replace(".", "")}</span>
                      <span className="arc-doc-meta-sep" aria-hidden="true">
                        ·
                      </span>
                      <span>ingested {relativeTime(doc.uploadedAt)}</span>
                    </p>
                  </div>
                </button>

                <div className="arc-doc-actions">
                  {onOpenInCortex && (
                    <button
                      type="button"
                      onClick={() => onOpenInCortex(doc.documentId)}
                      title="Open in Cortex"
                      aria-label={`Open ${doc.filename} in Cortex`}
                      className="arc-row-btn arc-doc-cortex"
                    >
                      <Icon name="cortex" size={13} />
                      <span>Cortex</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onOpen(doc.documentId)}
                    aria-label={`Open ${doc.filename}`}
                    className="arc-row-btn arc-doc-chevron"
                  >
                    <Icon name="chevron" size={15} />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDelete(doc.documentId)}
                    aria-label={
                      confirming
                        ? `Confirm delete ${doc.filename}`
                        : `Delete ${doc.filename}`
                    }
                    className={cn(
                      "arc-row-btn arc-doc-del",
                      confirming && "is-confirming"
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
