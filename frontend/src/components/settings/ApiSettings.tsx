import { useCallback, useEffect, useState } from "react";
import { Icon } from "../shared/Icon";
import { Button } from "../shared/Button";
import { api } from "../../api";
import { useSettings } from "../../hooks/useSettings";
import { cn } from "../../lib/utils";
import { formatDuration, formatMs } from "../../utils/format";
import type { HealthResponse } from "../../types";

export function ApiSettings() {
  const { settings } = useSettings();
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [latency, setLatency] = useState<number | null>(null);
  const [checking, setChecking] = useState(false);

  const ping = useCallback(async () => {
    setChecking(true);
    const start = performance.now();
    try {
      const result = await api.health.check();
      setHealth(result);
      setLatency(Math.round(performance.now() - start));
    } catch {
      setHealth(null);
      setLatency(null);
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    void ping();
  }, [ping]);

  const status = health
    ? health.status === "healthy"
      ? "live"
      : "degraded"
    : checking
      ? "checking"
      : "unreachable";

  const statusDotClass =
    status === "live"
      ? "bg-[#157347] dark:bg-[#4FD18B]"
      : status === "degraded"
        ? "bg-[#B56900] dark:bg-[#F2B44C]"
        : status === "checking"
          ? "bg-[#8C652D] dark:bg-[#C8A97E]"
          : "bg-[#B4233C] dark:bg-[#F28496]";

  const defaultModel = settings?.models.available.find(
    (model) => model.key === settings.models.default
  );

  const rows = [
    { label: "Endpoint", value: "/api" },
    { label: "Environment", value: health?.environment ?? "—" },
    { label: "Version", value: health?.version ?? "—" },
    { label: "Uptime", value: health ? formatDuration(health.uptime) : "—" },
    { label: "Default model", value: defaultModel?.displayName ?? "—" },
  ];

  const latencyColorClass =
    latency === null
      ? "text-[#525B6C] dark:text-[#9E9487]"
      : latency < 120
        ? "text-[#03122B] dark:text-[#F4EFE6]"
        : latency < 400
          ? "text-[#8C652D] dark:text-[#C8A97E]"
          : "text-[#B4233C] dark:text-[#F28496]";

  return (
    <section className="w-full min-w-0 overflow-hidden rounded-[16px] border border-[#03122B]/15 bg-white shadow-[0_1px_2px_rgba(3,18,43,0.04),0_10px_26px_-18px_rgba(3,18,43,0.2)] dark:border-[#E2D1BD]/15 dark:bg-[#0A1D3A]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#03122B]/10 px-4 py-3.5 sm:px-5 sm:py-4 dark:border-[#E2D1BD]/10">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid h-9 w-9 flex-none place-items-center rounded-[10px] border border-[#8C652D]/20 bg-[#8C652D]/10 text-[#8C652D] dark:border-[#C8A97E]/25 dark:bg-[#C8A97E]/15 dark:text-[#C8A97E]">
            <Icon name="graph" size={16} />
          </span>
          <div className="min-w-0">
            <h2 className="font-display text-[15px] font-semibold text-[#03122B] dark:text-[#F4EFE6]">
              Backend link
            </h2>
            <p className="mt-0.5 text-[12.5px] text-[#525B6C] dark:text-[#9E9487]">
              Pulse between interface and memory
            </p>
          </div>
        </div>

        <Button
          variant="ghost"
          size="sm"
          onClick={() => void ping()}
          disabled={checking}
          icon={
            <Icon
              name="refresh"
              size={13}
              className={checking ? "motion-safe:animate-spin" : ""}
            />
          }
        >
          Ping
        </Button>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 p-4 sm:p-5 lg:grid-cols-[minmax(0,1fr)_200px] lg:gap-6">
        <div className="min-w-0">
          <div className="mb-4 flex items-center gap-2.5">
            <span className={cn("h-2.5 w-2.5 rounded-full", statusDotClass)} />
            <span className="font-display text-lg font-semibold capitalize text-[#03122B] dark:text-[#F4EFE6]">
              {status}
            </span>
            <span className="text-[12px] text-[#525B6C] dark:text-[#9E9487]">
              ContextOS API
            </span>
          </div>

          <div className="divide-y divide-[#03122B]/10 dark:divide-[#E2D1BD]/10">
            {rows.map((row) => (
              <div
                key={row.label}
                className="flex items-baseline justify-between gap-4 py-2.5 first:pt-0 last:pb-0"
              >
                <span className="text-[12.5px] text-[#525B6C] dark:text-[#9E9487]">
                  {row.label}
                </span>
                <span className="min-w-0 break-all text-right font-mono text-[12px] text-[#03122B] tabular-nums dark:text-[#F4EFE6]">
                  {row.value}
                </span>
              </div>
            ))}
          </div>
        </div>

        <aside className="flex min-w-0 flex-col justify-between gap-2 rounded-[12px] border border-[#03122B]/10 bg-[#F7F2EA] p-4 dark:border-[#E2D1BD]/10 dark:bg-[#051329]">
          <span className="text-[12px] font-medium text-[#525B6C] dark:text-[#9E9487]">
            Round trip
          </span>
          <span
            className={cn(
              "font-display text-[26px] font-semibold leading-none tabular-nums",
              latencyColorClass
            )}
          >
            {latency === null ? "—" : formatMs(latency)}
          </span>
          <span className="text-[12px] leading-relaxed text-[#344156] dark:text-[#C8BFAE]">
            Measured on the last ping to the health endpoint.
          </span>
        </aside>
      </div>
    </section>
  );
}
