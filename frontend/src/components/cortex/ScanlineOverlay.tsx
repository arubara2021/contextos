import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { EASE_CINEMATIC } from "../shared/MotionPrimitives";

interface ScanlineOverlayProps {
  active: boolean;
}

export function ScanlineOverlay({ active }: ScanlineOverlayProps) {
  const reduced = useReducedMotion();

  return (
    <AnimatePresence>
      {active && (
        <motion.div
          key="cortex-retrieval-sweep"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.24, ease: EASE_CINEMATIC }}
          className="pointer-events-none absolute inset-0 z-hud overflow-hidden"
          aria-live="polite"
        >
          {!reduced && (
            <motion.div
              aria-hidden="true"
              initial={{ opacity: 0.4, scale: 0.96 }}
              animate={{ opacity: [0.35, 0.65, 0.35], scale: [0.98, 1.02, 0.98] }}
              transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut" }}
              className="absolute inset-0"
              style={{
                background:
                  "radial-gradient(60% 36% at 50% 0%, rgba(200, 169, 126, 0.12), transparent 76%)",
              }}
            />
          )}

          <motion.div
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.97 }}
            transition={{ duration: 0.22, ease: EASE_CINEMATIC }}
            className="absolute left-1/2 top-[calc(72px+env(safe-area-inset-top))] -translate-x-1/2 md:top-[calc(78px+env(safe-area-inset-top))]"
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-[#8C6D3F]/30 bg-white/95 px-3.5 py-1.5 shadow-sm backdrop-blur-xl dark:border-[#C8A97E]/30 dark:bg-[#0A1D3A]/95">
              <span className="h-1.5 w-1.5 rounded-full bg-[#8C6D3F] dark:bg-[#C8A97E]" />
              <span className="text-[12px] font-medium text-[#03122B] dark:text-[#F4EFE6]">
                Retrieving context…
              </span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
