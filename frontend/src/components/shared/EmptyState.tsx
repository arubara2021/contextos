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
        compact ? "gap-3 px-4 py-11" : "gap-4 px-5 py-16"
      )}
    >
      <span className="empty-state-seal">
        <Icon name={icon} size={compact ? 20 : 23} />
      </span>
      <div className="space-y-1.5">
        <p className="empty-state-title">{title}</p>
        {sub && <p className="empty-state-copy">{sub}</p>}
      </div>
      {action && <div className="mt-1">{action}</div>}
    </div>
  );
}
