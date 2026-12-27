import { useDemo } from "../../hooks/useDemo";
import { Icon } from "../shared/Icon";
import { cn } from "../../lib/utils";

export function DemoBanner() {
  const { isDemoActive, formattedRemaining, bannerHidden, hideBanner } = useDemo();
  if (!isDemoActive || bannerHidden) return null;

  const isUrgent = formattedRemaining.startsWith("0");

  return (
    <div className="pointer-events-none fixed inset-x-0 top-[calc(10px+env(safe-area-inset-top))] z-toast flex justify-center px-4">
      <div
        className={cn(
          "pointer-events-auto flex items-center gap-2.5 rounded-full border px-3.5 py-1.5 shadow-lift backdrop-blur-xl",
          isUrgent
            ? "border-flare/45 bg-flare/10 text-flare"
            : "border-mineral/35 bg-coal/90 text-mineral"
        )}
      >
        <span
          className={cn(
            "h-2 w-2 flex-none rounded-full",
            isUrgent ? "bg-flare" : "bg-mineral"
          )}
        />

        <span className="font-mono text-[12px] font-medium  tracking-[0.01em]">
          Sandbox
        </span>

        <span
          className={cn(
            "font-mono text-[12px] font-semibold tabular-nums",
            isUrgent ? "text-flare" : "text-bone"
          )}
        >
          {formattedRemaining}
        </span>

        <span className="hidden font-mono text-[12px]  tracking-[0.01em] text-stone sm:inline">
          temporary session
        </span>

        <button
          type="button"
          onClick={hideBanner}
          className="ml-0.5 grid h-7 w-7 place-items-center rounded-full text-stone transition-colors hover:bg-soot hover:text-bone touch-manipulation"
          aria-label="Hide sandbox banner"
        >
          <Icon name="close" size={11} />
        </button>
      </div>
    </div>
  );
}
