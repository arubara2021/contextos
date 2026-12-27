import { useEffect } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Icon } from "../shared/Icon";
import { ReminderCard } from "./ReminderCard";
import { ContradictionAlert } from "./ContradictionAlert";
import { EASE_CINEMATIC, EASE_DRAWER } from "../shared/MotionPrimitives";
import { useIsDesktop } from "../../hooks/useMediaQuery";
import type { Contradiction, Reminder } from "../../types";

interface NotificationPanelProps {
  open: boolean;
  onClose: () => void;
  reminders: Reminder[];
  contradictions: Contradiction[];
  onDismiss: (reminderId: string) => void | Promise<void>;
  onBoost: (reminderId: string, bucketIds: string[]) => void | Promise<void>;
  onResolve: (contradictionId: string) => void | Promise<void>;
}

export function NotificationPanel({
  open,
  onClose,
  reminders,
  contradictions,
  onDismiss,
  onBoost,
  onResolve,
}: NotificationPanelProps) {
  const isDesktop = useIsDesktop();
  const reduced = useReducedMotion();

  useEffect(() => {
    if (!open) return;

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const activeReminders = reminders.filter(
    (reminder) => !reminder.dismissed && !reminder.actionTaken
  );
  const total = activeReminders.length + contradictions.length;

  const panelBody = (
    <>
      <div className="relative flex-none border-b border-line px-5 py-4">
        <div className="relative flex items-center justify-between gap-3">
          <div>
            <p className="font-mono text-[12px] font-medium  tracking-[0.01em] text-stone">
              Signals
            </p>
            <p className="mt-0.5 font-display text-lg font-semibold tracking-[-0.015em] text-bone">
              {total === 0 ? "Archive quiet" : `${total} active`}
            </p>
          </div>

          <button
            type="button"
            className="grid h-11 w-11 sm:h-9 sm:w-9 place-items-center rounded-xl border border-line bg-soot/60 text-stone transition-[transform,color,background-color] duration-150 ease-out-expo active:scale-[0.95] hover:bg-soot hover:text-bone touch-manipulation"
            onClick={onClose}
            aria-label="Close signals"
          >
            <Icon name="close" size={15} />
          </button>
        </div>
      </div>

      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 py-4">
        {total === 0 && (
          <div className="flex flex-col items-center gap-3.5 rounded-2xl border border-dashed border-line-strong bg-soot/40 px-6 py-10 text-center">
            <span className="grid h-12 w-12 place-items-center rounded-2xl border border-line-strong bg-coal text-stone shadow-soft">
              <Icon name="bell" size={20} />
            </span>
            <div>
              <p className="font-display text-base font-semibold text-bone">
                The archive is quiet.
              </p>
              <p className="mt-1.5 text-[13px] leading-relaxed text-stone">
                Nothing is fading, and no memories are in conflict.
              </p>
            </div>
          </div>
        )}

        {contradictions.length > 0 && (
          <div className="flex items-center gap-3 px-1 pt-1">
            <span className="font-mono text-[12px] font-medium  tracking-[0.01em] text-flare">
              Contradictions · {contradictions.length}
            </span>
            <span className="h-px flex-1 bg-line" />
          </div>
        )}

        {contradictions.map((contradiction) => (
          <ContradictionAlert
            key={contradiction.contradictionId}
            contradiction={contradiction}
            onResolve={(contradictionId) => void onResolve(contradictionId)}
          />
        ))}

        {activeReminders.length > 0 && (
          <div className="flex items-center gap-3 px-1 pt-2">
            <span className="font-mono text-[12px] font-medium  tracking-[0.01em] text-ember">
              Fading memories · {activeReminders.length}
            </span>
            <span className="h-px flex-1 bg-line" />
          </div>
        )}

        {activeReminders.map((reminder) => (
          <ReminderCard
            key={reminder.reminderId}
            reminder={reminder}
            onReignite={async (value) => {
              await onBoost(
                value.reminderId,
                value.memories.map((memory) => memory.bucketId)
              );
            }}
            onDismiss={(value) => void onDismiss(value.reminderId)}
          />
        ))}
      </div>

      <div className="flex-none border-t border-line bg-soot/40 px-5 py-3">
        <p className="font-mono text-[12px]  tracking-[0.01em] text-faint">
          Reigniting strengthens the memory · decay pauses for nothing
        </p>
      </div>
    </>
  );

  return (
    <AnimatePresence>
      {open &&
        (isDesktop ? (
          <motion.div
            key="desktop-signals"
            role="dialog"
            aria-label="Signals"
            style={{ transformOrigin: "top right" }}
            initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: -4 }}
            transition={{ duration: reduced ? 0.08 : 0.18, ease: EASE_CINEMATIC }}
            className="absolute right-0 top-full z-drawer mt-3 flex max-h-[min(560px,calc(100dvh-100px))] w-[min(410px,calc(100vw-32px))] flex-col overflow-hidden rounded-[22px] border border-line-strong bg-coal/95 shadow-lift backdrop-blur-2xl"
          >
            {panelBody}
          </motion.div>
        ) : (
          <div
            key="mobile-signals"
            data-dock-blocked="true"
            className="fixed inset-0 z-sheet flex items-end justify-center lg:hidden"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reduced ? 0.08 : 0.2, ease: EASE_CINEMATIC }}
              className="absolute inset-0 backdrop-blur-[3px]"
              style={{ background: "var(--scrim-bg)" }}
              onClick={onClose}
              aria-hidden="true"
            />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Signals"
              initial={reduced ? { opacity: 0 } : { y: "100%" }}
              animate={{ y: 0 }}
              exit={reduced ? { opacity: 0 } : { y: "100%" }}
              transition={{ duration: reduced ? 0.08 : 0.3, ease: EASE_DRAWER }}
              style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
              className="relative flex max-h-[82dvh] w-full flex-col overflow-hidden rounded-t-[24px] border-t border-line-strong bg-coal shadow-lift"
            >
              <div className="flex flex-none justify-center pt-2.5">
                <span className="h-1 w-10 rounded-full bg-line-strong" />
              </div>
              {panelBody}
            </motion.div>
          </div>
        ))}
    </AnimatePresence>
  );
}
