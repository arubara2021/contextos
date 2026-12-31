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
      {/* Desktop floating instrument capsule */}
      <div className="cx-toolbar-wrap">
        <div className="cx-toolbar" role="toolbar" aria-label="Cortex controls">
          {canGoBack && (
            <>
              <button
                type="button"
                onClick={onBack}
                className="cx-tb-back"
                aria-label={`Back to ${backLabel}`}
              >
                <Icon name="back" size={14} />
                <span>{backLabel}</span>
              </button>
              <span className="cx-tb-divider" aria-hidden="true" />
            </>
          )}

          {onLayoutChange && (
            <LayoutGroup id="cortex-toolbar-layout">
              <div
                className="cx-seg"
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
                      className={cn("cx-seg-btn", selected && "is-selected")}
                    >
                      {selected && (
                        <motion.span
                          layoutId="cortex-layout-pill"
                          transition={SPRING_CRISP}
                          className="cx-seg-thumb"
                          aria-hidden="true"
                        />
                      )}
                      <span className="cx-seg-text">{LAYOUT_LABELS[mode]}</span>
                    </button>
                  );
                })}
              </div>
              <span className="cx-tb-divider" aria-hidden="true" />
            </LayoutGroup>
          )}

          {showFilterButton && (
            <button
              type="button"
              onClick={onFilters}
              className={cn("cx-tb-btn", filtersActive && "is-active")}
              aria-label="Filters"
              aria-pressed={filtersActive}
              title="Filters"
            >
              <Icon name="settings" size={15} />
              <span className="cx-tb-label">Filters</span>
              {activeFilterCount > 0 && (
                <span className="cx-tb-count">{activeFilterCount}</span>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={onLegend}
            className={cn("cx-tb-btn cx-tb-icon", legendActive && "is-active")}
            aria-label="Legend"
            aria-pressed={legendActive}
            title="Legend"
          >
            <Icon name="panel" size={15} />
          </button>

          <button
            type="button"
            onClick={onSearch}
            className={cn("cx-tb-btn cx-tb-search", searchActive && "is-active")}
            aria-label="Search memories (⌘K)"
            title="Search (⌘K)"
          >
            <Icon name="search" size={14} />
            <span className="cx-tb-label">Search</span>
            <kbd className="cx-tb-kbd">⌘K</kbd>
          </button>

          <span className="cx-tb-divider" aria-hidden="true" />

          <div className="cx-zoom">
            <button
              type="button"
              onClick={onFit}
              className="cx-zoom-btn cx-zoom-fit"
              aria-label="Fit view"
              title="Fit view"
            >
              Fit
            </button>
            {onZoomOut && (
              <button
                type="button"
                onClick={onZoomOut}
                className="cx-zoom-btn"
                aria-label="Zoom out"
                title="Zoom out"
              >
                <span aria-hidden="true">−</span>
              </button>
            )}
            {onZoomIn && (
              <button
                type="button"
                onClick={onZoomIn}
                className="cx-zoom-btn"
                aria-label="Zoom in"
                title="Zoom in"
              >
                <span aria-hidden="true">+</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Mobile top bar */}
      <div className="cx-m-top">
        {canGoBack ? (
          <button
            type="button"
            onClick={onBack}
            className="cx-m-back"
            aria-label={`Back to ${backLabel}`}
          >
            <Icon name="back" size={16} />
            <span>{backLabel}</span>
          </button>
        ) : (
          <div className="cx-m-chip">
            <span className="cx-m-chip-dot" aria-hidden="true" />
            <span>Cortex</span>
          </div>
        )}

        <div className="cx-m-actions">
          {showFilterButton && (
            <button
              type="button"
              onClick={onFilters}
              className={cn("cx-m-btn", filtersActive && "is-active")}
              aria-label="Open filters"
              aria-pressed={filtersActive}
            >
              <Icon name="settings" size={17} />
              {activeFilterCount > 0 && (
                <span className="cx-m-btn-count">{activeFilterCount}</span>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={onSearch}
            className={cn("cx-m-btn", searchActive && "is-active")}
            aria-label="Search memories"
            aria-pressed={searchActive}
          >
            <Icon name="search" size={17} />
          </button>

          <ThemeToggle variant="icon" className="cx-m-theme" />
        </div>
      </div>

      {/* Mobile bottom pill above the dock */}
      <div className="cx-m-pill-wrap">
        <div className="cx-m-pill">
          {onLayoutChange && (
            <button
              type="button"
              onClick={nextLayout}
              className="cx-m-layout"
              aria-label={`Switch layout (current: ${LAYOUT_LABELS[layout]})`}
            >
              <Icon name="layers" size={14} />
              <span>{LAYOUT_LABELS[layout]}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onLegend}
            className={cn("cx-m-pill-btn", legendActive && "is-active")}
            aria-label="Legend"
            aria-pressed={legendActive}
          >
            <Icon name="panel" size={16} />
          </button>

          <button
            type="button"
            onClick={onFit}
            className="cx-m-pill-btn cx-m-pill-fit"
            aria-label="Fit graph"
          >
            Fit
          </button>
        </div>
      </div>
    </>
  );
}
