import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  type PanInfo,
} from "framer-motion";
import { useIsMobile } from "../../hooks/useMediaQuery";
import { Icon } from "../shared/Icon";
import { EASE_CINEMATIC, SPRING_SHEET } from "../shared/MotionPrimitives";

interface GraphLegendProps {
  variant?: "inline" | "overlay";
  open?: boolean;
  onClose?: () => void;
}

function LegendRow({ visual, label }: { visual: ReactNode; label: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="grid h-6 w-9 flex-none place-items-center">
        {visual}
      </span>
      <span className="font-mono text-[12px]  tracking-[0.01em] text-stone">
        {label}
      </span>
    </div>
  );
}

function GraphLegendContent() {
  return (
    <div className="flex flex-col gap-3">
      <p className="font-mono text-[12px] font-medium  tracking-[0.01em] text-faint">
        Reading the field
      </p>

      <div className="grid grid-cols-1 gap-2">
        <LegendRow
          visual={<span className="h-2.5 w-2.5 rounded-full bg-[#8C6D3F] dark:bg-[#C8A97E]" />}
          label="Strong · 70%+"
        />
        <LegendRow
          visual={<span className="h-2.5 w-2.5 rounded-full bg-[#A46B20] dark:bg-[#D6A35C]" />}
          label="Fading · 40–70%"
        />
        <LegendRow
          visual={<span className="h-2.5 w-2.5 rounded-full bg-[#B04656] dark:bg-[#D97582]" />}
          label="Critical · <40%"
        />
        <LegendRow
          visual={<span className="h-2.5 w-2.5 rounded-full bg-[#5B6270] dark:bg-[#9E9487]" />}
          label="Forgotten · <10%"
        />
      </div>

      <div className="my-0.5 h-px bg-line" />

      <div className="grid grid-cols-1 gap-2">
        <LegendRow
          visual={<span className="h-0 w-7 border-t-[1.5px] border-stone" />}
          label="Causes"
        />
        <LegendRow
          visual={
            <span className="h-0 w-7 border-t-[1.5px] border-dashed border-stone" />
          }
          label="Evolves into"
        />
        <LegendRow
          visual={
            <span className="h-0 w-7 border-t-[1.5px] border-dotted border-stone" />
          }
          label="Related to"
        />
        <LegendRow
          visual={
            <span className="h-0 w-7 border-t-[1.5px] border-dashed border-[#8C6D3F] dark:border-[#C8A97E]" />
          }
          label="Cross-document bridge"
        />
      </div>

      <div className="my-0.5 h-px bg-line" />

      <div className="grid grid-cols-1 gap-2">
        <LegendRow
          visual={
            <span className="h-4 w-7 rounded-[6px] border border-[#8C6D3F]/60 bg-coal shadow-sm dark:border-[#C8A97E]/60" />
          }
          label="Document node"
        />
        <LegendRow
          visual={
            <span className="h-4 w-7 rounded-[7px] border border-dashed border-stone/70 bg-soot" />
          }
          label="Solo document"
        />
        <LegendRow
          visual={
            <span className="h-3 w-3 rounded-full border border-dashed border-stone/80 bg-transparent" />
          }
          label="Island memory"
        />
      </div>
    </div>
  );
}

export function GraphLegend({
  variant = "inline",
  open = false,
  onClose,
}: GraphLegendProps) {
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
    return <GraphLegendContent />;
  }

  const handleDragEnd = (
    _event: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo
  ) => {
    if (info.offset.y > 100 || info.velocity.y > 400) {
      onClose?.();
    }
  };

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          key="legend-scrim"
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

      {open && !isMobile && (
        <motion.div
          key="legend-desktop"
          role="dialog"
          aria-modal="true"
          aria-label="Graph legend"
          initial={
            reduced ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.96 }
          }
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={
            reduced ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.96 }
          }
          transition={{ duration: 0.2, ease: EASE_CINEMATIC }}
          className="fixed left-1/2 top-[calc(86px_+_env(safe-area-inset-top))] z-[62] w-[min(360px,calc(100vw-48px))] -translate-x-1/2"
        >
          <div className="overflow-hidden rounded-2xl border border-line-strong bg-coal/95 p-4 shadow-lift backdrop-blur-2xl">
            <div className="mb-3 flex items-center justify-between gap-3">
              <span className="font-mono text-[12px] font-medium  tracking-[0.01em] text-stone">
                Legend
              </span>
              <button
                type="button"
                onClick={onClose}
                className="grid h-8 w-8 place-items-center rounded-lg text-stone transition-colors hover:bg-soot hover:text-bone active:scale-[0.95]"
                aria-label="Close legend"
              >
                <Icon name="close" size={14} />
              </button>
            </div>
            <div className="max-h-[60vh] overflow-y-auto overscroll-contain pr-1">
              <GraphLegendContent />
            </div>
          </div>
        </motion.div>
      )}

      {open && isMobile && (
        <motion.aside
          key="legend-mobile-sheet"
          role="dialog"
          aria-modal="true"
          aria-label="Graph legend"
          data-dock-blocked="true"
          initial={reduced ? { opacity: 0 } : { y: "100%" }}
          animate={{ y: 0, opacity: 1 }}
          exit={reduced ? { opacity: 0 } : { y: "100%" }}
          transition={SPRING_SHEET}
          drag={reduced ? false : "y"}
          dragConstraints={{ top: 0 }}
          dragElastic={{ top: 0.08, bottom: 0.55 }}
          onDragEnd={handleDragEnd}
          className="fixed inset-x-0 bottom-0 z-[64] flex max-h-[80vh] flex-col rounded-t-[24px] border-t border-line-strong bg-coal px-4 pb-[calc(22px+env(safe-area-inset-bottom))] pt-2 shadow-lift"
        >
          <div className="flex flex-none cursor-grab justify-center py-2 active:cursor-grabbing">
            <span className="h-1 w-10 rounded-full bg-line-strong" />
          </div>

          <div className="flex flex-none items-center justify-between pb-3">
            <span className="font-mono text-[12px] font-medium  tracking-[0.01em] text-stone">
              Legend
            </span>
            <button
              type="button"
              onClick={onClose}
              className="grid h-10 w-10 place-items-center rounded-xl text-stone active:scale-[0.95]"
              aria-label="Close legend"
            >
              <Icon name="close" size={16} />
            </button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-2">
            <GraphLegendContent />
          </div>
        </motion.aside>
      )}
    </AnimatePresence>,
    document.body
  );
}
