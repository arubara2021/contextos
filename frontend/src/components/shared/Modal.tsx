import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { cn } from "../../lib/utils";
import { EASE_CINEMATIC, EASE_DRAWER } from "./MotionPrimitives";

type ModalWidth = "sm" | "md" | "lg" | "xl" | "full";

interface ModalProps {
  open: boolean;
  onClose: () => void;
  kicker?: string;
  title?: string;
  children: ReactNode;
  footer?: ReactNode;
  width?: ModalWidth;
  scroll?: boolean;
  bodyClassName?: string;
}

const WIDTH_CLASS: Record<ModalWidth, string> = {
  sm: "modal--sm",
  md: "modal--md",
  lg: "modal--lg",
  xl: "modal--xl",
  full: "modal--full",
};

export function Modal({
  open,
  onClose,
  kicker,
  title,
  children,
  footer,
  width = "md",
  scroll = true,
  bodyClassName = "modal-body-pad",
}: ModalProps) {
  const reduced = useReducedMotion();

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (typeof document === "undefined") return null;

  const isSheet = width === "xl" || width === "full";

  return createPortal(
    <AnimatePresence>
      {open && (
        <div
          data-dock-blocked="true"
          className={cn("modal-veil", isSheet && "is-sheet")}
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduced ? 0.08 : 0.2, ease: EASE_CINEMATIC }}
            className="modal-scrim"
            onClick={onClose}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            initial={
              reduced
                ? { opacity: 0 }
                : isSheet
                  ? { opacity: 0, y: 22 }
                  : { opacity: 0, scale: 0.975, y: 8 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={
              reduced
                ? { opacity: 0 }
                : isSheet
                  ? { opacity: 0, y: 16 }
                  : { opacity: 0, scale: 0.98, y: 6 }
            }
            transition={{
              duration: reduced ? 0.08 : isSheet ? 0.36 : 0.28,
              ease: isSheet ? EASE_DRAWER : EASE_CINEMATIC,
            }}
            className={cn(
              "modal-panel",
              isSheet && "is-sheet",
              WIDTH_CLASS[width]
            )}
          >
            {(kicker || title) && (
              <div className="modal-head">
                {kicker && <p className="modal-kicker">{kicker}</p>}
                {title && <h3 className="modal-title">{title}</h3>}
              </div>
            )}

            <div
              className={cn(
                "modal-body",
                scroll ? "is-scroll" : "is-fixed",
                bodyClassName
              )}
            >
              {children}
            </div>

            {footer && <div className="modal-foot">{footer}</div>}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
