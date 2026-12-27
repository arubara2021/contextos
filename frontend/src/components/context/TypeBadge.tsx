import { CONCEPT_TYPES } from "../../constants";
import { cn } from "../../lib/utils";
import type { ConceptType } from "../../types";

interface TypeBadgeProps {
  type: ConceptType;
  size?: "sm" | "md";
  showLabel?: boolean;
  className?: string;
}

const TYPE_STYLES: Record<ConceptType, { pill: string; dot: string }> = {
  decision: {
    pill: "border-ember/30 bg-ember/10 text-ember",
    dot: "bg-ember",
  },
  problem: {
    pill: "border-flare/30 bg-flare/10 text-flare",
    dot: "bg-flare",
  },
  fact: {
    pill: "border-mineral/30 bg-mineral/10 text-mineral",
    dot: "bg-mineral",
  },
  code: {
    pill: "border-moss/30 bg-moss/10 text-moss",
    dot: "bg-moss",
  },
  entity: {
    pill: "border-warn/30 bg-warn/10 text-warn",
    dot: "bg-warn",
  },
  event: {
    pill: "border-mineral/25 bg-mineral/8 text-mineral-hi",
    dot: "bg-mineral-hi",
  },
  preference: {
    pill: "border-line-strong bg-soot text-stone",
    dot: "bg-stone",
  },
};

export function TypeBadge({
  type,
  size = "md",
  showLabel = true,
  className,
}: TypeBadgeProps) {
  const style = TYPE_STYLES[type] ?? TYPE_STYLES.fact;
  const label = CONCEPT_TYPES[type]?.label ?? type;

  return (
    <span
      data-type={type}
      className={cn(
        "inline-flex select-none items-center rounded-[8px_2px_8px_2px] border font-medium leading-none",
        size === "sm"
          ? "gap-1.5 px-2.5 py-1 text-[12px]"
          : "gap-1.5 px-2.5 py-1.5 text-[12px]",
        style.pill,
        className
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "flex-none rotate-45 rounded-[1.5px]",
          size === "sm" ? "h-1.5 w-1.5" : "h-1.5 w-1.5",
          style.dot
        )}
      />
      {showLabel ? <span>{label}</span> : null}
    </span>
  );
}
