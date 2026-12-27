import { Icon } from "../shared/Icon";
import { ThemeToggle } from "../shared/ThemeToggle";

export function AppearanceSettings() {
  return (
    <section className="w-full min-w-0 overflow-hidden rounded-[16px] border border-[#03122B]/15 bg-white shadow-[0_1px_2px_rgba(3,18,43,0.04),0_10px_26px_-18px_rgba(3,18,43,0.2)] dark:border-[#E2D1BD]/15 dark:bg-[#0A1D3A]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#03122B]/10 px-4 py-3.5 sm:px-5 sm:py-4 dark:border-[#E2D1BD]/10">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid h-9 w-9 flex-none place-items-center rounded-[10px] border border-[#8C652D]/20 bg-[#8C652D]/10 text-[#8C652D] dark:border-[#C8A97E]/25 dark:bg-[#C8A97E]/15 dark:text-[#C8A97E]">
            <Icon name="spark" size={16} />
          </span>
          <div className="min-w-0">
            <h2 className="font-display text-[15px] font-semibold text-[#03122B] dark:text-[#F4EFE6]">
              Appearance
            </h2>
            <p className="mt-0.5 text-[12.5px] text-[#525B6C] dark:text-[#9E9487]">
              Surface palette and contrast mode
            </p>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-5 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div className="min-w-0 max-w-md space-y-1.5">
          <p className="text-[14.5px] font-semibold text-[#03122B] dark:text-[#F4EFE6]">
            Felt Navy &amp; Parchment
          </p>
          <p className="text-[13.5px] leading-relaxed text-[#344156] dark:text-[#C8BFAE]">
            Choose Warm Parchment (light), Felt Navy (dark), or follow your
            operating system preference across desktop, mobile, and Cortex.
          </p>
        </div>
        <ThemeToggle
          variant="segmented"
          className="max-w-full self-start border-[#03122B]/15 bg-[#F7F2EA] sm:self-center dark:border-[#E2D1BD]/15 dark:bg-[#051329]"
        />
      </div>
    </section>
  );
}
