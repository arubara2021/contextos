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
        "relative grid h-11 w-11 min-h-[44px] min-w-[44px] lg:h-10 lg:w-10 lg:min-h-[40px] lg:min-w-[40px] flex-none select-none place-items-center rounded-xl border shadow-soft backdrop-blur-md transition-[transform,border-color,background-color,color] duration-150 ease-out-expo active:scale-[0.96] touch-manipulation",
        alert
          ? "border-flare/40 bg-flare/10 text-flare hover:bg-flare/15"
          : active
            ? "border-ember/40 bg-soot text-bone"
            : "border-line-strong bg-coal/90 text-stone hover:border-ember/40 hover:text-bone"
      )}
      onClick={onClick}
      aria-label={alert ? `Signals (${criticalCount} needing attention)` : "Signals"}
      aria-expanded={active}
      title={alert ? `${criticalCount} memories need attention` : "Signals"}
    >
      <Icon name="bell" size={18} />
      {alert && (
        <span className="absolute -right-1.5 -top-1.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-flare px-1 font-mono text-[12px] font-semibold tabular-nums text-white shadow-soft">
          {criticalCount > 9 ? "9+" : criticalCount}
        </span>
      )}
    </button>
  );
}
