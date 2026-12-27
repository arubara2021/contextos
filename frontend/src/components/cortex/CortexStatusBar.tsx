import { motion } from "framer-motion";
import { EASE_CINEMATIC } from "../shared/MotionPrimitives";

interface CortexStatusBarDocument {
  filename: string;
  conceptCount: number;
  connectedConceptCount: number;
  isolatedConceptCount: number;
}

interface CortexStatusBarProps {
  totalMemories?: number;
  averageStrength?: number;
  criticalCount?: number;
  documentCount?: number;
  activeDocument?: CortexStatusBarDocument | null;
  customLabel?: string;
  idle?: boolean;
}

export function CortexStatusBar({
  totalMemories = 0,
  averageStrength = 0,
  criticalCount = 0,
  documentCount = 0,
  activeDocument = null,
  customLabel,
  idle = true,
}: CortexStatusBarProps) {
  return (
    <motion.div
      aria-live="polite"
      animate={{
        opacity: idle ? 1 : 0.82,
        y: 0,
      }}
      transition={{ duration: 0.24, ease: EASE_CINEMATIC }}
      className="pointer-events-none absolute bottom-[calc(18px_+_env(safe-area-inset-bottom))] left-1/2 z-[41] hidden -translate-x-1/2 md:block"
    >
      <div className="flex max-w-[780px] items-center gap-2.5 truncate rounded-full border border-[#03122B]/20 bg-white/95 px-4 py-1.5 text-[12.5px] font-medium text-[#334155] shadow-[0_10px_26px_-12px_rgba(3,18,43,0.22)] backdrop-blur-xl tabular-nums dark:border-[#E2D1BD]/25 dark:bg-[#0A1D3A]/95 dark:text-[#E2D1BD] dark:shadow-[0_14px_32px_-12px_rgba(0,4,14,0.72)]">
        <span className="h-1.5 w-1.5 flex-none rounded-full bg-[#8C6D3F] dark:bg-[#C8A97E]" />
        {customLabel ? (
          <span className="truncate">{customLabel}</span>
        ) : activeDocument ? (
          <span className="truncate">
            <strong className="font-semibold text-[#03122B] dark:text-[#F4EFE6]">
              {activeDocument.filename}
            </strong>{" "}
            · {activeDocument.conceptCount} memories ·{" "}
            {activeDocument.connectedConceptCount} linked ·{" "}
            {activeDocument.isolatedConceptCount} islands
          </span>
        ) : (
          <span className="truncate">
            <strong className="font-semibold text-[#03122B] dark:text-[#F4EFE6]">
              {documentCount}
            </strong>{" "}
            files ·{" "}
            <strong className="font-semibold text-[#03122B] dark:text-[#F4EFE6]">
              {totalMemories}
            </strong>{" "}
            memories · avg{" "}
            <strong className="font-semibold text-[#03122B] dark:text-[#F4EFE6]">
              {Math.round(averageStrength * 100)}%
            </strong>{" "}
            · critical{" "}
            <strong className="font-semibold text-[#B04656] dark:text-[#D97582]">
              {criticalCount}
            </strong>
          </span>
        )}
      </div>
    </motion.div>
  );
}
