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
      className={cn(
        "archival-rail fixed inset-y-0 left-0 z-[45] hidden w-[68px] flex-col items-center border-r border-[#03122B]/15 bg-white/90 px-2.5 pb-4 pt-4 shadow-[1px_0_18px_-12px_rgba(3,18,43,0.2)] backdrop-blur-xl transition-opacity duration-200 dark:border-[#E2D1BD]/15 dark:bg-[#03122B]/95 lg:flex",
        immersive ? "opacity-95" : "opacity-100"
      )}
    >
      <Link
        to="/"
        className="grid h-10 w-10 select-none place-items-center rounded-[10px] border border-[#03122B]/15 bg-[#FAF6EF] shadow-sm transition-[transform,border-color] duration-200 ease-out-expo hover:border-[#8C6D3F]/50 active:scale-[0.96] dark:border-[#E2D1BD]/15 dark:bg-[#07172E] dark:hover:border-[#C8A97E]/50 touch-manipulation"
        aria-label="Back to landing page"
        title="ContextOS Home"
      >
        <Logo size={22} />
      </Link>

      <div className="mt-4 h-px w-7 bg-[#03122B]/10 dark:bg-[#E2D1BD]/15" />

      <nav className="mt-5 flex flex-1 flex-col items-center justify-center gap-1.5">
        {NAV_ITEMS.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className="group relative flex"
            aria-label={item.label}
          >
            {({ isActive }) => (
              <span
                className={cn(
                  "relative grid h-10 w-10 select-none place-items-center rounded-[10px] transition-[colors,transform] duration-150 ease-out-expo active:scale-[0.96] touch-manipulation",
                  isActive
                    ? "text-[#FAF6EF] dark:text-[#020D24]"
                    : "text-[#475569] hover:bg-[#03122B]/[0.06] hover:text-[#03122B] dark:text-[#C4B8A6] dark:hover:bg-[#F4EFE6]/[0.08] dark:hover:text-[#F4EFE6]"
                )}
              >
                {isActive && (
                  <motion.span
                    layoutId="rail-active-pill"
                    transition={reduced ? { duration: 0 } : SPRING_CRISP}
                    className="absolute inset-0 rounded-[10px] bg-[#03122B] shadow-sm dark:bg-[#F4EFE6]"
                  />
                )}
                <span className="relative z-10">
                  <Icon name={item.icon} size={18} />
                </span>
                <span className="pointer-events-none absolute left-full z-50 ml-3 hidden whitespace-nowrap rounded-lg border border-[#03122B]/15 bg-[#FAF6EF] px-2.5 py-1 text-[12px] font-medium text-[#03122B] opacity-0 shadow-md transition-opacity duration-150 dark:border-[#E2D1BD]/20 dark:bg-[#07172E] dark:text-[#F4EFE6] [@media(hover:hover)_and_(pointer:fine)]:block [@media(hover:hover)_and_(pointer:fine)]:group-hover:opacity-100">
                  {item.label}
                </span>
              </span>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="mt-auto flex flex-col items-center gap-1.5">
        {onOpenSearch && !searchDisabled && (
          <button
            type="button"
            onClick={onOpenSearch}
            aria-label="Quick search (⌘K)"
            className="group relative grid h-10 w-10 select-none place-items-center rounded-[10px] text-[#475569] transition-[colors,transform] duration-150 ease-out-expo hover:bg-[#03122B]/[0.06] hover:text-[#03122B] active:scale-[0.96] dark:text-[#C4B8A6] dark:hover:bg-[#F4EFE6]/[0.08] dark:hover:text-[#F4EFE6] touch-manipulation"
          >
            <Icon name="search" size={17} />
            <span className="pointer-events-none absolute left-full z-50 ml-3 hidden whitespace-nowrap rounded-lg border border-[#03122B]/15 bg-[#FAF6EF] px-2.5 py-1 text-[12px] font-medium text-[#03122B] opacity-0 shadow-md transition-opacity duration-150 dark:border-[#E2D1BD]/20 dark:bg-[#07172E] dark:text-[#F4EFE6] [@media(hover:hover)_and_(pointer:fine)]:block [@media(hover:hover)_and_(pointer:fine)]:group-hover:opacity-100">
              Search · ⌘K
            </span>
          </button>
        )}

        <NavLink
          to={ROUTES.onboarding}
          className="group relative flex"
          aria-label="Ignition guide"
        >
          {({ isActive }) => (
            <span
              className={cn(
                "relative grid h-10 w-10 select-none place-items-center rounded-[10px] transition-[colors,transform] duration-150 ease-out-expo active:scale-[0.96] touch-manipulation",
                isActive
                  ? "bg-[#03122B] text-[#FAF6EF] dark:bg-[#F4EFE6] dark:text-[#020D24]"
                  : "text-[#475569] hover:bg-[#03122B]/[0.06] hover:text-[#03122B] dark:text-[#C4B8A6] dark:hover:bg-[#F4EFE6]/[0.08] dark:hover:text-[#F4EFE6]"
              )}
            >
              <Icon name="spark" size={17} />
              <span className="pointer-events-none absolute left-full z-50 ml-3 hidden whitespace-nowrap rounded-lg border border-[#03122B]/15 bg-[#FAF6EF] px-2.5 py-1 text-[12px] font-medium text-[#03122B] opacity-0 shadow-md transition-opacity duration-150 dark:border-[#E2D1BD]/20 dark:bg-[#07172E] dark:text-[#F4EFE6] [@media(hover:hover)_and_(pointer:fine)]:block [@media(hover:hover)_and_(pointer:fine)]:group-hover:opacity-100">
                Guide
              </span>
            </span>
          )}
        </NavLink>

        <div className="my-0.5 h-px w-7 bg-[#03122B]/10 dark:bg-[#E2D1BD]/15" />
        <ThemeToggle variant="icon" className="h-9 w-9 min-h-[36px] min-w-[36px] rounded-[10px]" />
      </div>
    </aside>
  );
}

export { Rail as NavigationRail };
