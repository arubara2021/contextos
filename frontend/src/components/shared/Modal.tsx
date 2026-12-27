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
  sm: "sm:max-w-sm",
  md: "sm:max-w-md",
  lg: "sm:max-w-2xl",
  xl: "sm:max-w-4xl",
  full: "sm:max-w-5xl",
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
  bodyClassName = "px-6 py-5",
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
  const outerPad = isSheet ? "px-0 py-0 sm:px-5 sm:py-6" : "px-4 py-6";
  const rounded = isSheet
    ? "rounded-none sm:rounded-[22px_7px_22px_7px]"
    : "rounded-[22px_7px_22px_7px]";
  const height = isSheet
    ? "h-[100dvh] max-h-[100dvh] sm:h-auto sm:max-h-[calc(100dvh-3rem)]"
    : "max-h-[calc(100dvh-3rem)]";

  return createPortal(
    <AnimatePresence>
      {open && (
        <div
          data-dock-blocked="true"
          className={cn("fixed inset-0 z-[80] flex items-center justify-center", outerPad)}
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduced ? 0.08 : 0.18, ease: EASE_CINEMATIC }}
            className="absolute inset-0 bg-void/55 backdrop-blur-[3px]"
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
                  : { opacity: 0, scale: 0.975, y: 6 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={
              reduced
                ? { opacity: 0 }
                : isSheet
                  ? { opacity: 0, y: 16 }
                  : { opacity: 0, scale: 0.98, y: 4 }
            }
            transition={{
              duration: reduced ? 0.08 : isSheet ? 0.28 : 0.2,
              ease: isSheet ? EASE_DRAWER : EASE_CINEMATIC,
            }}
            className={cn(
              "relative flex w-full flex-col overflow-hidden border border-line-strong bg-coal shadow-lift",
              rounded,
              height,
              WIDTH_CLASS[width]
            )}
          >
            <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-[linear-gradient(90deg,transparent,rgb(var(--fg-primary-rgb)/0.16),transparent)]" />
            {(kicker || title) && (
              <div className="shrink-0 border-b border-line px-6 pb-4 pt-5">
                {kicker && (
                  <p className="mb-1.5 text-[12px] font-semibold text-mineral">
                    {kicker}
                  </p>
                )}
                {title && (
                  <h3 className="font-display text-[26px] font-medium leading-tight tracking-[-0.01em] text-bone">
                    {title}
                  </h3>
                )}
              </div>
            )}
            <div
              className={cn(
                "relative min-h-0 flex-1 overscroll-contain",
                scroll ? "overflow-y-auto" : "flex flex-col overflow-hidden",
                bodyClassName
              )}
            >
              {children}
            </div>
            {footer && (
              <div className="flex shrink-0 justify-end gap-2.5 border-t border-line bg-soot/50 px-6 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
                {footer}
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
