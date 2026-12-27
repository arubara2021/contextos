import type { InputHTMLAttributes } from "react";
import { cn } from "../../lib/utils";

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: string;
  error?: string | null;
}

export function Input({
  label,
  hint,
  error,
  id,
  className = "",
  ...rest
}: InputProps) {
  const inputId =
    id ?? (label ? `input-${label.toLowerCase().replace(/\s+/g, "-")}` : undefined);
  const describedBy = error
    ? `${inputId}-error`
    : hint
      ? `${inputId}-hint`
      : undefined;

  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      {label && (
        <label
          className="text-[12.5px] font-medium text-[#344156] dark:text-[#C8BFAE]"
          htmlFor={inputId}
        >
          {label}
        </label>
      )}
      <input
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={cn(
          "min-h-[42px] w-full min-w-0 rounded-[10px] border bg-[#F7F2EA] px-3.5 py-2 text-[16px] font-normal text-[#03122B] transition-[border-color,box-shadow,background-color] duration-150 ease-out-expo placeholder:text-[#525B6C] focus:bg-white focus:outline-none focus-visible:outline-none sm:text-[14px] dark:bg-[#051329] dark:text-[#F4EFE6] dark:placeholder:text-[#9E9487] dark:focus:bg-[#0A1D3A]",
          error
            ? "border-[#B4233C]/60 focus:border-[#B4233C] focus:ring-2 focus:ring-[#B4233C]/15 dark:border-[#F28496]/60 dark:focus:border-[#F28496] dark:focus:ring-[#F28496]/15"
            : "border-[#03122B]/20 hover:border-[#03122B]/30 focus:border-[#8C652D]/60 focus:ring-2 focus:ring-[#8C652D]/15 dark:border-[#E2D1BD]/20 dark:hover:border-[#E2D1BD]/30 dark:focus:border-[#C8A97E]/60 dark:focus:ring-[#C8A97E]/15",
          className
        )}
        {...rest}
      />
      {error ? (
        <span
          id={describedBy}
          role="alert"
          className="text-[12.5px] font-medium leading-snug text-[#B4233C] dark:text-[#F28496]"
        >
          {error}
        </span>
      ) : hint ? (
        <span id={describedBy} className="text-[12.5px] leading-snug text-[#525B6C] dark:text-[#9E9487]">
          {hint}
        </span>
      ) : null}
    </div>
  );
}
