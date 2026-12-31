import { useId, useState, type KeyboardEvent } from "react";

/**
 * Bespoke archival cartography & instrument artwork for the landing page.
 * Every stroke uses the local --lp-* role aliases defined on the landing root,
 * so both themes stay in sync. Continuous motion is transform/opacity/dash
 * only and stands down for prefers-reduced-motion.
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
 * Hero centerpiece: an engraved field map of the memory graph. Selecting a
 * node (pointer, click, or keyboard) lights its filaments and updates the
 * catalogue readout beneath the plate.
 */
export function MemoryTopography() {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const [activeId, setActiveId] = useState<string>("core");
  const activeNode = TOPO_NODES.find((n) => n.id === activeId) ?? TOPO_NODES[0];

  const isLinked = (from: string, to: string) => from === activeId || to === activeId;

  const activateOnKey = (event: KeyboardEvent<SVGGElement>, id: string) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      setActiveId(id);
    }
  };

  return (
    <div className="lp-topo">
      <svg
        viewBox="0 0 640 420"
        className="lp-topo-svg"
        role="group"
        aria-label="Engraved memory field connecting retrieved concepts along curved strata. Select a node to inspect it."
      >
        <defs>
          <linearGradient id={`strata-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--lp-brass)" stopOpacity="0.12" />
            <stop offset="100%" stopColor="var(--lp-brass)" stopOpacity="0" />
          </linearGradient>
          <radialGradient id={`glow-${uid}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="var(--lp-brass)" stopOpacity="0.2" />
            <stop offset="55%" stopColor="var(--lp-brass)" stopOpacity="0.05" />
            <stop offset="100%" stopColor="var(--lp-brass)" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Engraver's registration ticks */}
        <g stroke="var(--lp-line-strong)" strokeWidth="1" fill="none" opacity="0.7">
          <path d="M22 34V22h12" />
          <path d="M618 34V22h-12" />
          <path d="M22 386v12h12" />
          <path d="M618 386v12h-12" />
        </g>

        <circle cx={activeNode.x} cy={activeNode.y} r="150" fill={`url(#glow-${uid})`} className="lp-topo-aura" />

        <path d={STRATA_PATHS[0]} fill={`url(#strata-${uid})`} className="lp-topo-band" />
        {STRATA_PATHS.slice(1).map((d, idx) => (
          <path
            key={idx}
            d={d}
            fill="none"
            stroke="var(--lp-ink)"
            strokeWidth={idx === 1 ? "1.1" : "0.8"}
            strokeOpacity={0.14 + idx * 0.035}
            className="lp-topo-contour"
          />
        ))}

        <g stroke="var(--lp-ink)" strokeOpacity="0.1" fill="none">
          <ellipse cx="320" cy="215" rx="190" ry="118" strokeDasharray="2 7" />
          <ellipse cx="320" cy="215" rx="108" ry="68" />
        </g>

        {TOPO_LINKS.map((link) => {
          const hot = isLinked(link.from, link.to);
          return (
            <g key={`${link.from}-${link.to}`}>
              <path
                d={link.d}
                fill="none"
                stroke={hot ? "var(--lp-brass)" : "var(--lp-ink)"}
                strokeOpacity={hot ? 0.66 : 0.18}
                strokeWidth={hot ? 1.5 : 1}
                className="lp-topo-link"
              />
              <path
                d={link.d}
                fill="none"
                pathLength={100}
                stroke={hot ? "var(--lp-brass)" : "var(--lp-ink)"}
                strokeOpacity={hot ? 0.95 : 0.32}
                strokeWidth={hot ? 2 : 1.15}
                strokeLinecap="round"
                strokeDasharray="11 89"
                className="lp-topo-pulse"
                style={{
                  animationDelay: link.delay,
                  animationDuration: link.dur,
                }}
              />
            </g>
          );
        })}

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
              onKeyDown={(event) => activateOnKey(event, node.id)}
            >
              <circle r="24" fill="transparent" />
              <circle
                className="lp-topo-focus"
                r={node.size + 12}
                fill="none"
                stroke="var(--lp-brass)"
                strokeWidth="1.4"
                strokeDasharray="3 3"
              />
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
                r={node.size + (active ? 5.5 : 3.5)}
                fill="var(--lp-paper)"
                stroke={active ? "var(--lp-brass)" : "var(--lp-ink)"}
                strokeOpacity={active ? 0.92 : lit ? 0.44 : 0.24}
                strokeWidth="1.2"
              />
              <circle
                r={node.size * 0.62}
                fill={active || node.primary ? "var(--lp-brass)" : "var(--lp-ink)"}
                fillOpacity={lit ? 0.96 : 0.48}
              />
              <text
                y={node.y > 290 ? node.size + 22 : -(node.size + 13)}
                textAnchor="middle"
                className={`lp-topo-label${active ? " is-active" : ""}`}
              >
                {node.label}
              </text>
            </g>
          );
        })}
      </svg>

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
 * Compact engraving-style diagrams for the three engine specifications.
 */
export function EngineMicroDiagram({
  kind,
}: {
  kind: "vector" | "hybrid" | "decay";
}) {
  if (kind === "vector") {
    return (
      <svg viewBox="0 0 88 54" fill="none" aria-hidden="true" className="lp-eng-svg">
        <g stroke="var(--lp-ink)" strokeOpacity="0.3" strokeWidth="1">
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
        <g stroke="var(--lp-ink)" strokeOpacity="0.28" strokeWidth="1">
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
        <circle cx="58" cy="27" r="3.4" fill="var(--lp-paper)" stroke="var(--lp-brass)" strokeWidth="1.4" />
        <circle cx="80" cy="27" r="2.8" fill="var(--lp-brass)" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 88 54" fill="none" aria-hidden="true" className="lp-eng-svg">
      <line x1="6" y1="44" x2="82" y2="44" stroke="var(--lp-ink)" strokeOpacity="0.2" strokeWidth="1" />
      <path
        d="M8 10 C20 28 40 38 80 42"
        stroke="var(--lp-ink)"
        strokeOpacity="0.32"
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
 * The lamp-lit brass instrument shown in the After Hours sandbox band.
 * Lives on the constant dark palette, so it uses the band's own aliases.
 */
export function MemoryAperture() {
  const ticks = Array.from({ length: 24 }, (_, i) => i * 15);
  return (
    <div className="lp-aperture-wrap" aria-hidden="true">
      <svg viewBox="0 0 180 180" fill="none" className="lp-aperture-svg">
        <defs>
          <radialGradient id="lp-lamp-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="var(--lp-brass)" stopOpacity="0.26" />
            <stop offset="70%" stopColor="var(--lp-brass)" stopOpacity="0.04" />
            <stop offset="100%" stopColor="var(--lp-brass)" stopOpacity="0" />
          </radialGradient>
        </defs>

        <circle cx="90" cy="90" r="86" fill="url(#lp-lamp-glow)" className="lp-aperture-breathe" />
        <circle cx="90" cy="90" r="78" stroke="var(--lp-line)" strokeWidth="1" />

        <g className="lp-aperture-rot-slow">
          {ticks.map((deg) => {
            const major = deg % 90 === 0;
            return (
              <line
                key={deg}
                x1="90"
                y1={major ? "7" : "11"}
                x2="90"
                y2={major ? "18" : "15"}
                stroke={major ? "var(--lp-brass)" : "var(--lp-line-strong)"}
                strokeWidth={major ? "1.4" : "1"}
                transform={`rotate(${deg} 90 90)`}
              />
            );
          })}
        </g>

        <g className="lp-aperture-rot-rev">
          <path
            d="M90 32 A58 58 0 0 1 148 90"
            stroke="var(--lp-ink)"
            strokeOpacity="0.55"
            strokeWidth="1.2"
            strokeLinecap="round"
          />
          <path
            d="M90 148 A58 58 0 0 1 32 90"
            stroke="var(--lp-brass)"
            strokeOpacity="0.85"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          <circle cx="148" cy="90" r="2.4" fill="var(--lp-ink)" />
          <circle cx="32" cy="90" r="2.8" fill="var(--lp-brass)" />
        </g>

        <g className="lp-aperture-iris">
          <polygon
            points="90,48 120,60 132,90 120,120 90,132 60,120 48,90 60,60"
            stroke="var(--lp-line-strong)"
            strokeWidth="1"
            fill="var(--lp-brass)"
            fillOpacity="0.04"
          />
          <circle cx="90" cy="90" r="26" stroke="var(--lp-brass)" strokeOpacity="0.55" strokeWidth="1.1" />
        </g>

        <line x1="72" y1="90" x2="108" y2="90" stroke="var(--lp-line-strong)" strokeWidth="1" />
        <line x1="90" y1="72" x2="90" y2="108" stroke="var(--lp-line-strong)" strokeWidth="1" />
        <circle cx="90" cy="90" r="6" fill="var(--lp-brass)" />
        <circle cx="90" cy="90" r="11" stroke="var(--lp-brass)" strokeOpacity="0.5" strokeWidth="1" className="lp-topo-ripple" />
      </svg>
    </div>
  );
}
