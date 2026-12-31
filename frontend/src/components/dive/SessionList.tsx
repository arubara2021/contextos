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
    <>
      <div className="dive-sess-head">
        <span className="dive-sess-heading">
          <span className="dive-sess-title">Conversations</span>
          <span className="dive-sess-count">{sessions.length}</span>
        </span>
        <button
          type="button"
          className="dive-sess-close"
          onClick={onClose}
          aria-label={inline ? "Collapse conversations" : "Close conversations"}
          title={inline ? "Collapse" : "Close"}
        >
          <Icon name={inline ? "panel" : "close"} size={15} />
        </button>
      </div>

      <button
        type="button"
        className="dive-sess-new"
        onClick={() => void onCreate()}
        aria-label="New conversation"
      >
        <Icon name="plus" size={14} />
        <span>New dive</span>
      </button>

      <div className="dive-sess-search">
        <Icon name="search" size={14} className="dive-sess-search-icon" />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search dives"
          aria-label="Search conversations"
          className="dive-search-input"
        />
        {query && (
          <button
            type="button"
            className="dive-sess-search-clear"
            onClick={() => setQuery("")}
            aria-label="Clear search"
          >
            <Icon name="close" size={12} />
          </button>
        )}
      </div>

      <div className="dive-sess-scroll">
        {sessions.length === 0 && (
          <div className="dive-sess-empty">
            <span className="dive-sess-empty-icon">
              <Icon name="dive" size={19} />
            </span>
            <p className="dive-sess-empty-text">
              No dives yet. Every conversation becomes extractable memory.
            </p>
          </div>
        )}

        {sessions.length > 0 && filtered.length === 0 && (
          <div className="dive-sess-empty">
            <span className="dive-sess-empty-icon">
              <Icon name="search" size={18} />
            </span>
            <p className="dive-sess-empty-text">
              No dives match &ldquo;{query}&rdquo;.
            </p>
          </div>
        )}

        {groups.map((group) => (
          <div key={group.key} className="dive-sess-group">
            <div className="dive-sess-group-label">
              {GROUP_LABELS[group.key]}
            </div>

            {group.items.map((session) => {
              const active = session.sessionId === activeSessionId;
              const editing = editingId === session.sessionId;
              const confirming = confirmId === session.sessionId;
              const menuOpen = menuId === session.sessionId;

              return (
                <div className="dive-sess-item" key={session.sessionId}>
                  {confirming ? (
                    <div className="dive-sess-confirm">
                      <Icon
                        name="trash"
                        size={14}
                        className="dive-sess-confirm-icon"
                      />
                      <span className="dive-sess-confirm-title">
                        {session.title}
                      </span>
                      <button
                        type="button"
                        className="dive-sess-confirm-btn is-confirm"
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
                        className="dive-sess-confirm-btn"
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
                      className="dive-sess-rename"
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
                          "dive-sess-link",
                          active && "is-active"
                        )}
                        onClick={() => {
                          setMenuId(null);
                          onSelect(session.sessionId);
                        }}
                      >
                        <span className="dive-sess-title-row">
                          {active && (
                            <span
                              className="dive-sess-dot"
                              aria-hidden="true"
                            />
                          )}
                          <span className="dive-sess-name">
                            {session.title}
                          </span>
                        </span>
                        {session.lastMessage && (
                          <span className="dive-sess-preview">
                            {session.lastMessage}
                          </span>
                        )}
                        <span className="dive-sess-meta">
                          {session.messageCount} msgs ·{" "}
                          {relativeTime(
                            session.lastMessageAt ?? session.createdAt
                          )}
                        </span>
                      </button>

                      <button
                        type="button"
                        className={cn(
                          "dive-sess-more",
                          menuOpen && "is-open"
                        )}
                        onClick={(event) => {
                          event.stopPropagation();
                          setMenuId((current) =>
                            current === session.sessionId
                              ? null
                              : session.sessionId
                          );
                        }}
                        aria-label="Session actions"
                        aria-expanded={menuOpen}
                        title="Actions"
                      >
                        <span
                          className="dive-sess-more-dots"
                          aria-hidden="true"
                        >
                          <i />
                          <i />
                          <i />
                        </span>
                      </button>

                      {menuOpen && (
                        <div className="dive-sess-actions">
                          <button
                            type="button"
                            className="dive-sess-action"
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
                            className="dive-sess-action is-danger"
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

      <div className="dive-sess-foot">
        <span className="dive-sess-foot-dot" aria-hidden="true" />
        <span>{sessions.length} dives · auto-extracted</span>
      </div>
    </>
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
            className="dive-sessions dive-sessions--inline"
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
          className="dive-sess-scrim"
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
          className="dive-sess-drawer"
        >
          <div className="dive-sessions">{body}</div>
        </motion.aside>
      )}
    </AnimatePresence>,
    document.body
  );
}
