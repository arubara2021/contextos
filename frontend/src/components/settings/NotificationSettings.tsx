import { useEffect, useState } from "react";
import { Icon } from "../shared/Icon";
import { Button } from "../shared/Button";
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
    <section className="w-full min-w-0 overflow-hidden rounded-[16px] border border-[#03122B]/15 bg-white shadow-[0_1px_2px_rgba(3,18,43,0.04),0_10px_26px_-18px_rgba(3,18,43,0.2)] dark:border-[#E2D1BD]/15 dark:bg-[#0A1D3A]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#03122B]/10 px-4 py-3.5 sm:px-5 sm:py-4 dark:border-[#E2D1BD]/10">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid h-9 w-9 flex-none place-items-center rounded-[10px] border border-[#8C652D]/20 bg-[#8C652D]/10 text-[#8C652D] dark:border-[#C8A97E]/25 dark:bg-[#C8A97E]/15 dark:text-[#C8A97E]">
            <Icon name="bell" size={16} />
          </span>
          <div className="min-w-0">
            <h2 className="font-display text-[15px] font-semibold text-[#03122B] dark:text-[#F4EFE6]">
              Notifications
            </h2>
            <p className="mt-0.5 text-[12.5px] text-[#525B6C] dark:text-[#9E9487]">
              Proactive decay reminders and alerts
            </p>
          </div>
        </div>
        {saved && (
          <span className="inline-flex items-center gap-1 text-[12px] font-medium text-[#8C652D] dark:text-[#C8A97E]">
            <Icon name="check" size={12} />
            Saved
          </span>
        )}
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 p-4 sm:p-5 lg:grid-cols-[minmax(0,1fr)_200px] lg:gap-6">
        <div className="min-w-0 space-y-3">
          {TOGGLES.map((toggle) => {
            const on = prefs[toggle.key];
            return (
              <button
                key={toggle.key}
                type="button"
                role="switch"
                aria-checked={on}
                onClick={() => togglePref(toggle.key)}
                className="flex min-h-[56px] w-full items-center gap-3.5 rounded-[12px] border border-[#03122B]/10 bg-[#F7F2EA] px-4 py-3 text-left transition-colors hover:border-[#03122B]/20 active:scale-[0.99] dark:border-[#E2D1BD]/10 dark:bg-[#051329] dark:hover:border-[#E2D1BD]/20"
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "relative h-6 w-11 flex-none rounded-full border transition-colors duration-200",
                    on
                      ? "border-[#03122B] bg-[#03122B] dark:border-[#C8A97E] dark:bg-[#C8A97E]"
                      : "border-[#03122B]/20 bg-[#ECE4D6] dark:border-[#E2D1BD]/20 dark:bg-[#0F2547]"
                  )}
                >
                  <span
                    className={cn(
                      "absolute top-0.5 left-0.5 h-[18px] w-[18px] rounded-full bg-white shadow-sm transition-transform duration-200 ease-out-expo dark:bg-[#020D24]",
                      on ? "translate-x-5" : "translate-x-0"
                    )}
                  />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[14px] font-medium text-[#03122B] dark:text-[#F4EFE6]">
                    {toggle.title}
                  </span>
                  <span className="mt-0.5 block text-[12.5px] leading-snug text-[#344156] dark:text-[#C8BFAE]">
                    {toggle.hint}
                  </span>
                </span>
              </button>
            );
          })}

          <div className="flex flex-wrap items-end gap-4 border-t border-[#03122B]/10 pt-4 dark:border-[#E2D1BD]/10">
            <div className="space-y-1.5">
              <label
                htmlFor="pref-interval"
                className="block text-[12.5px] font-medium text-[#344156] dark:text-[#C8BFAE]"
              >
                Decay scan interval
              </label>
              <select
                id="pref-interval"
                value={intervalHours}
                onChange={(event) => setIntervalHours(Number(event.target.value))}
                className="min-h-[42px] w-44 rounded-[10px] border border-[#03122B]/20 bg-[#F7F2EA] px-3.5 text-[16px] text-[#03122B] focus:border-[#8C652D] focus:bg-white focus:outline-none sm:text-[14px] dark:border-[#E2D1BD]/20 dark:bg-[#051329] dark:text-[#F4EFE6] dark:focus:border-[#C8A97E]"
              >
                {INTERVAL_OPTIONS.map((hours) => (
                  <option key={hours} value={hours}>
                    Every {hours}h
                  </option>
                ))}
              </select>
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
        </div>

        <aside className="flex min-w-0 flex-col justify-between gap-2 rounded-[12px] border border-[#03122B]/10 bg-[#F7F2EA] p-4 dark:border-[#E2D1BD]/10 dark:bg-[#051329]">
          <span className="text-[12px] font-medium text-[#525B6C] dark:text-[#9E9487]">
            Scan cadence
          </span>
          <span className="font-display text-[26px] font-semibold leading-none text-[#8C652D] tabular-nums dark:text-[#C8A97E]">
            {intervalHours}h
          </span>
          <span className="text-[12px] leading-relaxed text-[#344156] dark:text-[#C8BFAE]">
            The decay engine sweeps on this interval and raises proactive reminders.
          </span>
        </aside>
      </div>
    </section>
  );
}
