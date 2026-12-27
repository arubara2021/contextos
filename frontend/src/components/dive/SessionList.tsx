import { useMemo, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Icon } from "../shared/Icon";
import { EASE_CINEMATIC, EASE_DRAWER } from "../shared/MotionPrimitives";
import type { Session } from "../../types";
import { daysSince, isToday, relativeTime } from "../../utils/date";
import { cn } from "../../lib/utils";

interface SessionListProps {
  inline: boolean;
  open: boolean;
  onClose: () => void;
  sessions: Session[];
  activeSessionId: string | null;
  onSelect: (sessionId: string) => void;
  onCreate: () => void | Promise<void>;
  onDelete: (sessionId: string) => void;
  onRename: (sessionId: string, title: string) => void;
}

type GroupKey = "today" | "week" | "earlier";

const GROUP_ORDER: GroupKey[] = ["today", "week", "earlier"];

const GROUP_LABELS: Record<GroupKey, string> = {
  today: "Today",
  week: "This week",
  earlier: "Earlier",
};

function groupKeyFor(session: Session): GroupKey {
  const reference = session.lastMessageAt ?? session.createdAt;
  if (isToday(reference)) return "today";
  if (daysSince(reference) < 7) return "week";
  return "earlier";
}

export function SessionList({
  inline,
  open,
  onClose,
  sessions,
  activeSessionId,
  onSelect,
  onCreate,
  onDelete,
  onRename,
}: SessionListProps) {
  const reduced = useReducedMotion();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState("");
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [menuId, setMenuId] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return sessions;
    return sessions.filter(
      (session) =>
        session.title.toLowerCase().includes(q) ||
        (session.lastMessage ?? "").toLowerCase().includes(q)
    );
  }, [sessions, query]);

  const groups = useMemo(() => {
    const buckets: Record<GroupKey, Session[]> = {
      today: [],
      week: [],
      earlier: [],
    };
    for (const session of filtered) {
      buckets[groupKeyFor(session)].push(session);
    }
    return GROUP_ORDER.filter((key) => buckets[key].length > 0).map((key) => ({
      key,
      items: buckets[key],
    }));
  }, [filtered]);

  const startRename = (session: Session) => {
    setConfirmId(null);
    setMenuId(null);
    setEditingId(session.sessionId);
    setDraftTitle(session.title);
  };

  const commitRename = () => {
    if (editingId && draftTitle.trim()) {
      onRename(editingId, draftTitle.trim());
    }
    setEditingId(null);
  };

  const body: ReactNode = (
    <div className="flex h-full min-h-0 flex-col bg-[#F7F2EA] text-[#03122B] dark:bg-[#051329] dark:text-[#F4EFE6]">
      <div className="flex flex-none items-center justify-between gap-2 px-4 pb-2.5 pt-4">
        <span className="flex min-w-0 items-center gap-2">
          <span className="font-display text-[14px] font-semibold tracking-[-0.01em] text-[#03122B] dark:text-[#F4EFE6]">
            Conversations
          </span>
          <span className="grid h-5 min-w-[20px] place-items-center rounded-full border border-[#03122B]/15 bg-white px-1.5 text-[11.5px] font-medium text-[#344156] tabular-nums dark:border-[#E2D1BD]/20 dark:bg-[#0A1D3A] dark:text-[#C8BFAE]">
            {sessions.length}
          </span>
        </span>
        <button
          type="button"
          className="grid h-8 w-8 place-items-center rounded-[9px] text-[#344156] transition-colors hover:bg-[#03122B]/5 hover:text-[#03122B] active:scale-[0.95] touch-manipulation dark:text-[#C8BFAE] dark:hover:bg-[#F4EFE6]/10 dark:hover:text-[#F4EFE6]"
          onClick={onClose}
          aria-label={inline ? "Collapse conversations" : "Close conversations"}
          title={inline ? "Collapse" : "Close"}
        >
          <Icon name={inline ? "panel" : "close"} size={15} />
        </button>
      </div>

      <div className="flex-none px-3 pb-3">
        <button
          type="button"
          className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-[11px] border border-[#03122B] bg-[#03122B] px-4 py-2 text-[13px] font-medium text-[#FAF6EF] shadow-[0_6px_16px_-10px_rgba(3,18,43,0.45)] transition-[transform,opacity] duration-150 ease-out-expo hover:opacity-90 active:scale-[0.985] touch-manipulation dark:border-[#F4EFE6] dark:bg-[#F4EFE6] dark:text-[#020D24]"
          onClick={() => void onCreate()}
          aria-label="New conversation"
        >
          <Icon name="plus" size={14} />
          <span>New dive</span>
        </button>
      </div>

      <div className="flex-none px-3 pb-2">
        <div className="flex items-center gap-2 rounded-[10px] border border-[#03122B]/15 bg-white px-3 py-1.5 transition-[border-color,box-shadow] duration-150 focus-within:border-[#8C652D]/60 focus-within:ring-2 focus-within:ring-[#8C652D]/15 dark:border-[#E2D1BD]/15 dark:bg-[#0A1D3A] dark:focus-within:border-[#C8A97E]/60 dark:focus-within:ring-[#C8A97E]/15">
          <Icon
            name="search"
            size={14}
            className="flex-none text-[#525B6C] dark:text-[#9E9487]"
          />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search dives"
            aria-label="Search conversations"
            className="min-w-0 flex-1 border-0 bg-transparent text-[16px] text-[#03122B] outline-none placeholder:text-[#525B6C] dark:text-[#F4EFE6] dark:placeholder:text-[#9E9487] lg:text-[13px]"
          />
          {query && (
            <button
              type="button"
              className="grid h-6 w-6 flex-none place-items-center rounded-[7px] text-[#525B6C] hover:bg-[#03122B]/5 hover:text-[#03122B] dark:text-[#9E9487] dark:hover:bg-[#F4EFE6]/10 dark:hover:text-[#F4EFE6]"
              onClick={() => setQuery("")}
              aria-label="Clear search"
            >
              <Icon name="close" size={12} />
            </button>
          )}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2.5 pb-3">
        {sessions.length === 0 && (
          <div className="flex flex-col items-center gap-3 px-4 py-12 text-center">
            <span className="grid h-10 w-10 place-items-center rounded-[12px] border border-[#03122B]/15 bg-white text-[#525B6C] dark:border-[#E2D1BD]/15 dark:bg-[#0A1D3A] dark:text-[#9E9487]">
              <Icon name="dive" size={19} />
            </span>
            <p className="text-[13px] leading-relaxed text-[#344156] dark:text-[#C8BFAE]">
              No dives yet. Every conversation becomes extractable memory.
            </p>
          </div>
        )}

        {sessions.length > 0 && filtered.length === 0 && (
          <div className="flex flex-col items-center gap-3 px-4 py-12 text-center">
            <span className="grid h-10 w-10 place-items-center rounded-[12px] border border-[#03122B]/15 bg-white text-[#525B6C] dark:border-[#E2D1BD]/15 dark:bg-[#0A1D3A] dark:text-[#9E9487]">
              <Icon name="search" size={18} />
            </span>
            <p className="text-[13px] leading-relaxed text-[#344156] dark:text-[#C8BFAE]">
              No dives match &ldquo;{query}&rdquo;.
            </p>
          </div>
        )}

        {groups.map((group) => (
          <div key={group.key} className="mb-2">
            <div className="sticky top-0 z-[1] flex items-center gap-2.5 bg-[#F7F2EA] px-1.5 pb-1.5 pt-3 dark:bg-[#051329]">
              <span className="text-[12px] font-medium text-[#525B6C] dark:text-[#9E9487]">
                {GROUP_LABELS[group.key]}
              </span>
              <span className="h-px flex-1 bg-[#03122B]/10 dark:bg-[#E2D1BD]/10" />
            </div>

            {group.items.map((session) => {
              const active = session.sessionId === activeSessionId;
              const editing = editingId === session.sessionId;
              const confirming = confirmId === session.sessionId;
              const menuOpen = menuId === session.sessionId;

              return (
                <div className="relative mb-1" key={session.sessionId}>
                  {confirming ? (
                    <div className="flex items-center gap-2 rounded-[11px] border border-[#B4233C]/30 bg-[#B4233C]/10 px-3 py-2.5 dark:border-[#F28496]/35 dark:bg-[#F28496]/10">
                      <Icon
                        name="trash"
                        size={14}
                        className="flex-none text-[#B4233C] dark:text-[#F28496]"
                      />
                      <span className="min-w-0 flex-1 truncate text-[12.5px] font-medium text-[#03122B] dark:text-[#F4EFE6]">
                        {session.title}
                      </span>
                      <button
                        type="button"
                        className="grid h-8 w-8 flex-none place-items-center rounded-[8px] border border-[#B4233C]/30 bg-[#B4233C]/15 text-[#8F192E] hover:bg-[#B4233C]/25 dark:border-[#F28496]/35 dark:bg-[#F28496]/15 dark:text-[#FFD1D9]"
                        onClick={() => {
                          setConfirmId(null);
                          onDelete(session.sessionId);
                        }}
                        aria-label="Confirm delete"
                        title="Delete forever"
                      >
                        <Icon name="check" size={13} />
                      </button>
                      <button
                        type="button"
                        className="grid h-8 w-8 flex-none place-items-center rounded-[8px] border border-[#03122B]/15 bg-white text-[#344156] hover:text-[#03122B] dark:border-[#E2D1BD]/20 dark:bg-[#0A1D3A] dark:text-[#C8BFAE]"
                        onClick={() => setConfirmId(null)}
                        aria-label="Cancel delete"
                        title="Keep it"
                      >
                        <Icon name="close" size={13} />
                      </button>
                    </div>
                  ) : editing ? (
                    <input
                      autoFocus
                      className="min-h-[40px] w-full rounded-[11px] border border-[#8C652D]/60 bg-white px-3 py-2 text-[16px] text-[#03122B] outline-none ring-2 ring-[#8C652D]/15 dark:border-[#C8A97E]/60 dark:bg-[#0A1D3A] dark:text-[#F4EFE6] dark:ring-[#C8A97E]/15 lg:text-[13px]"
                      value={draftTitle}
                      onChange={(event) => setDraftTitle(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") commitRename();
                        if (event.key === "Escape") setEditingId(null);
                      }}
                      onBlur={commitRename}
                      aria-label="Rename conversation"
                    />
                  ) : (
                    <>
                      <button
                        type="button"
                        className={cn(
                          "relative block w-full rounded-[11px] border px-3 py-2.5 text-left transition-colors duration-150 active:scale-[0.99] touch-manipulation",
                          active
                            ? "border-[#8C652D]/35 bg-white shadow-[0_1px_2px_rgba(3,18,43,0.04)] dark:border-[#C8A97E]/35 dark:bg-[#0A1D3A]"
                            : "border-transparent hover:border-[#03122B]/10 hover:bg-white/60 dark:hover:border-[#E2D1BD]/10 dark:hover:bg-[#0A1D3A]/60"
                        )}
                        onClick={() => {
                          setMenuId(null);
                          onSelect(session.sessionId);
                        }}
                      >
                        <span className="flex items-center gap-2 pr-7">
                          {active && (
                            <span
                              className="h-1.5 w-1.5 flex-none rounded-full bg-[#8C652D] dark:bg-[#C8A97E]"
                              aria-hidden="true"
                            />
                          )}
                          <span className="truncate text-[13.5px] font-semibold text-[#03122B] dark:text-[#F4EFE6]">
                            {session.title}
                          </span>
                        </span>
                        {session.lastMessage && (
                          <span className="mt-1 block truncate text-[12px] text-[#344156] dark:text-[#C8BFAE]">
                            {session.lastMessage}
                          </span>
                        )}
                        <span className="mt-1.5 block text-[11.5px] text-[#525B6C] tabular-nums dark:text-[#9E9487]">
                          {session.messageCount} msgs ·{" "}
                          {relativeTime(session.lastMessageAt ?? session.createdAt)}
                        </span>
                      </button>

                      <button
                        type="button"
                        className={cn(
                          "absolute right-1.5 top-2 grid h-8 w-8 place-items-center rounded-[8px] transition-colors touch-manipulation",
                          menuOpen
                            ? "bg-[#8C652D]/15 text-[#8C652D] dark:bg-[#C8A97E]/20 dark:text-[#C8A97E]"
                            : "text-[#525B6C] hover:bg-[#03122B]/5 hover:text-[#03122B] dark:text-[#9E9487] dark:hover:bg-[#F4EFE6]/10 dark:hover:text-[#F4EFE6]"
                        )}
                        onClick={(event) => {
                          event.stopPropagation();
                          setMenuId((current) =>
                            current === session.sessionId ? null : session.sessionId
                          );
                        }}
                        aria-label="Session actions"
                        aria-expanded={menuOpen}
                        title="Actions"
                      >
                        <span className="flex items-center gap-[3px]">
                          <i className="h-[3px] w-[3px] rounded-full bg-current" />
                          <i className="h-[3px] w-[3px] rounded-full bg-current" />
                          <i className="h-[3px] w-[3px] rounded-full bg-current" />
                        </span>
                      </button>

                      {menuOpen && (
                        <div className="mx-1 mt-1 flex gap-1.5 pb-1">
                          <button
                            type="button"
                            className="flex min-h-[34px] flex-1 items-center justify-center gap-1.5 rounded-[9px] border border-[#03122B]/15 bg-white px-2.5 text-[12px] font-medium text-[#344156] transition-colors hover:text-[#03122B] dark:border-[#E2D1BD]/15 dark:bg-[#0A1D3A] dark:text-[#C8BFAE] dark:hover:text-[#F4EFE6]"
                            onClick={() => {
                              setMenuId(null);
                              startRename(session);
                            }}
                          >
                            <Icon name="edit" size={12} />
                            <span>Rename</span>
                          </button>
                          <button
                            type="button"
                            className="flex min-h-[34px] flex-1 items-center justify-center gap-1.5 rounded-[9px] border border-[#03122B]/15 bg-white px-2.5 text-[12px] font-medium text-[#344156] transition-colors hover:border-[#B4233C]/40 hover:bg-[#B4233C]/10 hover:text-[#8F192E] dark:border-[#E2D1BD]/15 dark:bg-[#0A1D3A] dark:text-[#C8BFAE] dark:hover:border-[#F28496]/40 dark:hover:bg-[#F28496]/10 dark:hover:text-[#FFD1D9]"
                            onClick={() => {
                              setMenuId(null);
                              setConfirmId(session.sessionId);
                            }}
                          >
                            <Icon name="trash" size={12} />
                            <span>Delete</span>
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </div>

      <div className="flex flex-none items-center gap-2 border-t border-[#03122B]/10 bg-[#F2ECE1] px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] dark:border-[#E2D1BD]/10 dark:bg-[#041023]">
        <span className="h-1.5 w-1.5 flex-none rounded-full bg-[#8C652D] dark:bg-[#C8A97E]" />
        <span className="text-[12px] text-[#525B6C] tabular-nums dark:text-[#9E9487]">
          {sessions.length} dives · auto-extracted
        </span>
      </div>
    </div>
  );

  if (inline) {
    return (
      <AnimatePresence initial={false}>
        {open && (
          <motion.aside
            key="session-list-inline"
            aria-label="Conversations"
            initial={reduced ? { opacity: 0 } : { x: -16, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={reduced ? { opacity: 0 } : { x: -16, opacity: 0 }}
            transition={{
              duration: reduced ? 0.08 : 0.22,
              ease: EASE_DRAWER,
            }}
            className="flex h-full w-[276px] flex-none flex-col border-r border-[#03122B]/10 dark:border-[#E2D1BD]/10"
          >
            {body}
          </motion.aside>
        )}
      </AnimatePresence>
    );
  }

  if (typeof document === "undefined") return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          key="session-drawer-scrim"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduced ? 0.08 : 0.18, ease: EASE_CINEMATIC }}
          className="fixed inset-0 z-[58] bg-[#020D24]/45 dark:bg-black/60"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      {open && (
        <motion.aside
          key="session-drawer-mobile"
          role="dialog"
          aria-modal="true"
          aria-label="Conversations"
          data-dock-blocked="true"
          initial={reduced ? { opacity: 0 } : { x: "-100%" }}
          animate={{ x: 0, opacity: 1 }}
          exit={reduced ? { opacity: 0 } : { x: "-100%" }}
          transition={{
            duration: reduced ? 0.08 : 0.26,
            ease: EASE_DRAWER,
          }}
          className="fixed inset-y-0 left-0 z-[64] flex w-[min(320px,86vw)] flex-col overflow-hidden rounded-r-[20px] border-r border-[#03122B]/15 bg-[#F7F2EA] pt-[env(safe-area-inset-top,0px)] shadow-[16px_0_40px_-20px_rgba(3,18,43,0.45)] dark:border-[#E2D1BD]/20 dark:bg-[#051329]"
        >
          {body}
        </motion.aside>
      )}
    </AnimatePresence>,
    document.body
  );
}
