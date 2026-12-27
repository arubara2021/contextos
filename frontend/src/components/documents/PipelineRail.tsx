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

const STEP_STRIDE = 44;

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
      <div className="relative py-1">
        <div
          className="absolute bottom-3.5 left-[13px] top-3.5 w-px bg-line-strong"
          aria-hidden="true"
        />
        <ol className="relative z-10 space-y-3.5">
          {STEPS.map((step, i) => (
            <li key={step.key} className="relative flex items-center gap-3.5">
              <span className="relative z-10 flex h-7 w-7 flex-none items-center justify-center rounded-full border border-line-strong bg-coal">
                <span
                  className={cn(
                    "h-2 w-2 rounded-full",
                    i === 0 ? "bg-ember/55" : "bg-faint/35"
                  )}
                />
              </span>
              <div className="flex min-w-0 flex-1 items-baseline justify-between gap-2">
                <span className="truncate text-[13px] text-stone/80">{step.label}</span>
                <span className="hidden font-mono text-[12px]  tracking-[0.01em] text-faint sm:inline">
                  {step.hint}
                </span>
              </div>
            </li>
          ))}
        </ol>
      </div>

      <div className="flex items-center justify-between gap-3 rounded-xl border border-line bg-soot/60 px-3.5 py-2.5">
        <span className="font-mono text-[12px]  tracking-[0.01em] text-stone">
          Pipeline ready
        </span>
        <span className="font-mono text-[12px]  tracking-[0.01em] text-faint">
          7 stages · idle
        </span>
      </div>
    </div>
  );
}

export function PipelineRail({ job, polling }: PipelineRailProps) {
  const active = activeStepFor(job);
  const failed = job.status === "failed";
  const complete = job.status === "complete";
  const duplicate = job.status === "duplicate";
  const progressPx = Math.min(active, STEPS.length - 1) * STEP_STRIDE;

  return (
    <div className="flex h-full flex-col">
      <div className="mb-3.5 flex items-center justify-between gap-3">
        <p className="truncate text-[13.5px] font-medium text-bone">{job.filename}</p>
        <span
          className={cn(
            "flex-none rounded-full border px-2.5 py-0.5 font-mono text-[12px]  tracking-[0.01em] tabular-nums",
            failed
              ? "border-flare/30 bg-flare/10 text-flare"
              : complete
                ? "border-moss/30 bg-moss/10 text-moss"
                : duplicate
                  ? "border-line-strong bg-soot text-stone"
                  : "border-mineral/30 bg-mineral/10 text-mineral"
          )}
        >
          {failed
            ? "failed"
            : complete
              ? "complete"
              : duplicate
                ? "deduplicated"
                : polling
                  ? `${job.progress}%`
                  : "queued"}
        </span>
      </div>

      <div className="relative flex-1">
        <div
          className="absolute bottom-3.5 left-[13px] top-3.5 w-px bg-line-strong"
          aria-hidden="true"
        />
        {progressPx > 0 && (
          <div
            aria-hidden="true"
            className="absolute left-[13px] top-3.5 w-px transition-[height] duration-500 ease-out-expo"
            style={{
              height: `${progressPx}px`,
              background: failed
                ? "var(--flare)"
                : "linear-gradient(180deg, var(--ember), var(--mineral))",
              opacity: failed ? 0.5 : 0.75,
            }}
          />
        )}

        <ol className="relative z-10 space-y-3.5">
          {STEPS.map((step, index) => {
            const done = index < active;
            const current = index === active && !complete && !duplicate;
            const isFailedStep = failed && index === active;

            return (
              <li key={step.key} className="relative flex items-start gap-3.5">
                <span
                  className={cn(
                    "relative z-10 flex h-7 w-7 flex-none items-center justify-center rounded-full border transition-colors duration-300",
                    isFailedStep
                      ? "border-flare bg-flare/10"
                      : done
                        ? "border-ember/50 bg-ember-faint text-ember"
                        : current
                          ? "border-mineral bg-mineral-faint"
                          : "border-line-strong bg-coal"
                  )}
                >
                  {done ? (
                    <Icon name="check" size={12} />
                  ) : isFailedStep ? (
                    <span className="h-2 w-2 rounded-full bg-flare" />
                  ) : current ? (
                    <span className="h-2 w-2 rounded-full bg-mineral" />
                  ) : (
                    <span className="h-1.5 w-1.5 rounded-full bg-faint/40" />
                  )}
                </span>

                <div className="flex min-w-0 flex-1 items-baseline justify-between gap-3 pt-0.5">
                  <div className="min-w-0">
                    <p
                      className={cn(
                        "truncate text-[13px] font-medium transition-colors duration-200",
                        done
                          ? "text-bone"
                          : current
                            ? "text-mineral"
                            : "text-faint"
                      )}
                    >
                      {step.label}
                    </p>
                    <p className="font-mono text-[12px]  tracking-[0.01em] text-faint">
                      {step.hint}
                    </p>
                  </div>
                  {done && (
                    <span className="flex-none font-mono text-[12px]  tracking-[0.01em] text-moss">
                      done
                    </span>
                  )}
                  {current && !failed && (
                    <span className="flex-none font-mono text-[12px] text-mineral tabular-nums">
                      {job.progress}%
                    </span>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      </div>

      {failed && job.error && (
        <div
          role="alert"
          className="mt-3 rounded-xl border border-flare/35 bg-flare/10 px-4 py-3 text-[12.5px] leading-relaxed text-flare"
        >
          {job.error}
        </div>
      )}

      {duplicate && (
        <p className="mt-3 font-mono text-[12px]  tracking-[0.01em] text-stone">
          Already in the archive — matched by content hash
        </p>
      )}

      {complete && <ExtractionSummary result={job.result} />}

      {polling && !complete && !failed && !duplicate && (
        <p className="mt-3 font-mono text-[12px]  tracking-[0.01em] text-stone">
          {job.message}
        </p>
      )}
    </div>
  );
}
