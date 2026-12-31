import {
  useMemo,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from "framer-motion";
import { Link } from "react-router-dom";
import { Logo } from "../shared/Logo";
import { EASE_CINEMATIC } from "../shared/MotionPrimitives";

interface AuthBrandSceneProps {
  title: ReactNode;
  subtitle: string;
  facts: Array<{ label: string; value: string }>;
}

const NODE_COORDS = [
  { x: 112, y: 158, r: 3.6, delay: false },
  { x: 260, y: 78, r: 3.2, delay: true },
  { x: 404, y: 164, r: 4.2, delay: false },
  { x: 432, y: 318, r: 3.2, delay: true },
  { x: 344, y: 424, r: 3.8, delay: false },
  { x: 156, y: 404, r: 3.4, delay: true },
  { x: 86, y: 294, r: 3.0, delay: false },
];

const FILAMENTS = [
  "M 112 158 Q 186 196 260 260",
  "M 260 78 Q 274 168 260 260",
  "M 404 164 Q 332 214 260 260",
  "M 432 318 Q 348 292 260 260",
  "M 344 424 Q 302 342 260 260",
  "M 156 404 Q 204 334 260 260",
  "M 86 294 Q 172 280 260 260",
];

const PERIMETER_ARCS = [
  "M 112 158 Q 184 96 260 78",
  "M 260 78 Q 348 98 404 164",
  "M 404 164 Q 442 238 432 318",
  "M 344 424 Q 248 452 156 404",
  "M 156 404 Q 98 358 86 294",
];

function buildDegreeTicks(cx: number, cy: number, radius: number, count: number) {
  const ticks: Array<{ x1: number; y1: number; x2: number; y2: number; major: boolean }> = [];
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2;
    const major = i % 6 === 0;
    const inner = radius - (major ? 9 : 4.5);
    ticks.push({
      x1: cx + Math.cos(angle) * inner,
      y1: cy + Math.sin(angle) * inner,
      x2: cx + Math.cos(angle) * radius,
      y2: cy + Math.sin(angle) * radius,
      major,
    });
  }
  return ticks;
}

/**
 * Compact lamplit astrolabe for the mobile cabinet band. Constant dark
 * material, so it draws from the local --au-* aliases.
 */
export function ArchivalAstrolabeMini({ className = "" }: { className?: string }) {
  const ticks = useMemo(() => buildDegreeTicks(120, 120, 102, 36), []);

  return (
    <svg viewBox="0 0 240 240" fill="none" className={className} aria-hidden="true">
      <circle cx="120" cy="120" r="112" stroke="rgb(var(--au-paper) / 0.09)" strokeWidth="0.9" />
      <circle
        cx="120"
        cy="120"
        r="84"
        stroke="rgb(var(--au-brass) / 0.24)"
        strokeWidth="0.9"
        strokeDasharray="3 7"
      />
      <g className="auth-mini-orbit">
        {ticks.map((t, i) => (
          <line
            key={i}
            x1={t.x1}
            y1={t.y1}
            x2={t.x2}
            y2={t.y2}
            stroke={
              t.major
                ? "rgb(var(--au-brass) / 0.62)"
                : "rgb(var(--au-paper) / 0.17)"
            }
            strokeWidth={t.major ? 1.1 : 0.7}
          />
        ))}
        <circle cx="120" cy="18" r="2.4" fill="rgb(var(--au-brass))" />
      </g>
      <circle
        cx="120"
        cy="120"
        r="30"
        fill="rgb(var(--au-brass) / 0.08)"
        stroke="rgb(var(--au-brass) / 0.5)"
        strokeWidth="1"
      />
      <circle cx="120" cy="120" r="20" stroke="rgb(var(--au-paper) / 0.18)" strokeWidth="0.8" />
      <path
        d="M 120 107 L 123.4 116.6 L 133 120 L 123.4 123.4 L 120 133 L 116.6 123.4 L 107 120 L 116.6 116.6 Z"
        fill="rgb(var(--au-paper))"
        opacity="0.94"
      />
      <circle cx="120" cy="120" r="2.8" fill="rgb(var(--au-brass))" />
      <circle cx="120" cy="18" r="2.6" fill="rgb(var(--au-brass))" />
      <circle cx="206" cy="152" r="2.2" fill="rgb(var(--au-paper))" opacity="0.75" />
      <circle cx="52" cy="158" r="2" fill="rgb(var(--au-brass))" opacity="0.8" />
      <path d="M 120 18 Q 124 58 121 88" stroke="rgb(var(--au-brass) / 0.4)" strokeWidth="0.9" />
      <path d="M 206 152 Q 168 136 148 128" stroke="rgb(var(--au-brass) / 0.38)" strokeWidth="0.9" />
    </svg>
  );
}

/**
 * Desktop brand stage: an engraved lamplit orrery on a constant night cabinet,
 * closing with an editorial title, lede and a three-fact ledger.
 */
export function AuthBrandScene({ title, subtitle, facts }: AuthBrandSceneProps) {
  const reduced = useReducedMotion();
  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const sx = useSpring(px, { stiffness: 80, damping: 20, mass: 0.55 });
  const sy = useSpring(py, { stiffness: 80, damping: 20, mass: 0.55 });

  const outerTicks = useMemo(() => buildDegreeTicks(260, 260, 214, 72), []);
  const innerTicks = useMemo(() => buildDegreeTicks(260, 260, 150, 36), []);

  const handlePointerMove = (event: ReactPointerEvent<HTMLElement>) => {
    if (reduced || event.pointerType !== "mouse") return;
    const rect = event.currentTarget.getBoundingClientRect();
    const nx = (event.clientX - rect.left) / rect.width - 0.5;
    const ny = (event.clientY - rect.top) / rect.height - 0.5;
    px.set(nx * 14);
    py.set(ny * 14);
  };

  const handlePointerLeave = () => {
    px.set(0);
    py.set(0);
  };

  return (
    <section
      className="auth-stage auth-on-dark"
      aria-label="About ContextOS"
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
    >
      {/* Engraved contour field & registration marks */}
      <svg
        className="auth-stage-field"
        viewBox="0 0 800 900"
        fill="none"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <path
          d="M -60 200 C 170 120 330 268 548 186 S 760 100 860 160"
          stroke="rgb(var(--au-brass) / 0.13)"
          strokeWidth="1"
        />
        <path
          d="M -60 722 C 150 664 342 784 548 694 S 770 628 860 668"
          stroke="rgb(var(--au-paper) / 0.08)"
          strokeWidth="1"
          strokeDasharray="4 9"
        />
        <path
          d="M -60 452 C 180 402 360 502 560 432 S 760 382 860 412"
          stroke="rgb(var(--au-paper) / 0.05)"
          strokeWidth="1"
        />
        <path
          d="M 72 94 V 66 H 100 M 728 94 V 66 H 700 M 72 806 V 834 H 100 M 728 806 V 834 H 700"
          stroke="rgb(var(--au-paper) / 0.2)"
          strokeWidth="1"
        />
      </svg>

      <header className="auth-stage-top">
        <Link to="/" className="auth-stage-mark" aria-label="ContextOS home">
          <Logo size={30} />
          <span>ContextOS</span>
        </Link>
        <span className="auth-stage-tag">Living memory layer</span>
      </header>

      <div className="auth-stage-art">
        <motion.div
          className="auth-orrery"
          style={reduced ? undefined : { x: sx, y: sy }}
          initial={reduced ? false : { opacity: 0, scale: 0.965 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: reduced ? 0 : 1.05, ease: EASE_CINEMATIC }}
        >
          <svg viewBox="0 0 520 520" fill="none" aria-hidden="true">
            <defs>
              <radialGradient id="auth-core-glow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="rgb(var(--au-brass))" stopOpacity="0.26" />
                <stop offset="55%" stopColor="rgb(var(--au-brass))" stopOpacity="0.05" />
                <stop offset="100%" stopColor="rgb(var(--au-brass))" stopOpacity="0" />
              </radialGradient>
            </defs>

            <circle cx="260" cy="260" r="252" fill="url(#auth-core-glow)" />
            <circle cx="260" cy="260" r="238" stroke="rgb(var(--au-paper) / 0.08)" strokeWidth="0.9" />
            <circle cx="260" cy="260" r="196" stroke="rgb(var(--au-brass) / 0.18)" strokeWidth="0.9" />
            <circle
              cx="260"
              cy="260"
              r="164"
              stroke="rgb(var(--au-paper) / 0.12)"
              strokeWidth="0.8"
              strokeDasharray="2 8"
            />
            <circle cx="260" cy="260" r="94" stroke="rgb(var(--au-brass) / 0.16)" strokeWidth="0.8" />

            {/* Cardinal crosshair hairlines */}
            <line x1="260" y1="16" x2="260" y2="504" stroke="rgb(var(--au-paper) / 0.05)" strokeWidth="0.8" />
            <line x1="16" y1="260" x2="504" y2="260" stroke="rgb(var(--au-paper) / 0.05)" strokeWidth="0.8" />

            {/* Outer clockwise degree ring */}
            <g className="auth-orbit-cw">
              {outerTicks.map((t, i) => (
                <line
                  key={`o-${i}`}
                  x1={t.x1}
                  y1={t.y1}
                  x2={t.x2}
                  y2={t.y2}
                  stroke={
                    t.major
                      ? "rgb(var(--au-brass) / 0.62)"
                      : "rgb(var(--au-paper) / 0.16)"
                  }
                  strokeWidth={t.major ? 1.15 : 0.7}
                />
              ))}
              <circle cx="260" cy="34" r="2.8" fill="rgb(var(--au-brass))" />
              <circle cx="486" cy="260" r="2.2" fill="rgb(var(--au-paper))" opacity="0.6" />
            </g>

            {/* Inner counter-clockwise caliper ring */}
            <g className="auth-orbit-ccw">
              <circle
                cx="260"
                cy="260"
                r="154"
                stroke="rgb(var(--au-brass) / 0.24)"
                strokeWidth="0.85"
                strokeDasharray="18 14 4 14"
              />
              {innerTicks.map((t, i) => (
                <line
                  key={`i-${i}`}
                  x1={t.x1}
                  y1={t.y1}
                  x2={t.x2}
                  y2={t.y2}
                  stroke={
                    t.major
                      ? "rgb(var(--au-paper) / 0.42)"
                      : "rgb(var(--au-brass) / 0.2)"
                  }
                  strokeWidth={t.major ? 1 : 0.65}
                />
              ))}
            </g>

            {/* Static perimeter constellation arcs */}
            {PERIMETER_ARCS.map((d, i) => (
              <path
                key={`p-${i}`}
                d={d}
                stroke="rgb(var(--au-paper) / 0.11)"
                strokeWidth="0.9"
                fill="none"
              />
            ))}

            {/* Curved memory filaments with travelling glints */}
            {FILAMENTS.map((d, i) => (
              <g key={`f-${i}`}>
                <path d={d} stroke="rgb(var(--au-brass) / 0.17)" strokeWidth="1" fill="none" />
                <path
                  d={d}
                  pathLength={100}
                  stroke={
                    i % 2 === 0
                      ? "rgb(var(--au-brass))"
                      : "rgb(var(--au-paper))"
                  }
                  strokeWidth="1.4"
                  strokeLinecap="round"
                  fill="none"
                  opacity="0.82"
                  className={
                    i % 2 === 0 ? "auth-filament" : "auth-filament auth-filament--late"
                  }
                />
              </g>
            ))}

            {/* Memory nodes around the orrery */}
            {NODE_COORDS.map((node, i) => (
              <g
                key={`n-${i}`}
                className={node.delay ? "auth-node auth-node--late" : "auth-node"}
              >
                <circle
                  cx={node.x}
                  cy={node.y}
                  r={node.r + 5.5}
                  fill="none"
                  stroke="rgb(var(--au-brass) / 0.28)"
                  strokeWidth="0.85"
                />
                <circle
                  cx={node.x}
                  cy={node.y}
                  r={node.r}
                  fill={i % 2 === 0 ? "rgb(var(--au-brass))" : "rgb(var(--au-paper))"}
                />
              </g>
            ))}

            {/* Central compass medallion */}
            <circle
              cx="260"
              cy="260"
              r="54"
              fill="none"
              stroke="rgb(var(--au-brass) / 0.34)"
              strokeWidth="1"
              className="auth-core-pulse"
            />
            <circle
              cx="260"
              cy="260"
              r="44"
              fill="#0b1211"
              stroke="rgb(var(--au-brass) / 0.78)"
              strokeWidth="1.2"
            />
            <circle cx="260" cy="260" r="34" stroke="rgb(var(--au-paper) / 0.16)" strokeWidth="0.8" />
            {[0, 90, 180, 270].map((deg) => (
              <line
                key={deg}
                x1="260"
                y1="214"
                x2="260"
                y2="208"
                transform={`rotate(${deg} 260 260)`}
                stroke="rgb(var(--au-paper) / 0.5)"
                strokeWidth="1"
              />
            ))}
            <path
              d="M 260 236 L 266 254 L 284 260 L 266 266 L 260 284 L 254 266 L 236 260 L 254 254 Z"
              fill="rgb(var(--au-paper))"
              opacity="0.94"
            />
            <circle cx="260" cy="260" r="3.2" fill="rgb(var(--au-brass))" />
          </svg>
        </motion.div>
      </div>

      <motion.div
        className="auth-stage-copy"
        initial={reduced ? false : { opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{
          duration: reduced ? 0 : 0.72,
          delay: reduced ? 0 : 0.16,
          ease: EASE_CINEMATIC,
        }}
      >
        <p className="auth-stage-title">{title}</p>
        <p className="auth-stage-lede">{subtitle}</p>

        <dl className="auth-stage-facts">
          {facts.map((fact) => (
            <div key={fact.label}>
              <dt>{fact.label}</dt>
              <dd>{fact.value}</dd>
            </div>
          ))}
        </dl>
      </motion.div>
    </section>
  );
}
