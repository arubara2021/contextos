import type { ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Link } from "react-router-dom";
import { EASE_CINEMATIC, SPRING_CRISP } from "../shared/MotionPrimitives";
import { ROUTES } from "../../constants";
import { cn } from "../../lib/utils";

interface AuthFormPanelProps {
  mode: "login" | "signup";
  title: ReactNode;
  subtitle?: string;
  children: ReactNode;
}

const MODES: Array<{ key: "login" | "signup"; label: string; to: string }> = [
  { key: "login", label: "Sign in", to: ROUTES.login },
  { key: "signup", label: "Create account", to: ROUTES.signup },
];

export function AuthFormPanel({
  mode,
  title,
  subtitle,
  children,
}: AuthFormPanelProps) {
  const reduced = useReducedMotion();

  return (
    <motion.section
      initial={reduced ? { opacity: 1 } : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduced ? 0 : 0.34, ease: EASE_CINEMATIC }}
      className="w-full rounded-[20px] border border-[#03122B]/15 bg-white p-5 shadow-[0_2px_6px_rgba(3,18,43,0.04),0_22px_50px_-24px_rgba(3,18,43,0.22)] sm:p-6 dark:border-[#E2D1BD]/15 dark:bg-[#0A1D3A] dark:shadow-[0_4px_12px_rgba(0,4,14,0.45),0_26px_54px_-24px_rgba(0,4,14,0.85)]"
    >
      {/* Tactile sliding Sign in / Create account tab switch */}
      <nav
        aria-label="Authentication mode"
        className="mb-5 grid grid-cols-2 rounded-[12px] border border-[#03122B]/10 bg-[#F7F2EA] p-1 dark:border-[#E2D1BD]/10 dark:bg-[#051329]"
      >
        {MODES.map((item) => {
          const active = item.key === mode;
          return (
            <Link
              key={item.key}
              to={item.to}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex h-[38px] items-center justify-center rounded-[9px] text-[13px] font-medium transition-colors duration-150",
                active
                  ? "text-[#FAF6EF] dark:text-[#020D24]"
                  : "text-[#344156] hover:text-[#03122B] dark:text-[#C8BFAE] dark:hover:text-[#F4EFE6]"
              )}
            >
              {active && (
                <motion.span
                  layoutId="auth-mode-pill"
                  transition={reduced ? { duration: 0 } : SPRING_CRISP}
                  className="absolute inset-0 rounded-[9px] bg-[#03122B] dark:bg-[#F4EFE6]"
                />
              )}
              <span className="relative z-10">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div>
        <h2 className="font-display text-[clamp(1.65rem,3vw,2.15rem)] font-semibold leading-[1.1] tracking-[-0.03em] text-[#03122B] dark:text-[#F4EFE6]">
          {title}
        </h2>
        {subtitle && (
          <p className="mt-2 text-[14px] leading-relaxed text-[#344156] dark:text-[#C8BFAE]">
            {subtitle}
          </p>
        )}
      </div>

      <div className="mt-5">{children}</div>
    </motion.section>
  );
}
