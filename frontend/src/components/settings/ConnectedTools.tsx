import { useEffect, useState } from "react";
import { Icon, type IconName } from "../shared/Icon";
import { api } from "../../api";
import { useSettings } from "../../hooks/useSettings";
import { cn } from "../../lib/utils";
import { formatBytes, formatDuration } from "../../utils/format";
import type { ExportStatsResponse, HealthResponse } from "../../types";

interface ToolRow {
  name: string;
  detail: string;
  status: "live" | "checking" | "down";
  icon: IconName;
}

export function ConnectedTools() {
  const { settings } = useSettings();
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [stats, setStats] = useState<ExportStatsResponse | null>(null);

  useEffect(() => {
    let cancelled = false;
    void Promise.allSettled([api.health.check(), api.export.stats()]).then(
      ([healthResult, statsResult]) => {
        if (cancelled) return;
        if (healthResult.status === "fulfilled") setHealth(healthResult.value);
        if (statsResult.status === "fulfilled") setStats(statsResult.value);
      }
    );
    return () => {
      cancelled = true;
    };
  }, []);

  const defaultModel = settings?.models.available.find(
    (model) => model.key === settings.models.default
  );

  const tools: ToolRow[] = [
    {
      name: "Amazon Bedrock",
      detail: defaultModel
        ? `${defaultModel.displayName} · ${defaultModel.provider}`
        : "Reading model registry…",
      status: settings ? "live" : "checking",
      icon: "cortex",
    },
    {
      name: "CockroachDB",
      detail: health
        ? `${health.environment} · up ${formatDuration(health.uptime)}`
        : "Checking cluster status…",
      status: health ? (health.status === "unhealthy" ? "down" : "live") : "checking",
      icon: "database",
    },
    {
      name: "S3 Object Store",
      detail: stats
        ? `${stats.storage.objectCount} objects · ${formatBytes(stats.storage.totalSizeBytes)}`
        : "Weighing the vault…",
      status: stats ? "live" : "checking",
      icon: "archive",
    },
  ];

  const liveCount = tools.filter((tool) => tool.status === "live").length;

  return (
    <section className="set-sheet">
      <div className="set-sheet-head">
        <div className="set-sheet-id">
          <span className="set-seal">
            <Icon name="layers" size={16} />
          </span>
          <div className="min-w-0">
            <h2 className="set-sheet-title">Connected tools</h2>
            <p className="set-sheet-sub">
              Services the memory layer leans on
            </p>
          </div>
        </div>
        <div className="set-head-tools">
          <span className="set-head-note">
            <strong>
              {liveCount}/{tools.length} live
            </strong>
            Instrument shelf
          </span>
        </div>
      </div>

      <div className="set-sheet-body">
        <div className="set-main">
          <div className="set-tools">
            {tools.map((tool) => (
              <div key={tool.name} className="set-tool">
                <span className="set-tool-mark" aria-hidden="true">
                  <Icon name={tool.icon} size={16} />
                </span>
                <div className="set-tool-info">
                  <p className="set-tool-name">{tool.name}</p>
                  <p className="set-tool-detail">{tool.detail}</p>
                </div>
                <span
                  className={cn("set-tool-state", `is-${tool.status}`)}
                  role="status"
                >
                  <span className="set-tool-dot" aria-hidden="true" />
                  {tool.status}
                </span>
              </div>
            ))}
          </div>
        </div>

        <aside className="set-margin">
          <span className="set-margin-label">Systems live</span>
          <span className="set-live-value">
            {liveCount}
            <span>/{tools.length}</span>
          </span>
          <div className="set-pips" aria-hidden="true">
            {tools.map((tool) => (
              <span
                key={tool.name}
                className={cn(
                  "set-pip",
                  tool.status === "live" && "is-on",
                  tool.status === "down" && "is-down",
                  tool.status === "checking" && "is-wait"
                )}
              />
            ))}
          </div>
          <span className="set-margin-copy">
            Bedrock reasons, CockroachDB remembers, and S3 holds the raw
            archive.
          </span>
        </aside>
      </div>
    </section>
  );
}
