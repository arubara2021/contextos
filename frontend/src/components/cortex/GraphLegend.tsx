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
    <div className="cx-legend-row">
      <span className="cx-legend-visual" aria-hidden="true">
        {visual}
      </span>
      <span>{label}</span>
    </div>
  );
}

function GraphLegendContent() {
  return (
    <div className="cx-legend">
      <section className="cx-legend-group">
        <p className="cx-legend-label">Memory strength</p>
        <div className="cx-legend-grid">
          <LegendRow
            visual={<span className="cx-leg-dot cx-leg-dot--strong" />}
            label="Strong · 70% and above"
          />
          <LegendRow
            visual={<span className="cx-leg-dot cx-leg-dot--fading" />}
            label="Fading · 40–70%"
          />
          <LegendRow
            visual={<span className="cx-leg-dot cx-leg-dot--critical" />}
            label="Critical · under 40%"
          />
          <LegendRow
            visual={<span className="cx-leg-dot cx-leg-dot--forgotten" />}
            label="Forgotten · under 10%"
          />
        </div>
      </section>

      <hr className="cx-legend-rule" />

      <section className="cx-legend-group">
        <p className="cx-legend-label">Connections</p>
        <div className="cx-legend-grid">
          <LegendRow visual={<span className="cx-leg-line" />} label="Causes" />
          <LegendRow
            visual={<span className="cx-leg-line cx-leg-line--dashed" />}
            label="Evolves into"
          />
          <LegendRow
            visual={<span className="cx-leg-line cx-leg-line--dotted" />}
            label="Related to"
          />
          <LegendRow
            visual={<span className="cx-leg-line cx-leg-line--bridge" />}
            label="Cross-document bridge"
          />
        </div>
      </section>

      <hr className="cx-legend-rule" />

      <section className="cx-legend-group">
        <p className="cx-legend-label">Shapes</p>
        <div className="cx-legend-grid">
          <LegendRow visual={<span className="cx-leg-card" />} label="Document node" />
          <LegendRow
            visual={<span className="cx-leg-card cx-leg-card--solo" />}
            label="Solo document"
          />
          <LegendRow
            visual={<span className="cx-leg-island" />}
            label="Island memory"
          />
        </div>
      </section>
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
          className="cx-scrim"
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
          exit={reduced ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.96 }}
          transition={{ duration: reduced ? 0.1 : 0.2, ease: EASE_CINEMATIC }}
          className="cx-pop cx-pop--legend"
        >
          <div className="cx-pop-head">
            <h2 className="cx-pop-title">Reading the field</h2>
            <button
              type="button"
              onClick={onClose}
              className="cx-pop-close"
              aria-label="Close legend"
            >
              <Icon name="close" size={14} />
            </button>
          </div>
          <div className="cx-pop-body cx-pop-body--legend">
            <GraphLegendContent />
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
          transition={reduced ? { duration: 0.12 } : SPRING_SHEET}
          drag={reduced ? false : "y"}
          dragConstraints={{ top: 0 }}
          dragElastic={{ top: 0.08, bottom: 0.55 }}
          onDragEnd={handleDragEnd}
          className="cx-sheet cx-sheet--legend"
        >
          <div className="cx-grabber-wrap" aria-hidden="true">
            <span className="cx-grabber" />
          </div>

          <div className="cx-sheet-head">
            <h2 className="cx-pop-title">Reading the field</h2>
            <button
              type="button"
              onClick={onClose}
              className="cx-pop-close"
              aria-label="Close legend"
            >
              <Icon name="close" size={16} />
            </button>
          </div>

          <div className="cx-sheet-body">
            <GraphLegendContent />
          </div>
        </motion.aside>
      )}
    </AnimatePresence>,
    document.body
  );
}
