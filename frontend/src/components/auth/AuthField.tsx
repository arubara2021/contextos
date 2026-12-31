import type { InputHTMLAttributes } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { EASE_CINEMATIC } from "../shared/MotionPrimitives";
import { cn } from "../../lib/utils";

interface AuthFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  hint?: string;
}

export function AuthField({
  label,
  error,
  hint,
  id,
  className,
  ...rest
}: AuthFieldProps) {
  const reduced = useReducedMotion();
  const inputId =
    id ?? `auth-field-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;

  const describedBy = error
    ? `${inputId}-error`
    : hint
      ? `${inputId}-hint`
      : undefined;

  const messageKey = error ? "error" : hint ? "hint" : null;

  return (
    <div className="auth-field">
      <label className="auth-label" htmlFor={inputId}>
        {label}
      </label>

      <div className={cn("auth-control", error && "has-error")}>
        <input
          id={inputId}
          className={cn("auth-input", className)}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          {...rest}
        />
      </div>

      <AnimatePresence mode="wait" initial={false}>
        {messageKey === "error" && (
          <motion.span
            key="error"
            id={`${inputId}-error`}
            role="alert"
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: -3 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduced ? 0.01 : 0.16, ease: EASE_CINEMATIC }}
            className="auth-error"
          >
            {error}
          </motion.span>
        )}
        {messageKey === "hint" && (
          <motion.span
            key="hint"
            id={`${inputId}-hint`}
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: -3 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduced ? 0.01 : 0.16, ease: EASE_CINEMATIC }}
            className="auth-hint"
          >
            {hint}
          </motion.span>
        )}
      </AnimatePresence>
    </div>
  );
}
