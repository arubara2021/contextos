import { motion, useReducedMotion } from "framer-motion";
import type { InjectedMemory } from "../../types";
import { typeColor } from "../../utils/color";
import { EASE_CINEMATIC } from "../shared/MotionPrimitives";

interface MemoryTraceProps {
  memories: InjectedMemory[];
  onInspect: (bucketId: string) => void;
}

export function MemoryTrace({ memories, onInspect }: MemoryTraceProps) {
  const reduced = useReducedMotion();

  if (memories.length === 0) return null;

  return (
    <motion.div
      initial={reduced ? { opacity: 0 } : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduced ? 0.08 : 0.22, ease: EASE_CINEMATIC }}
      className="flex flex-col items-stretch gap-2"
    >
      <span className="text-[12px] font-medium text-[#525B6C] dark:text-[#9E9487]">
        Memory trace
      </span>

      <div className="trace-row">
        {memories.map((memory) => {
          const color = typeColor(memory.conceptType);
          return (
            <button
              key={memory.bucketId}
              type="button"
              className="group relative inline-flex min-h-[34px] flex-none snap-start items-center gap-2 rounded-full border border-[#03122B]/15 bg-white py-1 pl-1.5 pr-3 text-[12px] text-[#344156] shadow-[0_1px_2px_rgba(3,18,43,0.04)] transition-[transform,border-color,background-color] duration-150 ease-out-expo hover:border-[#8C652D]/45 hover:bg-[#FCF9F4] active:scale-[0.97] touch-manipulation dark:border-[#E2D1BD]/15 dark:bg-[#0A1D3A] dark:text-[#C8BFAE] dark:hover:border-[#C8A97E]/45 dark:hover:bg-[#0F2547]"
              onClick={() => onInspect(memory.bucketId)}
              aria-label={`${memory.label}, strength ${Math.round(memory.strength * 100)} percent. Focus in the cortex`}
            >
              <span className="grid h-5 w-5 flex-none place-items-center rounded-full bg-[#8C652D] font-mono text-[11px] font-semibold text-[#FAF6EF] tabular-nums dark:bg-[#C8A97E] dark:text-[#020D24]">
                {memory.rank}
              </span>
              <span
                className="h-2 w-2 flex-none rounded-full"
                style={{ background: color }}
              />
              <span className="max-w-44 truncate text-[12.5px] font-medium text-[#03122B] dark:text-[#F4EFE6]">
                {memory.label}
              </span>
              <span className="font-mono text-[11.5px] font-medium text-[#8C652D] tabular-nums dark:text-[#C8A97E]">
                {Math.round(memory.strength * 100)}%
              </span>

              <span className="pointer-events-none absolute bottom-[calc(100%+10px)] left-1/2 z-20 hidden w-64 -translate-x-1/2 translate-y-1 rounded-[12px] border border-[#03122B]/15 bg-white p-3 text-left opacity-0 shadow-[0_14px_34px_-14px_rgba(3,18,43,0.28)] transition-[opacity,transform] duration-150 group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:translate-y-0 group-focus-within:opacity-100 dark:border-[#E2D1BD]/20 dark:bg-[#0A1D3A] lg:block">
                <span className="mb-1.5 flex items-center gap-2">
                  <span
                    className="h-2 w-2 flex-none rounded-full"
                    style={{ background: color }}
                  />
                  <span className="text-[11.5px] font-medium text-[#525B6C] dark:text-[#9E9487]">
                    {memory.conceptType} · {memory.source}
                  </span>
                </span>
                <span className="block overflow-hidden text-[12px] font-normal leading-relaxed text-[#03122B] [-webkit-box-orient:vertical] [-webkit-line-clamp:3] [display:-webkit-box] dark:text-[#F4EFE6]">
                  {memory.definition}
                </span>
                <span className="mt-2 block text-[11.5px] text-[#525B6C] tabular-nums dark:text-[#9E9487]">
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
