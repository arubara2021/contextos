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
    <div className="field">
      {label && (
        <label className="field-label" htmlFor={inputId}>
          {label}
        </label>
      )}
      <input
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={cn("field-input", error && "is-error", className)}
        {...rest}
      />
      {error ? (
        <span id={describedBy} role="alert" className="field-error">
          {error}
        </span>
      ) : hint ? (
        <span id={describedBy} className="field-hint">
          {hint}
        </span>
      ) : null}
    </div>
  );
}
