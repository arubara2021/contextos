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

  return (
    <motion.div
      initial={reduced ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduced ? 0 : 0.26, ease: EASE_CINEMATIC }}
      className={cn("auth-strength", className)}
      aria-live="polite"
    >
      <div className="auth-strength-head">
        <span>Password strength</span>
        <strong className={`is-${tone}`}>{label}</strong>
      </div>

      <div
        className="auth-strength-bars"
        role="meter"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(ratio * 100)}
        aria-label="Password strength"
      >
        {[0, 1, 2, 3, 4].map((segment) => (
          <span
            key={segment}
            className={cn(
              "auth-strength-seg",
              segment < score && "is-filled",
              `is-${tone}`
            )}
          />
        ))}
      </div>

      {showRequirements && (
        <ul className="auth-strength-reqs">
          {requirements.map((requirement) => (
            <li key={requirement.label} className={cn(requirement.ok && "is-ok")}>
              <span className="auth-req-dot" aria-hidden="true" />
              {requirement.label}
            </li>
          ))}
        </ul>
      )}
    </motion.div>
  );
}
