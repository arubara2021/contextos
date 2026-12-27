import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { DiveRoom } from "../components/dive/DiveRoom";
import { DiveTopBar } from "../components/dive/DiveTopBar";
import { SessionList } from "../components/dive/SessionList";
import { DiveStream } from "../components/dive/DiveStream";
import { DiveEmptyState } from "../components/dive/DiveEmptyState";
import { DiveComposer } from "../components/dive/DiveComposer";
import { ContextStrip } from "../components/dive/ContextStrip";
import { useAuthContext } from "../auth/AuthProvider";
import { useChat } from "../hooks/useChat";
import { useSessions } from "../hooks/useSessions";
import { useSettings } from "../hooks/useSettings";
import { useCortexBridge } from "../hooks/useCortexBridge";
import { useIsDesktop } from "../hooks/useMediaQuery";
import {
  DEV_PREVIEW_EVENT,
  api,
  exitDevPreview,
  isDevPreviewActive,
} from "../api";
import { FORGETTING_BUDGET_MAX, ROUTES } from "../constants";
import type { KnowledgeBaseState } from "../types";

function makeTitle(text: string): string {
  const cleaned = text.replace(/\s+/g, " ").trim();
  if (cleaned.length <= 50) return cleaned;
  const truncated = cleaned.substring(0, 47);
  const lastSpace = truncated.lastIndexOf(" ");
  return `${lastSpace > 20 ? truncated.substring(0, lastSpace) : truncated}...`;
}

function firstName(displayName?: string): string | null {
  if (!displayName) return null;
  const first = displayName.trim().split(/\s+/)[0];
  return first.length > 0 ? first : null;
}

export function DivePage() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const navigate = useNavigate();
  const bridge = useCortexBridge();
  const isDesktop = useIsDesktop();
  const { user } = useAuthContext();
  const { sessions, select, create, rename, remove, refetch } = useSessions();
  const { settings, loading: settingsLoading, error: settingsError } = useSettings();

  const [stripOpen, setStripOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(() =>
    typeof window !== "undefined" ? window.matchMedia("(min-width: 1024px)").matches : false
  );
  const [modelId, setModelId] = useState<string | undefined>(undefined);
  const [kbState, setKbState] = useState<KnowledgeBaseState | null>(null);
  const [devPreview, setDevPreview] = useState(() =>
    import.meta.env.DEV ? isDevPreviewActive() : false
  );

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const sync = () => setDevPreview(isDevPreviewActive());
    window.addEventListener(DEV_PREVIEW_EVENT, sync);
    return () => window.removeEventListener(DEV_PREVIEW_EVENT, sync);
  }, []);
  const streamRef = useRef<HTMLDivElement>(null);
  const pendingTitleRef = useRef<string | null>(null);

  const models = settings?.models.available ?? [];
  const defaultKey = settings?.models.default;

  const handleSessionCreated = useCallback(
    async (id: string) => {
      select(id);
      navigate(`${ROUTES.dive}/${id}`, { replace: true });
      await refetch();
      const title = pendingTitleRef.current;
      if (title) {
        pendingTitleRef.current = null;
        await rename(id, title);
      }
    },
    [navigate, select, refetch, rename]
  );

  const {
    messages,
    reaching,
    trace,
    available,
    analysis,
    stats,
    knowledgeBase,
    loadingHistory,
    error,
    send,
    clearError,
  } = useChat({
    initialSessionId: sessionId ?? null,
    onSessionCreated: handleSessionCreated,
  });

  useEffect(() => {
    let cancelled = false;
    Promise.allSettled([api.memories.stats(), api.documents.list()]).then(
      ([statsResult, docsResult]) => {
        if (cancelled) return;
        if (statsResult.status === "rejected" && docsResult.status === "rejected") return;
        const memoryCount = statsResult.status === "fulfilled" ? statsResult.value.totalBuckets : 0;
        const documentCount = docsResult.status === "fulfilled" ? docsResult.value.count : 0;
        setKbState({ memoryCount, documentCount, hasKnowledge: memoryCount > 0 });
      }
    );
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)
      ) {
        return;
      }
      if (stripOpen) {
        setStripOpen(false);
        return;
      }
      if (historyOpen && !isDesktop) setHistoryOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [stripOpen, historyOpen, isDesktop]);

  useEffect(() => {
    const element = streamRef.current;
    if (!element) return;
    if (messages.length === 0 && !reaching) {
      element.scrollTop = 0;
      return;
    }
    const coarse =
      typeof window !== "undefined" &&
      window.matchMedia("(pointer: coarse)").matches;
    if (coarse || !isDesktop) {
      element.scrollTop = element.scrollHeight;
    } else {
      element.scrollTo({ top: element.scrollHeight, behavior: "smooth" });
    }
  }, [messages, reaching, loadingHistory, isDesktop]);

  const handleSend = useCallback(
    (text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      const currentTitle = sessions.find((s) => s.sessionId === sessionId)?.title;
      const needsTitle = !currentTitle || currentTitle === "New conversation";
      if (needsTitle && messages.length === 0) {
        const title = makeTitle(trimmed);
        if (sessionId) {
          void rename(sessionId, title);
        } else {
          pendingTitleRef.current = title;
        }
      }
      void send(text, modelId);
    },
    [send, modelId, sessionId, sessions, messages.length, rename]
  );

  const handleInspect = useCallback(
    (bucketId: string) => {
      bridge.focus(bucketId);
      setStripOpen(true);
    },
    [bridge]
  );

  const handleSelectSession = (id: string) => {
    select(id);
    if (!isDesktop) setHistoryOpen(false);
    navigate(`${ROUTES.dive}/${id}`);
  };

  const handleNewSession = async () => {
    const session = await create();
    if (!isDesktop) setHistoryOpen(false);
    navigate(`${ROUTES.dive}/${session.sessionId}`);
  };

  const activeSession = sessions.find((s) => s.sessionId === sessionId);
  const isEmpty = messages.length === 0 && !reaching && !loadingHistory;
  const name = firstName(user?.displayName);
  const resumeTarget = sessions.find((s) => s.sessionId !== sessionId && s.messageCount > 0);
  const kb = knowledgeBase ?? kbState;
  const memoryCount = kb?.memoryCount ?? 0;
  const documentCount = kb?.documentCount ?? 0;
  const archiveIsEmpty = kb !== null && memoryCount === 0 && documentCount === 0;
  const archiveDistilling = kb !== null && memoryCount === 0 && documentCount > 0;

  return (
    <div className="dive">
      <div className="dive-aura" aria-hidden="true" />
      <DiveRoom />

      <div className="dive-shell">
        <SessionList
          inline={isDesktop}
          open={historyOpen}
          onClose={() => setHistoryOpen(false)}
          sessions={sessions}
          activeSessionId={sessionId ?? null}
          onSelect={handleSelectSession}
          onCreate={handleNewSession}
          onDelete={remove}
          onRename={rename}
        />

        <div className="dive-main">
          {import.meta.env.DEV && devPreview && (
            <div
              aria-label="Development preview indicator"
              className="relative z-10 flex flex-none items-center justify-between gap-2 border-b border-[#03122B]/10 bg-[#F2ECE1] px-3 py-1.5 pt-[max(0.375rem,env(safe-area-inset-top))] dark:border-[#E2D1BD]/10 dark:bg-[#051329] lg:hidden"
            >
              <span className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[#344156] dark:text-[#C8BFAE]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#8C652D] dark:bg-[#C8A97E]" />
                Preview mode
              </span>
              <button
                type="button"
                onClick={() => {
                  navigate(`${ROUTES.login}?preview=0`, { replace: true });
                  exitDevPreview();
                }}
                className="rounded-full border border-[#03122B]/15 bg-white px-2.5 py-0.5 text-[11px] font-medium text-[#03122B] dark:border-[#E2D1BD]/20 dark:bg-[#0A1D3A] dark:text-[#F4EFE6]"
              >
                Exit
              </button>
            </div>
          )}
          <DiveTopBar
            hasTopBanner={import.meta.env.DEV && devPreview && !isDesktop}
            historyOpen={historyOpen}
            onToggleHistory={() => setHistoryOpen((v) => !v)}
            sessionTitle={activeSession?.title ?? "New conversation"}
            stripOpen={stripOpen}
            onToggleStrip={() => setStripOpen((v) => !v)}
            models={models}
            activeKey={modelId}
            defaultKey={defaultKey}
            offline={Boolean(settingsError)}
            loading={settingsLoading}
            onSelectModel={setModelId}
          />

          <DiveStream
            streamRef={streamRef}
            messages={messages}
            reaching={reaching}
            loadingHistory={loadingHistory}
            trace={trace}
            analysis={analysis}
            stats={stats}
            onInspect={handleInspect}
          >
            {isEmpty && (
              <DiveEmptyState
                userName={name}
                archiveIsEmpty={archiveIsEmpty}
                archiveDistilling={archiveDistilling}
                documentCount={documentCount}
                resumeTitle={resumeTarget?.title ?? null}
                onResume={() => {
                  if (resumeTarget) handleSelectSession(resumeTarget.sessionId);
                }}
                onPick={handleSend}
              />
            )}
          </DiveStream>

          <DiveComposer
            error={error}
            onClearError={clearError}
            onSend={handleSend}
            disabled={reaching}
            budgetUsed={stats?.context.budgetUsed ?? 0}
            budgetMax={stats?.context.budgetMax ?? FORGETTING_BUDGET_MAX}
          />
        </div>
      </div>

      <ContextStrip
        open={stripOpen}
        onClose={() => setStripOpen(false)}
        injected={trace}
        available={available}
        budgetUsed={stats?.context.budgetUsed ?? trace.length}
        budgetMax={stats?.context.budgetMax ?? FORGETTING_BUDGET_MAX}
      />
    </div>
  );
}
