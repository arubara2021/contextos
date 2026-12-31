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
  const maxBudget = budgetMax || FORGETTING_BUDGET_MAX;
  const budgetPercent = Math.max(
    0,
    Math.min(100, (budgetUsed / maxBudget) * 100)
  );

  return (
    <div className="dive-composer">
      {error && (
        <div role="alert" className="dive-error">
          <span className="dive-error-icon" aria-hidden="true">
            <Icon name="close" size={11} />
          </span>
          <p className="dive-error-text">{error}</p>
          <button
            type="button"
            onClick={onClearError}
            className="dive-error-dismiss"
          >
            Dismiss
          </button>
        </div>
      )}

      <MessageInput onSend={onSend} disabled={disabled} />

      <div className="dive-composer-hints">
        <span>Memories auto-inject</span>
        <span>Esc dismisses panels</span>
        <span className="dive-budget">
          <span className="dive-budget-track" aria-hidden="true">
            <i style={{ width: `${budgetPercent}%` }} />
          </span>
          Budget {budgetUsed}/{maxBudget}
        </span>
      </div>
    </div>
  );
}
