import { useEffect, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  type PanInfo,
} from "framer-motion";
import {
  CONCEPT_TYPES,
  CONCEPT_TYPE_ORDER,
  CORTEX_LAYOUTS,
} from "../../constants";
import type { LayoutMode } from "../../cortex/types";
import type { ConceptType, CortexFilterMode } from "../../types";
import { useIsMobile } from "../../hooks/useMediaQuery";
import { typeColor } from "../../utils/color";
import { Icon } from "../shared/Icon";
import {
  EASE_CINEMATIC,
  SPRING_CRISP,
  SPRING_SHEET,
} from "../shared/MotionPrimitives";
import { cn } from "../../lib/utils";

interface GraphFiltersBaseProps {
  layout?: LayoutMode;
  onLayoutChange?: (layout: LayoutMode) => void;
  activeTypes: ConceptType[];
  onToggleType: (type: ConceptType) => void;
  onShowAll: () => void;
  counts?: Record<string, number>;
  linkFilter?: CortexFilterMode;
  onLinkFilterChange?: (value: CortexFilterMode) => void;
  soloDocumentsOnly?: boolean;
  onToggleSoloDocuments?: () => void;
  showBridges?: boolean;
  onToggleBridges?: () => void;
  showLayoutSwitcher?: boolean;
  visibleCount?: number;
  totalCount?: number;
}

interface GraphFiltersProps extends GraphFiltersBaseProps {
  variant?: "inline" | "overlay";
  open?: boolean;
  onClose?: () => void;
}

const LINK_FILTERS: Array<{ value: CortexFilterMode; label: string; hint: string }> = [
  { value: "all", label: "All", hint: "Every memory in view" },
  { value: "linked", label: "Linked", hint: "Memories with connections" },
  { value: "islands", label: "Islands", hint: "Memories with no connections yet" },
];

function GraphFiltersContent(props: GraphFiltersBaseProps) {
  const {
    layout,
    onLayoutChange,
    activeTypes,
    onToggleType,
    onShowAll,
    counts,
    linkFilter,
    onLinkFilterChange,
    soloDocumentsOnly,
    onToggleSoloDocuments,
    showBridges,
    onToggleBridges,
    showLayoutSwitcher = true,
    visibleCount,
    totalCount,
  } = props;

  const computedTotal = Object.values(counts ?? {}).reduce(
    (sum, count) => sum + count,
    0
  );
  const total = totalCount ?? computedTotal;
  const shown = visibleCount ?? total;
  const allTypesActive = activeTypes.length === 0;
  const linkHint =
    LINK_FILTERS.find((filter) => filter.value === linkFilter)?.hint ?? "";
  const reduced = useReducedMotion();
  const selectedLinkIndex = Math.max(
    0,
    LINK_FILTERS.findIndex((filter) => filter.value === linkFilter)
  );

  return (
    <div className="cx-filters">
      <p className="cx-filter-summary">
        <span className="cx-filter-summary-dot" aria-hidden="true" />
        <span>
          Showing <strong>{shown}</strong> of {total} memories
        </span>
      </p>

      <section className="cx-filter-section">
        <p className="cx-filter-label">Concept types</p>
        <div className="cx-chips">
          <button
            type="button"
            className={cn("cx-chip cx-chip--all", allTypesActive && "is-active")}
            onClick={onShowAll}
            aria-pressed={allTypesActive}
          >
            <span className="cx-chip-dot" aria-hidden="true" />
            <span>All</span>
            <span className="cx-chip-count">{total}</span>
          </button>

          {CONCEPT_TYPE_ORDER.map((type) => {
            const active = activeTypes.includes(type);
            const color = typeColor(type);
            return (
              <button
                key={type}
                type="button"
                className={cn("cx-chip", active && "is-active")}
                style={{ "--cx-chip-color": color } as CSSProperties}
                onClick={() => onToggleType(type)}
                aria-pressed={active}
              >
                <span className="cx-chip-dot" aria-hidden="true" />
                <span>{CONCEPT_TYPES[type].label}</span>
                <span className="cx-chip-count">{counts?.[type] ?? 0}</span>
              </button>
            );
          })}
        </div>
      </section>

      {onLinkFilterChange && linkFilter && (
        <section className="cx-filter-section">
          <p className="cx-filter-label">Connections</p>
          <div
            className="cx-segment"
            role="group"
            aria-label="Connection filter"
          >
            <motion.span
              aria-hidden="true"
              initial={false}
              animate={{ x: `${selectedLinkIndex * 100}%` }}
              transition={reduced ? { duration: 0 } : SPRING_CRISP}
              className="cx-segment-thumb"
            />
            {LINK_FILTERS.map((filter) => {
              const selected = linkFilter === filter.value;
              return (
                <button
                  key={filter.value}
                  type="button"
                  onClick={() => onLinkFilterChange(filter.value)}
                  className={cn("cx-segment-btn", selected && "is-selected")}
                  aria-pressed={selected}
                >
                  {filter.label}
                </button>
              );
            })}
          </div>
          <p className="cx-filter-hint">{linkHint}</p>
        </section>
      )}

      {onToggleBridges && (
        <section className="cx-filter-section">
          <p className="cx-filter-label">Bridges</p>
          <button
            type="button"
            className={cn("cx-toggle", showBridges && "is-on")}
            onClick={onToggleBridges}
            aria-pressed={Boolean(showBridges)}
          >
            <span className="cx-toggle-title">Show cross-domain bridges</span>
            <span className="cx-toggle-check" aria-hidden="true">
              {showBridges && <Icon name="check" size={12} />}
            </span>
          </button>
          <p className="cx-filter-hint">
            Links connecting separate document domains. Hidden by default so
            clusters stay legible.
          </p>
        </section>
      )}

      {showLayoutSwitcher && layout && onLayoutChange && (
        <section className="cx-filter-section">
          <p className="cx-filter-label">Layout</p>
          <div
            className="cx-layout-grid"
            role="group"
            aria-label="Graph layout"
          >
            {CORTEX_LAYOUTS.map((mode) => (
              <button
                key={mode}
                type="button"
                className={cn("cx-layout-btn", layout === mode && "is-selected")}
                onClick={() => onLayoutChange(mode)}
                aria-pressed={layout === mode}
              >
                {mode}
              </button>
            ))}
          </div>
        </section>
      )}

      {onToggleSoloDocuments && (
        <section className="cx-filter-section">
          <p className="cx-filter-label">Documents</p>
          <button
            type="button"
            className={cn("cx-toggle", soloDocumentsOnly && "is-on")}
            onClick={onToggleSoloDocuments}
            aria-pressed={Boolean(soloDocumentsOnly)}
          >
            <span className="cx-toggle-title">Solo documents only</span>
            <span className="cx-toggle-check" aria-hidden="true">
              {soloDocumentsOnly && <Icon name="check" size={12} />}
            </span>
          </button>
        </section>
      )}
    </div>
  );
}

export function GraphFilters({
  variant = "inline",
  open = false,
  onClose,
  ...contentProps
}: GraphFiltersProps) {
  const isMobile = useIsMobile();
  const reduced = useReducedMotion();

  useEffect(() => {
    if (!open || variant !== "overlay") return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, variant, onClose]);

  if (variant === "inline") {
    return <GraphFiltersContent {...contentProps} />;
  }

  const activeCount =
    contentProps.activeTypes.length +
    (contentProps.linkFilter && contentProps.linkFilter !== "all" ? 1 : 0) +
    (contentProps.showBridges ? 1 : 0);
  const countLabel = activeCount > 0 ? `${activeCount} active` : "all memories";

  const handleDragEnd = (
    _event: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo
  ) => {
    if (info.offset.y > 110 || info.velocity.y > 420) {
      onClose?.();
    }
  };

  return createPortal(
    <>
      <AnimatePresence>
        {open && (
          <motion.div
            key="filters-scrim"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: EASE_CINEMATIC }}
            className="cx-scrim"
            style={{ background: "var(--scrim-bg)" }}
            onClick={onClose}
            aria-hidden="true"
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {open && !isMobile && (
          <motion.div
            key="filters-desktop"
            role="dialog"
            aria-modal="true"
            aria-label="Cortex filters"
            initial={
              reduced ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.96 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={
              reduced ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.96 }
            }
            transition={{ duration: reduced ? 0.1 : 0.2, ease: EASE_CINEMATIC }}
            className="cx-pop cx-pop--filters"
          >
            <div className="cx-pop-head">
              <div className="cx-pop-heading">
                <h2 className="cx-pop-title">Refine the view</h2>
                <span className="cx-pop-badge">{countLabel}</span>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="cx-pop-close"
                aria-label="Close filters"
              >
                <Icon name="close" size={14} />
              </button>
            </div>
            <div className="cx-pop-body">
              <GraphFiltersContent {...contentProps} />
            </div>
          </motion.div>
        )}

        {open && isMobile && (
          <motion.aside
            key="filters-mobile-sheet"
            role="dialog"
            aria-modal="true"
            aria-label="Cortex filters"
            data-dock-blocked="true"
            initial={reduced ? { opacity: 0 } : { y: "100%" }}
            animate={{ y: 0, opacity: 1 }}
            exit={reduced ? { opacity: 0 } : { y: "100%" }}
            transition={reduced ? { duration: 0.12 } : SPRING_SHEET}
            drag={reduced ? false : "y"}
            dragConstraints={{ top: 0 }}
            dragElastic={{ top: 0.08, bottom: 0.55 }}
            onDragEnd={handleDragEnd}
            className="cx-sheet cx-sheet--filters"
          >
            <div className="cx-grabber-wrap" aria-hidden="true">
              <span className="cx-grabber" />
            </div>

            <div className="cx-sheet-head">
              <div className="cx-pop-heading">
                <h2 className="cx-pop-title">Filters</h2>
                <span className="cx-pop-badge">{countLabel}</span>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="cx-pop-close"
                aria-label="Close filters"
              >
                <Icon name="close" size={16} />
              </button>
            </div>

            <div className="cx-sheet-body">
              <GraphFiltersContent {...contentProps} />
            </div>
          </motion.aside>
        )}
      </AnimatePresence>
    </>,
    document.body
  );
}
