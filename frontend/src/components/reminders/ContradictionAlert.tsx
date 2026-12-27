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
    <article className="relative overflow-hidden rounded-2xl border border-mineral/30 bg-mineral/[0.06] p-4 shadow-soft">
      <span
        aria-hidden="true"
        className="absolute bottom-3 left-0 top-3 w-[3px] rounded-r-full bg-mineral"
      />

      <div className="flex items-center gap-2.5 pl-1.5">
        <svg
          width="26"
          height="14"
          viewBox="0 0 26 14"
          fill="none"
          className="flex-none"
          aria-hidden="true"
        >
          <circle cx="4" cy="7" r="3" fill="var(--ember)" />
          <circle cx="22" cy="7" r="3" fill="var(--mineral)" />
          <path
            d="M8 7l2.5-3 2 5 2.5-4 1 2h2"
            stroke="var(--flare)"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </svg>
        <p className="font-mono text-[12px] font-medium  tracking-[0.01em] text-mineral">
          Memory conflict
        </p>
      </div>

      <p className="mt-2.5 pl-1.5 text-[13.5px] leading-relaxed text-bone">
        {contradiction.conflictDescription}
      </p>

      <blockquote className="mt-2.5 rounded-xl border border-line bg-coal px-3.5 py-2.5 text-[12.5px] italic leading-relaxed text-stone">
        “{contradiction.newInformation}”
      </blockquote>

      <div className="mt-3.5 flex items-center justify-between gap-2 pl-1.5">
        <span className="font-mono text-[12px]  tracking-[0.01em] text-faint">
          {relativeTime(contradiction.createdAt)}
        </span>
        <button
          type="button"
          className="inline-flex min-h-[44px] sm:min-h-[36px] select-none items-center justify-center gap-1.5 rounded-[10px] border border-mineral-deep/30 bg-mineral px-3.5 py-1.5 text-[12.5px] font-medium text-on-accent shadow-mineral transition-[transform,background-color] duration-150 ease-out-expo active:scale-[0.97] hover:bg-mineral-hi disabled:pointer-events-none disabled:opacity-45 touch-manipulation"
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
