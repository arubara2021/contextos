interface LampGlyphProps {
  size?: number;
  className?: string;
}

/**
 * A quiet reading-lamp line drawing used as the masthead emblem for the
 * settings desk and the ignition guide. Stroke-only, inherits currentColor.
 */
export function LampGlyph({ size = 84, className }: LampGlyphProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 96 96"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      {/* shade */}
      <path
        d="M31 36c2.2-13.4 8.4-22 17-22s14.8 8.6 17 22"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
      <path
        d="M26 36.5h44"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
      <path
        d="M48 37v25"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
      <path
        d="M38 66h20M34 78c0-6.6 6.2-12 14-12s14 5.4 14 12"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
      {/* light */}
      <path
        d="M48 43v6M37.5 46.5l-4.5 4.5M58.5 46.5l4.5 4.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        opacity="0.55"
      />
      <circle cx="48" cy="49.5" r="2.4" fill="currentColor" />
      {/* pool of light */}
      <ellipse
        cx="48"
        cy="82"
        rx="25"
        ry="3.6"
        stroke="currentColor"
        strokeWidth="1.2"
        opacity="0.34"
      />
    </svg>
  );
}
