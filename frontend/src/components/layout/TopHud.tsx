import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { Icon } from "../shared/Icon";
import { ThemeToggle } from "../shared/ThemeToggle";
import { NotificationBell } from "../reminders/NotificationBell";
import { NotificationPanel } from "../reminders/NotificationPanel";
import { useReminders } from "../../hooks/useReminders";
import { ROUTES } from "../../constants";
import { formatFull } from "../../utils/date";
import { cn } from "../../lib/utils";

const SECTIONS = [
  { match: ROUTES.archive, label: "The Archive" },
  { match: ROUTES.settings, label: "Settings" },
  { match: ROUTES.onboarding, label: "Ignition" },
];

interface TopHudProps {
  onOpenSearch?: () => void;
}

export function TopHud({ onOpenSearch }: TopHudProps) {
  const location = useLocation();

  const {
    reminders,
    contradictions,
    criticalCount,
    dismiss,
    boost,
    resolveContradiction,
  } = useReminders();

  const [panelOpen, setPanelOpen] = useState(false);

  useEffect(() => {
    setPanelOpen(false);
  }, [location.pathname]);

  const section =
    SECTIONS.find((entry) => location.pathname.startsWith(entry.match))?.label ??
    "Memory Cortex";

  const compact = location.pathname.startsWith(ROUTES.cortex);

  return (
    <>
      {/* Dedicated Mobile floating safe-area utility cluster */}
      <div
        className={cn(
          "fixed right-3 top-[calc(10px+env(safe-area-inset-top))] flex items-center gap-2 lg:hidden",
          panelOpen ? "z-[70]" : "z-[45]"
        )}
      >
        {onOpenSearch && !compact && (
          <button
            type="button"
            onClick={onOpenSearch}
            aria-label="Search memories and documents"
            className="grid h-11 w-11 min-h-[44px] min-w-[44px] flex-none select-none place-items-center rounded-xl border border-line-strong bg-coal/90 text-stone shadow-soft backdrop-blur-md transition-[transform,border-color,color] duration-150 ease-out-expo active:scale-[0.96] hover:border-ember/40 hover:text-bone touch-manipulation"
          >
            <Icon name="search" size={18} />
          </button>
        )}
        <ThemeToggle variant="icon" />
        <div className="pointer-events-auto relative">
          <NotificationBell
            criticalCount={criticalCount}
            active={panelOpen}
            onClick={() => setPanelOpen((value) => !value)}
          />
          <NotificationPanel
            open={panelOpen}
            onClose={() => setPanelOpen(false)}
            reminders={reminders}
            contradictions={contradictions}
            onDismiss={dismiss}
            onBoost={boost}
            onResolve={resolveContradiction}
          />
        </div>
      </div>

      {/* Dedicated Desktop frosted header bar */}
      <header
        className={cn(
          "pointer-events-none fixed top-0 hidden lg:left-[72px] lg:right-0 lg:block",
          panelOpen ? "z-[70]" : "z-[45]"
        )}
      >
        <div
          style={{ background: "var(--topbar-bg)" }}
          className="pointer-events-auto flex items-center justify-between gap-4 border-b border-line px-6 py-3 backdrop-blur-xl"
        >
          <div className="min-w-0">
            <p
              className={cn(
                "font-mono text-[12px] font-medium  tracking-[0.01em] text-stone tabular-nums",
                compact && "hidden xl:block"
              )}
            >
              {formatFull(new Date())}
            </p>
            <h1
              className={cn(
                "truncate font-display font-semibold tracking-[-0.02em] text-bone",
                compact ? "text-[16px] lg:text-[18px]" : "text-[18px]"
              )}
            >
              {section}
            </h1>
          </div>

          <div className="relative flex items-center gap-2.5">
            {onOpenSearch && !compact && (
              <button
                type="button"
                onClick={onOpenSearch}
                aria-label="Open memory search"
                className="inline-flex h-10 min-h-[40px] select-none items-center gap-2.5 rounded-full border border-line-strong bg-coal/90 px-3.5 text-[12.5px] text-stone shadow-soft backdrop-blur-md transition-[transform,border-color,color] duration-150 ease-out-expo active:scale-[0.98] hover:border-ember/40 hover:text-bone touch-manipulation"
              >
                <Icon name="search" size={14} className="text-ember" />
                <span className="whitespace-nowrap">Search archive…</span>
                <kbd className="rounded-md border border-line bg-soot px-1.5 py-0.5 font-mono text-[12px] font-medium text-faint">
                  ⌘K
                </kbd>
              </button>
            )}

            <ThemeToggle variant="pill" className="h-10 min-h-[40px]" />

            <NotificationBell
              criticalCount={criticalCount}
              active={panelOpen}
              onClick={() => setPanelOpen((value) => !value)}
            />

            {panelOpen && (
              <div
                className="fixed inset-0 z-[59]"
                onClick={() => setPanelOpen(false)}
                aria-hidden="true"
              />
            )}

            <NotificationPanel
              open={panelOpen}
              onClose={() => setPanelOpen(false)}
              reminders={reminders}
              contradictions={contradictions}
              onDismiss={dismiss}
              onBoost={boost}
              onResolve={resolveContradiction}
            />
          </div>
        </div>
      </header>
    </>
  );
}
