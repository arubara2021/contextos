import { Icon } from "../shared/Icon";
import { cn } from "../../lib/utils";

interface NotificationBellProps {
  criticalCount: number;
  active?: boolean;
  onClick: () => void;
}

export function NotificationBell({
  criticalCount,
  active = false,
  onClick,
}: NotificationBellProps) {
  const alert = criticalCount > 0;

  return (
    <button
      type="button"
      className={cn(
        "shell-bell",
        alert && "has-alert",
        active && "is-active"
      )}
      onClick={onClick}
      aria-label={alert ? `Signals (${criticalCount} needing attention)` : "Signals"}
      aria-expanded={active}
      title={alert ? `${criticalCount} memories need attention` : "Signals"}
    >
      <Icon name="bell" size={18} />
      {alert && (
        <span className="shell-bell-count" aria-hidden="true">
          {criticalCount > 9 ? "9+" : criticalCount}
        </span>
      )}
    </button>
  );
}
