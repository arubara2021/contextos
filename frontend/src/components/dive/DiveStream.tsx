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
      <div className="dive-stream-inner">
        {loadingHistory && messages.length === 0 && (
          <div className="dive-recall">
            <div className="msg-avatar">
              <Icon name="spark" size={16} />
            </div>
            <div className="dive-recall-body" role="status" aria-live="polite">
              <div className="dive-recall-meta">
                <span className="dive-recall-name">ContextOS</span>
                <span>Recalling</span>
              </div>
              <div className="dive-recall-card">
                <span className="dive-recall-dots" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </span>
                <span>Pulling this dive back from the archive…</span>
              </div>
              <div className="dive-recall-lines" aria-hidden="true">
                <i />
                <i />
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
            className="dive-trace"
          >
            <div className="dive-trace-head">
              <span className="dive-trace-title">Memory trace</span>
              {stats && (
                <span className="dive-trace-stats">
                  Retrieved {trace.length} ·{" "}
                  {formatMs(stats.context.retrievalTimeMs)} retrieval ·{" "}
                  {formatMs(stats.totalDurationMs)} total
                </span>
              )}
            </div>

            {analysis && (
              <div className="dive-trace-read">
                <span className="dive-intent">
                  Intent · {analysis.intent.replace(/_/g, " ")}
                </span>
                {analysis.keyTerms.length > 0 && (
                  <span className="dive-trace-sep" aria-hidden="true" />
                )}
                {analysis.keyTerms.slice(0, 4).map((term) => (
                  <span key={term} className="dive-term">
                    {term}
                  </span>
                ))}
              </div>
            )}

            <MemoryTrace memories={trace} onInspect={onInspect} />
          </motion.div>
        )}
      </div>
    </div>
  );
}
