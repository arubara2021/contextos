import { motion, useReducedMotion } from "framer-motion";
import { useThemeContext } from "../../contexts/ThemeContext";
import type { ThemePreference } from "../../hooks/useTheme";
import { cn } from "../../lib/utils";
import { SPRING_CRISP } from "./MotionPrimitives";

interface ThemeToggleProps {
  variant?: "icon" | "segmented" | "pill";
  className?: string;
}

function SunIcon({ size = 16 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
    </svg>
  );
}

function MoonIcon({ size = 16 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
    </svg>
  );
}

function MonitorIcon({ size = 15 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="2" y="3" width="20" height="14" rx="2" />
      <path d="M8 21h8M12 17v4" />
    </svg>
  );
}

const SEGMENTS: Array<{ value: ThemePreference; label: string }> = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "system", label: "System" },
];

export function ThemeToggle({ variant = "icon", className }: ThemeToggleProps) {
  const { preference, theme, isDark, setTheme, toggle } = useThemeContext();
  const reduced = useReducedMotion();

  if (variant === "segmented") {
    return (
      <div
        role="radiogroup"
        aria-label="Color theme"
        className={cn(
          "relative inline-flex items-center gap-0.5 rounded-[10px] border border-line-strong bg-soot p-1",
          className
        )}
      >
        {SEGMENTS.map((seg) => {
          const active = preference === seg.value;
          return (
            <button
              key={seg.value}
              type="button"
              role="radio"
              aria-checked={active}
              aria-label={`${seg.label} theme`}
              onClick={() => setTheme(seg.value)}
              className={cn(
                "group relative inline-flex h-[32px] select-none items-center gap-1.5 rounded-[7px] px-3 text-[12.5px] font-medium transition-colors duration-150 touch-manipulation active:scale-[0.98]",
                active ? "text-[var(--btn-primary-fg)] font-semibold" : "text-stone hover:text-bone"
              )}
            >
              {active && (
                <motion.span
                  layoutId="theme-segment-pill"
                  aria-hidden="true"
                  transition={reduced ? { duration: 0 } : SPRING_CRISP}
                  className="absolute inset-0 rounded-[7px] bg-[image:var(--btn-primary-bg)] shadow-soft"
                />
              )}
              <span className="relative z-10 inline-flex items-center gap-1.5">
                {seg.value === "light" ? (
                  <SunIcon size={13} />
                ) : seg.value === "dark" ? (
                  <MoonIcon size={13} />
                ) : (
                  <MonitorIcon size={13} />
                )}
                <span>{seg.label}</span>
              </span>
            </button>
          );
        })}
      </div>
    );
  }

  if (variant === "pill") {
    return (
      <button
        type="button"
        onClick={toggle}
        aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
        title={isDark ? "Switch to light mode" : "Switch to dark mode"}
        className={cn(
          "btn-orbit btn-orbit--ghost btn-orbit--sm",
          className
        )}
      >
        <span className="opacity-75">
          {isDark ? <MoonIcon size={14} /> : <SunIcon size={14} />}
        </span>
        <span className="whitespace-nowrap">{theme === "dark" ? "Dark" : "Light"}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      title={isDark ? "Switch to light mode" : "Switch to dark mode"}
      className={cn(
        "btn-orbit btn-orbit--quiet btn-orbit--icon btn-orbit--sm",
        className
      )}
    >
      {isDark ? <MoonIcon size={17} /> : <SunIcon size={17} />}
    </button>
  );
}
