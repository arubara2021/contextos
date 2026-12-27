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
    <section className="flex flex-col rounded-2xl border border-line bg-coal/90 p-5 shadow-soft">
      <div className="mb-3.5 flex items-center justify-between gap-2">
        <span className="font-mono text-[12px] font-medium  tracking-[0.01em] text-stone">
          New ingestion
        </span>
        <span className="font-mono text-[12px]  tracking-[0.01em] text-faint">
          {formatBytes(MAX_UPLOAD_BYTES)} max
        </span>
      </div>

      <div
        role="button"
        tabIndex={0}
        aria-label="Upload a document"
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
          "group relative flex min-h-[220px] flex-1 cursor-pointer flex-col items-center justify-center gap-4 overflow-hidden rounded-2xl border-2 border-dashed px-5 py-7 text-center transition-[border-color,background-color,box-shadow,transform] duration-200 ease-out-expo active:scale-[0.99]",
          dragging
            ? "border-ember bg-ember-faint shadow-ember"
            : uploading
              ? "border-mineral/50 bg-mineral-faint/60"
              : "border-line-strong bg-soot/40 hover:border-ember/45 hover:bg-soot/75"
        )}
      >
        {/* Static upload indicator ? no looping sweep */}
        {uploading && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-1 overflow-hidden bg-mineral/15"
          >
            <div className="h-full w-1/2 rounded-full bg-ember/80" />
          </div>
        )}

        <span
          className={cn(
            "grid h-14 w-14 place-items-center rounded-2xl border transition-[transform,border-color,background-color,color] duration-200 ease-out-expo",
            dragging || uploading
              ? "border-ember/40 bg-ember-faint text-ember"
              : "border-line-strong bg-coal text-stone group-hover:border-ember/35 group-hover:text-ember"
          )}
        >
          <Icon
            name={uploading ? "refresh" : "upload"}
            size={23}
            className={cn(
              uploading && "motion-safe:animate-spin",
              dragging && "-translate-y-0.5"
            )}
          />
        </span>

        {uploading ? (
          <div className="max-w-full space-y-1.5">
            <p className="truncate font-display text-xl font-semibold tracking-[-0.015em] text-bone">
              {fileName}
            </p>
            <p className="font-mono text-[12px]  tracking-[0.01em] text-mineral">
              Uploading &amp; distilling into concepts…
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            <p className="font-display text-2xl font-semibold tracking-[-0.02em] text-bone">
              {dragging ? "Release to ingest" : "Drop a file or tap to browse"}
            </p>
            <p className="mx-auto max-w-[36ch] text-[13.5px] leading-relaxed text-stone">
              One extraction pass turns raw text into connected, retrievable memories.
            </p>
          </div>
        )}

        {!uploading && (
          <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1">
            {FORMAT_BADGES.map((fmt) => (
              <span
                key={fmt}
                className="rounded-md border border-line bg-coal/90 px-2 py-0.5 font-mono text-[12px]  tracking-[0.01em] text-faint"
              >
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
        <p
          role="alert"
          className="mt-3 rounded-xl border border-flare/30 bg-flare/10 px-3.5 py-2 text-[12.5px] font-medium text-flare"
        >
          {error}
        </p>
      )}

      <p className="mt-3.5 font-mono text-[12px]  tracking-[0.01em] text-faint">
        One extraction pass per document · retrieval stays free forever
      </p>
    </section>
  );
}
