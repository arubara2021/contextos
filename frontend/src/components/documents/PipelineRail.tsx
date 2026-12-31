import { cn } from "../../lib/utils";
import { Icon } from "../shared/Icon";
import { ExtractionSummary } from "./ExtractionSummary";
import type { ProcessingJob, ProcessingStage } from "../../types";

interface PipelineRailProps {
  job: ProcessingJob;
  polling: boolean;
}

const STEPS: Array<{ key: string; label: string; hint: string }> = [
  { key: "parse", label: "Parse & normalize", hint: "text + metadata" },
  { key: "structure", label: "Structural analysis", hint: "sections · domain" },
  { key: "extract", label: "AI extraction", hint: "one pass · concepts" },
  { key: "store", label: "Raw store", hint: "cockroach + s3" },
  { key: "embed", label: "Embeddings", hint: "1024-d vectors" },
  { key: "buckets", label: "Buckets & edges", hint: "merge · relate" },
  { key: "index", label: "Indexed", hint: "vector search live" },
];

function stepFromProgress(progress: number): number {
  if (progress >= 97) return 6;
  if (progress >= 85) return 5;
  if (progress >= 70) return 4;
  if (progress >= 55) return 3;
  if (progress >= 35) return 2;
  if (progress >= 15) return 1;
  return 0;
}

function activeStepFor(job: ProcessingJob): number {
  if (job.status === "complete") return STEPS.length;
  const stageMap: Record<ProcessingStage, number> = {
    uploaded: 0,
    parsing: 1,
    classifying: 1,
    chunking: 2,
    embedding: 4,
    storing: 5,
    complete: STEPS.length,
    failed: stepFromProgress(job.progress),
  };
  return Math.max(stageMap[job.stage] ?? 0, stepFromProgress(job.progress));
}

export function DormantPipelineRail() {
  return (
    <div className="flex h-full flex-col justify-between gap-4">
      <ol className="arc-steps" aria-label="Ingestion stages">
        {STEPS.map((step) => (
          <li key={step.key} className="arc-step">
            <span className="arc-step-mark" aria-hidden="true">
              <span className="arc-step-mark-dot" />
            </span>
            <div className="arc-step-body">
              <div className="arc-step-main">
                <span className="arc-step-label">{step.label}</span>
                <span className="arc-step-hint">{step.hint}</span>
              </div>
            </div>
          </li>
        ))}
      </ol>

      <div className="arc-pipe-foot">
        <strong>Pipeline ready</strong>
        <span>7 stages · idle</span>
      </div>
    </div>
  );
}

export function PipelineRail({ job, polling }: PipelineRailProps) {
  const active = activeStepFor(job);
  const failed = job.status === "failed";
  const complete = job.status === "complete";
  const duplicate = job.status === "duplicate";

  const statusTone = failed
    ? "arc-pill--danger"
    : complete
      ? "arc-pill--success"
      : duplicate
        ? ""
        : "arc-pill--active";

  const statusLabel = failed
    ? "failed"
    : complete
      ? "complete"
      : duplicate
        ? "deduplicated"
        : polling
          ? `${job.progress}%`
          : "queued";

  return (
    <div className="flex h-full flex-col">
      <div className="arc-pipe-job">
        <p className="arc-pipe-file">{job.filename}</p>
        <span className={cn("arc-pill", statusTone)}>
          {!failed && !complete && !duplicate && (
            <span className="arc-pill-dot" aria-hidden="true" />
          )}
          {statusLabel}
        </span>
      </div>

      <ol className="arc-steps" aria-label="Ingestion stages">
        {STEPS.map((step, index) => {
          const done = index < active;
          const current = index === active && !complete && !duplicate && !failed;
          const isFailedStep = failed && index === active;

          return (
            <li
              key={step.key}
              className={cn(
                "arc-step",
                done && "is-done",
                current && "is-current",
                isFailedStep && "is-failed"
              )}
            >
              <span className="arc-step-mark" aria-hidden="true">
                {done ? (
                  <Icon name="check" size={12} />
                ) : (
                  <span className="arc-step-mark-dot" />
                )}
              </span>

              <div className="arc-step-body">
                <div className="arc-step-main">
                  <span className="arc-step-label">{step.label}</span>
                  <span className="arc-step-hint">{step.hint}</span>
                </div>
                {done && <span className="arc-step-flag">done</span>}
                {current && (
                  <span className="arc-step-flag is-active">{job.progress}%</span>
                )}
              </div>
            </li>
          );
        })}
      </ol>

      {failed && job.error && (
        <div role="alert" className="arc-pipe-note is-error">
          {job.error}
        </div>
      )}

      {duplicate && (
        <p className="arc-pipe-note">
          Already in the archive — matched by content hash
        </p>
      )}

      {complete && <ExtractionSummary result={job.result} />}

      {polling && !complete && !failed && !duplicate && (
        <p className="arc-pipe-note" role="status">
          {job.message}
        </p>
      )}
    </div>
  );
}
