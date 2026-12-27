import { useEffect, useRef, useState, type ReactElement } from "react";
import { useNavigate } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { Icon, type IconName } from "../components/shared/Icon";
import { SPRING_CRISP } from "../components/shared/MotionPrimitives";
import { AppearanceSettings } from "../components/settings/AppearanceSettings";
import { ProfileSettings } from "../components/settings/ProfileSettings";
import { ApiSettings } from "../components/settings/ApiSettings";
import { ConnectedTools } from "../components/settings/ConnectedTools";
import { MemoryPreferences } from "../components/settings/MemoryPreferences";
import { NotificationSettings } from "../components/settings/NotificationSettings";
import { StorageSettings } from "../components/settings/StorageSettings";
import {
  DEV_PREVIEW_EVENT,
  exitDevPreview,
  isDevPreviewActive,
} from "../api";
import { ROUTES } from "../constants";
import { cn } from "../lib/utils";

interface SectionMeta {
  id: string;
  label: string;
  icon: IconName;
}

const SECTIONS: SectionMeta[] = [
  { id: "appearance", label: "Appearance", icon: "spark" },
  { id: "profile", label: "Profile", icon: "user" },
  { id: "backend", label: "Backend link", icon: "graph" },
  { id: "tools", label: "Connected tools", icon: "layers" },
  { id: "memory", label: "Memory & decay", icon: "cortex" },
  { id: "notify", label: "Notifications", icon: "bell" },
  { id: "storage", label: "Storage & export", icon: "database" },
];

const PANELS: Record<string, ReactElement> = {
  appearance: <AppearanceSettings />,
  profile: <ProfileSettings />,
  backend: <ApiSettings />,
  tools: <ConnectedTools />,
  memory: <MemoryPreferences />,
  notify: <NotificationSettings />,
  storage: <StorageSettings />,
};

export function SettingsPage() {
  const navigate = useNavigate();
  const reduced = useReducedMotion();
  const pageRef = useRef<HTMLDivElement>(null);
  const sectionRefs = useRef<Record<string, HTMLElement | null>>({});
  const [active, setActive] = useState<string>(SECTIONS[0].id);
  const [devPreview, setDevPreview] = useState(() =>
    import.meta.env.DEV ? isDevPreviewActive() : false
  );

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const sync = () => setDevPreview(isDevPreviewActive());
    window.addEventListener(DEV_PREVIEW_EVENT, sync);
    return () => window.removeEventListener(DEV_PREVIEW_EVENT, sync);
  }, []);

  useEffect(() => {
    const root = pageRef.current;
    if (!root) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const id = (entry.target as HTMLElement).dataset.section;
            if (id) setActive(id);
          }
        }
      },
      { root, rootMargin: "-25% 0px -60% 0px", threshold: 0 }
    );
    for (const el of Object.values(sectionRefs.current)) {
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, []);

  const goTo = (id: string) => {
    sectionRefs.current[id]?.scrollIntoView({ behavior: "smooth", block: "start" });
    setActive(id);
  };

  return (
    <div
      ref={pageRef}
      className="h-full w-full overflow-x-hidden overflow-y-auto overscroll-contain bg-[#ECE4D6] text-[#03122B] pb-[calc(92px+env(safe-area-inset-bottom))] dark:bg-[#020D24] dark:text-[#F4EFE6] lg:pt-[calc(var(--hud-height)+20px)] lg:pb-16"
    >
      {/* Slim non-overlapping mobile dev-preview bar */}
      {import.meta.env.DEV && devPreview && (
        <div
          aria-label="Development preview indicator"
          className="flex items-center justify-between gap-2 border-b border-[#03122B]/10 bg-[#F2ECE1] px-4 py-1.5 pt-[max(0.375rem,env(safe-area-inset-top))] dark:border-[#E2D1BD]/10 dark:bg-[#051329] lg:hidden"
        >
          <span className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[#344156] dark:text-[#C8BFAE]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#8C652D] dark:bg-[#C8A97E]" />
            Preview mode
          </span>
          <button
            type="button"
            onClick={() => {
              navigate(`${ROUTES.login}?preview=0`, { replace: true });
              exitDevPreview();
            }}
            className="rounded-full border border-[#03122B]/15 bg-white px-2.5 py-0.5 text-[11px] font-medium text-[#03122B] dark:border-[#E2D1BD]/20 dark:bg-[#0A1D3A] dark:text-[#F4EFE6]"
          >
            Exit
          </button>
        </div>
      )}

      <div
        className={cn(
          "mx-auto w-full max-w-[1160px] px-4 sm:px-7 lg:px-10",
          !(import.meta.env.DEV && devPreview) &&
            "pt-[max(1.25rem,env(safe-area-inset-top))] lg:pt-0",
          import.meta.env.DEV && devPreview && "pt-5 lg:pt-0"
        )}
      >
        <header className="mb-4 lg:mb-7">
          <h1 className="font-display text-[clamp(1.75rem,3.4vw,2.6rem)] font-semibold leading-[1.08] tracking-[-0.03em] text-[#03122B] text-balance dark:text-[#F4EFE6]">
            Tune the workspace.
          </h1>
          <p className="mt-2 max-w-[56ch] text-[14px] leading-relaxed text-[#344156] dark:text-[#C8BFAE] sm:text-[14.5px]">
            Adjust appearance, identity, decay thresholds, relevance scoring,
            and vault exports.
          </p>
        </header>
      </div>

      {/* Mobile Sticky Horizontal Pill Switcher (opaque, no blur lag) */}
      <div className="sticky top-0 z-20 mb-5 border-b border-[#03122B]/10 bg-[#ECE4D6] px-4 py-2.5 dark:border-[#E2D1BD]/10 dark:bg-[#020D24] lg:hidden">
        <nav
          aria-label="Settings sections"
          className="no-scrollbar flex gap-2 overflow-x-auto"
        >
          {SECTIONS.map((section) => {
            const isActive = active === section.id;
            return (
              <button
                key={section.id}
                type="button"
                onClick={() => goTo(section.id)}
                className={cn(
                  "inline-flex min-h-[38px] flex-none items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 text-[12.5px] font-medium transition-colors active:scale-[0.97]",
                  isActive
                    ? "border-[#03122B] bg-[#03122B] text-[#FAF6EF] dark:border-[#F4EFE6] dark:bg-[#F4EFE6] dark:text-[#020D24]"
                    : "border-[#03122B]/15 bg-white text-[#344156] dark:border-[#E2D1BD]/15 dark:bg-[#0A1D3A] dark:text-[#C8BFAE]"
                )}
              >
                <Icon name={section.icon} size={14} />
                <span>{section.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="mx-auto w-full max-w-[1160px] px-4 sm:px-7 lg:px-10">
        <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[216px_minmax(0,1fr)] lg:items-start lg:gap-8">
          {/* Desktop Sticky 216px Left Module Rail */}
          <aside className="hidden min-w-0 lg:block">
            <div className="sticky top-[calc(var(--hud-height)+16px)] space-y-4">
              <div className="px-1">
                <p className="text-[12.5px] font-semibold text-[#03122B] dark:text-[#F4EFE6]">
                  Sections
                </p>
                <p className="mt-1 text-[12.5px] leading-relaxed text-[#525B6C] dark:text-[#9E9487]">
                  Jump to a panel as you scroll.
                </p>
              </div>

              <nav
                aria-label="Settings modules"
                className="flex flex-col gap-1 rounded-[14px] border border-[#03122B]/15 bg-white p-1.5 shadow-[0_1px_2px_rgba(3,18,43,0.04),0_8px_20px_-14px_rgba(3,18,43,0.2)] dark:border-[#E2D1BD]/15 dark:bg-[#0A1D3A]"
              >
                {SECTIONS.map((section) => {
                  const isActive = active === section.id;
                  return (
                    <button
                      key={section.id}
                      type="button"
                      onClick={() => goTo(section.id)}
                      className={cn(
                        "relative flex h-[38px] w-full items-center gap-2.5 rounded-[10px] px-3 text-left transition-colors duration-150",
                        isActive
                          ? "font-semibold text-[#FAF6EF] dark:text-[#020D24]"
                          : "text-[#344156] hover:bg-[#F7F2EA] hover:text-[#03122B] dark:text-[#C8BFAE] dark:hover:bg-[#0F2547] dark:hover:text-[#F4EFE6]"
                      )}
                    >
                      {isActive && (
                        <motion.span
                          layoutId="settings-active-pill"
                          transition={reduced ? { duration: 0 } : SPRING_CRISP}
                          className="absolute inset-0 rounded-[10px] bg-[#03122B] dark:bg-[#F4EFE6]"
                        />
                      )}
                      <Icon
                        name={section.icon}
                        size={15}
                        className="relative z-10 flex-none"
                      />
                      <span className="relative z-10 flex-1 truncate text-[13px]">
                        {section.label}
                      </span>
                    </button>
                  );
                })}
              </nav>

              <p className="px-2 text-[12px] leading-relaxed text-[#525B6C] dark:text-[#9E9487]">
                Appearance persists locally; runtime dials apply to your active
                profile.
              </p>
            </div>
          </aside>

          {/* Right Column: 7 Modular Settings Cards */}
          <div className="flex min-w-0 flex-col gap-4 sm:gap-5">
            {SECTIONS.map((section) => (
              <section
                key={section.id}
                id={section.id}
                data-section={section.id}
                ref={(el) => {
                  sectionRefs.current[section.id] = el;
                }}
                className="min-w-0 scroll-mt-20 lg:scroll-mt-[calc(var(--hud-height)+20px)]"
              >
                {PANELS[section.id]}
              </section>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
