import { useEffect, useState } from "react";
import { Icon } from "../shared/Icon";
import { Button } from "../shared/Button";
import { api } from "../../api";
import { formatBytes, formatNumber } from "../../utils/format";
import type { ExportStatsResponse } from "../../types";

export function StorageSettings() {
  const [stats, setStats] = useState<ExportStatsResponse | null>(null);
  const [working, setWorking] = useState<string | null>(null);
  const [backupMessage, setBackupMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    api.export
      .stats()
      .then((result) => {
        if (!cancelled) setStats(result);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const downloadJson = (data: unknown, filename: string) => {
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const handleExport = async (kind: "memories" | "conversations") => {
    if (working) return;
    setWorking(kind);
    try {
      const data =
        kind === "memories"
          ? await api.export.memories()
          : await api.export.conversations();
      downloadJson(data, `contextos-${kind}-${Date.now()}.json`);
    } finally {
      setWorking(null);
    }
  };

  const handleBackup = async () => {
    if (working) return;
    setWorking("backup");
    try {
      const result = await api.export.backup();
      setBackupMessage(
        `${result.message} — ${Object.entries(result.summary)
          .map(([key, value]) => `${key}: ${value}`)
          .join(" · ")}`
      );
    } finally {
      setWorking(null);
    }
  };

  const tiles = [
    {
      label: "Memories",
      value: stats ? formatNumber(stats.exportable.buckets) : "—",
    },
    {
      label: "Documents",
      value: stats ? formatNumber(stats.exportable.documents) : "—",
    },
    {
      label: "Sessions",
      value: stats ? formatNumber(stats.exportable.sessions) : "—",
    },
    {
      label: "Embeddings",
      value: stats ? formatNumber(stats.exportable.embeddings) : "—",
    },
  ];

  return (
    <section className="w-full min-w-0 overflow-hidden rounded-[16px] border border-[#03122B]/15 bg-white shadow-[0_1px_2px_rgba(3,18,43,0.04),0_10px_26px_-18px_rgba(3,18,43,0.2)] dark:border-[#E2D1BD]/15 dark:bg-[#0A1D3A]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#03122B]/10 px-4 py-3.5 sm:px-5 sm:py-4 dark:border-[#E2D1BD]/10">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid h-9 w-9 flex-none place-items-center rounded-[10px] border border-[#8C652D]/20 bg-[#8C652D]/10 text-[#8C652D] dark:border-[#C8A97E]/25 dark:bg-[#C8A97E]/15 dark:text-[#C8A97E]">
            <Icon name="database" size={16} />
          </span>
          <div className="min-w-0">
            <h2 className="font-display text-[15px] font-semibold text-[#03122B] dark:text-[#F4EFE6]">
              Storage &amp; export
            </h2>
            <p className="mt-0.5 text-[12.5px] text-[#525B6C] dark:text-[#9E9487]">
              Weigh the vault and export your graph
            </p>
          </div>
        </div>
        {stats && (
          <span className="text-[12px] text-[#525B6C] tabular-nums dark:text-[#9E9487]">
            {stats.storage.objectCount} objects
          </span>
        )}
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 p-4 sm:p-5 lg:grid-cols-[minmax(0,1fr)_200px] lg:gap-6">
        <div className="min-w-0">
          <div className="grid grid-cols-2 gap-3">
            {tiles.map((tile) => (
              <div
                key={tile.label}
                className="min-w-0 rounded-[12px] border border-[#03122B]/10 bg-[#F7F2EA] px-4 py-3.5 dark:border-[#E2D1BD]/10 dark:bg-[#051329]"
              >
                <p className="text-[12px] text-[#525B6C] dark:text-[#9E9487]">
                  {tile.label}
                </p>
                <p className="mt-1.5 font-display text-2xl font-semibold leading-none text-[#03122B] tabular-nums dark:text-[#F4EFE6]">
                  {tile.value}
                </p>
              </div>
            ))}
          </div>

          {stats && (
            <p className="mt-4 text-[12px] text-[#525B6C] tabular-nums dark:text-[#9E9487]">
              {formatNumber(stats.exportable.relationships)} relationships ·{" "}
              {formatNumber(stats.exportable.messages)} messages
            </p>
          )}

          <div className="mt-5 flex flex-wrap gap-2.5">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => void handleExport("memories")}
              disabled={working !== null}
              loading={working === "memories"}
              icon={working !== "memories" ? <Icon name="download" size={14} /> : undefined}
            >
              {working === "memories" ? "Exporting…" : "Export memories"}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => void handleExport("conversations")}
              disabled={working !== null}
              loading={working === "conversations"}
              icon={working !== "conversations" ? <Icon name="download" size={14} /> : undefined}
            >
              {working === "conversations" ? "Exporting…" : "Export conversations"}
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => void handleBackup()}
              disabled={working !== null}
              loading={working === "backup"}
              icon={working !== "backup" ? <Icon name="database" size={14} /> : undefined}
            >
              {working === "backup" ? "Sealing…" : "Full backup"}
            </Button>
          </div>

          {backupMessage && (
            <p className="mt-4 rounded-[12px] border border-[#8C652D]/30 bg-[#8C652D]/10 px-3.5 py-2.5 text-[13px] leading-relaxed text-[#03122B] dark:border-[#C8A97E]/30 dark:bg-[#C8A97E]/15 dark:text-[#F4EFE6]">
              {backupMessage}
            </p>
          )}
        </div>

        <aside className="flex min-w-0 flex-col justify-between gap-2 rounded-[12px] border border-[#03122B]/10 bg-[#F7F2EA] p-4 dark:border-[#E2D1BD]/10 dark:bg-[#051329]">
          <span className="text-[12px] font-medium text-[#525B6C] dark:text-[#9E9487]">
            Object storage
          </span>
          <span className="font-display text-[24px] font-semibold leading-none text-[#8C652D] tabular-nums dark:text-[#C8A97E]">
            {stats ? formatBytes(stats.storage.totalSizeBytes) : "—"}
          </span>
          <span className="text-[12px] leading-relaxed text-[#344156] dark:text-[#C8BFAE]">
            Raw documents and sealed backups live in S3; the live graph lives in
            CockroachDB.
          </span>
        </aside>
      </div>
    </section>
  );
}
