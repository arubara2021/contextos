interface NeuralSpinnerProps {
  size?: number;
  label?: string;
}

/**
 * Static constellation mark for loading states. No rotation loop — the calm
 * mark plus the accompanying status line is enough.
 */
export function NeuralSpinner({ size = 48, label }: NeuralSpinnerProps) {
  return (
    <div className="flex flex-col items-center gap-3.5" role="status" aria-live="polite">
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        aria-hidden="true"
      >
        <circle
          cx="32"
          cy="32"
          r="21"
          stroke="var(--line-strong)"
          strokeWidth="1.5"
          strokeDasharray="5 6"
        />
        <path
          d="M32 14.5V26.5M47 40.5l-10-5.5M17 40.5l10-5.5"
          stroke="var(--border-strong)"
          strokeWidth="1.3"
          strokeLinecap="round"
        />
        <circle cx="32" cy="32" r="4.8" fill="var(--ember)" />
        <circle cx="32" cy="11.5" r="3.1" fill="var(--ember-hi)" />
        <circle cx="49.5" cy="42" r="2.7" fill="var(--mineral)" />
        <circle cx="14.5" cy="42" r="2.3" fill="var(--flare)" opacity="0.82" />
      </svg>
      {label && (
        <p className="font-mono text-[12px] font-medium tracking-[0.01em] text-stone">
          {label}
        </p>
      )}
    </div>
  );
}
