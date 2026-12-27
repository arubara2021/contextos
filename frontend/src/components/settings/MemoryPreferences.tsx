import { useEffect, useId, useState } from "react";
import { Icon } from "../shared/Icon";
import { Button } from "../shared/Button";
import { useSettings } from "../../hooks/useSettings";
import { useStats } from "../../hooks/useStats";

interface RangeDialProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  tone: "primary" | "brass" | "muted";
  format?: (value: number) => string;
  onChange: (value: number) => void;
}

const TONE_COLOR = {
  primary: "var(--dive-dial-ink, #03122B)",
  brass: "var(--dive-dial-brass, #8C652D)",
  muted: "var(--dive-dial-muted, #525B6C)",
};

function RangeDial({
  label,
  value,
  min,
  max,
  step,
  tone,
  format,
  onChange,
}: RangeDialProps) {
  const id = useId();
  const pct = max > min ? (value - min) / (max - min) : 0;
  const clamped = Math.max(0, Math.min(1, pct));
  const shown = format ? format(value) : String(value);

  const barClass =
    tone === "brass"
      ? "bg-[#8C652D] dark:bg-[#C8A97E]"
      : tone === "muted"
        ? "bg-[#525B6C] dark:bg-[#9E9487]"
        : "bg-[#03122B] dark:bg-[#F4EFE6]";

  const textClass =
    tone === "brass"
      ? "text-[#8C652D] dark:text-[#C8A97E]"
      : tone === "muted"
        ? "text-[#525B6C] dark:text-[#9E9487]"
        : "text-[#03122B] dark:text-[#F4EFE6]";

  return (
    <div className="space-y-1">
      <div className="flex items-baseline justify-between gap-2">
        <label
          htmlFor={id}
          className="text-[12.5px] font-medium text-[#344156] dark:text-[#C8BFAE]"
        >
          {label}
        </label>
        <span className={`font-mono text-[12px] font-semibold tabular-nums ${textClass}`}>
          {shown}
        </span>
      </div>
      <div className="relative flex min-h-[40px] items-center">
        <div
          aria-hidden="true"
          className="pointer-events-none h-1.5 w-full overflow-hidden rounded-full bg-[#03122B]/10 dark:bg-[#F4EFE6]/15"
        >
          <div
            className={`h-full rounded-full ${barClass}`}
            style={{ width: `${clamped * 100}%` }}
          />
        </div>
        <input
          id={id}
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(event) => onChange(Number(event.target.value))}
          aria-label={label}
          style={{ accentColor: TONE_COLOR[tone] }}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        />
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_2px_6px_rgba(3,18,43,0.28)] dark:border-[#0A1D3A] ${barClass}`}
          style={{
            left: `calc(${clamped * 100}% + ${(0.5 - clamped) * 16}px)`,
          }}
        />
      </div>
    </div>
  );
}

export function MemoryPreferences() {
  const { settings, saving, update } = useSettings();
  const { stats } = useStats();
  const [budget, setBudget] = useState(20);
  const [strongThreshold, setStrongThreshold] = useState(0.7);
  const [fadingThreshold, setFadingThreshold] = useState(0.4);
  const [semanticWeight, setSemanticWeight] = useState(0.45);
  const [strengthWeight, setStrengthWeight] = useState(0.3);
  const [recencyWeight, setRecencyWeight] = useState(0.25);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!settings) return;
    setBudget(settings.memory.maxContextMemories);
    setStrongThreshold(settings.decay.strongThreshold);
    setFadingThreshold(settings.decay.fadingThreshold);
    setSemanticWeight(settings.scorer.semanticWeight);
    setStrengthWeight(settings.scorer.strengthWeight);
    setRecencyWeight(settings.scorer.recencyWeight);
  }, [settings]);

  const handleSave = async () => {
    await update({
      maxContextMemories: budget,
      strongThreshold,
      fadingThreshold,
      semanticWeight,
      strengthWeight,
      recencyWeight,
    });
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2200);
  };

  const strong = stats?.strongCount ?? 0;
  const fading = stats?.fadingCount ?? 0;
  const critical = stats?.criticalCount ?? 0;
  const forgotten = stats?.forgottenCount ?? 0;
  const total = strong + fading + critical + forgotten;
  const health =
    total > 0
      ? Math.round(((strong * 1 + fading * 0.6 + critical * 0.2) / total) * 100)
      : null;

  const healthStrokeClass =
    health === null
      ? "stroke-[#525B6C] dark:stroke-[#9E9487]"
      : health >= 70
        ? "stroke-[#8C652D] dark:stroke-[#C8A97E]"
        : health >= 40
          ? "stroke-[#B56900] dark:stroke-[#F2B44C]"
          : "stroke-[#B4233C] dark:stroke-[#F28496]";

  const weightTotal = semanticWeight + strengthWeight + recencyWeight;

  const radius = 28;
  const circumference = 2 * Math.PI * radius;
  const filled = circumference * ((health ?? 0) / 100);

  return (
    <section className="w-full min-w-0 overflow-hidden rounded-[16px] border border-[#03122B]/15 bg-white shadow-[0_1px_2px_rgba(3,18,43,0.04),0_10px_26px_-18px_rgba(3,18,43,0.2)] dark:border-[#E2D1BD]/15 dark:bg-[#0A1D3A]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#03122B]/10 px-4 py-3.5 sm:px-5 sm:py-4 dark:border-[#E2D1BD]/10">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid h-9 w-9 flex-none place-items-center rounded-[10px] border border-[#8C652D]/20 bg-[#8C652D]/10 text-[#8C652D] dark:border-[#C8A97E]/25 dark:bg-[#C8A97E]/15 dark:text-[#C8A97E]">
            <Icon name="cortex" size={16} />
          </span>
          <div className="min-w-0">
            <h2 className="font-display text-[15px] font-semibold text-[#03122B] dark:text-[#F4EFE6]">
              Memory &amp; decay
            </h2>
            <p className="mt-0.5 text-[12.5px] text-[#525B6C] dark:text-[#9E9487]">
              Forgetting thresholds and retrieval weights
            </p>
          </div>
        </div>
        {saved && (
          <span className="inline-flex items-center gap-1 text-[12px] font-medium text-[#8C652D] dark:text-[#C8A97E]">
            <Icon name="check" size={12} />
            Applied
          </span>
        )}
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 p-4 sm:p-5 lg:grid-cols-[minmax(0,1fr)_216px] lg:gap-6">
        <div className="min-w-0 space-y-6">
          <div className="space-y-1.5">
            <label
              htmlFor="pref-budget"
              className="block text-[12.5px] font-medium text-[#344156] dark:text-[#C8BFAE]"
            >
              Forgetting budget
            </label>
            <input
              id="pref-budget"
              type="number"
              inputMode="numeric"
              min={1}
              max={100}
              value={budget}
              onChange={(event) => setBudget(Number(event.target.value))}
              className="min-h-[42px] w-full max-w-[220px] rounded-[10px] border border-[#03122B]/20 bg-[#F7F2EA] px-3.5 text-[16px] text-[#03122B] tabular-nums focus:border-[#8C652D] focus:bg-white focus:outline-none sm:text-[14px] dark:border-[#E2D1BD]/20 dark:bg-[#051329] dark:text-[#F4EFE6] dark:focus:border-[#C8A97E]"
            />
            <p className="text-[12.5px] text-[#525B6C] dark:text-[#9E9487]">
              Maximum memories injected per query turn
            </p>
          </div>

          <div className="space-y-2 border-t border-[#03122B]/10 pt-5 dark:border-[#E2D1BD]/10">
            <p className="text-[12.5px] font-semibold text-[#03122B] dark:text-[#F4EFE6]">
              Decay thresholds
            </p>
            <RangeDial
              label="Strong"
              value={strongThreshold}
              min={0}
              max={1}
              step={0.05}
              tone="primary"
              format={(v) => v.toFixed(2)}
              onChange={setStrongThreshold}
            />
            <RangeDial
              label="Fading"
              value={fadingThreshold}
              min={0}
              max={1}
              step={0.05}
              tone="brass"
              format={(v) => v.toFixed(2)}
              onChange={setFadingThreshold}
            />
          </div>

          <div className="space-y-2 border-t border-[#03122B]/10 pt-5 dark:border-[#E2D1BD]/10">
            <p className="text-[12.5px] font-semibold text-[#03122B] dark:text-[#F4EFE6]">
              Relevance scorer
            </p>
            <RangeDial
              label="Semantic match"
              value={semanticWeight}
              min={0}
              max={1}
              step={0.05}
              tone="brass"
              format={(v) => v.toFixed(2)}
              onChange={setSemanticWeight}
            />
            <RangeDial
              label="Memory strength"
              value={strengthWeight}
              min={0}
              max={1}
              step={0.05}
              tone="primary"
              format={(v) => v.toFixed(2)}
              onChange={setStrengthWeight}
            />
            <RangeDial
              label="Recency"
              value={recencyWeight}
              min={0}
              max={1}
              step={0.05}
              tone="muted"
              format={(v) => v.toFixed(2)}
              onChange={setRecencyWeight}
            />
            <p className="pt-1 text-[12px] text-[#525B6C] tabular-nums dark:text-[#9E9487]">
              Weights normalize at query time — current sum {weightTotal.toFixed(2)}
            </p>
          </div>

          <Button
            variant="primary"
            size="sm"
            onClick={() => void handleSave()}
            loading={saving}
          >
            {saving ? "Applying…" : "Apply memory settings"}
          </Button>
        </div>

        <aside className="flex min-w-0 flex-col items-center justify-center gap-3 rounded-[12px] border border-[#03122B]/10 bg-[#F7F2EA] p-5 text-center dark:border-[#E2D1BD]/10 dark:bg-[#051329]">
          <span className="text-[12px] font-medium text-[#525B6C] dark:text-[#9E9487]">
            Memory health
          </span>
          <div className="relative grid place-items-center">
            <svg width="76" height="76" viewBox="0 0 76 76" className="-rotate-90" aria-hidden="true">
              <circle
                cx="38"
                cy="38"
                r={radius}
                fill="none"
                className="stroke-[#03122B]/15 dark:stroke-[#E2D1BD]/20"
                strokeWidth="5"
              />
              <circle
                cx="38"
                cy="38"
                r={radius}
                fill="none"
                className={`transition-[stroke-dasharray] duration-300 ease-out ${healthStrokeClass}`}
                strokeWidth="5"
                strokeLinecap="round"
                strokeDasharray={`${filled} ${Math.max(0, circumference - filled)}`}
              />
            </svg>
            <span className="absolute font-display text-lg font-semibold text-[#03122B] tabular-nums dark:text-[#F4EFE6]">
              {health === null ? "—" : `${health}%`}
            </span>
          </div>
          <span className="text-[12px] leading-relaxed text-[#344156] tabular-nums dark:text-[#C8BFAE]">
            {total > 0
              ? `${strong} strong · ${fading} fading · ${critical} critical`
              : "Feed the archive to take a reading."}
          </span>
        </aside>
      </div>
    </section>
  );
}
