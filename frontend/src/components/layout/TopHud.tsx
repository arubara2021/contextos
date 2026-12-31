import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { Icon } from "../shared/Icon";
import { ThemeToggle } from "../shared/ThemeToggle";
import { NotificationBell } from "../reminders/NotificationBell";
import { NotificationPanel } from "../reminders/NotificationPanel";
import { useReminders } from "../../hooks/useReminders";
import { useIsDesktop } from "../../hooks/useMediaQuery";
import { ROUTES } from "../../constants";
import { formatFull } from "../../utils/date";
import { cn } from "../../lib/utils";

const SECTIONS = [
  { match: ROUTES.archive, label: "The Archive" },
  { match: ROUTES.settings, label: "Settings" },
  { match: ROUTES.onboarding, label: "Ignition Guide" },
];

interface TopHudProps {
  onOpenSearch?: () => void;
}

export function TopHud({ onOpenSearch }: TopHudProps) {
  const location = useLocation();
  const isDesktop = useIsDesktop();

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

  useEffect(() => {
    if (!isDesktop) setPanelOpen(false);
  }, [isDesktop]);

  const section =
    SECTIONS.find((entry) => location.pathname.startsWith(entry.match))?.label ??
    "Memory Cortex";

  const compact = location.pathname.startsWith(ROUTES.cortex);

  const panelProps = {
    open: panelOpen,
    onClose: () => setPanelOpen(false),
    reminders,
    contradictions,
    onDismiss: dismiss,
    onBoost: boost,
    onResolve: resolveContradiction,
  };

  return (
    <>
      {/* Mobile top fade so scrolled content clears the floating utilities */}
      <div className="shell-mobile-scrim" aria-hidden="true" />

      {/* Mobile floating utility cluster */}
      <div className={cn("shell-mobile-utils", panelOpen && "is-open")}>
        {onOpenSearch && !compact && (
          <button
            type="button"
            onClick={onOpenSearch}
            aria-label="Search memories and documents"
            className="shell-icon-btn"
          >
            <Icon name="search" size={18} />
          </button>
        )}
        <ThemeToggle variant="icon" className="shell-theme-btn" />
        <NotificationBell
          criticalCount={criticalCount}
          active={panelOpen}
          onClick={() => setPanelOpen((value) => !value)}
        />
        {!isDesktop && <NotificationPanel {...panelProps} />}
      </div>

      {/* Desktop paper masthead */}
      <header className={cn("shell-hud", compact && "is-compact", panelOpen && "is-open")}>
        <div className="shell-hud-inner">
          <div className="shell-hud-lead">
            <span className="shell-hud-date">{formatFull(new Date())}</span>
            <h1 className="shell-hud-title">{section}</h1>
          </div>

          <div className="shell-hud-actions">
            {onOpenSearch && !compact && (
              <button
                type="button"
                onClick={onOpenSearch}
                aria-label="Open memory search"
                className="shell-search-pill"
              >
                <Icon name="search" size={14} />
                <span>Search the archive…</span>
                <kbd className="shell-kbd">⌘K</kbd>
              </button>
            )}

            <ThemeToggle variant="pill" className="shell-theme-pill" />

            <NotificationBell
              criticalCount={criticalCount}
              active={panelOpen}
              onClick={() => setPanelOpen((value) => !value)}
            />
          </div>
        </div>

        {panelOpen && (
          <div
            className="shell-hud-backdrop"
            onClick={() => setPanelOpen(false)}
            aria-hidden="true"
          />
        )}

        {isDesktop && <NotificationPanel {...panelProps} />}
      </header>
    </>
  );
}
