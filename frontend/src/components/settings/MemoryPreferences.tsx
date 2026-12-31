import { useEffect, useId, useState, type CSSProperties } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Icon } from "../shared/Icon";
import { Button } from "../shared/Button";
import { EASE_CINEMATIC } from "../shared/MotionPrimitives";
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

  return (
    <div className="set-dial" data-tone={tone}>
      <div className="set-dial-top">
        <label htmlFor={id} className="set-dial-label">
          {label}
        </label>
        <span className="set-dial-val">{shown}</span>
      </div>
      <div
        className="set-dial-track"
        style={{ "--pct": clamped } as CSSProperties}
      >
        <div className="set-dial-fill" aria-hidden="true" />
        <span className="set-dial-thumb" aria-hidden="true" />
        <input
          id={id}
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(event) => onChange(Number(event.target.value))}
          aria-label={label}
          className="set-dial-input"
        />
      </div>
    </div>
  );
}

export function MemoryPreferences() {
  const { settings, saving, update } = useSettings();
  const { stats, loading: statsLoading } = useStats();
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

  const healthTone =
    health === null ? "" : health >= 70 ? "is-good" : health >= 40 ? "is-mid" : "is-low";

  const weightTotal = semanticWeight + strengthWeight + recencyWeight;

  const radius = 32;
  const circumference = 2 * Math.PI * radius;
  const filled = circumference * ((health ?? 0) / 100);
  const seg = (count: number) => (total > 0 ? (count / total) * 100 : 0);

  return (
    <section className="set-sheet">
      <div className="set-sheet-head">
        <div className="set-sheet-id">
          <span className="set-seal">
            <Icon name="cortex" size={16} />
          </span>
          <div className="min-w-0">
            <h2 className="set-sheet-title">Memory &amp; decay</h2>
            <p className="set-sheet-sub">
              Forgetting thresholds and retrieval weights
            </p>
          </div>
        </div>
        <div className="set-head-tools">
          <AnimatePresence>
            {saved && (
              <motion.span
                className="set-flash"
                role="status"
                initial={{ opacity: 0, y: -5, scale: 0.94 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.24, ease: EASE_CINEMATIC }}
              >
                <Icon name="check" size={12} />
                Applied
              </motion.span>
            )}
          </AnimatePresence>
        </div>
      </div>

      <div className="set-sheet-body">
        <div className="set-main">
          <div className="field set-budget-field">
            <label htmlFor="pref-budget" className="field-label">
              Forgetting budget
            </label>
            <input
              id="pref-budget"
              type="number"
              inputMode="numeric"
              min={1}
              max={100}
              value={budget}
              aria-describedby="pref-budget-hint"
              onChange={(event) => setBudget(Number(event.target.value))}
              className="field-input set-budget-input"
            />
            <span id="pref-budget-hint" className="field-hint">
              Maximum memories injected per query turn
            </span>
          </div>

          <div className="set-group">
            <div className="set-group-head">
              <h3 className="set-group-title">Decay thresholds</h3>
              <span className="set-group-note">Where memories dim</span>
            </div>
            <div className="set-dials">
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
          </div>

          <div className="set-group">
            <div className="set-group-head">
              <h3 className="set-group-title">Relevance scorer</h3>
              <span className="set-group-note">
                Semantic, strength, and recency
              </span>
            </div>
            <div className="set-dials">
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
            </div>
            <p className="set-normalize">
              Weights normalize at query time — current sum
              <span className="set-sum">{weightTotal.toFixed(2)}</span>
            </p>
          </div>

          <div className="set-form-actions">
            <Button
              variant="primary"
              size="sm"
              onClick={() => void handleSave()}
              loading={saving}
            >
              {saving ? "Applying…" : "Apply memory settings"}
            </Button>
          </div>
        </div>

        <aside className="set-margin set-margin--center">
          <span className="set-margin-label">Memory health</span>
          <div className={`set-health ${healthTone}`}>
            <div className="set-gauge">
              <svg width="88" height="88" viewBox="0 0 88 88" aria-hidden="true">
                <circle
                  className="set-gauge-ring"
                  cx="44"
                  cy="44"
                  r={radius}
                  fill="none"
                  strokeWidth="4.5"
                />
                <circle
                  className="set-gauge-arc"
                  cx="44"
                  cy="44"
                  r={radius}
                  fill="none"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={circumference - filled}
                />
              </svg>
              <span className="set-gauge-num">
                {health === null ? "—" : `${health}%`}
              </span>
            </div>
            <div className="set-dist" aria-hidden="true">
              <span
                className="set-dist-seg is-strong"
                style={{ width: `${seg(strong)}%` }}
              />
              <span
                className="set-dist-seg is-fading"
                style={{ width: `${seg(fading)}%` }}
              />
              <span
                className="set-dist-seg is-critical"
                style={{ width: `${seg(critical)}%` }}
              />
              <span
                className="set-dist-seg is-forgotten"
                style={{ width: `${seg(forgotten)}%` }}
              />
            </div>
            <span
              className={`set-health-copy${total === 0 && statsLoading ? " is-loading" : ""}`}
            >
              {total > 0
                ? `${strong} strong · ${fading} fading · ${critical} critical`
                : statsLoading
                  ? "Reading the tide…"
                  : "Feed the archive to take a reading."}
            </span>
          </div>
        </aside>
      </div>
    </section>
  );
}
