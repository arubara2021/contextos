import { useState } from "react";
import { ReigniteButton } from "./ReigniteButton";
import { StrengthBar } from "../context/StrengthBar";
import { Icon } from "../shared/Icon";
import { relativeTime } from "../../utils/date";
import { cn } from "../../lib/utils";
import type { Reminder } from "../../types";

interface ReminderCardProps {
  reminder: Reminder;
  onReignite: (reminder: Reminder) => void | Promise<void>;
  onDismiss: (reminder: Reminder) => void | Promise<void>;
}

export function ReminderCard({ reminder, onReignite, onDismiss }: ReminderCardProps) {
  const [busy, setBusy] = useState(false);
  const critical = reminder.memories.some((memory) => memory.strength < 0.4);

  return (
    <article className={cn("reminder-card", critical && "is-critical")}>
      <div className="reminder-head">
        <span className="reminder-seal" aria-hidden="true">
          <Icon name={critical ? "bell" : "history"} size={12} />
        </span>
        <span className="reminder-kicker">
          {critical ? "Critical decay" : "Fading memory"}
        </span>
        <span className="reminder-time">
          Signaled {relativeTime(reminder.createdAt)}
        </span>
      </div>

      <p className="reminder-message">{reminder.message}</p>

      <div className="reminder-list">
        {reminder.memories.map((memory) => (
          <div key={memory.bucketId} className="reminder-memory">
            <div className="reminder-memory-top">
              <span className="reminder-memory-name">{memory.canonical}</span>
              <span className="reminder-pct">
                {Math.round(memory.strength * 100)}%
              </span>
            </div>
            <div className="reminder-memory-meta">
              <StrengthBar strength={memory.strength} showValue={false} size="sm" />
              <span className="reminder-idle">
                {Math.round(memory.daysSinceAccess)}d idle
              </span>
            </div>
          </div>
        ))}
      </div>

      <div className="reminder-actions">
        <ReigniteButton
          size="sm"
          disabled={busy}
          onReignite={async () => {
            setBusy(true);
            try {
              await onReignite(reminder);
            } finally {
              setBusy(false);
            }
          }}
        />
        <button
          type="button"
          className="reminder-dismiss"
          disabled={busy}
          onClick={() => void onDismiss(reminder)}
        >
          Keep active
        </button>
      </div>
    </article>
  );
}
