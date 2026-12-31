import { useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { Icon } from "../shared/Icon";
import { MAX_UPLOAD_BYTES } from "../../constants";
import { cn } from "../../lib/utils";
import { formatBytes } from "../../utils/format";
import type { UploadAccepted } from "../../types";

interface DocumentUploadProps {
  upload: (file: File, sessionId?: string) => Promise<UploadAccepted>;
  onUploaded: (accepted: UploadAccepted) => void;
}

const ACCEPTED_EXTENSIONS = [
  ".pdf",
  ".docx",
  ".doc",
  ".md",
  ".markdown",
  ".txt",
  ".text",
  ".json",
  ".csv",
  ".html",
  ".py",
  ".ts",
  ".js",
  ".yaml",
  ".yml",
];

const FORMAT_BADGES = ["PDF", "DOCX", "MD", "TXT", "JSON", "CODE"];

export function DocumentUpload({ upload, onUploaded }: DocumentUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const validate = (file: File): string | null => {
    const dot = file.name.lastIndexOf(".");
    const ext = dot === -1 ? "" : file.name.substring(dot).toLowerCase();
    if (!ACCEPTED_EXTENSIONS.includes(ext)) {
      return `Unsupported format "${ext || "unknown"}"`;
    }
    if (file.size === 0) return "File is empty";
    if (file.size > MAX_UPLOAD_BYTES) {
      return `Exceeds ${formatBytes(MAX_UPLOAD_BYTES)} limit`;
    }
    return null;
  };

  const handleFile = async (file: File) => {
    setError(null);
    const problem = validate(file);
    if (problem) {
      setError(problem);
      return;
    }
    setUploading(true);
    setFileName(file.name);
    try {
      const accepted = await upload(file);
      onUploaded(accepted);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
      setFileName(null);
    }
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) void handleFile(file);
  };

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) void handleFile(file);
    event.target.value = "";
  };

  return (
    <section className="arc-panel arc-upload" aria-label="New ingestion">
      <div className="arc-panel-head">
        <h2 className="arc-panel-title">New ingestion</h2>
        <span className="arc-panel-meta">{formatBytes(MAX_UPLOAD_BYTES)} max</span>
      </div>

      <div
        role="button"
        tabIndex={0}
        aria-label="Upload a document"
        aria-busy={uploading || undefined}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={cn(
          "arc-upload-main",
          dragging && "is-dragging",
          uploading && "is-uploading"
        )}
      >
        {uploading && (
          <div className="arc-upload-bar" aria-hidden="true">
            <div className="arc-upload-bar-fill" />
          </div>
        )}

        <span className="arc-upload-seal" aria-hidden="true">
          <Icon
            name={uploading ? "refresh" : "upload"}
            size={22}
            className={cn(
              uploading && "motion-safe:animate-spin",
              dragging && "-translate-y-0.5"
            )}
          />
        </span>

        {uploading ? (
          <div className="min-w-0 max-w-full" role="status">
            <p className="arc-upload-name">{fileName}</p>
            <p className="arc-upload-status">Uploading &amp; distilling into concepts…</p>
          </div>
        ) : (
          <div>
            <p className="arc-upload-title">
              {dragging ? "Release to ingest" : "Drop a file or tap to browse"}
            </p>
            <p className="arc-upload-copy">
              One extraction pass turns raw text into connected, retrievable memories.
            </p>
          </div>
        )}

        {!uploading && (
          <div className="arc-formats" aria-hidden="true">
            {FORMAT_BADGES.map((fmt) => (
              <span key={fmt} className="arc-fmt">
                {fmt}
              </span>
            ))}
          </div>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept={ACCEPTED_EXTENSIONS.join(",")}
        className="hidden"
        onChange={handleChange}
      />

      {error && (
        <p role="alert" className="arc-alert arc-upload-error">
          {error}
        </p>
      )}

      <p className="arc-upload-foot">
        One extraction pass per document · retrieval stays free forever
      </p>
    </section>
  );
}
