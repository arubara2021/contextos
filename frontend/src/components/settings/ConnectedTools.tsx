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
    <section className="w-full min-w-0 overflow-hidden rounded-[16px] border border-[#03122B]/15 bg-white shadow-[0_1px_2px_rgba(3,18,43,0.04),0_10px_26px_-18px_rgba(3,18,43,0.2)] dark:border-[#E2D1BD]/15 dark:bg-[#0A1D3A]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#03122B]/10 px-4 py-3.5 sm:px-5 sm:py-4 dark:border-[#E2D1BD]/10">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid h-9 w-9 flex-none place-items-center rounded-[10px] border border-[#8C652D]/20 bg-[#8C652D]/10 text-[#8C652D] dark:border-[#C8A97E]/25 dark:bg-[#C8A97E]/15 dark:text-[#C8A97E]">
            <Icon name="layers" size={16} />
          </span>
          <div className="min-w-0">
            <h2 className="font-display text-[15px] font-semibold text-[#03122B] dark:text-[#F4EFE6]">
              Connected tools
            </h2>
            <p className="mt-0.5 text-[12.5px] text-[#525B6C] dark:text-[#9E9487]">
              Services the memory layer leans on
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 p-4 sm:p-5 lg:grid-cols-[minmax(0,1fr)_200px] lg:gap-6">
        <div className="min-w-0 divide-y divide-[#03122B]/10 dark:divide-[#E2D1BD]/10">
          {tools.map((tool) => (
            <div
              key={tool.name}
              className="flex min-h-[56px] items-center gap-3 py-3 first:pt-0 last:pb-0 sm:gap-3.5"
            >
              <span className="grid h-9 w-9 flex-none place-items-center rounded-[10px] border border-[#03122B]/15 bg-[#F7F2EA] text-[#03122B] dark:border-[#E2D1BD]/15 dark:bg-[#051329] dark:text-[#F4EFE6]">
                <Icon name={tool.icon} size={16} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[14px] font-medium text-[#03122B] dark:text-[#F4EFE6]">
                  {tool.name}
                </p>
                <p className="truncate text-[12px] text-[#525B6C] dark:text-[#9E9487]">
                  {tool.detail}
                </p>
              </div>
              <span className="flex flex-none items-center gap-1.5">
                <span
                  className={cn(
                    "h-2 w-2 rounded-full",
                    tool.status === "live"
                      ? "bg-[#157347] dark:bg-[#4FD18B]"
                      : tool.status === "down"
                        ? "bg-[#B4233C] dark:bg-[#F28496]"
                        : "bg-[#8C652D] dark:bg-[#C8A97E]"
                  )}
                />
                <span className="text-[12px] capitalize text-[#344156] dark:text-[#C8BFAE]">
                  {tool.status}
                </span>
              </span>
            </div>
          ))}
        </div>

        <aside className="flex min-w-0 flex-col justify-between gap-2 rounded-[12px] border border-[#03122B]/10 bg-[#F7F2EA] p-4 dark:border-[#E2D1BD]/10 dark:bg-[#051329]">
          <span className="text-[12px] font-medium text-[#525B6C] dark:text-[#9E9487]">
            Systems live
          </span>
          <span className="font-display text-[26px] font-semibold leading-none text-[#03122B] tabular-nums dark:text-[#F4EFE6]">
            {liveCount}
            <span className="text-[#525B6C] dark:text-[#9E9487]">/{tools.length}</span>
          </span>
          <span className="text-[12px] leading-relaxed text-[#344156] dark:text-[#C8BFAE]">
            Bedrock reasons, CockroachDB remembers, and S3 holds the raw archive.
          </span>
        </aside>
      </div>
    </section>
  );
}
