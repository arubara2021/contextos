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
      className="dive-reach"
      role="status"
      aria-live="polite"
    >
      <div className="msg-avatar dive-reach-seal">
        <Icon name="spark" size={16} />
      </div>

      <div className="dive-reach-body">
        <div className="dive-reach-top">
          <span className="dive-reach-name">ContextOS</span>
          <span className="dive-reach-phrase">{STAGES[stage].phrase}…</span>
        </div>

        <div className="dive-reach-track">
          {STAGES.map((s, i) => {
            const isDone = i < stage;
            const isActive = i === stage;
            return (
              <div
                key={s.key}
                className={cn(
                  "dive-reach-step",
                  isDone && "is-done",
                  isActive && "is-active"
                )}
              >
                <span className="dive-reach-bar" aria-hidden="true">
                  <i />
                </span>
                <span className="dive-reach-label">{s.label}</span>
              </div>
            );
          })}
        </div>
      </div>
    </motion.div>
  );
}
