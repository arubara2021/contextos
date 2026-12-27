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
}: DiveTopBarProps) {
  return (
    <header
      className={cn(
        "relative z-10 flex min-h-[54px] flex-none items-center gap-1.5 border-b border-[#03122B]/10 bg-[#FAF6EF] px-2.5 py-2 dark:border-[#E2D1BD]/10 dark:bg-[#07172E] md:min-h-[60px] md:gap-3 md:px-5",
        !hasTopBanner && "pt-[max(0.5rem,env(safe-area-inset-top))]"
      )}
    >
      <button
        type="button"
        className={cn(
          "grid h-9 w-9 flex-none place-items-center rounded-[10px] border transition-[transform,background-color,border-color,color] duration-150 ease-out-expo active:scale-[0.96] touch-manipulation",
          historyOpen
            ? "border-[#8C652D]/30 bg-[#8C652D]/10 text-[#8C652D] dark:border-[#C8A97E]/35 dark:bg-[#C8A97E]/15 dark:text-[#C8A97E]"
            : "border-transparent text-[#344156] hover:bg-[#03122B]/5 hover:text-[#03122B] dark:text-[#C8BFAE] dark:hover:bg-[#F4EFE6]/10 dark:hover:text-[#F4EFE6]"
        )}
        onClick={onToggleHistory}
        aria-label={historyOpen ? "Hide conversations" : "Show conversations"}
        aria-expanded={historyOpen}
        title="Conversations"
      >
        <Icon name="panel" size={17} />
      </button>

      <h2 className="min-w-0 flex-1 truncate font-display text-[15px] font-semibold tracking-[-0.015em] text-[#03122B] dark:text-[#F4EFE6] md:text-[16px]">
        {sessionTitle}
      </h2>

      <div className="ml-auto flex flex-none items-center gap-1 md:gap-2">
        <span className="inline-flex lg:hidden">
          <ThemeToggle
            variant="icon"
            className="h-9 w-9 min-h-[36px] min-w-[36px] rounded-[10px] border border-[#03122B]/15 bg-white text-[#03122B] shadow-none hover:bg-[#F4EEE4] dark:border-[#E2D1BD]/20 dark:bg-[#0A1D3A] dark:text-[#F4EFE6] dark:hover:bg-[#11284B]"
          />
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
          className={cn(
            "grid h-9 w-9 flex-none place-items-center rounded-[10px] border transition-[transform,background-color,border-color,color] duration-150 ease-out-expo active:scale-[0.96] touch-manipulation",
            stripOpen
              ? "border-[#8C652D]/30 bg-[#8C652D]/10 text-[#8C652D] dark:border-[#C8A97E]/35 dark:bg-[#C8A97E]/15 dark:text-[#C8A97E]"
              : "border-transparent text-[#344156] hover:bg-[#03122B]/5 hover:text-[#03122B] dark:text-[#C8BFAE] dark:hover:bg-[#F4EFE6]/10 dark:hover:text-[#F4EFE6]"
          )}
          onClick={onToggleStrip}
          aria-label="Active context"
          aria-expanded={stripOpen}
          title="Active context"
        >
          <Icon name="graph" size={17} />
        </button>
      </div>
    </header>
  );
}
