import { useState } from "react";
import { ReigniteButton } from "./ReigniteButton";
import { StrengthBar } from "../context/StrengthBar";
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
    <article
      className={cn(
        "relative overflow-hidden rounded-2xl border p-4 shadow-soft transition-colors duration-150",
        critical
          ? "border-flare/35 bg-flare/[0.04]"
          : "border-line-strong bg-coal"
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "absolute bottom-3 left-0 top-3 w-[3px] rounded-r-full",
          critical ? "bg-flare" : "bg-ember/70"
        )}
      />

      <p className="pl-1.5 text-[13.5px] font-normal leading-relaxed text-bone">
        {reminder.message}
      </p>

      <div className="mt-3 flex flex-col gap-2">
        {reminder.memories.map((memory) => (
          <div
            key={memory.bucketId}
            className="rounded-xl border border-line bg-soot/65 px-3 py-2.5"
          >
            <div className="flex items-center justify-between gap-3">
              <span className="truncate text-[12.5px] font-medium text-bone">
                {memory.canonical}
              </span>
              <span className="font-mono text-[12px] font-semibold tabular-nums text-ember">
                {Math.round(memory.strength * 100)}%
              </span>
            </div>
            <div className="mt-2 flex items-center gap-3">
              <div className="flex-1">
                <StrengthBar strength={memory.strength} showValue={false} size="sm" />
              </div>
              <span className="flex-none font-mono text-[12px] tabular-nums text-faint">
                {Math.round(memory.daysSinceAccess)}d idle
              </span>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-3.5 flex flex-wrap items-center gap-2">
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
          className="inline-flex min-h-[44px] sm:min-h-[36px] select-none items-center justify-center rounded-[10px] border border-line-strong bg-coal px-3.5 py-1.5 text-[12.5px] font-medium text-stone transition-[transform,background-color,color] duration-150 ease-out-expo active:scale-[0.97] hover:bg-soot hover:text-bone disabled:pointer-events-none disabled:opacity-45 touch-manipulation"
          disabled={busy}
          onClick={() => void onDismiss(reminder)}
        >
          Keep active
        </button>
      </div>

      <p className="mt-2.5 font-mono text-[12px]  tracking-[0.01em] text-faint">
        signaled {relativeTime(reminder.createdAt)}
      </p>
    </article>
  );
}
