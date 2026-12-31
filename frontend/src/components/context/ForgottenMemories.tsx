import { Icon } from "../shared/Icon";
import { Button } from "../shared/Button";
import { EmptyState } from "../shared/EmptyState";
import { TypeBadge } from "./TypeBadge";
import type { MemorySummary } from "../../types";

interface ForgottenMemoriesProps {
  memories: MemorySummary[];
  onInspect?: (bucketId: string) => void;
  onReignite?: (bucketId: string) => void;
  reignitingId?: string | null;
}

export function ForgottenMemories({
  memories,
  onInspect,
  onReignite,
  reignitingId = null,
}: ForgottenMemoriesProps) {
  return (
    <section className="arc-panel arc-cold" aria-label="Cold storage">
      <div className="arc-cold-head">
        <div className="arc-cold-title">
          <span className="arc-cold-dot" aria-hidden="true" />
          <h2>Cold storage</h2>
          <span className="arc-cold-count">
            {memories.length} {memories.length === 1 ? "memory" : "memories"}
          </span>
        </div>
        <span className="arc-pill">below 10% strength</span>
      </div>

      {memories.length === 0 ? (
        <EmptyState
          compact
          icon="spark"
          title="Nothing in cold storage"
          sub="All extracted memories are currently above the 10% retention threshold."
        />
      ) : (
        <div>
          {memories.map((memory) => {
            const pct = Math.round(memory.strength * 100);
            const busy = reignitingId === memory.bucketId;

            return (
              <div key={memory.bucketId} className="arc-cold-row">
                <button
                  type="button"
                  onClick={() => onInspect?.(memory.bucketId)}
                  className="arc-cold-main"
                >
                  <TypeBadge type={memory.conceptType} size="sm" />
                  <div className="arc-cold-info">
                    <p className="arc-cold-name">{memory.canonical}</p>
                    <p className="arc-cold-meta">
                      {Math.round(memory.daysSinceAccess)}d idle · {pct}% strength
                    </p>
                  </div>
                </button>

                <div className="arc-cold-actions">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => onInspect?.(memory.bucketId)}
                  >
                    Inspect
                  </Button>
                  {onReignite && (
                    <Button
                      variant="mineral"
                      size="sm"
                      onClick={() => onReignite(memory.bucketId)}
                      disabled={busy}
                      loading={busy}
                      icon={!busy ? <Icon name="spark" size={13} /> : undefined}
                    >
                      {busy ? "Reigniting…" : "Reignite"}
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="arc-cold-foot">
        Reignite a cold memory or reference it in a Dive to restore its strength
      </div>
    </section>
  );
}
