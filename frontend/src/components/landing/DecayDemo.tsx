import { useId, useMemo, useState } from "react";
import { cn } from "../../lib/utils";
import { Icon } from "../shared/Icon";

interface MemoryItem {
  label: string;
  kind: string;
  lastSeen: string;
  rate: number;
  strength: number;
}

const INITIAL: MemoryItem[] = [
  { label: "Group Relative Policy Optimization", kind: "Fact", lastSeen: "recalled today", rate: 0.1, strength: 0.94 },
  { label: "Switched the cache to a partitioned LRU", kind: "Decision", lastSeen: "2 days idle", rate: 0.2, strength: 0.58 },
  { label: "Repeated read on the orders endpoint", kind: "Problem", lastSeen: "6 days idle", rate: 0.34, strength: 0.3 },
  { label: "That onboarding call from March", kind: "Event", lastSeen: "3 weeks idle", rate: 0.5, strength: 0.08 },
];

const W = 600;
const H = 264;
const PL = 36;
const PR = 18;
const PT = 22;
const PB = 32;
const IW = W - PL - PR;
const IH = H - PT - PB;

const xAt = (day: number) => PL + (day / 30) * IW;
const yAt = (s: number) => PT + (1 - Math.max(0, Math.min(1, s))) * IH;

function dayOf(strength: number, rate: number): number {
  const s = Math.max(0.02, Math.min(0.96, strength));
  const d = Math.log(s / 0.96) / Math.log(1 - rate);
  return Math.max(0, Math.min(30, Number.isFinite(d) ? d : 30));
}

function buildCurve(rate: number): { line: string; area: string } {
  const pts: string[] = [];
  for (let x = 0; x <= 30; x += 1) {
    const s = 0.96 * Math.pow(1 - rate, x);
    pts.push(`${x === 0 ? "M" : "L"}${xAt(x).toFixed(1)} ${yAt(s).toFixed(1)}`);
  }
  const line = pts.join(" ");
  const area = `${line} L${xAt(30).toFixed(1)} ${yAt(0).toFixed(1)} L${xAt(0).toFixed(1)} ${yAt(0).toFixed(1)} Z`;
  return { line, area };
}

function strengthLabel(strength: number): string {
  if (strength >= 0.75) return "Fresh";
  if (strength >= 0.45) return "Warm";
  if (strength >= 0.2) return "Cooling";
  return "Fading";
}

/**
 * Editorial retention ledger: ruled memory index beside an open exponential
 * curve. Recall lifts the memory back to full strength; letting days pass
 * cools it along its own rate.
 */
export function DecayDemo() {
  const gradId = useId().replace(/[^a-zA-Z0-9]/g, "d");
  const [rows, setRows] = useState<MemoryItem[]>(INITIAL);
  const [active, setActive] = useState(0);

  const mem = rows[active];
  const pct = Math.round(mem.strength * 100);
  const day = dayOf(mem.strength, mem.rate);
  const curve = useMemo(() => buildCurve(mem.rate), [mem.rate]);
  const px = xAt(day);
  const py = yAt(mem.strength);
  const status = strengthLabel(mem.strength);

  const recall = () => {
    setRows((prev) =>
      prev.map((row, idx) =>
        idx === active ? { ...row, strength: 0.96, lastSeen: "recalled just now" } : row
      )
    );
  };

  const passWeek = () => {
    setRows((prev) =>
      prev.map((row, idx) => {
        if (idx !== active) return row;
        const nextStrength = Math.max(0.04, row.strength * Math.pow(1 - row.rate, 7));
        const nextDay = Math.round(dayOf(nextStrength, row.rate));
        return {
          ...row,
          strength: nextStrength,
          lastSeen: `${nextDay} days idle`,
        };
      })
    );
  };

  return (
    <div className="lp-ledger">
      <div className="lp-ledger-list" role="tablist" aria-label="Example memories">
        {rows.map((row, i) => {
          const rowPct = Math.round(row.strength * 100);
          const isSelected = i === active;
          return (
            <button
              key={row.label}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setActive(i)}
              className={cn("lp-ledger-row", isSelected && "is-active")}
            >
              <span className="lp-ledger-row-top">
                <span className="lp-ledger-row-title">{row.label}</span>
                <span className="lp-ledger-row-pct">{rowPct}%</span>
              </span>
              <span className="lp-ledger-row-meta">
                <span>{row.kind}</span>
                <span>{row.lastSeen}</span>
              </span>
              <span className="lp-ledger-track" aria-hidden="true">
                <span className="lp-ledger-fill" style={{ width: `${rowPct}%` }} />
              </span>
            </button>
          );
        })}
      </div>

      <div className="lp-ledger-stage" role="tabpanel">
        <div className="lp-ledger-head">
          <div className="lp-ledger-head-copy">
            <h3 className="lp-ledger-title">{mem.label}</h3>
            <p className="lp-ledger-meta">
              {mem.kind} · 30-day retention · {mem.lastSeen}
            </p>
          </div>

          <div className="lp-ledger-gauge" role="img" aria-label={`Strength ${pct} percent, ${status}`}>
            <svg viewBox="0 0 80 46" className="lp-gauge-svg" aria-hidden="true">
              <path
                d="M7 40 A33 33 0 0 1 73 40"
                fill="none"
                stroke="var(--lp-hair)"
                strokeWidth="3"
                strokeLinecap="round"
              />
              <path
                d="M7 40 A33 33 0 0 1 73 40"
                fill="none"
                stroke="var(--lp-brass)"
                strokeWidth="3.2"
                strokeLinecap="round"
                pathLength={1}
                strokeDasharray="1"
                strokeDashoffset={1 - mem.strength}
                className="lp-gauge-arc"
              />
            </svg>
            <div className="lp-gauge-text">
              <strong>{pct}%</strong>
              <span>{status}</span>
            </div>
          </div>
        </div>

        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="lp-decay-svg"
          role="img"
          aria-label={`Exponential decay curve for ${mem.label} at ${pct}% strength`}
        >
          <defs>
            <linearGradient id={`area-${gradId}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--lp-brass)" stopOpacity="0.2" />
              <stop offset="100%" stopColor="var(--lp-brass)" stopOpacity="0" />
            </linearGradient>
          </defs>

          {[0, 0.25, 0.5, 0.75, 1].map((v) => (
            <g key={v}>
              <line
                x1={PL}
                x2={W - PR}
                y1={yAt(v)}
                y2={yAt(v)}
                stroke="var(--lp-ink)"
                strokeOpacity={v === 0 ? 0.22 : 0.08}
                strokeDasharray={v === 0 ? undefined : "2 6"}
              />
              <text x={PL - 10} y={yAt(v) + 4} textAnchor="end" className="lp-axis-label">
                {Math.round(v * 100)}
              </text>
            </g>
          ))}

          {[0, 10, 20, 30].map((d) => (
            <text key={d} x={xAt(d)} y={H - 8} textAnchor="middle" className="lp-axis-label">
              {d === 30 ? "Day 30" : `D${d}`}
            </text>
          ))}

          <g key={`${mem.label}-${mem.rate}`}>
            <path d={curve.area} fill={`url(#area-${gradId})`} className="lp-curve-area" />
            <path
              d={curve.line}
              pathLength={1}
              fill="none"
              stroke="var(--lp-ink)"
              strokeOpacity="0.86"
              strokeWidth="2"
              strokeLinecap="round"
              className="lp-curve-line"
            />
          </g>

          <line
            x1={px}
            x2={px}
            y1={py}
            y2={yAt(0)}
            stroke="var(--lp-brass)"
            strokeOpacity="0.55"
            strokeDasharray="3 4"
            className="lp-decay-drop"
          />
          <circle
            cx={px}
            cy={py}
            r="9"
            fill="none"
            stroke="var(--lp-brass)"
            strokeOpacity="0.65"
            strokeWidth="1.2"
            className="lp-point-ring"
          />
          <circle
            cx={px}
            cy={py}
            r="4.8"
            fill="var(--lp-brass)"
            stroke="var(--lp-paper)"
            strokeWidth="1.8"
            className="lp-point-dot"
          />
        </svg>

        <div className="lp-ledger-foot">
          <div className="lp-ledger-stats">
            <span>
              Idle <strong>{day < 1 ? "just now" : `${day.toFixed(1)}d`}</strong>
            </span>
            <span>
              Daily decay <strong>{Math.round(mem.rate * 100)}%</strong>
            </span>
          </div>

          <div className="lp-ledger-actions">
            <button
              type="button"
              className="btn-orbit btn-orbit--primary btn-orbit--sm"
              onClick={recall}
            >
              <Icon name="refresh" size={14} />
              Recall memory
            </button>
            <button
              type="button"
              className="btn-orbit btn-orbit--ghost btn-orbit--sm"
              onClick={passWeek}
            >
              Let 7 days pass
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
