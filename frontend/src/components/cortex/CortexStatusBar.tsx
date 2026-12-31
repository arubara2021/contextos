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
      animate={{ opacity: idle ? 1 : 0.86 }}
      transition={{ duration: 0.24, ease: EASE_CINEMATIC }}
      className="cx-status-wrap"
    >
      <div className="cx-status">
        <span className="cx-status-dot" aria-hidden="true" />
        {customLabel ? (
          <span className="cx-status-text">{customLabel}</span>
        ) : activeDocument ? (
          <span className="cx-status-text">
            <strong>{activeDocument.filename}</strong> ·{" "}
            {activeDocument.conceptCount} memories ·{" "}
            {activeDocument.connectedConceptCount} linked ·{" "}
            {activeDocument.isolatedConceptCount} islands
          </span>
        ) : (
          <span className="cx-status-text">
            <strong>{documentCount}</strong> files ·{" "}
            <strong>{totalMemories}</strong> memories · avg{" "}
            <strong>{Math.round(averageStrength * 100)}%</strong> · critical{" "}
            <strong className="is-danger">{criticalCount}</strong>
          </span>
        )}
      </div>
    </motion.div>
  );
}
