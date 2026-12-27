import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ThemeToggle } from "../shared/ThemeToggle";
import { Logo } from "../shared/Logo";
import { ArchivalAstrolabeMini } from "./AuthBrandScene";
import "../../styles/auth.css";

interface AuthLayoutProps {
  brand: ReactNode;
  children: ReactNode;
}

export function AuthLayout({ brand, children }: AuthLayoutProps) {
  return (
    <div className="auth-form-bg fixed inset-0 overflow-y-auto overflow-x-hidden overscroll-contain">
      <div className="relative z-10 grid min-h-[100dvh] w-full lg:grid-cols-[1.08fr_minmax(460px,1fr)]">
        {/* Desktop left felt-navy Archival stage */}
        <div className="relative hidden min-w-0 lg:block">{brand}</div>

        {/* Right stage (and full-screen mobile flow) */}
        <div className="relative flex min-h-[100dvh] min-w-0 flex-col">
          {/* Mobile dark felt-navy curved horizon banner */}
          <div className="auth-stage-mobile relative flex flex-none flex-col overflow-hidden lg:hidden">
            <div className="flex items-center justify-between gap-2 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-2">
              <Link to="/" className="auth-logo-inv inline-flex items-center gap-2.5">
                <Logo size={26} />
                <span className="font-display text-[17px] font-semibold tracking-[-0.02em] text-[#F4EFE6]">
                  ContextOS
                </span>
              </Link>

              <div className="flex items-center gap-1.5">
                <Link
                  to="/"
                  className="inline-flex h-8 items-center rounded-full border border-[#E2D1BD]/20 px-3 text-[12px] font-medium text-[#E2D1BD] transition-colors active:scale-[0.97]"
                >
                  Home
                </Link>
                <ThemeToggle
                  variant="icon"
                  className="auth-inv-btn h-8 w-8 min-h-[32px] min-w-[32px] rounded-full shadow-none"
                />
              </div>
            </div>

            <div className="relative flex items-center justify-center pb-5 pt-1">
              <ArchivalAstrolabeMini className="h-[118px] w-[118px]" />
            </div>

            {/* Organic horizon wave bridging felt navy into parchment/dark form */}
            <svg
              viewBox="0 0 390 28"
              preserveAspectRatio="none"
              className="block h-[22px] w-full shrink-0"
              aria-hidden="true"
            >
              <path
                d="M 0 18 Q 98 2, 195 16 T 390 12 L 390 28 L 0 28 Z"
                className="fill-[#ECE4D6] dark:fill-[#051329]"
              />
            </svg>
          </div>

          {/* Desktop utility top row */}
          <div className="hidden items-center justify-end gap-2.5 px-10 pt-5 lg:flex xl:px-14">
            <Link
              to="/"
              className="inline-flex h-9 items-center rounded-full border border-[#03122B]/15 bg-white px-4 text-[12.5px] font-medium text-[#03122B] transition-colors hover:border-[#8C652D]/40 hover:bg-[#FCF9F4] dark:border-[#E2D1BD]/20 dark:bg-[#0A1D3A] dark:text-[#F4EFE6] dark:hover:border-[#C8A97E]/40"
            >
              Back home
            </Link>
            <ThemeToggle
              variant="pill"
              className="h-9 min-h-[36px] rounded-full border-[#03122B]/15 bg-white text-[#03122B] shadow-none hover:border-[#8C652D]/40 dark:border-[#E2D1BD]/20 dark:bg-[#0A1D3A] dark:text-[#F4EFE6]"
            />
          </div>

          <div
            className="mx-auto my-auto w-full max-w-[500px] px-4 pt-5 sm:px-6 lg:px-10 lg:py-6"
            style={{
              paddingBottom: "calc(1.75rem + env(safe-area-inset-bottom, 0px))",
            }}
          >
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
