import { Icon } from "../shared/Icon";
import { EmptyState } from "../shared/EmptyState";
import { TypeBadge } from "./TypeBadge";
import { cn } from "../../lib/utils";
import type { MemorySummary } from "../../types";

interface ForgottenMemoriesProps {
  memories: MemorySummary[];
  onInspect?: (bucketId: string) => void;
  onReignite?: (bucketId: string) => void;
  reignitingId?: string | null;
}

export function ForgottenMemories({
  memories,
  onInspect,
  onReignite,
  reignitingId = null,
}: ForgottenMemoriesProps) {
  return (
    <section className="overflow-hidden rounded-2xl border border-line bg-coal/90 shadow-soft">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-4 sm:px-6">
        <div className="flex items-center gap-2.5">
          <span className="h-2.5 w-2.5 rounded-full bg-faint/60" aria-hidden="true" />
          <h2 className="font-mono text-[12px] font-medium  tracking-[0.01em] text-stone tabular-nums">
            Cold storage · {memories.length}
          </h2>
        </div>
        <span className="rounded-full border border-line bg-soot px-2.5 py-1 font-mono text-[12px]  tracking-[0.01em] text-faint">
          below 10% strength
        </span>
      </div>

      {memories.length === 0 ? (
        <EmptyState
          compact
          icon="spark"
          title="Nothing in cold storage"
          sub="All extracted memories are currently above the 10% retention threshold."
        />
      ) : (
        <div className="divide-y divide-line">
          {memories.map((memory) => {
            const pct = Math.round(memory.strength * 100);
            const busy = reignitingId === memory.bucketId;

            return (
              <div
                key={memory.bucketId}
                className="flex flex-col gap-3 px-4 py-3.5 transition-colors hover:bg-soot/60 sm:flex-row sm:items-center sm:justify-between sm:px-6"
              >
                <button
                  type="button"
                  onClick={() => onInspect?.(memory.bucketId)}
                  className="flex min-w-0 flex-1 items-center gap-3 text-left active:scale-[0.99]"
                >
                  <TypeBadge type={memory.conceptType} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-medium text-bone">
                      {memory.canonical}
                    </p>
                    <p className="mt-0.5 font-mono text-[12px]  tracking-[0.01em] text-faint tabular-nums">
                      {Math.round(memory.daysSinceAccess)}d idle · {pct}% strength
                    </p>
                  </div>
                </button>

                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => onInspect?.(memory.bucketId)}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-line-strong bg-soot/70 px-3 text-[12.5px] font-medium text-stone transition-[transform,color,border-color] duration-150 ease-out-expo hover:border-bone/25 hover:text-bone active:scale-[0.97]"
                  >
                    Inspect
                  </button>
                  {onReignite && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => onReignite(memory.bucketId)}
                      className={cn(
                        "inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-ember/30 bg-ember/10 px-3.5 text-[12.5px] font-medium text-ember transition-[transform,background-color,border-color] duration-150 ease-out-expo hover:bg-ember/15 active:scale-[0.97] disabled:opacity-50"
                      )}
                    >
                      <Icon
                        name={busy ? "refresh" : "spark"}
                        size={13}
                        className={busy ? "motion-safe:animate-spin" : ""}
                      />
                      <span>{busy ? "Reigniting…" : "Reignite"}</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="border-t border-line bg-soot/40 px-4 py-3 sm:px-6">
        <p className="font-mono text-[12px]  tracking-[0.01em] text-faint">
          Reignite a cold memory or reference it in a Dive to restore its strength
        </p>
      </div>
    </section>
  );
}
