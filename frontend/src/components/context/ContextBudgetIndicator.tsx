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
  const radius = compact ? 15 : 20;
  const stroke = compact ? 3 : 3.5;
  const size = (radius + stroke) * 2 + 2;
  const circumference = 2 * Math.PI * radius;
  const filled = circumference * ratio;
  const hot = ratio >= 0.85;
  const color = hot ? "var(--flare)" : "var(--ember)";

  return (
    <div
      className={cn("inline-flex items-center gap-3", className)}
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
          stroke="var(--line-strong)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${filled} ${Math.max(0, circumference - filled)}`}
          className="transition-[stroke-dasharray] duration-500 ease-out-expo"
        />
      </svg>

      {!compact && (
        <div className="min-w-0">
          <p
            className={cn(
              "font-mono text-[13px] font-medium tabular-nums leading-none",
              hot ? "text-flare" : "text-bone"
            )}
          >
            {used}
            <span className="text-faint">/{max}</span>
          </p>
          <p className="mt-1 font-mono text-[12px]  tracking-[0.01em] text-stone">
            forgetting budget
          </p>
        </div>
      )}
    </div>
  );
}
