import { strengthCategory } from "../../constants";
import { clamp01 } from "../../utils/color";
import { cn } from "../../lib/utils";
import type { StrengthCategory } from "../../types";

interface StrengthBarProps {
  strength: number;
  category?: StrengthCategory;
  showValue?: boolean;
  size?: "sm" | "md";
  className?: string;
}

const FILL_CLASSES: Record<StrengthCategory, string> = {
  strong: "bg-gradient-to-r from-mineral-hi to-ember",
  fading: "bg-gradient-to-r from-warn to-mineral",
  critical: "bg-gradient-to-r from-flare to-warn",
  forgotten: "bg-gradient-to-r from-faint/50 to-faint/25",
};

const TEXT_CLASSES: Record<StrengthCategory, string> = {
  strong: "text-ember",
  fading: "text-mineral",
  critical: "text-flare",
  forgotten: "text-faint",
};

export function StrengthBar({
  strength,
  category,
  showValue = true,
  size = "md",
  className,
}: StrengthBarProps) {
  const cat = category ?? strengthCategory(strength);
  const pct = Math.round(clamp01(strength) * 100);

  return (
    <div
      className={cn("flex items-center gap-3", className)}
      data-cat={cat}
    >
      <div
        className={cn(
          "relative flex-1 overflow-hidden rounded-full bg-bark/80",
          size === "sm" ? "h-1.5" : "h-2"
        )}
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`Memory strength ${pct}%`}
      >
        <div
          className={cn(
            "h-full rounded-full transition-[width] duration-300 ease-out-expo",
            FILL_CLASSES[cat]
          )}
          style={{ width: `${pct}%` }}
        />
      </div>
      {showValue && (
        <span
          className={cn(
            "min-w-[34px] text-right text-[12px] font-semibold tabular-nums",
            TEXT_CLASSES[cat]
          )}
        >
          {pct}%
        </span>
      )}
    </div>
  );
}
