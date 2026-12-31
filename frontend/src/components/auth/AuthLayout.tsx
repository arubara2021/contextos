import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ThemeToggle } from "../shared/ThemeToggle";
import { Logo } from "../shared/Logo";
import { Icon } from "../shared/Icon";
import { ArchivalAstrolabeMini } from "./AuthBrandScene";
import "../../styles/auth.css";

interface AuthLayoutProps {
  brand: ReactNode;
  children: ReactNode;
}

/**
 * Auth shell: a sticky lamplit brand stage on desktop, a compact dark lamp
 * band on mobile, and an open paper form column that follows the theme.
 */
export function AuthLayout({ brand, children }: AuthLayoutProps) {
  return (
    <div className="auth-root">
      <div className="auth-frame">
        <div className="auth-brand-col">{brand}</div>

        <div className="auth-form-col">
          <header className="auth-mobile-band auth-on-dark">
            <div className="auth-mobile-top">
              <Link to="/" className="auth-mobile-mark" aria-label="ContextOS home">
                <Logo size={26} />
                <span>ContextOS</span>
              </Link>

              <div className="auth-mobile-actions">
                <Link to="/" className="auth-mobile-home">
                  Home
                </Link>
                <ThemeToggle variant="icon" className="auth-mobile-theme" />
              </div>
            </div>

            <div className="auth-mobile-art">
              <ArchivalAstrolabeMini className="auth-mobile-astrolabe" />
            </div>

            <span className="auth-mobile-seam" aria-hidden="true" />
          </header>

          <div className="auth-utility">
            <Link to="/" className="auth-utility-link">
              <Icon name="back" size={14} />
              Back home
            </Link>
            <ThemeToggle variant="pill" className="auth-theme-pill" />
          </div>

          <main className="auth-panel-wrap">{children}</main>

          <p className="auth-colophon">Kept in ink, recalled in lamplight.</p>
        </div>
      </div>
    </div>
  );
}
