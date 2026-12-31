import { motion, useReducedMotion } from "framer-motion";
import { Link, NavLink } from "react-router-dom";
import { Icon } from "../shared/Icon";
import { Logo } from "../shared/Logo";
import { ThemeToggle } from "../shared/ThemeToggle";
import { SPRING_CRISP } from "../shared/MotionPrimitives";
import { ROUTES } from "../../constants";
import { cn } from "../../lib/utils";

const NAV_ITEMS = [
  { to: ROUTES.cortex, label: "Cortex", icon: "cortex" as const },
  { to: ROUTES.dive, label: "Dive", icon: "dive" as const },
  { to: ROUTES.archive, label: "Archive", icon: "archive" as const },
  { to: ROUTES.settings, label: "Settings", icon: "settings" as const },
];

interface RailProps {
  immersive?: boolean;
  onOpenSearch?: () => void;
  searchDisabled?: boolean;
}

export function Rail({
  immersive = false,
  onOpenSearch,
  searchDisabled = false,
}: RailProps) {
  const reduced = useReducedMotion();

  return (
    <aside
      aria-label="Primary navigation"
      className={cn("shell-rail", immersive && "is-immersive")}
    >
      <Link
        to="/"
        className="shell-rail-mark"
        aria-label="ContextOS home"
        title="ContextOS home"
      >
        <Logo size={26} />
      </Link>

      <div className="shell-rail-rule" aria-hidden="true" />

      <nav aria-label="Workspace" className="shell-rail-nav">
        {NAV_ITEMS.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              cn("shell-rail-link", isActive && "is-active")
            }
          >
            {({ isActive }) => (
              <>
                {isActive &&
                  (reduced ? (
                    <span aria-hidden="true" className="shell-rail-pill" />
                  ) : (
                    <motion.span
                      layoutId="rail-active-pill"
                      aria-hidden="true"
                      transition={SPRING_CRISP}
                      className="shell-rail-pill"
                    />
                  ))}
                <span className="shell-rail-icon">
                  <Icon name={item.icon} size={19} />
                </span>
                <span className="shell-rail-tip">{item.label}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="shell-rail-foot">
        {onOpenSearch && !searchDisabled && (
          <button
            type="button"
            onClick={onOpenSearch}
            aria-label="Quick search (⌘K)"
            className="shell-rail-link"
          >
            <span className="shell-rail-icon">
              <Icon name="search" size={18} />
            </span>
            <span className="shell-rail-tip">
              Search <kbd>⌘K</kbd>
            </span>
          </button>
        )}

        <NavLink
          to={ROUTES.onboarding}
          className={({ isActive }) =>
            cn("shell-rail-link", isActive && "is-active")
          }
          aria-label="Ignition guide"
        >
          {({ isActive }) => (
            <>
              {isActive && <span aria-hidden="true" className="shell-rail-pill" />}
              <span className="shell-rail-icon">
                <Icon name="spark" size={18} />
              </span>
              <span className="shell-rail-tip">Ignition guide</span>
            </>
          )}
        </NavLink>

        <div className="shell-rail-divider" aria-hidden="true" />
        <ThemeToggle variant="icon" className="shell-rail-theme" />
      </div>
    </aside>
  );
}

export { Rail as NavigationRail };
