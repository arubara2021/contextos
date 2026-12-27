import { useState } from "react";
import { Icon } from "../shared/Icon";
import { cn } from "../../lib/utils";

interface ReigniteButtonProps {
  onReignite: () => void | Promise<void>;
  disabled?: boolean;
  size?: "sm" | "md";
  full?: boolean;
}

export function ReigniteButton({
  onReignite,
  disabled = false,
  size = "md",
  full = false,
}: ReigniteButtonProps) {
  const [firing, setFiring] = useState(false);

  const handleClick = async () => {
    if (disabled || firing) return;
    setFiring(true);
    try {
      await onReignite();
    } finally {
      window.setTimeout(() => setFiring(false), 750);
    }
  };

  return (
    <button
      type="button"
      className={cn(
        "btn-orbit btn-orbit--primary",
        size === "sm" && "btn-orbit--sm",
        full && "flex-1"
      )}
      onClick={() => void handleClick()}
      disabled={disabled || firing}
      aria-busy={firing || undefined}
      title="Boost this memory back to full strength"
    >
      <Icon
        name="refresh"
        size={size === "sm" ? 13 : 15}
        className={firing ? "motion-safe:animate-spin" : undefined}
      />
      <span>{firing ? "Reigniting…" : "Reignite"}</span>
    </button>
  );
}
