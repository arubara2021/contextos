import { STRENGTH_CATEGORIES } from "../../constants";
import { cn } from "../../lib/utils";
import { relativeTime } from "../../utils/date";
import type { MemorySummary } from "../../types";
import { Icon } from "../shared/Icon";
import { StrengthBar } from "./StrengthBar";
import { TypeBadge } from "./TypeBadge";

interface MemoryCardProps {
  memory: MemorySummary;
  onClick?: (bucketId: string) => void;
  active?: boolean;
}

export function MemoryCard({ memory, onClick, active = false }: MemoryCardProps) {
  const critical = memory.category === "critical";
  const categoryLabel = STRENGTH_CATEGORIES[memory.category]?.label ?? memory.category;

  return (
    <button
      type="button"
      onClick={() => onClick?.(memory.bucketId)}
      aria-pressed={active || undefined}
      className={cn(
        "group relative flex w-full flex-col gap-4 overflow-hidden rounded-[18px_5px_18px_5px] border p-4 text-left transition-[border-color,background-color,box-shadow,transform] duration-150 ease-out-expo active:scale-[0.99] sm:p-5",
        active
          ? "border-ember/55 bg-ember-faint shadow-ember"
          : "border-line-strong bg-coal shadow-soft hover:border-ember/35 hover:shadow-lift"
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "absolute inset-y-4 left-0 w-[3px] rounded-r-full transition-opacity duration-150",
          active ? "bg-ember opacity-100" : "bg-ember opacity-0 group-hover:opacity-60"
        )}
      />

      <div className="min-w-0">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
            <TypeBadge type={memory.conceptType} size="sm" />
            {critical && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-flare/35 bg-flare/10 px-2.5 py-1 text-[12px] font-semibold leading-none text-flare">
                <span className="h-1.5 w-1.5 rounded-full bg-flare" />
                Critical
              </span>
            )}
          </div>
          <span className="flex-none text-[12px] font-medium tabular-nums text-faint">
            {memory.importance}/10
          </span>
        </div>

        <h3 className="mt-3 line-clamp-2 font-display text-[20px] font-medium leading-[1.2] tracking-[-0.01em] text-bone">
          {memory.canonical}
        </h3>
      </div>

      <div>
        <div className="mb-2 flex items-baseline justify-between gap-2">
          <span className="text-[12px] font-medium text-stone">
            {critical ? categoryLabel : `${categoryLabel} retention`}
          </span>
          <span className="text-[12px] font-medium text-faint tabular-nums">
            imp {memory.importance}/10
          </span>
        </div>
        <StrengthBar strength={memory.strength} category={memory.category} size="sm" />
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-line pt-3 text-[12px] font-medium text-faint">
        <span className="inline-flex items-center gap-1.5 tabular-nums">
          <Icon name="history" size={13} />
          {memory.accessCount} {memory.accessCount === 1 ? "recall" : "recalls"}
        </span>
        <span className="inline-flex items-center gap-1.5">
          {relativeTime(memory.lastAccessed)}
          <Icon
            name="chevron"
            size={14}
            className="-rotate-90 text-ember transition-transform duration-150 group-hover:translate-x-0.5"
          />
        </span>
      </div>
    </button>
  );
}
