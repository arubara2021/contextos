import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useLocation } from "react-router-dom";
import { useReducedMotion } from "framer-motion";
import Lenis from "lenis";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

const LenisContext = createContext<Lenis | null>(null);

export function useSmoothScroll(): Lenis | null {
  return useContext(LenisContext);
}

export function scrollToSection(
  target: string | HTMLElement,
  lenis: Lenis | null,
  offset = -76
) {
  const el =
    typeof target === "string" ? document.getElementById(target) : target;
  if (!el) return;
  if (lenis) {
    lenis.scrollTo(el, { offset, duration: 1.2 });
  } else {
    const top = el.getBoundingClientRect().top + window.scrollY + offset;
    window.scrollTo({ top, behavior: "smooth" });
  }
}

/**
 * Drives Lenis from GSAP's single ticker so ScrollTrigger, parallax and the
 * page share one frame loop. Native touch scrolling is kept intact, and the
 * whole layer stands down for prefers-reduced-motion.
 */
export function SmoothScroll({ children }: { children: ReactNode }) {
  const reduced = useReducedMotion();
  const [lenis, setLenis] = useState<Lenis | null>(null);
  const lenisRef = useRef<Lenis | null>(null);
  const location = useLocation();

  useEffect(() => {
    if (reduced) {
      lenisRef.current = null;
      setLenis(null);
      document.documentElement.classList.remove("lenis", "lenis-smooth");
      return;
    }

    const instance = new Lenis({
      autoRaf: false,
      lerp: 0.085,
      wheelMultiplier: 0.92,
      touchMultiplier: 1.35,
      smoothWheel: true,
      syncTouch: false,
      autoToggle: false,
      stopInertiaOnNavigate: true,
    });
    lenisRef.current = instance;
    setLenis(instance);

    const onScroll = () => ScrollTrigger.update();
    instance.on("scroll", onScroll);

    const tick = (time: number) => {
      instance.raf(time * 1000);
    };
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    // Web fonts can change layout height; refresh once settled.
    const refresh = () => ScrollTrigger.refresh();
    const refreshTimer = window.setTimeout(refresh, 350);
    if (document.fonts?.ready) {
      document.fonts.ready.then(refresh).catch(() => undefined);
    }

    return () => {
      window.clearTimeout(refreshTimer);
      gsap.ticker.remove(tick);
      instance.off("scroll", onScroll);
      instance.destroy();
      lenisRef.current = null;
      setLenis(null);
    };
  }, [reduced]);

  useEffect(() => {
    const instance = lenisRef.current;
    if (instance) {
      instance.scrollTo(0, { immediate: true, force: true });
    } else {
      window.scrollTo(0, 0);
    }
    const timer = window.setTimeout(() => ScrollTrigger.refresh(), 120);
    return () => window.clearTimeout(timer);
  }, [location.pathname, reduced]);

  return (
    <LenisContext.Provider value={lenis}>{children}</LenisContext.Provider>
  );
}

/**
 * Page-level cinematic entrance. Uses a backwards-filled animation so no
 * transform lingers after the reveal (keeps position: sticky reliable).
 */
export function RouteStage({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  const reduced = useReducedMotion();
  const location = useLocation();

  if (reduced) {
    return <div className={className}>{children}</div>;
  }

  return (
    <div
      key={location.pathname}
      className={`route-stage ${className}`}
      data-route={location.pathname}
    >
      {children}
    </div>
  );
}
