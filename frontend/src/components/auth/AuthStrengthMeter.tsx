import { useMemo } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { EASE_CINEMATIC } from "../shared/MotionPrimitives";
import { cn } from "../../lib/utils";

interface AuthStrengthMeterProps {
  password: string;
  showRequirements?: boolean;
  className?: string;
}

const LABELS = ["", "Weak", "Fair", "Good", "Strong", "Vault-grade"];

function scorePassword(password: string): number {
  let score = 0;
  if (password.length >= 8) score += 1;
  if (/[A-Z]/.test(password)) score += 1;
  if (/[a-z]/.test(password)) score += 1;
  if (/[0-9]/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;
  return score;
}

function toneForScore(score: number): "weak" | "fair" | "strong" {
  if (score <= 2) return "weak";
  if (score === 3) return "fair";
  return "strong";
}

export function AuthStrengthMeter({
  password,
  showRequirements = true,
  className = "",
}: AuthStrengthMeterProps) {
  const reduced = useReducedMotion();
  const score = useMemo(() => scorePassword(password), [password]);
  const tone = toneForScore(score);
  const label = password.length > 0 ? LABELS[score] : "Idle";
  const ratio = password.length > 0 ? Math.max(0.1, score / 5) : 0;

  const requirements = [
    { label: "8+ characters", ok: password.length >= 8 },
    { label: "Uppercase", ok: /[A-Z]/.test(password) },
    { label: "Lowercase", ok: /[a-z]/.test(password) },
    { label: "Number", ok: /[0-9]/.test(password) },
  ];

  const toneText =
    tone === "weak"
      ? "text-[#B4233C] dark:text-[#F28496]"
      : tone === "fair"
        ? "text-[#8C652D] dark:text-[#C8A97E]"
        : "text-[#03122B] dark:text-[#F4EFE6]";

  const toneFill =
    tone === "weak"
      ? "bg-[#B4233C] dark:bg-[#F28496]"
      : tone === "fair"
        ? "bg-[#8C652D] dark:bg-[#C8A97E]"
        : "bg-[#03122B] dark:bg-[#C8A97E]";

  return (
    <motion.div
      initial={reduced ? { opacity: 0 } : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduced ? 0.08 : 0.2, ease: EASE_CINEMATIC }}
      className={cn(
        "rounded-[12px] border border-[#03122B]/10 bg-[#F7F2EA] p-3.5 dark:border-[#E2D1BD]/10 dark:bg-[#051329]",
        className
      )}
      aria-live="polite"
    >
      <div className="flex items-center justify-between gap-3">
        <span className="text-[12px] font-medium text-[#525B6C] dark:text-[#9E9487]">
          Password strength
        </span>
        <span className={cn("text-[12px] font-semibold", toneText)}>
          {label}
        </span>
      </div>

      <div
        className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#03122B]/10 dark:bg-[#F4EFE6]/15"
        role="meter"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(ratio * 100)}
        aria-label="Password strength"
      >
        <motion.div
          className={cn("h-full w-full origin-left rounded-full", toneFill)}
          initial={false}
          animate={{ scaleX: ratio }}
          transition={
            reduced
              ? { duration: 0 }
              : { duration: 0.24, ease: EASE_CINEMATIC }
          }
        />
      </div>

      {showRequirements && (
        <div className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-1">
          {requirements.map((requirement) => (
            <span
              key={requirement.label}
              className={cn(
                "inline-flex items-center gap-2 text-[12px] transition-colors duration-150",
                requirement.ok
                  ? "text-[#03122B] dark:text-[#F4EFE6]"
                  : "text-[#525B6C] dark:text-[#9E9487]"
              )}
            >
              <span
                className={cn(
                  "h-1.5 w-1.5 rounded-full transition-colors duration-150",
                  requirement.ok
                    ? "bg-[#8C652D] dark:bg-[#C8A97E]"
                    : "bg-[#03122B]/20 dark:bg-[#E2D1BD]/20"
                )}
              />
              {requirement.label}
            </span>
          ))}
        </div>
      )}
    </motion.div>
  );
}
