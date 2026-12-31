import type { CSSProperties } from "react";
import { STRENGTH_CATEGORIES } from "../../constants";
import { cn } from "../../lib/utils";
import { relativeTime } from "../../utils/date";
import type { MemorySummary, StrengthCategory } from "../../types";
import { Icon } from "../shared/Icon";
import { StrengthBar } from "./StrengthBar";
import { TypeBadge } from "./TypeBadge";

interface MemoryCardProps {
  memory: MemorySummary;
  onClick?: (bucketId: string) => void;
  active?: boolean;
}

const CATEGORY_ACCENT: Record<StrengthCategory, string> = {
  strong: "var(--brand-primary)",
  fading: "var(--state-warning)",
  critical: "var(--state-danger)",
  forgotten: "var(--state-forgotten)",
};

export function MemoryCard({ memory, onClick, active = false }: MemoryCardProps) {
  const critical = memory.category === "critical";
  const categoryLabel = STRENGTH_CATEGORIES[memory.category]?.label ?? memory.category;
  const pct = Math.round(memory.strength * 100);
  const accent = CATEGORY_ACCENT[memory.category] ?? "var(--brand-primary)";

  return (
    <button
      type="button"
      onClick={() => onClick?.(memory.bucketId)}
      aria-pressed={active || undefined}
      className={cn("arc-mem-card", active && "is-active")}
      style={{ "--mem-accent": accent } as CSSProperties}
    >
      <span aria-hidden="true" className="arc-mem-spine" />

      <div className="arc-mem-top">
        <div className="arc-mem-badges">
          <TypeBadge type={memory.conceptType} size="sm" />
          {critical && <span className="arc-critical">Critical</span>}
        </div>
        <span className="arc-imp">imp {memory.importance}/10</span>
      </div>

      <h3 className="arc-mem-title">{memory.canonical}</h3>

      <div className="arc-mem-retention">
        <div className="arc-mem-ret-meta">
          <strong>{critical ? categoryLabel : `${categoryLabel} retention`}</strong>
          <span>{pct}%</span>
        </div>
        <StrengthBar
          strength={memory.strength}
          category={memory.category}
          size="sm"
          showValue={false}
        />
      </div>

      <div className="arc-mem-foot">
        <span>
          <Icon name="history" size={13} />
          {memory.accessCount} {memory.accessCount === 1 ? "recall" : "recalls"}
        </span>
        <span>
          {relativeTime(memory.lastAccessed)}
          <Icon name="chevron" size={14} />
        </span>
      </div>
    </button>
  );
}
