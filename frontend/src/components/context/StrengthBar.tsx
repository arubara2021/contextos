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
      className={cn("arc-strength", className)}
      data-cat={cat}
      data-size={size}
    >
      <div
        className="arc-strength-track"
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`Memory strength ${pct}%`}
      >
        <div className="arc-strength-fill" style={{ width: `${pct}%` }} />
      </div>
      {showValue && <span className="arc-strength-val">{pct}%</span>}
    </div>
  );
}
