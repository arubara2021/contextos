import { useMemo, type ReactNode } from "react";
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
  { x: 112, y: 158, r: 3.6, label: "Fact", delay: false },
  { x: 260, y: 78, r: 3.2, label: "Decision", delay: true },
  { x: 404, y: 164, r: 4.2, label: "Concept", delay: false },
  { x: 432, y: 318, r: 3.2, label: "Event", delay: true },
  { x: 344, y: 424, r: 3.8, label: "Source", delay: false },
  { x: 156, y: 404, r: 3.4, label: "Edge", delay: true },
  { x: 86, y: 294, r: 3.0, label: "Note", delay: false },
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

export function ArchivalAstrolabeMini({ className = "" }: { className?: string }) {
  const ticks = useMemo(() => buildDegreeTicks(120, 120, 96, 36), []);

  return (
    <svg
      viewBox="0 0 240 240"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <circle cx="120" cy="120" r="108" stroke="rgba(226,209,189,0.12)" strokeWidth="0.9" />
      <circle
        cx="120"
        cy="120"
        r="76"
        stroke="rgba(200,169,126,0.28)"
        strokeWidth="0.9"
        strokeDasharray="3 7"
      />
      <g
        style={{
          transformBox: "view-box",
          transformOrigin: "120px 120px",
          animation: "auth-spin-cw 64s linear infinite",
        }}
      >
        {ticks.map((t, i) => (
          <line
            key={i}
            x1={t.x1}
            y1={t.y1}
            x2={t.x2}
            y2={t.y2}
            stroke={t.major ? "rgba(200,169,126,0.6)" : "rgba(226,209,189,0.18)"}
            strokeWidth={t.major ? 1.1 : 0.7}
          />
        ))}
      </g>
      <circle cx="120" cy="120" r="26" fill="rgba(200,169,126,0.12)" stroke="rgba(200,169,126,0.55)" strokeWidth="1" />
      <circle cx="120" cy="120" r="6" fill="#C8A97E" />
      <circle cx="120" cy="44" r="3" fill="#F4EFE6" />
      <circle cx="186" cy="158" r="3" fill="#C8A97E" />
      <circle cx="56" cy="152" r="2.6" fill="#E2D1BD" opacity="0.8" />
      <path d="M 120 44 Q 124 82 120 94" stroke="rgba(200,169,126,0.45)" strokeWidth="0.9" />
      <path d="M 186 158 Q 156 140 142 132" stroke="rgba(200,169,126,0.45)" strokeWidth="0.9" />
      <path d="M 56 152 Q 86 138 98 130" stroke="rgba(226,209,189,0.35)" strokeWidth="0.9" />
    </svg>
  );
}

export function AuthBrandScene({
  title,
  subtitle,
  facts,
}: AuthBrandSceneProps) {
  const reduced = useReducedMotion();
  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const sx = useSpring(px, { stiffness: 90, damping: 20, mass: 0.5 });
  const sy = useSpring(py, { stiffness: 90, damping: 20, mass: 0.5 });

  const outerTicks = useMemo(() => buildDegreeTicks(260, 260, 212, 72), []);
  const innerTicks = useMemo(() => buildDegreeTicks(260, 260, 146, 36), []);

  const handlePointerMove = (event: React.PointerEvent<HTMLElement>) => {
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
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className="auth-stage sticky top-0 flex h-[100dvh] flex-col justify-between overflow-hidden px-10 py-9 xl:px-14 xl:py-11"
    >
      {/* Delicate ambient topographic contour field */}
      <svg
        className="pointer-events-none absolute inset-0 h-full w-full opacity-50"
        viewBox="0 0 800 900"
        fill="none"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <path
          d="M -60 190 C 180 120, 340 260, 560 180 S 780 90, 860 150"
          stroke="rgba(200,169,126,0.14)"
          strokeWidth="1"
        />
        <path
          d="M -60 720 C 160 660, 350 780, 560 690 S 780 620, 860 660"
          stroke="rgba(226,209,189,0.1)"
          strokeWidth="1"
          strokeDasharray="4 9"
        />
        <line x1="0" y1="450" x2="800" y2="450" stroke="rgba(226,209,189,0.04)" strokeWidth="1" />
        <line x1="400" y1="0" x2="400" y2="900" stroke="rgba(226,209,189,0.04)" strokeWidth="1" />
      </svg>

      {/* Top wordmark */}
      <div className="relative z-10 flex items-center justify-between">
        <Link to="/" className="auth-logo-inv inline-flex items-center gap-3">
          <Logo size={30} />
          <span className="font-display text-[21px] font-semibold tracking-[-0.025em] text-[#F4EFE6]">
            ContextOS
          </span>
        </Link>
        <span className="text-[12px] text-[#9E9487]">Living memory layer</span>
      </div>

      {/* Centerpiece animated Archival Astrolabe */}
      <div className="relative z-10 my-auto flex items-center justify-center py-4">
        <motion.div
          style={reduced ? undefined : { x: sx, y: sy }}
          className="relative w-full max-w-[440px] xl:max-w-[480px]"
        >
          <svg viewBox="0 0 520 520" fill="none" className="w-full" aria-hidden="true">
            <defs>
              <radialGradient id="auth-core-glow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="rgba(200,169,126,0.28)" />
                <stop offset="55%" stopColor="rgba(200,169,126,0.05)" />
                <stop offset="100%" stopColor="rgba(2,13,36,0)" />
              </radialGradient>
            </defs>

            <circle cx="260" cy="260" r="236" fill="url(#auth-core-glow)" />
            <circle cx="260" cy="260" r="228" stroke="rgba(226,209,189,0.09)" strokeWidth="0.9" />
            <circle cx="260" cy="260" r="184" stroke="rgba(200,169,126,0.16)" strokeWidth="0.9" />
            <circle cx="260" cy="260" r="110" stroke="rgba(226,209,189,0.12)" strokeWidth="0.8" strokeDasharray="2 7" />

            {/* Cardinal crosshair hairlines */}
            <line x1="260" y1="22" x2="260" y2="498" stroke="rgba(226,209,189,0.06)" strokeWidth="0.8" />
            <line x1="22" y1="260" x2="498" y2="260" stroke="rgba(226,209,189,0.06)" strokeWidth="0.8" />

            {/* Outer clockwise brass degree ring */}
            <g className="auth-orbit-cw">
              {outerTicks.map((t, i) => (
                <line
                  key={`o-${i}`}
                  x1={t.x1}
                  y1={t.y1}
                  x2={t.x2}
                  y2={t.y2}
                  stroke={t.major ? "rgba(200,169,126,0.58)" : "rgba(226,209,189,0.18)"}
                  strokeWidth={t.major ? 1.15 : 0.7}
                />
              ))}
              <circle cx="260" cy="48" r="2.8" fill="#C8A97E" />
              <circle cx="472" cy="260" r="2.2" fill="#E2D1BD" opacity="0.65" />
            </g>

            {/* Inner counter-clockwise precision caliper ring */}
            <g className="auth-orbit-ccw">
              <circle
                cx="260"
                cy="260"
                r="146"
                stroke="rgba(200,169,126,0.22)"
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
                  stroke={t.major ? "rgba(244,239,230,0.55)" : "rgba(200,169,126,0.18)"}
                  strokeWidth={t.major ? 1 : 0.65}
                />
              ))}
            </g>

            {/* Static perimeter constellation arcs */}
            {PERIMETER_ARCS.map((d, i) => (
              <path
                key={`p-${i}`}
                d={d}
                stroke="rgba(226,209,189,0.12)"
                strokeWidth="0.9"
                fill="none"
              />
            ))}

            {/* Curved memory filaments + travelling brass signal pulses */}
            {FILAMENTS.map((d, i) => (
              <g key={`f-${i}`}>
                <path
                  d={d}
                  stroke="rgba(200,169,126,0.18)"
                  strokeWidth="1"
                  fill="none"
                />
                <path
                  d={d}
                  stroke={i % 2 === 0 ? "#C8A97E" : "#F4EFE6"}
                  strokeWidth="1.4"
                  strokeLinecap="round"
                  fill="none"
                  opacity="0.82"
                  className={i % 2 === 0 ? "auth-filament" : "auth-filament-delay"}
                />
              </g>
            ))}

            {/* Memory nodes around the astrolabe */}
            {NODE_COORDS.map((node, i) => (
              <g
                key={`n-${i}`}
                className={node.delay ? "auth-node-breathe-slow" : "auth-node-breathe"}
              >
                <circle
                  cx={node.x}
                  cy={node.y}
                  r={node.r + 5}
                  fill="none"
                  stroke="rgba(200,169,126,0.28)"
                  strokeWidth="0.85"
                />
                <circle
                  cx={node.x}
                  cy={node.y}
                  r={node.r}
                  fill={i % 2 === 0 ? "#C8A97E" : "#F4EFE6"}
                />
              </g>
            ))}

            {/* Central compass medallion */}
            <circle
              cx="260"
              cy="260"
              r="46"
              fill="none"
              stroke="rgba(200,169,126,0.35)"
              strokeWidth="1"
              className="auth-core-pulse"
            />
            <circle
              cx="260"
              cy="260"
              r="34"
              fill="#07172E"
              stroke="#C8A97E"
              strokeWidth="1.25"
            />
            <circle
              cx="260"
              cy="260"
              r="24"
              fill="none"
              stroke="rgba(226,209,189,0.22)"
              strokeWidth="0.8"
            />
            <path
              d="M 260 241 L 265 255 L 279 260 L 265 265 L 260 279 L 255 265 L 241 260 L 255 255 Z"
              fill="#F4EFE6"
              opacity="0.92"
            />
            <circle cx="260" cy="260" r="3.2" fill="#C8A97E" />
          </svg>
        </motion.div>
      </div>

      {/* Bottom open editorial copy — zero card box */}
      <motion.div
        initial={reduced ? { opacity: 1 } : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reduced ? 0 : 0.45, ease: EASE_CINEMATIC }}
        className="relative z-10 max-w-[500px]"
      >
        <h1 className="font-display text-[clamp(30px,3vw,42px)] font-semibold leading-[1.08] tracking-[-0.03em] text-[#F4EFE6] text-balance">
          {title}
        </h1>
        <p className="mt-3 max-w-[46ch] text-[14.5px] leading-relaxed text-[#C8BFAE]">
          {subtitle}
        </p>

        <div className="mt-6 grid grid-cols-3 gap-4 border-t border-[#E2D1BD]/15 pt-4">
          {facts.map((fact) => (
            <div key={fact.label} className="min-w-0">
              <p className="font-display text-[15px] font-semibold text-[#F4EFE6] tabular-nums">
                {fact.value}
              </p>
              <p className="mt-0.5 text-[12px] text-[#9E9487]">{fact.label}</p>
            </div>
          ))}
        </div>
      </motion.div>
    </section>
  );
}
