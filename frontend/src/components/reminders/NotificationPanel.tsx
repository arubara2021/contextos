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
      <header className="signals-head">
        <div>
          <p className="signals-kicker">Signals</p>
          <h2 className="signals-title">
            {total === 0 ? "All quiet" : `${total} active`}
          </h2>
        </div>

        <button
          type="button"
          className="signals-close"
          onClick={onClose}
          aria-label="Close signals"
        >
          <Icon name="close" size={15} />
        </button>
      </header>

      <div className="signals-body">
        {total === 0 && (
          <div className="signals-empty">
            <span className="signals-empty-mark" aria-hidden="true">
              <Icon name="bell" size={20} />
            </span>
            <p className="signals-empty-title">The archive is quiet.</p>
            <p className="signals-empty-copy">
              Nothing is fading, and no memories are in conflict. New signals
              will surface here as the archive ages.
            </p>
          </div>
        )}

        {contradictions.length > 0 && (
          <div className="signals-section is-danger">
            <span>Conflicting memories</span>
            <em>{contradictions.length}</em>
            <i aria-hidden="true" />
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
          <div className="signals-section">
            <span>Fading memories</span>
            <em>{activeReminders.length}</em>
            <i aria-hidden="true" />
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

      <footer className="signals-foot">
        Reigniting strengthens a memory — decay pauses for nothing.
      </footer>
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
            initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: -6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: -4 }}
            transition={{ duration: reduced ? 0.08 : 0.24, ease: EASE_CINEMATIC }}
            className="signals-pop"
          >
            {panelBody}
          </motion.div>
        ) : (
          <div
            key="mobile-signals"
            data-dock-blocked="true"
            className="signals-sheet-veil"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reduced ? 0.08 : 0.22, ease: EASE_CINEMATIC }}
              className="signals-sheet-scrim"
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
              transition={{ duration: reduced ? 0.08 : 0.42, ease: EASE_DRAWER }}
              className="signals-sheet"
            >
              <div className="signals-sheet-handle" aria-hidden="true">
                <span />
              </div>
              {panelBody}
            </motion.div>
          </div>
        ))}
    </AnimatePresence>
  );
}
