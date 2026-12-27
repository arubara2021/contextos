import { useCallback, useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { NavLink, useLocation } from "react-router-dom";
import { Icon, type IconName } from "../shared/Icon";
import { SPRING_CRISP } from "../shared/MotionPrimitives";
import { useMediaQuery } from "../../hooks/useMediaQuery";
import { ROUTES } from "../../constants";

const NAV_ITEMS: Array<{ to: string; label: string; icon: IconName }> = [
  { to: ROUTES.cortex, label: "Cortex", icon: "cortex" },
  { to: ROUTES.dive, label: "Dive", icon: "dive" },
  { to: ROUTES.archive, label: "Archive", icon: "archive" },
  { to: ROUTES.settings, label: "Settings", icon: "settings" },
];

const BLOCKING_SELECTORS =
  '[data-dock-blocked="true"], .dive--overlay, .dive-history--drawer.open, .context-strip.open, .dive-sheet, .dive-sheet-veil, .cortex-sheet.open, .csearch.open, .csearch-scrim.open';

export function MobileDock() {
  const location = useLocation();
  const enabled = useMediaQuery("(max-width: 1023px)");
  const reduced = useReducedMotion();
  const [hidden, setHidden] = useState(false);
  const [peek, setPeek] = useState(false);
  const lastY = useRef(0);
  const lastTarget = useRef<EventTarget | null>(null);
  const hideTimer = useRef<number | null>(null);
  const wasBlocked = useRef(false);
  const isDive = location.pathname.startsWith(ROUTES.dive);

  const clearTimer = useCallback(() => {
    if (hideTimer.current !== null) {
      window.clearTimeout(hideTimer.current);
      hideTimer.current = null;
    }
  }, []);

  const hideDock = useCallback(
    (withPeek: boolean) => {
      clearTimer();
      setHidden(true);
      setPeek(withPeek);
    },
    [clearTimer]
  );

  const showDock = useCallback(() => {
    clearTimer();
    setHidden(false);
    setPeek(false);
  }, [clearTimer]);

  const scheduleHide = useCallback(
    (ms: number, withPeek: boolean) => {
      clearTimer();
      hideTimer.current = window.setTimeout(() => hideDock(withPeek), ms);
    },
    [clearTimer, hideDock]
  );

  const isTypingTarget = useCallback((target: EventTarget | null) => {
    if (!(target instanceof HTMLElement)) return false;
    return (
      target.tagName === "TEXTAREA" ||
      target.tagName === "INPUT" ||
      target.isContentEditable
    );
  }, []);

  const isBlocked = useCallback(() => {
    return (
      document.documentElement.classList.contains("kb-open") ||
      document.querySelector(BLOCKING_SELECTORS) !== null
    );
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (!enabled) {
      root.removeAttribute("data-dock");
      return;
    }
    root.setAttribute("data-dock", hidden ? (peek ? "peek" : "hidden") : "visible");
  }, [enabled, hidden, peek]);

  useEffect(() => {
    if (!enabled) return;
    lastTarget.current = null;
    lastY.current = window.scrollY || document.documentElement.scrollTop || 0;
    if (isBlocked()) {
      hideDock(false);
      return;
    }
    if (isDive) {
      hideDock(true);
    } else {
      showDock();
    }
  }, [enabled, isDive, isBlocked, hideDock, showDock]);

  useEffect(() => {
    if (!enabled) return;
    let rafId = 0;
    let pendingTarget: EventTarget | null = null;

    const flushScroll = () => {
      rafId = 0;
      if (isBlocked()) {
        hideDock(false);
        return;
      }
      const target = pendingTarget as HTMLElement | Document | null;
      if (target instanceof HTMLElement && target.closest(".dock-mobile, .dock-peek")) {
        return;
      }
      const currentY =
        target instanceof HTMLElement
          ? target.scrollTop
          : window.scrollY || document.documentElement.scrollTop || 0;
      if (lastTarget.current !== target) {
        lastTarget.current = target;
        lastY.current = currentY;
        return;
      }
      const previousY = lastY.current;
      lastY.current = currentY;
      const delta = currentY - previousY;
      if (Math.abs(delta) < 10) return;
      if (delta > 0 && currentY > 16) {
        hideDock(true);
      } else if (delta < 0) {
        showDock();
        if (isDive) scheduleHide(3200, true);
      }
    };

    const onScroll = (event: Event) => {
      pendingTarget = event.target;
      if (rafId) return;
      rafId = window.requestAnimationFrame(flushScroll);
    };

    window.addEventListener("scroll", onScroll, { passive: true, capture: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScroll, { capture: true });
    };
  }, [enabled, isDive, isBlocked, hideDock, showDock, scheduleHide]);

  useEffect(() => {
    if (!enabled) return;
    const onFocusIn = (event: FocusEvent) => {
      if (isTypingTarget(event.target)) {
        hideDock(false);
      }
    };
    const onFocusOut = (event: FocusEvent) => {
      if (!isTypingTarget(event.target)) return;
      window.setTimeout(() => {
        if (isTypingTarget(document.activeElement) || isBlocked()) return;
        if (isDive) {
          hideDock(true);
        } else {
          showDock();
        }
      }, 120);
    };
    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("focusout", onFocusOut);
    return () => {
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("focusout", onFocusOut);
    };
  }, [enabled, isDive, isBlocked, hideDock, showDock, isTypingTarget]);

  useEffect(() => {
    if (!enabled) return;
    wasBlocked.current = isBlocked();
    let rafId = 0;

    const checkBlocked = () => {
      rafId = 0;
      const blocked = isBlocked();
      if (blocked === wasBlocked.current) return;
      wasBlocked.current = blocked;
      if (blocked) {
        hideDock(false);
        return;
      }
      if (isDive) {
        hideDock(true);
      } else {
        showDock();
      }
    };

    const scheduleCheck = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(checkBlocked);
    };

    const observer = new MutationObserver((records) => {
      const relevant = records.some(
        (record) =>
          record.type === "attributes" ||
          !(record.target instanceof Element && record.target.closest(".dive-stream"))
      );
      if (relevant) scheduleCheck();
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });
    observer.observe(document.body, {
      attributes: true,
      attributeFilter: ["data-dock-blocked"],
      childList: true,
      subtree: true,
    });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, [enabled, isDive, isBlocked, hideDock, showDock]);

  useEffect(() => {
    if (!enabled) return;
    const viewport = window.visualViewport;
    const onViewport = () => {
      if (isBlocked()) hideDock(false);
    };
    if (viewport) {
      viewport.addEventListener("resize", onViewport);
      viewport.addEventListener("scroll", onViewport);
    }
    window.addEventListener("resize", onViewport);
    return () => {
      if (viewport) {
        viewport.removeEventListener("resize", onViewport);
        viewport.removeEventListener("scroll", onViewport);
      }
      window.removeEventListener("resize", onViewport);
    };
  }, [enabled, isBlocked, hideDock]);

  useEffect(() => clearTimer, [clearTimer]);

  if (!enabled) return null;

  return (
    <>
      <nav
        aria-label="Mobile navigation"
        className={`dock-mobile${hidden ? " is-hidden" : ""}`}
        aria-hidden={hidden}
        onPointerDown={clearTimer}
      >
        {NAV_ITEMS.map((item) => (
          <NavLink key={item.to} to={item.to} className="dock-link">
            {({ isActive }) => (
              <span className={`dock-item relative min-h-[48px]${isActive ? " is-active" : ""}`}>
                {isActive && (
                  <motion.span
                    layoutId="mobile-dock-active"
                    transition={reduced ? { duration: 0 } : SPRING_CRISP}
                    className="pointer-events-none absolute inset-1 rounded-full bg-[#03122B] dark:bg-[#F4EFE6]"
                  />
                )}
                <span className="dock-icon relative z-10">
                  <Icon name={item.icon} size={20} />
                </span>
                <span className="dock-label relative z-10">{item.label}</span>
              </span>
            )}
          </NavLink>
        ))}
      </nav>

      {hidden && peek && (
        <button
          type="button"
          className="dock-peek"
          aria-label="Show navigation"
          onClick={() => {
            showDock();
            if (isDive) scheduleHide(3600, true);
          }}
        />
      )}
    </>
  );
}
