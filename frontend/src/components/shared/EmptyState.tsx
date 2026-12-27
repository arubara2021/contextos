import type { ReactNode } from "react";
import { cn } from "../../lib/utils";
import { Icon, type IconName } from "./Icon";

interface EmptyStateProps {
  icon?: IconName;
  title: string;
  sub?: string;
  action?: ReactNode;
  compact?: boolean;
}

export function EmptyState({
  icon = "spark",
  title,
  sub,
  action,
  compact = false,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "empty-state flex flex-col items-center text-center",
        compact ? "gap-3 py-10 px-4" : "gap-4 py-16 px-5"
      )}
    >
      <span className="grid h-14 w-14 place-items-center rounded-2xl border border-line-strong bg-soot/80 text-ember shadow-soft">
        <Icon name={icon} size={compact ? 20 : 24} />
      </span>
      <div className="space-y-1.5">
        <p className="font-display text-[20px] font-semibold tracking-[-0.015em] text-bone">
          {title}
        </p>
        {sub && (
          <p className="mx-auto max-w-[40ch] text-[13.5px] leading-relaxed text-stone">
            {sub}
          </p>
        )}
      </div>
      {action && <div className="mt-1">{action}</div>}
    </div>
  );
}
