import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Icon } from "../shared/Icon";
import { EASE_CINEMATIC } from "../shared/MotionPrimitives";
import { cn } from "../../lib/utils";

const STAGES = [
  { key: "understand", label: "Understand", phrase: "Reading your question" },
  { key: "sweep", label: "Sweep", phrase: "Sweeping vector, text, and graph" },
  { key: "score", label: "Score", phrase: "Scoring candidates" },
  { key: "assemble", label: "Assemble", phrase: "Assembling context" },
];

const STAGE_MS = 1050;

export function MindReaching() {
  const [stage, setStage] = useState(0);
  const reduced = useReducedMotion();

  useEffect(() => {
    if (stage >= STAGES.length - 1) return;
    const timer = window.setTimeout(() => setStage(stage + 1), STAGE_MS);
    return () => window.clearTimeout(timer);
  }, [stage]);

  return (
    <motion.div
      initial={reduced ? { opacity: 0 } : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduced ? 0.08 : 0.22, ease: EASE_CINEMATIC }}
      className="flex items-start gap-3"
      role="status"
      aria-live="polite"
    >
      <div className="mt-0.5 grid h-9 w-9 flex-none place-items-center rounded-[10px] border border-[#03122B]/15 bg-white text-[#8C652D] dark:border-[#E2D1BD]/20 dark:bg-[#0A1D3A] dark:text-[#C8A97E]">
        <Icon name="spark" size={16} />
      </div>

      <div className="min-w-0 flex-1 space-y-2 pt-1">
        <div className="flex flex-wrap items-center gap-y-2">
          {STAGES.map((s, i) => {
            const isDone = i < stage;
            const isActive = i === stage;
            return (
              <div key={s.key} className="flex items-center">
                {i > 0 && (
                  <span
                    className={cn(
                      "mx-2 h-px w-4 transition-colors duration-200 sm:w-6",
                      i <= stage
                        ? "bg-[#8C652D]/60 dark:bg-[#C8A97E]/60"
                        : "bg-[#03122B]/15 dark:bg-[#E2D1BD]/15"
                    )}
                  />
                )}
                <span className="flex items-center gap-1.5">
                  <span
                    className={cn(
                      "h-2 w-2 rounded-full transition-colors duration-200",
                      isActive
                        ? "bg-[#8C652D] dark:bg-[#C8A97E]"
                        : isDone
                          ? "bg-[#8C652D]/60 dark:bg-[#C8A97E]/60"
                          : "bg-[#03122B]/20 dark:bg-[#E2D1BD]/20"
                    )}
                  />
                  <span
                    className={cn(
                      "text-[12px] font-medium transition-colors duration-200",
                      isActive
                        ? "text-[#03122B] dark:text-[#F4EFE6]"
                        : isDone
                          ? "text-[#344156] dark:text-[#C8BFAE]"
                          : "text-[#525B6C] dark:text-[#9E9487]"
                    )}
                  >
                    {s.label}
                  </span>
                </span>
              </div>
            );
          })}
        </div>

        <p className="text-[12.5px] text-[#8C652D] dark:text-[#C8A97E]">
          {STAGES[stage].phrase}…
        </p>
      </div>
    </motion.div>
  );
}
