import type { ReactNode, Ref } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Icon } from "../shared/Icon";
import { EASE_CINEMATIC } from "../shared/MotionPrimitives";
import { MessageBubble } from "./MessageBubble";
import { MindReaching } from "./MindReaching";
import { MemoryTrace } from "./MemoryTrace";
import { formatMs } from "../../utils/format";
import type {
  ChatMessage,
  ChatResponse,
  InjectedMemory,
  QueryAnalysis,
} from "../../types";

interface DiveStreamProps {
  streamRef: Ref<HTMLDivElement>;
  messages: ChatMessage[];
  reaching: boolean;
  loadingHistory: boolean;
  trace: InjectedMemory[];
  analysis: QueryAnalysis | null;
  stats: ChatResponse["processingStats"] | null;
  onInspect: (bucketId: string) => void;
  children?: ReactNode;
}

export function DiveStream({
  streamRef,
  messages,
  reaching,
  loadingHistory,
  trace,
  analysis,
  stats,
  onInspect,
  children,
}: DiveStreamProps) {
  const reduced = useReducedMotion();
  const lastMessage = messages[messages.length - 1];
  const showTrace =
    !reaching && trace.length > 0 && lastMessage?.role === "assistant";

  return (
    <div className="dive-stream" ref={streamRef}>
      <div className="mx-auto flex min-h-full w-full max-w-[780px] flex-col gap-6 md:gap-7">
        {loadingHistory && messages.length === 0 && (
          <div className="flex items-start gap-3">
            <div className="grid h-9 w-9 flex-none place-items-center rounded-[10px] border border-[#03122B]/15 bg-white text-[#8C652D] dark:border-[#E2D1BD]/20 dark:bg-[#0A1D3A] dark:text-[#C8A97E]">
              <Icon name="spark" size={16} />
            </div>
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-[12px] text-[#525B6C] dark:text-[#9E9487]">
                <span className="font-semibold text-[#03122B] dark:text-[#F4EFE6]">
                  ContextOS
                </span>
                <span>Recalling</span>
              </div>
              <div
                className="flex items-center gap-2.5 rounded-[12px] border border-[#8C652D]/25 bg-white px-3.5 py-2.5 dark:border-[#C8A97E]/25 dark:bg-[#0A1D3A]"
                aria-live="polite"
              >
                <span className="flex gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#8C652D] dark:bg-[#C8A97E]" />
                  <span className="h-1.5 w-1.5 rounded-full bg-[#8C652D]/60 dark:bg-[#C8A97E]/60" />
                  <span className="h-1.5 w-1.5 rounded-full bg-[#8C652D]/30 dark:bg-[#C8A97E]/30" />
                </span>
                <span className="text-[12.5px] text-[#344156] dark:text-[#C8BFAE]">
                  Pulling this dive back from the archive…
                </span>
              </div>
            </div>
          </div>
        )}

        {children}

        {messages.map((message) => (
          <MessageBubble key={message.messageId} message={message} />
        ))}

        {reaching && <MindReaching />}

        {showTrace && (
          <motion.div
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reduced ? 0.08 : 0.24, ease: EASE_CINEMATIC }}
            className="flex flex-col gap-2.5 md:pl-12"
          >
            {analysis && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[12px] font-medium text-[#8C652D] dark:text-[#C8A97E]">
                  Intent · {analysis.intent.replace(/_/g, " ")}
                </span>
                <span className="h-3 w-px bg-[#03122B]/15 dark:bg-[#E2D1BD]/15" />
                {analysis.keyTerms.slice(0, 4).map((term) => (
                  <span
                    key={term}
                    className="rounded-full border border-[#03122B]/15 bg-white px-2.5 py-0.5 text-[12px] text-[#344156] dark:border-[#E2D1BD]/15 dark:bg-[#0A1D3A] dark:text-[#C8BFAE]"
                  >
                    {term}
                  </span>
                ))}
              </div>
            )}

            {stats && (
              <p className="text-[12px] text-[#525B6C] tabular-nums dark:text-[#9E9487]">
                Retrieved {trace.length} ·{" "}
                {formatMs(stats.context.retrievalTimeMs)} retrieval ·{" "}
                {formatMs(stats.totalDurationMs)} total
              </p>
            )}

            <MemoryTrace memories={trace} onInspect={onInspect} />
          </motion.div>
        )}
      </div>
    </div>
  );
}
