interface LogoProps {
  size?: number;
  animated?: boolean;
}

/**
 * Cobalt & Porcelain mark — an octagonal memory aperture. The dashed lime
 * orbit rotates and the signal node breathes with pure CSS (transform/opacity
 * only, paused for prefers-reduced-motion).
 */
export function Logo({ size = 34 }: LogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      className="logo-mark"
      aria-label="ContextOS"
      role="img"
    >
      {/* Notched octagon frame */}
      <path
        d="M21 6.5h22l14.5 14.5v22L43 57.5H21L6.5 43V21Z"
        stroke="var(--ember)"
        strokeOpacity="0.3"
        strokeWidth="1.6"
      />
      {/* Rotating dashed lime orbit */}
      <circle
        className="logo-orbit"
        cx="32"
        cy="32"
        r="21"
        stroke="var(--mineral)"
        strokeOpacity="0.7"
        strokeWidth="1.5"
        strokeDasharray="2.5 6"
        strokeLinecap="round"
      />
      {/* Cobalt aperture */}
      <path
        d="M42.5 23.2A15.5 15.5 0 1 0 42.5 40.8"
        stroke="var(--ember)"
        strokeWidth="5"
        strokeLinecap="round"
      />
      {/* Signal node */}
      <rect
        className="logo-node"
        x="42.5"
        y="27.5"
        width="9"
        height="9"
        rx="2.4"
        fill="var(--signal)"
        stroke="var(--mineral-deep)"
        strokeWidth="1.2"
      />
      <circle cx="32" cy="32" r="3.1" fill="var(--ember)" />
    </svg>
  );
}
