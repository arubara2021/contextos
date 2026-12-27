import { Icon } from "../shared/Icon";
import { MessageInput } from "./MessageInput";
import { FORGETTING_BUDGET_MAX } from "../../constants";

interface DiveComposerProps {
  error: string | null;
  onClearError: () => void;
  onSend: (text: string) => void;
  disabled: boolean;
  budgetUsed: number;
  budgetMax: number;
}

export function DiveComposer({
  error,
  onClearError,
  onSend,
  disabled,
  budgetUsed,
  budgetMax,
}: DiveComposerProps) {
  return (
    <div className="dive-composer">
      {error && (
        <div
          role="alert"
          className="mx-auto mb-2.5 flex max-w-[780px] items-center gap-3 rounded-[14px] border border-[#B4233C]/30 bg-[#B4233C]/10 px-4 py-2.5 dark:border-[#F28496]/35 dark:bg-[#F28496]/10"
        >
          <span className="grid h-6 w-6 flex-none place-items-center rounded-full border border-[#B4233C]/30 text-[#B4233C] dark:border-[#F28496]/35 dark:text-[#F28496]">
            <Icon name="close" size={11} />
          </span>
          <p className="min-w-0 flex-1 text-left text-[13px] leading-snug text-[#8F192E] dark:text-[#FFD1D9]">
            {error}
          </p>
          <button
            type="button"
            onClick={onClearError}
            className="rounded-full border border-[#B4233C]/30 px-3 py-1 text-[12px] font-medium text-[#8F192E] transition-colors hover:bg-[#B4233C]/15 dark:border-[#F28496]/35 dark:text-[#FFD1D9] dark:hover:bg-[#F28496]/15"
          >
            Dismiss
          </button>
        </div>
      )}

      <MessageInput onSend={onSend} disabled={disabled} />

      <div className="composer-hints">
        <span>Memories auto-inject</span>
        <span>Esc dismisses panels</span>
        <span className="ml-auto tabular-nums">
          Budget {budgetUsed}/{budgetMax || FORGETTING_BUDGET_MAX}
        </span>
      </div>
    </div>
  );
}
