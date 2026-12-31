import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import type { InjectedMemory } from "../../types";
import { typeColor } from "../../utils/color";
import { EASE_CINEMATIC } from "../shared/MotionPrimitives";
import { cn } from "../../lib/utils";

interface MemoryTraceProps {
  memories: InjectedMemory[];
  onInspect: (bucketId: string) => void;
}

export function MemoryTrace({ memories, onInspect }: MemoryTraceProps) {
  const reduced = useReducedMotion();
  const [quietId, setQuietId] = useState<string | null>(null);

  if (memories.length === 0) return null;

  return (
    <motion.div
      initial={reduced ? { opacity: 0 } : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduced ? 0.08 : 0.22, ease: EASE_CINEMATIC }}
      className="dive-mtrace"
    >
      <span className="dive-mtrace-label">
        {memories.length} {memories.length === 1 ? "memory" : "memories"}{" "}
        consulted
      </span>

      <div className="trace-row">
        {memories.map((memory) => {
          const color = typeColor(memory.conceptType);
          return (
            <button
              key={memory.bucketId}
              type="button"
              className={cn(
                "dive-mtrace-chip",
                quietId === memory.bucketId && "is-quiet"
              )}
              onPointerLeave={() =>
                setQuietId((current) =>
                  current === memory.bucketId ? null : current
                )
              }
              onClick={() => {
                setQuietId(memory.bucketId);
                onInspect(memory.bucketId);
              }}
              aria-label={`${memory.label}, strength ${Math.round(memory.strength * 100)} percent. Focus in the cortex`}
            >
              <span className="dive-mtrace-rank">{memory.rank}</span>
              <span
                className="dive-mtrace-dot"
                style={{ background: color }}
                aria-hidden="true"
              />
              <span className="dive-mtrace-name">{memory.label}</span>
              <span className="dive-mtrace-pct">
                {Math.round(memory.strength * 100)}%
              </span>

              <span className="dive-mtrace-tip" aria-hidden="true">
                <span className="dive-mtrace-tip-meta">
                  <span
                    className="dive-mtrace-dot"
                    style={{ background: color }}
                  />
                  {memory.conceptType} · {memory.source}
                </span>
                <span className="dive-mtrace-tip-def">
                  {memory.definition}
                </span>
                <span className="dive-mtrace-tip-foot">
                  Relevance {memory.relevanceScore.toFixed(2)} · Click to inspect
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </motion.div>
  );
}
