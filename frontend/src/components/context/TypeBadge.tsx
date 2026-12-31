import { CONCEPT_TYPES } from "../../constants";
import { cn } from "../../lib/utils";
import type { ConceptType } from "../../types";

interface TypeBadgeProps {
  type: ConceptType;
  size?: "sm" | "md";
  showLabel?: boolean;
  className?: string;
}

export function TypeBadge({
  type,
  size = "md",
  showLabel = true,
  className,
}: TypeBadgeProps) {
  const label = CONCEPT_TYPES[type]?.label ?? type;

  return (
    <span
      data-type={type}
      className={cn("arc-type", size === "sm" && "arc-type--sm", className)}
    >
      <span aria-hidden="true" className="arc-type-dot" />
      {showLabel ? <span>{label}</span> : null}
    </span>
  );
}
