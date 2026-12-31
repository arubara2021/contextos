import { cn } from "../../lib/utils";

interface ContextBudgetIndicatorProps {
  used: number;
  max: number;
  compact?: boolean;
  className?: string;
}

export function ContextBudgetIndicator({
  used,
  max,
  compact = false,
  className,
}: ContextBudgetIndicatorProps) {
  const ratio = max > 0 ? Math.min(1, Math.max(0, used / max)) : 0;
  const radius = compact ? 15 : 17;
  const stroke = compact ? 3 : 3.25;
  const size = (radius + stroke) * 2 + 2;
  const circumference = 2 * Math.PI * radius;
  const filled = circumference * ratio;
  const hot = ratio >= 0.85;

  return (
    <div
      className={cn("arc-budget", compact && "is-compact", hot && "is-hot", className)}
      title={`Forgetting budget: ${used} of ${max} active context slots`}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90 flex-none"
        aria-hidden="true"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          className="arc-budget-ring-track"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${filled} ${Math.max(0, circumference - filled)}`}
          className="arc-budget-ring-fill"
        />
      </svg>

      {!compact && (
        <div className="arc-budget-text">
          <p className="arc-budget-value">
            {used}
            <span className="arc-budget-max"> / {max}</span>
          </p>
          <p className="arc-budget-label">forgetting budget</p>
        </div>
      )}
    </div>
  );
}
