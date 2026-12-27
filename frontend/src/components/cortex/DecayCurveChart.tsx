import { useId } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { categoryColor } from "../../utils/color";
import { EASE_CINEMATIC } from "../shared/MotionPrimitives";
import type { DecayCurvePoint, StrengthCategory } from "../../types";

interface DecayCurveChartProps {
  points: DecayCurvePoint[];
  strength: number;
  category: StrengthCategory;
}

export function DecayCurveChart({
  points,
  strength,
  category,
}: DecayCurveChartProps) {
  const gradientId = useId();
  const reduced = useReducedMotion();

  if (points.length < 2) {
    return (
      <div className="grid h-[104px] w-full place-items-center rounded-xl border border-line bg-soot/60 font-mono text-[12px] text-faint">
        No decay curve samples yet
      </div>
    );
  }

  const maxDay = points[points.length - 1].day || 1;
  const px = (day: number) => 10 + (day / maxDay) * 300;
  const py = (value: number) => 86 - Math.max(0, Math.min(1, value)) * 74;

  const line = points
    .map(
      (point, index) =>
        `${index === 0 ? "M" : "L"}${px(point.day).toFixed(1)} ${py(point.strength).toFixed(1)}`
    )
    .join(" ");
  const area = `${line} L${px(maxDay).toFixed(1)} 86 L10 86 Z`;
  const projected = points[points.length - 1].strength;
  const stroke = categoryColor(category);

  return (
    <div className="rounded-xl border border-line bg-soot/50 p-3">
      <svg
        className="h-[104px] w-full overflow-visible"
        viewBox="0 0 320 104"
        role="img"
        aria-label="Memory decay curve over 30 days"
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={stroke} stopOpacity="0.22" />
            <stop offset="100%" stopColor={stroke} stopOpacity="0" />
          </linearGradient>
        </defs>

        <line
          x1="10"
          y1="86"
          x2="310"
          y2="86"
          stroke="var(--line-strong)"
          strokeWidth="1"
          strokeDasharray="3 5"
        />
        <line
          x1="10"
          y1={py(0.1)}
          x2="310"
          y2={py(0.1)}
          stroke="rgb(var(--critical-rgb) / 0.36)"
          strokeWidth="1"
          strokeDasharray="2 5"
        />

        <path d={area} fill={`url(#${gradientId})`} />

        {reduced ? (
          <path
            d={line}
            fill="none"
            stroke={stroke}
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        ) : (
          <motion.path
            d={line}
            fill="none"
            stroke={stroke}
            strokeWidth="2.2"
            strokeLinecap="round"
            initial={{ pathLength: 0.15, opacity: 0.4 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 0.7, ease: EASE_CINEMATIC }}
          />
        )}

        <circle
          cx={px(0)}
          cy={py(strength)}
          r="3.6"
          fill={stroke}
          stroke="var(--surface-1)"
          strokeWidth="1.5"
        />

        <text
          x="10"
          y="100"
          fontSize="8"
          fill="var(--faint)"
          fontFamily='"JetBrains Mono", ui-monospace, monospace'
          letterSpacing="0.08em"
        >
          NOW
        </text>
        <text
          x="310"
          y="100"
          fontSize="8"
          fill="var(--faint)"
          fontFamily='"JetBrains Mono", ui-monospace, monospace'
          letterSpacing="0.08em"
          textAnchor="end"
        >
          +{maxDay}D
        </text>
        <text
          x="310"
          y={Math.max(12, py(projected) - 7)}
          fontSize="8.5"
          fontWeight="600"
          fill={stroke}
          fontFamily='"JetBrains Mono", ui-monospace, monospace'
          textAnchor="end"
        >
          {Math.round(projected * 100)}%
        </text>
      </svg>
    </div>
  );
}
