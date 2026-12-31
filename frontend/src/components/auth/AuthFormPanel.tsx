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
      initial={reduced ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduced ? 0 : 0.52, ease: EASE_CINEMATIC }}
      className="auth-panel"
    >
      <nav className="auth-tabs" aria-label="Authentication mode">
        {MODES.map((item) => {
          const active = item.key === mode;
          return (
            <Link
              key={item.key}
              to={item.to}
              aria-current={active ? "page" : undefined}
              className={cn("auth-tab", active && "is-active")}
            >
              {item.label}
              {active &&
                (reduced ? (
                  <span aria-hidden="true" className="auth-tab-ink" />
                ) : (
                  <motion.span
                    layoutId="auth-mode-ink"
                    aria-hidden="true"
                    transition={SPRING_CRISP}
                    className="auth-tab-ink"
                  />
                ))}
            </Link>
          );
        })}
      </nav>

      <h1 className="auth-panel-title">{title}</h1>
      {subtitle && <p className="auth-panel-sub">{subtitle}</p>}

      <div className="auth-panel-body">{children}</div>
    </motion.section>
  );
}
