import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Icon } from "../shared/Icon";
import { Button } from "../shared/Button";
import { AnimatedMetric, EASE_CINEMATIC } from "../shared/MotionPrimitives";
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
    { label: "Memories", value: stats?.exportable.buckets ?? 0 },
    { label: "Documents", value: stats?.exportable.documents ?? 0 },
    { label: "Sessions", value: stats?.exportable.sessions ?? 0 },
    { label: "Embeddings", value: stats?.exportable.embeddings ?? 0 },
  ];

  return (
    <section className="set-sheet">
      <div className="set-sheet-head">
        <div className="set-sheet-id">
          <span className="set-seal">
            <Icon name="database" size={16} />
          </span>
          <div className="min-w-0">
            <h2 className="set-sheet-title">Storage &amp; export</h2>
            <p className="set-sheet-sub">
              Weigh the vault and export your graph
            </p>
          </div>
        </div>
        <div className="set-head-tools">
          {stats && (
            <span className="set-head-note">
              <strong>{stats.storage.objectCount} objects</strong>
              Sealed in the vault
            </span>
          )}
        </div>
      </div>

      <div className="set-sheet-body">
        <div className="set-main">
          <div className="set-tally" aria-busy={stats === null}>
            {tiles.map((tile) => (
              <div key={tile.label} className="set-tally-cell">
                <span className="set-tally-label">{tile.label}</span>
                {stats ? (
                  <AnimatedMetric
                    value={tile.value}
                    className="set-tally-value"
                    duration={0.9}
                  />
                ) : (
                  <>
                    <span
                      className="skeleton set-tally-skeleton"
                      aria-hidden="true"
                    />
                    <span className="sr-only">Loading {tile.label}</span>
                  </>
                )}
              </div>
            ))}
          </div>

          <p className="set-meta-line">
            {stats
              ? `${formatNumber(stats.exportable.relationships)} relationships · ${formatNumber(stats.exportable.messages)} messages`
              : "Reading vault totals…"}
          </p>

          <div className="set-actions">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => void handleExport("memories")}
              disabled={working !== null}
              loading={working === "memories"}
              icon={
                working !== "memories" ? (
                  <Icon name="download" size={14} />
                ) : undefined
              }
            >
              {working === "memories" ? "Exporting…" : "Export memories"}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => void handleExport("conversations")}
              disabled={working !== null}
              loading={working === "conversations"}
              icon={
                working !== "conversations" ? (
                  <Icon name="download" size={14} />
                ) : undefined
              }
            >
              {working === "conversations"
                ? "Exporting…"
                : "Export conversations"}
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => void handleBackup()}
              disabled={working !== null}
              loading={working === "backup"}
              icon={
                working !== "backup" ? (
                  <Icon name="database" size={14} />
                ) : undefined
              }
            >
              {working === "backup" ? "Sealing…" : "Full backup"}
            </Button>
          </div>

          <AnimatePresence>
            {backupMessage && (
              <motion.div
                className="set-receipt"
                role="status"
                initial={{ opacity: 0, y: 8, scale: 0.985 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.32, ease: EASE_CINEMATIC }}
              >
                <span className="set-receipt-mark" aria-hidden="true">
                  <Icon name="check" size={13} />
                </span>
                <p className="set-receipt-text">{backupMessage}</p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <aside className="set-margin">
          <span className="set-margin-label">Object storage</span>
          <span className="set-margin-value is-brass">
            {stats ? formatBytes(stats.storage.totalSizeBytes) : "—"}
          </span>
          <span className="set-margin-copy">
            Raw documents and sealed backups live in S3; the live graph lives
            in CockroachDB.
          </span>
        </aside>
      </div>
    </section>
  );
}
