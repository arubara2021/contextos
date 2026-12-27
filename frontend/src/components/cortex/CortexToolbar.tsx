import type { ReactNode } from "react";
import { LayoutGroup, motion } from "framer-motion";
import { Icon } from "../shared/Icon";
import { ThemeToggle } from "../shared/ThemeToggle";
import { SPRING_CRISP } from "../shared/MotionPrimitives";
import { CORTEX_LAYOUTS } from "../../constants";
import type { LayoutMode } from "../../cortex/types";
import { cn } from "../../lib/utils";

interface CortexToolbarProps {
  canGoBack?: boolean;
  backLabel?: string;
  onBack?: () => void;
  layout?: LayoutMode;
  onLayoutChange?: (layout: LayoutMode) => void;
  onSearch?: () => void;
  onFilters?: () => void;
  onLegend?: () => void;
  onFit?: () => void;
  onZoomIn?: () => void;
  onZoomOut?: () => void;
  searchActive?: boolean;
  filtersActive?: boolean;
  legendActive?: boolean;
  activeFilterCount?: number;
  isInsideDocument?: boolean;
  showFilterButton?: boolean;
}

const LAYOUT_LABELS: Record<LayoutMode, string> = {
  constellation: "Constellation",
  orbit: "Orbit",
  timeline: "Timeline",
};

function ToolButton({
  label,
  active = false,
  disabled = false,
  onClick,
  children,
  className,
}: {
  label: string;
  active?: boolean;
  disabled?: boolean;
  onClick?: () => void;
  children: ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button"
      className={cn(
        "relative grid h-[32px] min-w-[32px] place-items-center rounded-full px-2.5 text-[12.5px] font-medium transition-[background-color,color,transform] duration-150 ease-out-expo active:scale-[0.96] touch-manipulation",
        active
          ? "bg-[#8C6D3F]/15 text-[#03122B] dark:bg-[#C8A97E]/20 dark:text-[#F4EFE6]"
          : "text-[#3C495F] hover:bg-[#03122B]/[0.06] hover:text-[#03122B] dark:text-[#C4B8A6] dark:hover:bg-[#F4EFE6]/[0.08] dark:hover:text-[#F4EFE6]",
        disabled && "pointer-events-none opacity-35",
        className
      )}
      onClick={onClick}
      aria-label={label}
      title={label}
    >
      {children}
    </button>
  );
}

export function CortexToolbar({
  canGoBack = false,
  backLabel = "Core",
  onBack,
  layout = "constellation",
  onLayoutChange,
  onSearch,
  onFilters,
  onLegend,
  onFit,
  onZoomIn,
  onZoomOut,
  searchActive = false,
  filtersActive = false,
  legendActive = false,
  activeFilterCount = 0,
  showFilterButton = true,
}: CortexToolbarProps) {
  const nextLayout = () => {
    if (!onLayoutChange) return;
    const idx = CORTEX_LAYOUTS.indexOf(layout);
    const next = CORTEX_LAYOUTS[(idx + 1) % CORTEX_LAYOUTS.length];
    onLayoutChange(next);
  };

  return (
    <>
      {/* Desktop Top Floating Capsule Toolbar (>= 768px) */}
      <div className="pointer-events-none absolute inset-x-0 top-[calc(18px_+_env(safe-area-inset-top))] z-[42] hidden justify-center px-4 md:flex">
        <div className="pointer-events-auto flex h-[46px] max-w-full items-center gap-1 rounded-full border border-[#03122B]/20 bg-white/95 px-2 shadow-[0_14px_32px_-14px_rgba(3,18,43,0.24)] backdrop-blur-xl dark:border-[#E2D1BD]/25 dark:bg-[#0A1D3A]/95 dark:shadow-[0_18px_40px_-14px_rgba(0,4,14,0.75)]">
          {canGoBack && (
            <>
              <button
                type="button"
                onClick={onBack}
                className="inline-flex h-[32px] items-center gap-1.5 rounded-full border border-[#03122B]/20 bg-[#F4EFE6] px-3 text-[12.5px] font-semibold text-[#03122B] transition-colors hover:bg-[#E9E0D1] active:scale-[0.97] dark:border-[#E2D1BD]/25 dark:bg-[#F4EFE6]/[0.08] dark:text-[#F4EFE6] dark:hover:bg-[#F4EFE6]/[0.15]"
                aria-label={`Back to ${backLabel}`}
              >
                <Icon name="back" size={14} />
                <span>{backLabel}</span>
              </button>
              <span className="mx-1 h-4 w-px bg-[#03122B]/15 dark:bg-[#E2D1BD]/15" />
            </>
          )}

          {onLayoutChange && (
            <LayoutGroup id="cortex-toolbar-layout">
              <div
                className="flex items-center gap-0.5 rounded-full bg-[#03122B]/[0.05] p-0.5 dark:bg-[#F4EFE6]/[0.06]"
                role="tablist"
                aria-label="Graph layout mode"
              >
                {CORTEX_LAYOUTS.map((mode) => {
                  const selected = layout === mode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => onLayoutChange(mode)}
                      className={cn(
                        "relative h-[30px] rounded-full px-3 text-[12.5px] font-medium transition-colors duration-150",
                        selected
                          ? "font-semibold text-[#FAF6EF] dark:text-[#020D24]"
                          : "text-[#3C495F] hover:text-[#03122B] dark:text-[#C4B8A6] dark:hover:text-[#F4EFE6]"
                      )}
                    >
                      {selected && (
                        <motion.span
                          layoutId="cortex-layout-pill"
                          transition={SPRING_CRISP}
                          className="absolute inset-0 rounded-full bg-[#03122B] shadow-sm dark:bg-[#F4EFE6]"
                        />
                      )}
                      <span className="relative z-10">{LAYOUT_LABELS[mode]}</span>
                    </button>
                  );
                })}
              </div>
              <span className="mx-1 h-4 w-px bg-[#03122B]/15 dark:bg-[#E2D1BD]/15" />
            </LayoutGroup>
          )}

          {showFilterButton && (
            <ToolButton
              label="Filters"
              active={filtersActive}
              onClick={onFilters}
            >
              <span className="flex items-center gap-1.5">
                <Icon name="settings" size={15} />
                <span className="hidden lg:inline">Filters</span>
                {activeFilterCount > 0 && (
                  <span className="grid h-[18px] min-w-[18px] place-items-center rounded-full bg-[#8C6D3F] px-1 font-mono text-[11px] font-semibold text-[#FAF6EF] tabular-nums dark:bg-[#C8A97E] dark:text-[#020D24]">
                    {activeFilterCount}
                  </span>
                )}
              </span>
            </ToolButton>
          )}

          <ToolButton label="Legend" active={legendActive} onClick={onLegend}>
            <Icon name="panel" size={15} />
          </ToolButton>

          <button
            type="button"
            onClick={onSearch}
            className={cn(
              "inline-flex h-[32px] items-center gap-1.5 rounded-full px-3 text-[12.5px] font-medium transition-colors active:scale-[0.97]",
              searchActive
                ? "bg-[#8C6D3F]/15 text-[#03122B] dark:bg-[#C8A97E]/20 dark:text-[#F4EFE6]"
                : "text-[#3C495F] hover:bg-[#03122B]/[0.06] hover:text-[#03122B] dark:text-[#C4B8A6] dark:hover:bg-[#F4EFE6]/[0.08] dark:hover:text-[#F4EFE6]"
            )}
            aria-label="Search memories (⌘K)"
            title="Search (⌘K)"
          >
            <Icon name="search" size={14} />
            <span className="hidden xl:inline">Search</span>
            <kbd className="hidden rounded border border-[#03122B]/15 px-1 py-px font-mono text-[11px] text-[#5B6270] xl:inline-block dark:border-[#E2D1BD]/20 dark:text-[#9E9487]">
              ⌘K
            </kbd>
          </button>

          <span className="mx-1 h-4 w-px bg-[#03122B]/15 dark:bg-[#E2D1BD]/15" />

          <ToolButton label="Fit view" onClick={onFit}>
            <span>Fit</span>
          </ToolButton>

          {onZoomOut && (
            <ToolButton label="Zoom out" onClick={onZoomOut} className="px-2">
              <span className="text-[15px] leading-none">−</span>
            </ToolButton>
          )}

          {onZoomIn && (
            <ToolButton label="Zoom in" onClick={onZoomIn} className="px-2">
              <span className="text-[15px] leading-none">+</span>
            </ToolButton>
          )}
        </div>
      </div>

      {/* Mobile Top Compact Bar (< 768px) */}
      <div className="pointer-events-none absolute inset-x-3 top-[calc(12px_+_env(safe-area-inset-top))] z-[42] flex items-center justify-between gap-2 md:hidden">
        {canGoBack ? (
          <button
            type="button"
            onClick={onBack}
            className="pointer-events-auto inline-flex h-10 min-w-[40px] items-center gap-1.5 rounded-full border border-[#03122B]/20 bg-white/95 px-3.5 text-[13px] font-semibold text-[#03122B] shadow-[0_8px_20px_-10px_rgba(3,18,43,0.26)] backdrop-blur-xl active:scale-[0.97] dark:border-[#E2D1BD]/25 dark:bg-[#0A1D3A]/95 dark:text-[#F4EFE6]"
            aria-label={`Back to ${backLabel}`}
          >
            <Icon name="back" size={15} />
            <span>{backLabel}</span>
          </button>
        ) : (
          <div className="pointer-events-auto inline-flex h-10 items-center gap-2 rounded-full border border-[#03122B]/20 bg-white/95 px-3.5 shadow-[0_8px_20px_-10px_rgba(3,18,43,0.26)] backdrop-blur-xl dark:border-[#E2D1BD]/25 dark:bg-[#0A1D3A]/95">
            <span className="h-2 w-2 rounded-full bg-[#8C652D] dark:bg-[#C8A97E]" />
            <span className="font-display text-[13px] font-semibold tracking-[-0.015em] text-[#03122B] dark:text-[#F4EFE6]">
              Cortex
            </span>
          </div>
        )}

        <div className="pointer-events-auto flex items-center gap-1.5">
          {showFilterButton && (
            <button
              type="button"
              onClick={onFilters}
              className={cn(
                "relative inline-flex h-10 min-w-[40px] items-center justify-center gap-1.5 rounded-full border px-3 text-[12.5px] font-semibold shadow-[0_8px_20px_-10px_rgba(3,18,43,0.24)] backdrop-blur-xl transition-transform duration-150 active:scale-[0.97]",
                filtersActive
                  ? "border-[#8C652D] bg-[#8C652D]/15 text-[#03122B] dark:border-[#C8A97E] dark:bg-[#C8A97E]/20 dark:text-[#F4EFE6]"
                  : "border-[#03122B]/20 bg-white/95 text-[#03122B] dark:border-[#E2D1BD]/25 dark:bg-[#0A1D3A]/95 dark:text-[#F4EFE6]"
              )}
              aria-label="Open filters"
            >
              <Icon name="settings" size={15} />
              <span>Filter</span>
              {activeFilterCount > 0 && (
                <span className="grid h-4 min-w-[16px] place-items-center rounded-full bg-[#8C652D] px-1 font-mono text-[11px] font-semibold text-white tabular-nums dark:bg-[#C8A97E] dark:text-[#020D24]">
                  {activeFilterCount}
                </span>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={onSearch}
            className={cn(
              "grid h-10 w-10 place-items-center rounded-full border shadow-[0_8px_20px_-10px_rgba(3,18,43,0.24)] backdrop-blur-xl transition-transform duration-150 active:scale-[0.97]",
              searchActive
                ? "border-[#8C652D] bg-[#8C652D]/15 text-[#03122B] dark:border-[#C8A97E] dark:bg-[#C8A97E]/20 dark:text-[#F4EFE6]"
                : "border-[#03122B]/20 bg-white/95 text-[#03122B] dark:border-[#E2D1BD]/25 dark:bg-[#0A1D3A]/95 dark:text-[#F4EFE6]"
            )}
            aria-label="Search memories"
          >
            <Icon name="search" size={16} />
          </button>

          <ThemeToggle
            variant="icon"
            className="h-10 w-10 min-h-[40px] min-w-[40px] rounded-full border border-[#03122B]/20 bg-white/95 text-[#03122B] shadow-[0_8px_20px_-10px_rgba(3,18,43,0.24)] backdrop-blur-xl dark:border-[#E2D1BD]/25 dark:bg-[#0A1D3A]/95 dark:text-[#F4EFE6]"
          />
        </div>
      </div>

      {/* Mobile Bottom Floating Pill above MobileDock (< 768px) */}
      <div className="pointer-events-none absolute inset-x-0 bottom-[calc(82px_+_env(safe-area-inset-bottom))] z-[42] flex justify-center px-3 md:hidden">
        <div className="pointer-events-auto flex h-[44px] items-center gap-0.5 rounded-full border border-[#03122B]/20 bg-white p-1 shadow-[0_14px_32px_-12px_rgba(3,18,43,0.28)] dark:border-[#E2D1BD]/25 dark:bg-[#0A1D3A] dark:shadow-[0_16px_34px_-12px_rgba(0,4,14,0.78)]">
          {onLayoutChange && (
            <button
              type="button"
              onClick={nextLayout}
              className="inline-flex h-[34px] items-center gap-1.5 rounded-full bg-[#03122B] px-3.5 text-[12.5px] font-medium text-[#FAF6EF] active:scale-[0.97] dark:bg-[#F4EFE6] dark:text-[#020D24]"
              aria-label={`Switch layout (current: ${LAYOUT_LABELS[layout]})`}
            >
              <Icon name="layers" size={14} />
              <span>{LAYOUT_LABELS[layout]}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onLegend}
            className={cn(
              "grid h-[34px] w-[36px] place-items-center rounded-full transition-colors active:scale-[0.97]",
              legendActive
                ? "bg-[#8C652D]/15 text-[#03122B] dark:bg-[#C8A97E]/20 dark:text-[#F4EFE6]"
                : "text-[#3C495F] dark:text-[#C4B8A6]"
            )}
            aria-label="Legend"
          >
            <Icon name="panel" size={16} />
          </button>

          <button
            type="button"
            onClick={onFit}
            className="inline-flex h-[34px] items-center justify-center rounded-full px-3.5 text-[12.5px] font-medium text-[#03122B] active:scale-[0.97] dark:text-[#F4EFE6]"
            aria-label="Fit graph"
          >
            Fit
          </button>
        </div>
      </div>
    </>
  );
}
