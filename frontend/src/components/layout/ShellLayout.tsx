import { useCallback, useEffect, useState } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { Rail } from "./Rail";
import { TopHud } from "./TopHud";
import { DemoBanner } from "./DemoBanner";
import { MobileDock } from "./MobileDock";
import { CommandBar } from "./CommandBar";
import { useIsDesktop } from "../../hooks/useMediaQuery";
import { useCortexBridge } from "../../hooks/useCortexBridge";
import {
  DEV_PREVIEW_EVENT,
  enterDevPreview,
  exitDevPreview,
  isDevPreviewActive,
} from "../../api";
import { ROUTES } from "../../constants";
import { cn } from "../../lib/utils";

export function ShellLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const isDesktop = useIsDesktop();
  const bridge = useCortexBridge();

  const [cmdOpen, setCmdOpen] = useState(false);
  const [devPreview, setDevPreview] = useState(() =>
    import.meta.env.DEV ? isDevPreviewActive() : false
  );

  const immersive = location.pathname.startsWith(ROUTES.dive);
  const cortex = location.pathname.startsWith(ROUTES.cortex);
  const settings = location.pathname.startsWith(ROUTES.settings);
  const showHud = !immersive && !cortex && (!settings || isDesktop);
  const fixedStage = immersive || cortex;

  // Single global visualViewport listener across all authenticated routes (rAF-throttled + diff-guarded)
  useEffect(() => {
    const root = document.documentElement;
    const viewport = window.visualViewport;
    let rafId = 0;
    let lastKb = -1;
    let lastH = -1;
    let lastTop = -1;
    let lastOpen = false;

    const applyViewport = () => {
      rafId = 0;
      if (!viewport) {
        if (lastKb !== 0 || lastH !== 0 || lastTop !== 0) {
          lastKb = 0;
          lastH = 0;
          lastTop = 0;
          lastOpen = false;
          root.style.setProperty("--kb", "0px");
          root.style.setProperty("--vv-h", "100dvh");
          root.style.setProperty("--vv-top", "0px");
          root.classList.remove("kb-open");
        }
        return;
      }
      const kb = Math.round(Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop));
      const h = Math.round(viewport.height);
      const top = Math.round(viewport.offsetTop);
      const open = kb > 110;
      if (kb !== lastKb) {
        lastKb = kb;
        root.style.setProperty("--kb", `${kb}px`);
      }
      if (h !== lastH) {
        lastH = h;
        root.style.setProperty("--vv-h", `${h}px`);
      }
      if (top !== lastTop) {
        lastTop = top;
        root.style.setProperty("--vv-top", `${top}px`);
      }
      if (open !== lastOpen) {
        lastOpen = open;
        root.classList.toggle("kb-open", open);
      }
    };

    const scheduleSync = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(applyViewport);
    };

    applyViewport();
    viewport?.addEventListener("resize", scheduleSync);
    viewport?.addEventListener("scroll", scheduleSync);
    window.addEventListener("resize", scheduleSync);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      viewport?.removeEventListener("resize", scheduleSync);
      viewport?.removeEventListener("scroll", scheduleSync);
      window.removeEventListener("resize", scheduleSync);
      root.classList.remove("kb-open");
      root.style.setProperty("--kb", "0px");
      root.style.setProperty("--vv-h", "100dvh");
      root.style.setProperty("--vv-top", "0px");
    };
  }, []);

  // Dev-only query param sync (?preview=1 / ?preview=0) & reactive DEV_PREVIEW_EVENT
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const params = new URLSearchParams(location.search);
    const q = params.get("preview");
    if (q === "1") {
      enterDevPreview();
    } else if (q === "0") {
      exitDevPreview();
    }
    setDevPreview(isDevPreviewActive());

    const sync = () => setDevPreview(isDevPreviewActive());
    window.addEventListener(DEV_PREVIEW_EVENT, sync);
    return () => window.removeEventListener(DEV_PREVIEW_EVENT, sync);
  }, [location.search]);

  const handleJumpToMemory = useCallback(
    (bucketId: string) => {
      bridge.select(bucketId);
      bridge.focus(bucketId);
      if (!location.pathname.startsWith(ROUTES.cortex)) {
        navigate(ROUTES.cortex);
      }
    },
    [bridge, location.pathname, navigate]
  );

  const handleJumpToDocument = useCallback(
    (documentId: string) => {
      bridge.openDocument(documentId);
      if (!location.pathname.startsWith(ROUTES.cortex)) {
        navigate(ROUTES.cortex);
      }
    },
    [bridge, location.pathname, navigate]
  );

  const handleExitPreview = useCallback(() => {
    if (!import.meta.env.DEV) return;
    navigate(`${ROUTES.login}?preview=0`, { replace: true });
    exitDevPreview();
  }, [navigate]);

  return (
    <div className="shell-root">
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>

      <div className="shell-ambient" aria-hidden="true" />

      <Rail
        immersive={immersive}
        onOpenSearch={() => setCmdOpen(true)}
        searchDisabled={cortex}
      />

      <DemoBanner />

      {showHud && <TopHud onOpenSearch={() => setCmdOpen(true)} />}

      <CommandBar
        open={cmdOpen}
        onOpen={() => setCmdOpen(true)}
        onClose={() => setCmdOpen(false)}
        onJumpToMemory={handleJumpToMemory}
        onJumpToDocument={handleJumpToDocument}
      />

      <main
        id="main-content"
        tabIndex={-1}
        className={cn("shell-main", fixedStage && "is-fixed")}
      >
        <Outlet />
      </main>

      <MobileDock />

      {import.meta.env.DEV && devPreview && (
        <div
          aria-label="Development preview indicator"
          className={cn(
            "shell-preview-chip",
            (immersive || settings) && "is-desktop-only",
            immersive && "is-immersive",
            cortex && "is-cortex"
          )}
        >
          <span className="shell-preview-dot" aria-hidden="true" />
          <span className="shell-preview-label">Preview</span>
          <button
            type="button"
            onClick={handleExitPreview}
            className="shell-preview-exit"
          >
            Exit
          </button>
        </div>
      )}
    </div>
  );
}
