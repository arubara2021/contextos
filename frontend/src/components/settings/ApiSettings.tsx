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
  const [history, setHistory] = useState<number[]>([]);
  const [checking, setChecking] = useState(false);

  const ping = useCallback(async () => {
    setChecking(true);
    const start = performance.now();
    try {
      const result = await api.health.check();
      const measured = Math.round(performance.now() - start);
      setHealth(result);
      setLatency(measured);
      setHistory((previous) => [...previous.slice(-9), measured]);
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

  const defaultModel = settings?.models.available.find(
    (model) => model.key === settings.models.default
  );

  const rows: Array<{ label: string; value: string; mono?: boolean }> = [
    { label: "Endpoint", value: "/api", mono: true },
    { label: "Environment", value: health?.environment ?? "—", mono: true },
    { label: "Version", value: health?.version ?? "—", mono: true },
    { label: "Uptime", value: health ? formatDuration(health.uptime) : "—", mono: true },
    { label: "Default model", value: defaultModel?.displayName ?? "—" },
  ];

  const latencyTone =
    latency === null
      ? ""
      : latency < 120
        ? "is-fast"
        : latency < 400
          ? "is-mid"
          : "is-slow";

  const barScale = Math.max(200, ...history, latency ?? 0);
  const shownHistory = history.slice(-10);

  return (
    <section className="set-sheet">
      <div className="set-sheet-head">
        <div className="set-sheet-id">
          <span className="set-seal">
            <Icon name="graph" size={16} />
          </span>
          <div className="min-w-0">
            <h2 className="set-sheet-title">Backend link</h2>
            <p className="set-sheet-sub">
              Pulse between interface and memory
            </p>
          </div>
        </div>
        <div className="set-head-tools">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => void ping()}
            disabled={checking}
            icon={
              <Icon
                name="refresh"
                size={13}
                className={checking ? "set-spin" : undefined}
              />
            }
          >
            Ping
          </Button>
        </div>
      </div>

      <div className="set-sheet-body">
        <div className="set-main">
          <div className="set-api-status" role="status" aria-live="polite">
            <span
              className={cn("set-pulse", `is-${status}`)}
              aria-hidden="true"
            />
            <span className="set-api-word">{status}</span>
            <span className="set-api-tag">ContextOS API</span>
          </div>

          <div className="set-ledger">
            {rows.map((row) => (
              <div key={row.label} className="set-ledger-row">
                <span className="set-ledger-label">{row.label}</span>
                <span className="set-ledger-leader" aria-hidden="true" />
                <span
                  className={cn(
                    "set-ledger-val",
                    row.mono && "is-mono"
                  )}
                >
                  {row.value}
                </span>
              </div>
            ))}
          </div>
        </div>

        <aside className="set-margin">
          <span className="set-margin-label">Round trip</span>
          <span className={cn("set-latency", latencyTone)}>
            {latency === null ? "—" : formatMs(latency)}
          </span>
          {shownHistory.length > 0 ? (
            <div
              className="set-latency-bars"
              aria-hidden="true"
              title="Recent health pings"
            >
              {shownHistory.map((sample, index) => (
                <i
                  key={`${index}-${sample}`}
                  className={cn(
                    index === shownHistory.length - 1 && "is-latest"
                  )}
                  style={{
                    height: `${Math.max(10, Math.min(100, (sample / barScale) * 100))}%`,
                    opacity:
                      shownHistory.length === 1
                        ? 1
                        : 0.35 +
                          (index / (shownHistory.length - 1)) * 0.65,
                  }}
                />
              ))}
            </div>
          ) : (
            <span className="set-latency-empty">
              Waiting for the first reading.
            </span>
          )}
          <span className="set-margin-copy">
            Measured on the last ping to the health endpoint.
          </span>
        </aside>
      </div>
    </section>
  );
}
