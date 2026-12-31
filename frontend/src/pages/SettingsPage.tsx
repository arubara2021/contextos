import { useEffect, useRef, useState, type ReactElement } from "react";
import { useNavigate } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { Icon, type IconName } from "../components/shared/Icon";
import { LampGlyph } from "../components/shared/LampGlyph";
import {
  EASE_CINEMATIC,
  SPRING_CRISP,
} from "../components/shared/MotionPrimitives";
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
  const mobileTrackRef = useRef<HTMLDivElement>(null);
  const mobilePillRefs = useRef<Record<string, HTMLButtonElement | null>>({});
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
      {
        root: null,
        rootMargin: "-25% 0px -60% 0px",
        threshold: 0,
      }
    );
    for (const el of Object.values(sectionRefs.current)) {
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, []);

  // Keep the active mobile pill centered as the scrollspy advances.
  useEffect(() => {
    const track = mobileTrackRef.current;
    const pill = mobilePillRefs.current[active];
    if (!track || !pill) return;
    if (track.scrollWidth <= track.clientWidth + 2) return;
    if (track.offsetParent === null) return;
    const left =
      pill.offsetLeft - (track.clientWidth - pill.offsetWidth) / 2;
    const max = track.scrollWidth - track.clientWidth;
    track.scrollTo({
      left: Math.max(0, Math.min(max, left)),
      behavior: reduced ? "auto" : "smooth",
    });
  }, [active, reduced]);

  const goTo = (id: string) => {
    sectionRefs.current[id]?.scrollIntoView({
      behavior: reduced ? "auto" : "smooth",
      block: "start",
    });
    setActive(id);
  };

  return (
    <div className="set-page" ref={pageRef}>
      {/* Slim non-overlapping mobile dev-preview bar */}
      {import.meta.env.DEV && devPreview && (
        <div
          aria-label="Development preview indicator"
          className="set-preview-bar"
        >
          <span className="set-preview-label">
            <span className="set-preview-dot" aria-hidden="true" />
            Preview mode
          </span>
          <button
            type="button"
            onClick={() => {
              navigate(`${ROUTES.login}?preview=0`, { replace: true });
              exitDevPreview();
            }}
            className="set-preview-exit"
          >
            Exit
          </button>
        </div>
      )}

      <div className="set-shell">
        <header className="set-masthead">
          <motion.div
            className="set-masthead-copy"
            initial={reduced ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.66, ease: EASE_CINEMATIC }}
          >
            <p className="set-kicker">The Keeper&apos;s Desk</p>
            <h1 className="set-title">
              Tune the <em>reading room.</em>
            </h1>
            <p className="set-lede">
              Adjust appearance, identity, decay thresholds, relevance scoring,
              and vault exports.
            </p>
          </motion.div>
          <motion.div
            className="set-emblem"
            aria-hidden="true"
            initial={reduced ? false : { opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.7, delay: 0.08, ease: EASE_CINEMATIC }}
          >
            <LampGlyph size={70} />
          </motion.div>
        </header>

        {/* Mobile Sticky Horizontal Pill Switcher */}
        <div className="set-mobile-nav">
          <nav aria-label="Settings sections">
            <div className="set-mobile-track" ref={mobileTrackRef}>
              {SECTIONS.map((section) => {
                const isActive = active === section.id;
                return (
                  <button
                    key={section.id}
                    type="button"
                    ref={(el) => {
                      mobilePillRefs.current[section.id] = el;
                    }}
                    aria-current={isActive ? "true" : undefined}
                    onClick={() => goTo(section.id)}
                    className={cn(
                      "set-mobile-pill",
                      isActive && "is-active"
                    )}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="settings-mobile-pill"
                        aria-hidden="true"
                        transition={
                          reduced ? { duration: 0 } : SPRING_CRISP
                        }
                        className="set-mobile-pill-bg"
                      />
                    )}
                    <Icon name={section.icon} size={14} />
                    <span>{section.label}</span>
                  </button>
                );
              })}
            </div>
          </nav>
        </div>

        <div className="set-layout">
          {/* Desktop Sticky Index Rail */}
          <aside className="set-rail">
            <div className="set-rail-inner">
              <div>
                <p className="set-rail-title">Contents</p>
                <p className="set-rail-note">
                  Jump to a panel as you scroll.
                </p>
              </div>

              <nav aria-label="Settings modules" className="set-index">
                {SECTIONS.map((section, index) => {
                  const isActive = active === section.id;
                  return (
                    <button
                      key={section.id}
                      type="button"
                      aria-current={isActive ? "true" : undefined}
                      onClick={() => goTo(section.id)}
                      className={cn(
                        "set-index-btn",
                        isActive && "is-active"
                      )}
                    >
                      {isActive && (
                        <motion.span
                          layoutId="settings-active-pill"
                          aria-hidden="true"
                          transition={
                            reduced ? { duration: 0 } : SPRING_CRISP
                          }
                          className="set-index-bg"
                        />
                      )}
                      <span className="set-index-num">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <Icon
                        name={section.icon}
                        size={15}
                        className="set-index-ic"
                      />
                      <span className="set-index-label">
                        {section.label}
                      </span>
                      <span className="set-index-lamp" aria-hidden="true" />
                    </button>
                  );
                })}
              </nav>

              <p className="set-rail-foot">
                Appearance stays on this device. Everything else travels with
                your account.
              </p>
            </div>
          </aside>

          {/* Right Column: seven editorial sheets */}
          <div className="set-column">
            {SECTIONS.map((section) => (
              <section
                key={section.id}
                id={section.id}
                data-section={section.id}
                ref={(el) => {
                  sectionRefs.current[section.id] = el;
                }}
                className="set-section"
              >
                <motion.div
                  initial={reduced ? false : { opacity: 0, y: 18 }}
                  whileInView={
                    reduced ? undefined : { opacity: 1, y: 0 }
                  }
                  viewport={{ once: true, margin: "-6% 0px -4% 0px" }}
                  transition={{ duration: 0.62, ease: EASE_CINEMATIC }}
                >
                  {PANELS[section.id]}
                </motion.div>
              </section>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
