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

  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label
        className="text-[12.5px] font-medium text-[#344156] dark:text-[#C8BFAE]"
        htmlFor={inputId}
      >
        {label}
      </label>

      <div
        className={cn(
          "relative overflow-hidden rounded-[11px] border bg-[#F7F2EA] transition-[border-color,box-shadow,background-color] duration-150 ease-out-expo dark:bg-[#051329]",
          error
            ? "border-[#B4233C]/65 ring-2 ring-[#B4233C]/15 dark:border-[#F28496]/65 dark:ring-[#F28496]/15"
            : "border-[#03122B]/15 hover:border-[#03122B]/30 focus-within:border-[#8C652D]/70 focus-within:bg-white focus-within:ring-2 focus-within:ring-[#8C652D]/15 dark:border-[#E2D1BD]/15 dark:hover:border-[#E2D1BD]/30 dark:focus-within:border-[#C8A97E]/70 dark:focus-within:bg-[#07172E] dark:focus-within:ring-[#C8A97E]/15"
        )}
      >
        <input
          id={inputId}
          className={cn(
            "min-h-[44px] w-full bg-transparent px-3.5 py-2.5 text-[16px] font-normal text-[#03122B] outline-none placeholder:text-[#525B6C] sm:text-[14.5px] dark:text-[#F4EFE6] dark:placeholder:text-[#9E9487]",
            className
          )}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          {...rest}
        />
      </div>

      <AnimatePresence mode="wait" initial={false}>
        {error ? (
          <motion.span
            key="error"
            id={`${inputId}-error`}
            role="alert"
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: -3 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14, ease: EASE_CINEMATIC }}
            className="text-[12px] font-medium text-[#B4233C] dark:text-[#F28496]"
          >
            {error}
          </motion.span>
        ) : hint ? (
          <span
            key="hint"
            id={`${inputId}-hint`}
            className="text-[12px] text-[#525B6C] dark:text-[#9E9487]"
          >
            {hint}
          </span>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
