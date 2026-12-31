import { Icon } from "../shared/Icon";
import { ThemeToggle } from "../shared/ThemeToggle";
import { ModelSelector } from "./ModelSelector";
import type { ModelInfo } from "../../types";
import { cn } from "../../lib/utils";

interface DiveTopBarProps {
  hasTopBanner?: boolean;
  historyOpen: boolean;
  onToggleHistory: () => void;
  sessionTitle: string;
  stripOpen: boolean;
  onToggleStrip: () => void;
  models: ModelInfo[];
  activeKey: string | undefined;
  defaultKey: string | undefined;
  offline: boolean;
  loading: boolean;
  onSelectModel: (key: string) => void;
  contextCount?: number;
}

export function DiveTopBar({
  hasTopBanner = false,
  historyOpen,
  onToggleHistory,
  sessionTitle,
  stripOpen,
  onToggleStrip,
  models,
  activeKey,
  defaultKey,
  offline,
  loading,
  onSelectModel,
  contextCount = 0,
}: DiveTopBarProps) {
  return (
    <header className={cn("dive-top", hasTopBanner && "has-banner")}>
      <button
        type="button"
        className={cn("dive-icon-btn", historyOpen && "is-active")}
        onClick={onToggleHistory}
        aria-label={historyOpen ? "Hide conversations" : "Show conversations"}
        aria-expanded={historyOpen}
        title="Conversations"
      >
        <Icon name="panel" size={17} />
      </button>

      <div className="dive-top-title-block">
        <h2 className="dive-top-title">{sessionTitle}</h2>
        <span className="dive-top-sub">Reading room</span>
      </div>

      <div className="dive-top-actions">
        <span className="dive-top-theme">
          <ThemeToggle variant="icon" className="dive-icon-btn" />
        </span>

        <ModelSelector
          models={models}
          activeKey={activeKey}
          defaultKey={defaultKey}
          offline={offline}
          loading={loading}
          onSelect={onSelectModel}
        />

        <button
          type="button"
          className={cn("dive-icon-btn", stripOpen && "is-active")}
          onClick={onToggleStrip}
          aria-label="Active context"
          aria-expanded={stripOpen}
          title="Active context"
        >
          <Icon name="graph" size={17} />
          {contextCount > 0 && (
            <span className="dive-ctx-badge" aria-hidden="true">
              {contextCount > 99 ? "99+" : contextCount}
            </span>
          )}
        </button>
      </div>
    </header>
  );
}
