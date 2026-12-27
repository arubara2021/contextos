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
    <div className={cn("flex flex-col gap-1.5", className)}>
      <button
        type="button"
        id={controlId}
        role="checkbox"
        aria-checked={checked}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${controlId}-error` : undefined}
        onClick={() => onChange(!checked)}
        className={cn(
          "flex min-h-[46px] w-full select-none items-start gap-3 rounded-[11px] border px-3.5 py-3 text-left transition-[border-color,background-color,transform] duration-150 ease-out-expo active:scale-[0.99] touch-manipulation",
          error
            ? "border-[#B4233C]/50 bg-[#B4233C]/5 dark:border-[#F28496]/50 dark:bg-[#F28496]/10"
            : checked
              ? "border-[#8C652D]/40 bg-[#8C652D]/10 dark:border-[#C8A97E]/40 dark:bg-[#C8A97E]/15"
              : "border-[#03122B]/15 bg-[#F7F2EA] hover:border-[#03122B]/25 dark:border-[#E2D1BD]/15 dark:bg-[#051329] dark:hover:border-[#E2D1BD]/25"
        )}
      >
        <span
          className={cn(
            "mt-0.5 grid h-5 w-5 flex-none place-items-center rounded-[6px] border transition-colors duration-150",
            checked
              ? "border-[#03122B] bg-[#03122B] text-[#FAF6EF] dark:border-[#C8A97E] dark:bg-[#C8A97E] dark:text-[#020D24]"
              : "border-[#03122B]/25 bg-white text-transparent dark:border-[#E2D1BD]/30 dark:bg-[#0A1D3A]"
          )}
        >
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
                  transition={{ duration: reduced ? 0 : 0.2, ease: EASE_CINEMATIC }}
                />
              </svg>
            )}
          </AnimatePresence>
        </span>

        <span className="text-[13px] leading-snug text-[#344156] dark:text-[#C8BFAE]">
          I agree to the ContextOS{" "}
          {termsUrl ? (
            <a
              href={termsUrl}
              target="_blank"
              rel="noreferrer noopener"
              className="font-medium text-[#03122B] underline decoration-[#8C652D]/45 underline-offset-2 hover:text-[#8C652D] dark:text-[#F4EFE6] dark:decoration-[#C8A97E]/45 dark:hover:text-[#C8A97E]"
              onClick={stopLink}
            >
              Terms
            </a>
          ) : (
            <span className="font-medium text-[#03122B] dark:text-[#F4EFE6]">Terms</span>
          )}{" "}
          and{" "}
          {privacyUrl ? (
            <a
              href={privacyUrl}
              target="_blank"
              rel="noreferrer noopener"
              className="font-medium text-[#03122B] underline decoration-[#8C652D]/45 underline-offset-2 hover:text-[#8C652D] dark:text-[#F4EFE6] dark:decoration-[#C8A97E]/45 dark:hover:text-[#C8A97E]"
              onClick={stopLink}
            >
              Privacy Policy
            </a>
          ) : (
            <span className="font-medium text-[#03122B] dark:text-[#F4EFE6]">
              Privacy Policy
            </span>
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
            transition={{ duration: 0.14, ease: EASE_CINEMATIC }}
            className="text-[12px] font-medium text-[#B4233C] dark:text-[#F28496]"
          >
            {error}
          </motion.span>
        )}
      </AnimatePresence>
    </div>
  );
}
