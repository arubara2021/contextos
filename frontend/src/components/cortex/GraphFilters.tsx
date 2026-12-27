import { useEffect } from "react";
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
    <div className="flex w-full flex-col gap-5">
      <div className="flex items-center gap-2">
        <span className="h-1.5 w-1.5 rounded-full bg-[#8C6D3F] dark:bg-[#C8A97E]" />
        <span className="text-[12.5px] text-stone tabular-nums">
          Showing <strong className="font-semibold text-bone">{shown}</strong> of{" "}
          {total} memories
        </span>
      </div>

      <section className="flex flex-col gap-2.5">
        <p className="text-[12px] font-medium text-faint">
          Concept types
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className={cn(
              "inline-flex h-[34px] items-center gap-2 rounded-full border px-3.5 text-[12.5px] font-medium transition-[transform,background-color,border-color,color] duration-150 active:scale-[0.97]",
              allTypesActive
                ? "border-transparent bg-[#03122B] text-[#FAF6EF] dark:bg-[#F4EFE6] dark:text-[#020D24]"
                : "border-line-strong bg-soot/60 text-stone hover:text-bone"
            )}
            onClick={onShowAll}
          >
            <span className="h-2 w-2 rounded-full bg-current" />
            <span>All</span>
            <span className="text-[12px] opacity-70 tabular-nums">{total}</span>
          </button>

          {CONCEPT_TYPE_ORDER.map((type) => {
            const active = activeTypes.includes(type);
            const color = CONCEPT_TYPES[type].color;
            return (
              <button
                key={type}
                type="button"
                className={cn(
                  "inline-flex min-h-[36px] items-center gap-2 rounded-full border px-3.5 py-1.5 font-mono text-[12px]  tracking-[0.01em] transition-[transform,background-color,border-color,color] duration-150 active:scale-[0.97]",
                  active
                    ? "border-ember/45 bg-soot text-bone font-semibold shadow-soft"
                    : "border-line bg-soot/40 text-stone hover:border-line-strong hover:text-bone"
                )}
                style={
                  active
                    ? {
                        borderColor: color,
                        backgroundColor: `${color}18`,
                      }
                    : undefined
                }
                onClick={() => onToggleType(type)}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ background: color }}
                />
                <span>{CONCEPT_TYPES[type].label}</span>
                <span className="text-[12px] text-faint tabular-nums">
                  {counts?.[type] ?? 0}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {onLinkFilterChange && linkFilter && (
        <section className="flex flex-col gap-2">
          <p className="font-mono text-[12px] font-medium  tracking-[0.01em] text-faint">
            Connections
          </p>
          <div className="relative grid grid-cols-3 rounded-xl border border-line bg-soot/80 p-1">
            <motion.span
              aria-hidden="true"
              initial={false}
              animate={{ x: `${selectedLinkIndex * 100}%` }}
              transition={reduced ? { duration: 0 } : SPRING_CRISP}
              className="pointer-events-none absolute inset-y-1 left-1 w-[calc((100%-8px)/3)] rounded-[8px] bg-[#03122B] shadow-sm dark:bg-[#F4EFE6]"
            />
            {LINK_FILTERS.map((filter) => {
              const selected = linkFilter === filter.value;
              return (
                <button
                  key={filter.value}
                  type="button"
                  onClick={() => onLinkFilterChange(filter.value)}
                  className={cn(
                    "relative z-10 min-h-[34px] rounded-[8px] px-3 text-[12.5px] font-medium transition-colors duration-150",
                    selected ? "text-[#FAF6EF] dark:text-[#020D24]" : "text-stone hover:text-bone"
                  )}
                >
                  {filter.label}
                </button>
              );
            })}
          </div>
          <p className="text-[12.5px] leading-relaxed text-stone">{linkHint}</p>
        </section>
      )}

      {onToggleBridges && (
        <section className="flex flex-col gap-2">
          <p className="font-mono text-[12px] font-medium  tracking-[0.01em] text-faint">
            Bridges
          </p>
          <button
            type="button"
            className={cn(
              "flex min-h-[44px] items-center justify-between rounded-xl border px-3.5 py-2.5 text-left transition-colors duration-150 active:scale-[0.99]",
              showBridges
                ? "border-[#8C6D3F]/45 bg-[#8C6D3F]/10 dark:border-[#C8A97E]/45 dark:bg-[#C8A97E]/15"
                : "border-line bg-soot/45 hover:border-line-strong"
            )}
            onClick={onToggleBridges}
          >
            <span className="text-[13.5px] font-medium text-bone">
              Show cross-domain bridges
            </span>
            <span
              className={cn(
                "grid h-5 w-5 place-items-center rounded-full border transition-colors",
                showBridges
                  ? "border-[#8C6D3F] bg-[#8C6D3F] text-[#FAF6EF] dark:border-[#C8A97E] dark:bg-[#C8A97E] dark:text-[#020D24]"
                  : "border-line-strong bg-coal"
              )}
            >
              {showBridges && <Icon name="check" size={12} />}
            </span>
          </button>
          <p className="text-[12.5px] leading-relaxed text-stone">
            Links connecting separate document domains. Hidden by default so clusters stay legible.
          </p>
        </section>
      )}

      {showLayoutSwitcher && layout && onLayoutChange && (
        <section className="flex flex-col gap-2">
          <p className="font-mono text-[12px] font-medium  tracking-[0.01em] text-faint">
            Layout
          </p>
          <div className="grid grid-cols-3 gap-1 rounded-xl border border-line bg-soot/80 p-1">
            {CORTEX_LAYOUTS.map((mode) => (
              <button
                key={mode}
                type="button"
                className={cn(
                  "min-h-[38px] rounded-[10px] px-2.5 font-mono text-[12px] font-medium  tracking-[0.01em] transition-colors active:scale-[0.97]",
                  layout === mode
                    ? "bg-[#03122B] text-[#FAF6EF] shadow-sm dark:bg-[#F4EFE6] dark:text-[#020D24]"
                    : "text-stone hover:text-bone"
                )}
                onClick={() => onLayoutChange(mode)}
              >
                {mode}
              </button>
            ))}
          </div>
        </section>
      )}

      {onToggleSoloDocuments && (
        <section className="flex flex-col gap-2">
          <p className="font-mono text-[12px] font-medium  tracking-[0.01em] text-faint">
            Documents
          </p>
          <button
            type="button"
            className={cn(
              "flex min-h-[46px] items-center justify-between rounded-xl border px-3.5 py-2.5 text-left transition-colors active:scale-[0.99]",
              soloDocumentsOnly
                ? "border-ember/40 bg-ember-faint"
                : "border-line bg-soot/45 hover:border-line-strong"
            )}
            onClick={onToggleSoloDocuments}
          >
            <span className="text-[13.5px] font-medium text-bone">
              Solo documents only
            </span>
            <span
              className={cn(
                "grid h-5 w-5 place-items-center rounded-full border transition-colors",
                soloDocumentsOnly
                  ? "border-ember bg-ember text-on-accent"
                  : "border-line-strong bg-coal"
              )}
            >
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
            className="fixed inset-0 z-[58] backdrop-blur-[3px]"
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
            transition={{ duration: 0.2, ease: EASE_CINEMATIC }}
            className="fixed left-1/2 top-[calc(86px_+_env(safe-area-inset-top))] z-[62] w-[min(500px,calc(100vw-48px))] -translate-x-1/2"
          >
            <div className="overflow-hidden rounded-2xl border border-line-strong bg-coal/95 shadow-lift backdrop-blur-2xl">
              <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
                <div className="flex items-center gap-2.5">
                  <span className="font-mono text-[12px] font-medium  tracking-[0.01em] text-stone">
                    Cortex filters
                  </span>
                  <span className="rounded-full border border-ember/25 bg-ember-faint px-2.5 py-0.5 font-mono text-[12px] font-medium  tracking-[0.01em] text-ember tabular-nums">
                    {countLabel}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  className="grid h-8 w-8 place-items-center rounded-lg text-stone transition-colors hover:bg-soot hover:text-bone active:scale-[0.95]"
                  aria-label="Close filters"
                >
                  <Icon name="close" size={14} />
                </button>
              </div>
              <div className="max-h-[62vh] overflow-y-auto overscroll-contain p-4">
                <GraphFiltersContent {...contentProps} />
              </div>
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
            transition={SPRING_SHEET}
            drag={reduced ? false : "y"}
            dragConstraints={{ top: 0 }}
            dragElastic={{ top: 0.08, bottom: 0.55 }}
            onDragEnd={handleDragEnd}
            className="fixed inset-x-0 bottom-0 z-[64] flex max-h-[84vh] flex-col rounded-t-[24px] border-t border-line-strong bg-coal px-4 pb-[calc(20px+env(safe-area-inset-bottom))] pt-2 shadow-lift"
          >
            <div className="flex flex-none cursor-grab justify-center py-2 active:cursor-grabbing">
              <span className="h-1 w-10 rounded-full bg-line-strong" />
            </div>

            <div className="flex flex-none items-center gap-2.5 pb-3">
              <span className="font-mono text-[12px] font-medium  tracking-[0.01em] text-stone">
                Filters
              </span>
              <span className="rounded-full border border-ember/25 bg-ember-faint px-2.5 py-0.5 font-mono text-[12px] font-medium  tracking-[0.01em] text-ember tabular-nums">
                {countLabel}
              </span>
              <button
                type="button"
                onClick={onClose}
                className="ml-auto grid h-10 w-10 place-items-center rounded-xl text-stone active:scale-[0.95]"
                aria-label="Close filters"
              >
                <Icon name="close" size={16} />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-2">
              <GraphFiltersContent {...contentProps} />
            </div>
          </motion.aside>
        )}
      </AnimatePresence>
    </>,
    document.body
  );
}
