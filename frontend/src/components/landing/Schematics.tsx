import { useId, useState } from "react";

/**
 * Bespoke archival cartography SVG artwork & motion for the ContextOS landing page.
 * All continuous motion runs on compositor-friendly transform, opacity, and
 * stroke-dashoffset keyframes, disabled cleanly under prefers-reduced-motion.
 */

interface TopoNode {
  id: string;
  label: string;
  kind: string;
  strength: string;
  x: number;
  y: number;
  size: number;
  primary?: boolean;
}

const TOPO_NODES: TopoNode[] = [
  { id: "core", label: "Retrieval Engine", kind: "Architecture", strength: "98%", x: 320, y: 215, size: 7.5, primary: true },
  { id: "lru", label: "Partitioned LRU", kind: "Decision", strength: "86%", x: 156, y: 146, size: 5 },
  { id: "vec", label: "1024-d Vector Index", kind: "Schema", strength: "94%", x: 486, y: 132, size: 5.5 },
  { id: "decay", label: "Thermal Decay", kind: "Model", strength: "72%", x: 472, y: 312, size: 5 },
  { id: "grpo", label: "GRPO Reranker", kind: "Research", strength: "41%", x: 168, y: 318, size: 4.5 },
  { id: "crdb", label: "CockroachDB Graph", kind: "Storage", strength: "91%", x: 324, y: 84, size: 4.5 },
  { id: "doc", label: "Orders Latency Note", kind: "Source", strength: "64%", x: 96, y: 242, size: 4 },
  { id: "cite", label: "Cited Prompt Budget", kind: "Constraint", strength: "88%", x: 548, y: 224, size: 4 },
];

const TOPO_LINKS: Array<{ from: string; to: string; d: string; delay: string; dur: string }> = [
  { from: "core", to: "lru", d: "M320 215 C265 212 214 176 156 146", delay: "0s", dur: "4.6s" },
  { from: "core", to: "vec", d: "M320 215 C382 210 426 160 486 132", delay: "-1.4s", dur: "5.2s" },
  { from: "core", to: "decay", d: "M320 215 C376 232 424 274 472 312", delay: "-2.3s", dur: "5.8s" },
  { from: "core", to: "grpo", d: "M320 215 C260 236 220 282 168 318", delay: "-0.8s", dur: "6.4s" },
  { from: "core", to: "crdb", d: "M320 215 C312 168 316 126 324 84", delay: "-3.1s", dur: "5.0s" },
  { from: "lru", to: "doc", d: "M156 146 C122 170 108 206 96 242", delay: "-1.9s", dur: "6.2s" },
  { from: "vec", to: "cite", d: "M486 132 C520 156 542 188 548 224", delay: "-2.7s", dur: "5.5s" },
  { from: "lru", to: "crdb", d: "M156 146 C214 114 268 92 324 84", delay: "-0.5s", dur: "6.8s" },
  { from: "crdb", to: "vec", d: "M324 84 C382 88 438 104 486 132", delay: "-3.9s", dur: "5.6s" },
  { from: "grpo", to: "decay", d: "M168 318 C274 352 372 346 472 312", delay: "-1.2s", dur: "7.2s" },
  { from: "doc", to: "grpo", d: "M96 242 C110 278 134 302 168 318", delay: "-4.1s", dur: "6.6s" },
  { from: "cite", to: "decay", d: "M548 224 C536 266 510 296 472 312", delay: "-2.0s", dur: "6.1s" },
];

const STRATA_PATHS = [
  "M-20 356 C95 292 214 344 334 300 C454 256 550 318 660 282 L660 440 L-20 440 Z",
  "M-20 304 C118 242 222 290 352 248 C472 210 554 254 660 220",
  "M-20 250 C96 196 218 232 340 192 C464 150 560 198 660 162",
  "M-20 192 C112 142 228 178 344 138 C462 96 554 146 660 108",
  "M-20 132 C108 86 220 116 336 78 C452 40 556 84 660 46",
];

/**
 * Hero centerpiece: layered felt-contour topography with animated synaptic
 * bezier filaments, traveling light-ink packets, and interactive nodes.
 */
export function MemoryTopography() {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const [activeId, setActiveId] = useState<string>("core");
  const activeNode = TOPO_NODES.find((n) => n.id === activeId) ?? TOPO_NODES[0];

  const isLinked = (from: string, to: string) =>
    from === activeId || to === activeId;

  return (
    <div className="lp-topo">
      <svg
        viewBox="0 0 640 420"
        className="lp-topo-svg"
        role="img"
        aria-label="Interactive topographic memory field connecting retrieved concepts along curved strata paths."
      >
        <defs>
          <linearGradient id={`strata-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--lp-brass)" stopOpacity="0.11" />
            <stop offset="100%" stopColor="var(--lp-brass)" stopOpacity="0.0" />
          </linearGradient>
          <radialGradient id={`glow-${uid}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="var(--lp-brass)" stopOpacity="0.22" />
            <stop offset="55%" stopColor="var(--lp-brass)" stopOpacity="0.05" />
            <stop offset="100%" stopColor="var(--lp-brass)" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`filament-${uid}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="var(--lp-brass)" stopOpacity="0" />
            <stop offset="50%" stopColor="var(--lp-brass)" stopOpacity="0.95" />
            <stop offset="100%" stopColor="var(--lp-ink)" stopOpacity="0.2" />
          </linearGradient>
        </defs>

        {/* Quiet radial warmth centered on the active memory node */}
        <circle
          cx={activeNode.x}
          cy={activeNode.y}
          r="156"
          fill={`url(#glow-${uid})`}
          className="lp-topo-aura"
        />

        {/* Organic layered felt-contour elevation strata */}
        <path
          d={STRATA_PATHS[0]}
          fill={`url(#strata-${uid})`}
          className="lp-topo-band"
        />
        {STRATA_PATHS.slice(1).map((d, idx) => (
          <path
            key={idx}
            d={d}
            fill="none"
            stroke="var(--lp-line-strong)"
            strokeWidth={idx === 1 ? "1.15" : "0.85"}
            strokeOpacity={0.32 + idx * 0.08}
            className="lp-topo-contour"
            style={{ animationDelay: `${idx * 0.14}s` }}
          />
        ))}

        {/* Fine precision coordinate arcs centered on core */}
        <g stroke="var(--lp-ink)" strokeOpacity="0.08" fill="none">
          <ellipse cx="320" cy="215" rx="188" ry="118" strokeDasharray="2 7" />
          <ellipse cx="320" cy="215" rx="108" ry="68" />
        </g>

        {/* Base synaptic spline curves */}
        {TOPO_LINKS.map((link) => {
          const hot = isLinked(link.from, link.to);
          return (
            <g key={`${link.from}-${link.to}`}>
              <path
                d={link.d}
                fill="none"
                stroke={hot ? "var(--lp-brass)" : "var(--lp-ink)"}
                strokeOpacity={hot ? 0.62 : 0.16}
                strokeWidth={hot ? 1.5 : 1}
                className="lp-topo-link"
              />
              <path
                d={link.d}
                fill="none"
                pathLength={100}
                stroke={hot ? "var(--lp-brass)" : "var(--lp-ink)"}
                strokeOpacity={hot ? 0.95 : 0.35}
                strokeWidth={hot ? 2 : 1.15}
                strokeLinecap="round"
                strokeDasharray="10 90"
                className="lp-topo-pulse"
                style={{
                  animationDelay: link.delay,
                  animationDuration: link.dur,
                }}
              />
            </g>
          );
        })}

        {/* Interactive coordinate nodes */}
        {TOPO_NODES.map((node) => {
          const active = node.id === activeId;
          const connected = TOPO_LINKS.some(
            (l) =>
              (l.from === activeId && l.to === node.id) ||
              (l.to === activeId && l.from === node.id)
          );
          const lit = active || connected;
          return (
            <g
              key={node.id}
              transform={`translate(${node.x} ${node.y})`}
              className="lp-topo-node"
              tabIndex={0}
              role="button"
              aria-label={`${node.label}, ${node.kind}, strength ${node.strength}`}
              aria-pressed={active}
              onMouseEnter={() => setActiveId(node.id)}
              onFocus={() => setActiveId(node.id)}
              onClick={() => setActiveId(node.id)}
            >
              <circle r="22" fill="transparent" />
              {active && (
                <circle
                  r={node.size + 11}
                  fill="none"
                  stroke="var(--lp-brass)"
                  strokeOpacity="0.6"
                  strokeWidth="1"
                  className="lp-topo-ripple"
                />
              )}
              <circle
                r={node.size + (active ? 5 : 3)}
                fill="var(--lp-surface-canvas)"
                stroke={active ? "var(--lp-brass)" : "var(--lp-ink)"}
                strokeOpacity={active ? 0.9 : lit ? 0.42 : 0.22}
                strokeWidth="1.2"
              />
              <circle
                r={node.size * 0.62}
                fill={active || node.primary ? "var(--lp-brass)" : "var(--lp-ink)"}
                fillOpacity={lit ? 0.96 : 0.45}
              />
              <text
                y={node.y > 290 ? node.size + 19 : -(node.size + 12)}
                textAnchor="middle"
                className={`lp-topo-label${active ? " is-active" : ""}`}
              >
                {node.label}
              </text>
            </g>
          );
        })}
      </svg>

      {/* Quiet bottom coordinate readout anchored inside the frame */}
      <div className="lp-topo-readout" aria-live="polite">
        <div className="lp-topo-readout-main">
          <span className="lp-topo-readout-dot" aria-hidden="true" />
          <span className="lp-topo-readout-title">{activeNode.label}</span>
          <span className="lp-topo-readout-kind">{activeNode.kind}</span>
        </div>
        <div className="lp-topo-readout-meta">
          <span>Strength</span>
          <strong>{activeNode.strength}</strong>
        </div>
      </div>
    </div>
  );
}

/**
 * Smooth organic horizon seam echoing the layered felt-and-parchment curve
 * from the brand reference. Zero sharp corners, zero boxed borders.
 */
export function HorizonSeam({
  fill = "var(--lp-navy-band)",
  flip = false,
  className = "",
}: {
  fill?: string;
  flip?: boolean;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 1440 84"
      preserveAspectRatio="none"
      aria-hidden="true"
      className={`lp-horizon-seam${flip ? " is-flip" : ""}${className ? ` ${className}` : ""}`}
    >
      <path
        d="M0 54 C280 8 560 78 860 34 C1120 -2 1280 46 1440 28 L1440 84 L0 84 Z"
        fill={fill}
      />
      <path
        d="M0 54 C280 8 560 78 860 34 C1120 -2 1280 46 1440 28"
        fill="none"
        stroke="var(--lp-brass)"
        strokeOpacity="0.34"
        strokeWidth="1.2"
      />
    </svg>
  );
}

/**
 * Vertical editorial signal spine running alongside the 4-stage pipeline.
 */
export function PipelineSpine() {
  const nodes = [24, 124, 224, 324];
  return (
    <svg
      viewBox="0 0 28 348"
      fill="none"
      aria-hidden="true"
      className="lp-spine"
    >
      <line
        x1="14"
        y1="24"
        x2="14"
        y2="324"
        stroke="var(--lp-line-strong)"
        strokeWidth="1"
      />
      <line
        x1="14"
        y1="24"
        x2="14"
        y2="324"
        pathLength={100}
        stroke="var(--lp-brass)"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeDasharray="16 84"
        className="lp-spine-flow"
      />
      {nodes.map((y, idx) => (
        <g key={y} transform={`translate(14 ${y})`}>
          <circle r="7" fill="var(--lp-surface-canvas)" stroke="var(--lp-line-strong)" strokeWidth="1.2" />
          <circle
            r="2.8"
            fill={idx === 0 || idx === 3 ? "var(--lp-brass)" : "var(--lp-ink)"}
            className="lp-spine-dot"
            style={{ animationDelay: `${idx * 0.4}s` }}
          />
        </g>
      ))}
    </svg>
  );
}

/**
 * Compact architectural monoline micro-diagrams for the three engine specs
 * (replaces generic gradient-striped metric boxes).
 */
export function EngineMicroDiagram({
  kind,
}: {
  kind: "vector" | "hybrid" | "decay";
}) {
  if (kind === "vector") {
    return (
      <svg viewBox="0 0 88 54" fill="none" aria-hidden="true" className="lp-eng-svg">
        <g stroke="var(--lp-ink)" strokeOpacity="0.28" strokeWidth="1">
          <path d="M44 6 L72 20 L44 34 L16 20 Z" />
          <path d="M16 20 L16 36 L44 50 L72 36 L72 20" />
          <line x1="44" y1="34" x2="44" y2="50" />
        </g>
        <path
          d="M44 6 L72 20 L44 34 L16 20 Z"
          pathLength={100}
          stroke="var(--lp-brass)"
          strokeWidth="1.4"
          strokeDasharray="24 76"
          className="lp-eng-flow"
        />
        <circle cx="44" cy="20" r="2.6" fill="var(--lp-brass)" />
        <line x1="44" y1="20" x2="62" y2="15" stroke="var(--lp-brass)" strokeOpacity="0.6" strokeWidth="1" />
        <circle cx="62" cy="15" r="2" fill="var(--lp-ink)" />
      </svg>
    );
  }

  if (kind === "hybrid") {
    return (
      <svg viewBox="0 0 88 54" fill="none" aria-hidden="true" className="lp-eng-svg">
        <g stroke="var(--lp-ink)" strokeOpacity="0.24" strokeWidth="1">
          <path d="M6 12 C28 12 36 27 58 27" />
          <path d="M6 27 L58 27" />
          <path d="M6 42 C28 42 36 27 58 27" />
        </g>
        <path
          d="M6 12 C28 12 36 27 58 27 L80 27"
          pathLength={100}
          stroke="var(--lp-brass)"
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeDasharray="20 80"
          className="lp-eng-flow"
        />
        <circle cx="6" cy="12" r="2.2" fill="var(--lp-ink)" fillOpacity="0.65" />
        <circle cx="6" cy="27" r="2.2" fill="var(--lp-ink)" fillOpacity="0.65" />
        <circle cx="6" cy="42" r="2.2" fill="var(--lp-ink)" fillOpacity="0.65" />
        <circle cx="58" cy="27" r="3.4" fill="var(--lp-surface-canvas)" stroke="var(--lp-brass)" strokeWidth="1.4" />
        <circle cx="80" cy="27" r="2.8" fill="var(--lp-brass)" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 88 54" fill="none" aria-hidden="true" className="lp-eng-svg">
      <line x1="6" y1="44" x2="82" y2="44" stroke="var(--lp-ink)" strokeOpacity="0.18" strokeWidth="1" />
      <path
        d="M8 10 C20 28 40 38 80 42"
        stroke="var(--lp-ink)"
        strokeOpacity="0.28"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      <path
        d="M8 10 C20 28 40 38 80 42"
        pathLength={100}
        stroke="var(--lp-brass)"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeDasharray="28 72"
        className="lp-eng-flow"
      />
      <circle cx="8" cy="10" r="2.8" fill="var(--lp-brass)" />
      <circle cx="44" cy="34" r="2.2" fill="var(--lp-ink)" fillOpacity="0.7" />
    </svg>
  );
}

/**
 * Precision-drafted geometric memory aperture for the live sandbox band.
 * Replaces the old 3D glossy blue sphere with clean monoline compass arcs,
 * counter-rotating ticks, and a calm warm-brass focal point.
 */
export function MemoryAperture() {
  const ticks = Array.from({ length: 24 }, (_, i) => i * 15);
  return (
    <div className="lp-aperture-wrap" aria-hidden="true">
      <svg viewBox="0 0 180 180" fill="none" className="lp-aperture-svg">
        {/* Outer static degree ring */}
        <circle cx="90" cy="90" r="80" stroke="rgba(226,209,189,0.16)" strokeWidth="1" />
        <g className="lp-aperture-rot-slow">
          {ticks.map((deg) => {
            const major = deg % 90 === 0;
            return (
              <line
                key={deg}
                x1="90"
                y1={major ? "6" : "10"}
                x2="90"
                y2={major ? "18" : "15"}
                stroke={major ? "#c8a97e" : "rgba(226,209,189,0.34)"}
                strokeWidth={major ? "1.4" : "1"}
                transform={`rotate(${deg} 90 90)`}
              />
            );
          })}
        </g>

        {/* Counter-rotating precision horizon arcs */}
        <g className="lp-aperture-rot-rev">
          <path
            d="M90 28 A62 62 0 0 1 152 90"
            stroke="#e2d1bd"
            strokeOpacity="0.65"
            strokeWidth="1.2"
            strokeLinecap="round"
          />
          <path
            d="M90 152 A62 62 0 0 1 28 90"
            stroke="#c8a97e"
            strokeOpacity="0.78"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          <circle cx="152" cy="90" r="2.6" fill="#e2d1bd" />
          <circle cx="28" cy="90" r="2.8" fill="#c8a97e" />
        </g>

        {/* Inner architectural octagon & breathing iris */}
        <g className="lp-aperture-breathe">
          <polygon
            points="90,48 120,60 132,90 120,120 90,132 60,120 48,90 60,60"
            stroke="rgba(226,209,189,0.28)"
            strokeWidth="1"
            fill="rgba(200,169,126,0.04)"
          />
          <circle cx="90" cy="90" r="26" stroke="#c8a97e" strokeOpacity="0.52" strokeWidth="1.1" />
        </g>

        {/* Calm center crosshair & brass focal dot */}
        <line x1="72" y1="90" x2="108" y2="90" stroke="rgba(226,209,189,0.22)" strokeWidth="1" />
        <line x1="90" y1="72" x2="90" y2="108" stroke="rgba(226,209,189,0.22)" strokeWidth="1" />
        <circle cx="90" cy="90" r="6" fill="#c8a97e" />
        <circle cx="90" cy="90" r="11" stroke="#c8a97e" strokeOpacity="0.45" strokeWidth="1" className="lp-topo-ripple" />
      </svg>
    </div>
  );
}
