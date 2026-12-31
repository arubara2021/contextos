import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Icon } from "../shared/Icon";
import { Button } from "../shared/Button";
import { EASE_CINEMATIC } from "../shared/MotionPrimitives";
import { useSettings } from "../../hooks/useSettings";
import { cn } from "../../lib/utils";

const PREF_KEYS = {
  flickerBell: "contextos.pref.flickerBell",
  forgettingHints: "contextos.pref.forgettingHints",
  autoOpenPanel: "contextos.pref.autoOpenPanel",
} as const;

type PrefKey = keyof typeof PREF_KEYS;

function readPref(key: PrefKey, fallback: boolean): boolean {
  const raw = localStorage.getItem(PREF_KEYS[key]);
  return raw === null ? fallback : raw === "1";
}

const INTERVAL_OPTIONS = [1, 6, 12, 24, 48, 72];

const TOGGLES: Array<{ key: PrefKey; title: string; hint: string }> = [
  {
    key: "flickerBell",
    title: "Critical bell indicator",
    hint: "Highlight the signals bell whenever any memory drops into critical strength.",
  },
  {
    key: "forgettingHints",
    title: "Forgetting hints in Cortex",
    hint: "Display cold-storage thresholds inside the graph legend.",
  },
  {
    key: "autoOpenPanel",
    title: "Surface signals on arrival",
    hint: "Open the signals panel automatically when a new decay reminder arrives.",
  },
];

export function NotificationSettings() {
  const { settings, saving, update } = useSettings();
  const [intervalHours, setIntervalHours] = useState(24);
  const [saved, setSaved] = useState(false);
  const [prefs, setPrefs] = useState<Record<PrefKey, boolean>>({
    flickerBell: readPref("flickerBell", true),
    forgettingHints: readPref("forgettingHints", true),
    autoOpenPanel: readPref("autoOpenPanel", false),
  });

  useEffect(() => {
    if (settings) setIntervalHours(settings.reminders.checkIntervalHours);
  }, [settings]);

  const togglePref = (key: PrefKey) => {
    setPrefs((current) => {
      const next = { ...current, [key]: !current[key] };
      localStorage.setItem(PREF_KEYS[key], next[key] ? "1" : "0");
      return next;
    });
  };

  const handleSave = async () => {
    await update({ checkIntervalHours: intervalHours });
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2200);
  };

  return (
    <section className="set-sheet">
      <div className="set-sheet-head">
        <div className="set-sheet-id">
          <span className="set-seal">
            <Icon name="bell" size={16} />
          </span>
          <div className="min-w-0">
            <h2 className="set-sheet-title">Notifications</h2>
            <p className="set-sheet-sub">
              Proactive decay reminders and alerts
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
                Saved
              </motion.span>
            )}
          </AnimatePresence>
        </div>
      </div>

      <div className="set-sheet-body">
        <div className="set-main">
          <div className="set-switch-list">
            {TOGGLES.map((toggle) => {
              const on = prefs[toggle.key];
              return (
                <button
                  key={toggle.key}
                  type="button"
                  role="switch"
                  aria-checked={on}
                  onClick={() => togglePref(toggle.key)}
                  className="set-switch-row"
                >
                  <span className="set-switch-text">
                    <span className="set-switch-title">{toggle.title}</span>
                    <span className="set-switch-hint">{toggle.hint}</span>
                  </span>
                  <span className="set-switch" aria-hidden="true">
                    <span className="set-switch-knob" />
                  </span>
                </button>
              );
            })}
          </div>

          <div className="set-group">
            <div className="set-group-head">
              <h3 className="set-group-title">Decay scan interval</h3>
              <span className="set-group-note">How often the archive is swept</span>
            </div>
            <div className="set-inline-controls">
              <div className="set-select-field">
                <label htmlFor="pref-interval" className="field-label">
                  Scan interval
                </label>
                <div className="set-select-wrap">
                  <select
                    id="pref-interval"
                    value={intervalHours}
                    onChange={(event) =>
                      setIntervalHours(Number(event.target.value))
                    }
                    className="field-input set-select"
                  >
                    {INTERVAL_OPTIONS.map((hours) => (
                      <option key={hours} value={hours}>
                        Every {hours}h
                      </option>
                    ))}
                  </select>
                  <Icon
                    name="chevron"
                    size={14}
                    className="set-select-caret"
                  />
                </div>
              </div>
              <Button
                variant="primary"
                size="sm"
                onClick={() => void handleSave()}
                loading={saving}
              >
                {saving ? "Saving…" : "Save notifications"}
              </Button>
            </div>

            <div className="set-cadence" aria-hidden="true">
              <div className="set-cadence-track">
                {INTERVAL_OPTIONS.map((hours) => (
                  <span
                    key={hours}
                    className={cn(
                      hours === intervalHours && "is-active",
                      hours < intervalHours && "is-past"
                    )}
                  >
                    <i />
                  </span>
                ))}
              </div>
              <div className="set-cadence-labels">
                {INTERVAL_OPTIONS.map((hours) => (
                  <span
                    key={hours}
                    className={cn(hours === intervalHours && "is-active")}
                  >
                    {hours}h
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        <aside className="set-margin">
          <span className="set-margin-label">Scan cadence</span>
          <span className="set-margin-value is-brass">{intervalHours}h</span>
          <span className="set-margin-copy">
            The decay engine sweeps on this interval and raises proactive
            reminders.
          </span>
        </aside>
      </div>
    </section>
  );
}
