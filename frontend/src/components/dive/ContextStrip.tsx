import { createPortal } from "react-dom";
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  type PanInfo,
} from "framer-motion";
import { Icon } from "../shared/Icon";
import { useIsMobile } from "../../hooks/useMediaQuery";
import {
  EASE_CINEMATIC,
  EASE_DRAWER,
  SPRING_SHEET,
} from "../shared/MotionPrimitives";
import type { InjectedMemory } from "../../types";
import { strengthColor } from "../../utils/color";

interface ContextStripProps {
  open: boolean;
  onClose: () => void;
  injected: InjectedMemory[];
  available: InjectedMemory[];
  budgetUsed: number;
  budgetMax: number;
}

function budgetMood(percent: number): string {
  if (percent >= 90) return "Near capacity";
  if (percent >= 60) return "Warming up";
  if (percent >= 25) return "Focused";
  return "Room to think";
}

export function ContextStrip({
  open,
  onClose,
  injected,
  available,
  budgetUsed,
  budgetMax,
}: ContextStripProps) {
  const isMobile = useIsMobile();
  const reduced = useReducedMotion();

  const safeInjected = Array.isArray(injected)
    ? injected.filter((memory) => memory && memory.label)
    : [];
  const injectedIds = new Set(
    safeInjected
      .map((memory) => memory.bucketId)
      .filter((id): id is string => typeof id === "string" && id.length > 0)
  );
  const safeAvailable = (Array.isArray(available) ? available : []).filter(
    (memory) =>
      memory &&
      memory.label &&
      !(typeof memory.bucketId === "string" && injectedIds.has(memory.bucketId))
  );

  const budgetPercent =
    budgetMax > 0 ? Math.min(100, (budgetUsed / budgetMax) * 100) : 0;
  const candidates = safeInjected.length + safeAvailable.length;

  const handleDragEnd = (
    _event: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo
  ) => {
    if (!isMobile) return;
    if (info.offset.y > 100 || info.velocity.y > 400) {
      onClose();
    }
  };

  const innerContent = (
    <>
      {isMobile && (
        <div className="dive-ctx-grabber" aria-hidden="true">
          <span />
        </div>
      )}

      <div className="dive-ctx-head">
        <div className="dive-ctx-head-text">
          <h3 className="dive-ctx-title">Active context</h3>
          <p className="dive-ctx-sub">
            {candidates === 0
              ? "Memories shaping this reply"
              : `${candidates} ${candidates === 1 ? "candidate" : "candidates"} in view`}
          </p>
        </div>
        <button
          type="button"
          className="dive-ctx-close"
          onClick={onClose}
          aria-label="Close context strip"
        >
          <Icon name="close" size={15} />
        </button>
      </div>

      <div className="dive-ctx-budget">
        <div className="dive-ctx-budget-top">
          <span className="dive-ctx-budget-label">Forgetting budget</span>
          <span className="dive-ctx-budget-value">
            {budgetUsed}/{budgetMax}
          </span>
        </div>

        <div className="dive-ctx-track">
          <div
            className="dive-ctx-fill"
            style={{ width: `${budgetPercent}%` }}
          />
          <div className="dive-ctx-ticks" aria-hidden="true">
            {[25, 50, 75].map((tick) => (
              <i key={tick} />
            ))}
          </div>
        </div>

        <div className="dive-ctx-budget-foot">
          <span>{budgetMood(budgetPercent)}</span>
          <span>
            {candidates} {candidates === 1 ? "candidate" : "candidates"}
          </span>
        </div>
      </div>

      <div className="dive-ctx-list">
        {safeInjected.length === 0 && safeAvailable.length === 0 && (
          <div className="dive-ctx-empty">
            <span className="dive-ctx-empty-icon">
              <Icon name="graph" size={18} />
            </span>
            <p className="dive-ctx-empty-text">
              No memories injected yet. Ask something that touches your archive
              to see which memories joined the prompt.
            </p>
          </div>
        )}

        {safeInjected.length > 0 && (
          <>
            <p className="dive-ctx-label">Injected · {safeInjected.length}</p>
            {safeInjected.map((memory) => (
              <div key={`inj-${memory.bucketId}`} className="dive-ctx-row">
                <span className="dive-ctx-rank">{memory.rank}</span>
                <span
                  className="dive-ctx-dot"
                  style={{ background: strengthColor(memory.strength) }}
                  aria-hidden="true"
                />
                <span className="dive-ctx-name">{memory.label}</span>
                <span className="dive-ctx-pct">
                  {Math.round(memory.strength * 100)}%
                </span>
              </div>
            ))}
          </>
        )}

        {safeAvailable.length > 0 && (
          <>
            <p className="dive-ctx-label is-next">
              Next in line · {safeAvailable.length}
            </p>
            {safeAvailable.map((memory) => (
              <div
                key={`avl-${memory.bucketId}`}
                className="dive-ctx-row is-available"
              >
                <span
                  className="dive-ctx-dot"
                  style={{ background: strengthColor(memory.strength) }}
                  aria-hidden="true"
                />
                <span className="dive-ctx-name">{memory.label}</span>
                <span className="dive-ctx-pct">
                  {Math.round(memory.strength * 100)}%
                </span>
              </div>
            ))}
          </>
        )}
      </div>
    </>
  );

  if (typeof document === "undefined") return null;

  return createPortal(
    <AnimatePresence>
      {open && isMobile && (
        <motion.div
          key="context-strip-scrim"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduced ? 0.08 : 0.18, ease: EASE_CINEMATIC }}
          className="dive-sheet-scrim"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      {open && !isMobile && (
        <motion.aside
          key="context-strip-desktop"
          role="dialog"
          aria-modal="false"
          aria-label="Active context"
          initial={reduced ? { opacity: 0 } : { x: "100%" }}
          animate={{ x: 0, opacity: 1 }}
          exit={reduced ? { opacity: 0 } : { x: "100%" }}
          transition={
            reduced
              ? { duration: 0.08 }
              : { duration: 0.24, ease: EASE_DRAWER }
          }
          className="dive-ctx-panel"
        >
          {innerContent}
        </motion.aside>
      )}

      {open && isMobile && (
        <motion.aside
          key="context-strip-mobile"
          role="dialog"
          aria-modal="true"
          aria-label="Active context"
          data-dock-blocked="true"
          initial={reduced ? { opacity: 0 } : { y: "100%" }}
          animate={{ y: 0, opacity: 1 }}
          exit={reduced ? { opacity: 0 } : { y: "100%" }}
          transition={reduced ? { duration: 0.08 } : SPRING_SHEET}
          drag={reduced ? false : "y"}
          dragConstraints={{ top: 0, bottom: 0 }}
          dragElastic={{ top: 0.06, bottom: 0.45 }}
          onDragEnd={handleDragEnd}
          className="dive-ctx-sheet"
        >
          <div className="dive-ctx-inner">{innerContent}</div>
        </motion.aside>
      )}
    </AnimatePresence>,
    document.body
  );
}
