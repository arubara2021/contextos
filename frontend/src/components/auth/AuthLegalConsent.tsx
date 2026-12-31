import type { MouseEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { EASE_CINEMATIC } from "../shared/MotionPrimitives";
import { cn } from "../../lib/utils";

interface AuthLegalConsentProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  error?: string;
  termsUrl?: string;
  privacyUrl?: string;
  id?: string;
  className?: string;
}

export function AuthLegalConsent({
  checked,
  onChange,
  error,
  termsUrl,
  privacyUrl,
  id,
  className = "",
}: AuthLegalConsentProps) {
  const reduced = useReducedMotion();
  const controlId = id ?? "auth-legal-consent";

  const stopLink = (event: MouseEvent<HTMLAnchorElement>) => {
    event.stopPropagation();
  };

  return (
    <div className={cn("auth-consent", className)}>
      <button
        type="button"
        id={controlId}
        role="checkbox"
        aria-checked={checked}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${controlId}-error` : undefined}
        onClick={() => onChange(!checked)}
        className={cn(
          "auth-consent-box",
          checked && "is-checked",
          error && "has-error"
        )}
      >
        <span className="auth-check" aria-hidden="true">
          <AnimatePresence initial={false}>
            {checked && (
              <svg
                viewBox="0 0 24 24"
                width="12"
                height="12"
                fill="none"
                stroke="currentColor"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <motion.path
                  d="m5 12.5 4.5 4.5L19 7.5"
                  initial={reduced ? { pathLength: 1 } : { pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: reduced ? 0 : 0.22, ease: EASE_CINEMATIC }}
                />
              </svg>
            )}
          </AnimatePresence>
        </span>

        <span className="auth-consent-text">
          I agree to the ContextOS{" "}
          {termsUrl ? (
            <a href={termsUrl} target="_blank" rel="noreferrer noopener" onClick={stopLink}>
              Terms
            </a>
          ) : (
            <span>Terms</span>
          )}{" "}
          and{" "}
          {privacyUrl ? (
            <a href={privacyUrl} target="_blank" rel="noreferrer noopener" onClick={stopLink}>
              Privacy Policy
            </a>
          ) : (
            <span>Privacy Policy</span>
          )}
          .
        </span>
      </button>

      <AnimatePresence mode="wait" initial={false}>
        {error && (
          <motion.span
            key="error"
            id={`${controlId}-error`}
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
      </AnimatePresence>
    </div>
  );
}
