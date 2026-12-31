import { useState } from "react";
import { Icon } from "../shared/Icon";
import { relativeTime } from "../../utils/date";
import type { Contradiction } from "../../types";

interface ContradictionAlertProps {
  contradiction: Contradiction;
  onResolve: (contradictionId: string) => void | Promise<void>;
}

export function ContradictionAlert({ contradiction, onResolve }: ContradictionAlertProps) {
  const [busy, setBusy] = useState(false);

  return (
    <article className="conflict-card">
      <div className="conflict-head">
        <svg
          width="28"
          height="15"
          viewBox="0 0 28 15"
          fill="none"
          className="flex-none"
          aria-hidden="true"
        >
          <circle cx="4.5" cy="7.5" r="3" fill="var(--brand-primary)" />
          <circle cx="23.5" cy="7.5" r="3" fill="var(--accent-refined)" />
          <path
            d="M8.5 7.5 11 4.5l2.2 5.5 2.4-4.2 1.1 1.7h2.3"
            stroke="var(--state-danger)"
            strokeWidth="1.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <p className="conflict-kicker">Memory in conflict</p>
      </div>

      <p className="conflict-desc">{contradiction.conflictDescription}</p>

      <blockquote className="conflict-quote">
        “{contradiction.newInformation}”
      </blockquote>

      <div className="conflict-foot">
        <span className="conflict-time">{relativeTime(contradiction.createdAt)}</span>
        <button
          type="button"
          className="conflict-resolve"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await onResolve(contradiction.contradictionId);
            } finally {
              setBusy(false);
            }
          }}
        >
          <Icon name="check" size={13} />
          <span>{busy ? "Resolving…" : "Resolve"}</span>
        </button>
      </div>
    </article>
  );
}
