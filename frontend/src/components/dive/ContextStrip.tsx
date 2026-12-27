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
        <div className="flex flex-none cursor-grab justify-center pb-1 pt-2 active:cursor-grabbing">
          <span
            className="h-1 w-10 rounded-full bg-[#03122B]/20 dark:bg-[#E2D1BD]/25"
            aria-hidden="true"
          />
        </div>
      )}

      <div className="mb-4 flex flex-none items-center justify-between gap-3 border-b border-[#03122B]/10 pb-3 dark:border-[#E2D1BD]/10">
        <span className="font-display text-[15px] font-semibold text-[#03122B] dark:text-[#F4EFE6]">
          Active context
        </span>
        <button
          type="button"
          className="grid h-8 w-8 place-items-center rounded-[9px] text-[#344156] transition-colors hover:bg-[#03122B]/5 hover:text-[#03122B] active:scale-[0.95] touch-manipulation dark:text-[#C8BFAE] dark:hover:bg-[#F4EFE6]/10 dark:hover:text-[#F4EFE6]"
          onClick={onClose}
          aria-label="Close context strip"
        >
          <Icon name="close" size={15} />
        </button>
      </div>

      <div className="mb-4 flex-none rounded-[14px] border border-[#03122B]/15 bg-[#F7F2EA] p-3.5 dark:border-[#E2D1BD]/15 dark:bg-[#051329]">
        <div className="mb-2.5 flex items-baseline justify-between gap-2">
          <span className="text-[12.5px] font-medium text-[#344156] dark:text-[#C8BFAE]">
            Forgetting budget
          </span>
          <span className="font-mono text-[12.5px] font-semibold text-[#8C652D] tabular-nums dark:text-[#C8A97E]">
            {budgetUsed}/{budgetMax}
          </span>
        </div>

        <div className="relative h-1.5 overflow-hidden rounded-full bg-[#03122B]/10 dark:bg-[#F4EFE6]/15">
          <div
            className="absolute inset-y-0 left-0 rounded-full bg-[#8C652D] transition-[width] duration-300 ease-out dark:bg-[#C8A97E]"
            style={{ width: `${budgetPercent}%` }}
          />
          {[25, 50, 75].map((tick) => (
            <span
              key={tick}
              className="absolute top-0 h-full w-px bg-[#F7F2EA]/80 dark:bg-[#051329]/80"
              style={{ left: `${tick}%` }}
            />
          ))}
        </div>

        <div className="mt-2.5 flex items-center justify-between text-[12px] text-[#525B6C] dark:text-[#9E9487]">
          <span>{budgetMood(budgetPercent)}</span>
          <span className="tabular-nums">{candidates} candidates</span>
        </div>
      </div>

      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain pr-0.5">
        {safeInjected.length === 0 && safeAvailable.length === 0 && (
          <div className="flex flex-col items-center gap-3 px-4 pt-10 text-center">
            <span className="grid h-10 w-10 place-items-center rounded-[12px] border border-[#03122B]/15 bg-[#F7F2EA] text-[#525B6C] dark:border-[#E2D1BD]/15 dark:bg-[#051329] dark:text-[#9E9487]">
              <Icon name="graph" size={18} />
            </span>
            <p className="text-[13px] leading-relaxed text-[#344156] dark:text-[#C8BFAE]">
              No memories injected yet. Ask something that touches your archive
              to see which memories joined the prompt.
            </p>
          </div>
        )}

        {safeInjected.length > 0 && (
          <p className="px-1 text-[12px] font-medium text-[#8C652D] tabular-nums dark:text-[#C8A97E]">
            Injected · {safeInjected.length}
          </p>
        )}

        {safeInjected.map((memory) => (
          <div
            key={`inj-${memory.bucketId}`}
            className="flex items-center gap-2.5 rounded-[12px] border border-[#03122B]/15 bg-white px-3 py-2.5 dark:border-[#E2D1BD]/15 dark:bg-[#0F2547]"
          >
            <span className="grid h-5 w-5 flex-none place-items-center rounded-full bg-[#8C652D] font-mono text-[11px] font-semibold text-[#FAF6EF] tabular-nums dark:bg-[#C8A97E] dark:text-[#020D24]">
              {memory.rank}
            </span>
            <span
              className="h-2 w-2 flex-none rounded-full"
              style={{ background: strengthColor(memory.strength) }}
            />
            <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-[#03122B] dark:text-[#F4EFE6]">
              {memory.label}
            </span>
            <span className="font-mono text-[12px] font-medium text-[#8C652D] tabular-nums dark:text-[#C8A97E]">
              {Math.round(memory.strength * 100)}%
            </span>
          </div>
        ))}

        {safeAvailable.length > 0 && (
          <p className="mt-4 px-1 pt-2 text-[12px] font-medium text-[#525B6C] tabular-nums dark:text-[#9E9487]">
            Next in line · {safeAvailable.length}
          </p>
        )}

        {safeAvailable.map((memory) => (
          <div
            key={`avl-${memory.bucketId}`}
            className="flex items-center gap-2.5 rounded-[12px] border border-[#03122B]/10 bg-[#F7F2EA] px-3 py-2 dark:border-[#E2D1BD]/10 dark:bg-[#051329]"
          >
            <span
              className="h-2 w-2 flex-none rounded-full opacity-75"
              style={{ background: strengthColor(memory.strength) }}
            />
            <span className="min-w-0 flex-1 truncate text-[12.5px] text-[#344156] dark:text-[#C8BFAE]">
              {memory.label}
            </span>
            <span className="font-mono text-[12px] text-[#525B6C] tabular-nums dark:text-[#9E9487]">
              {Math.round(memory.strength * 100)}%
            </span>
          </div>
        ))}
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
          className="fixed inset-0 z-[58] bg-[#020D24]/45 dark:bg-black/60"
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
          className="fixed inset-y-0 right-0 z-[60] flex w-[332px] flex-col border-l border-[#03122B]/15 bg-white px-5 pb-5 pt-5 shadow-[-16px_0_40px_-22px_rgba(3,18,43,0.28)] dark:border-[#E2D1BD]/15 dark:bg-[#0A1D3A]"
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
          className="fixed inset-x-0 bottom-0 z-[64] flex max-h-[78dvh] flex-col rounded-t-[22px] border-t border-[#03122B]/15 bg-white px-4 pb-[calc(18px+env(safe-area-inset-bottom))] pt-2 shadow-[0_-18px_40px_-16px_rgba(3,18,43,0.32)] dark:border-[#E2D1BD]/20 dark:bg-[#0A1D3A]"
        >
          {innerContent}
        </motion.aside>
      )}
    </AnimatePresence>,
    document.body
  );
}
