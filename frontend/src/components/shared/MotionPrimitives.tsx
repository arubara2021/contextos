import {
  animate,
  motion,
  useInView,
  useMotionValue,
  useReducedMotion,
  useSpring,
  type Transition,
} from "framer-motion";
import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { cn } from "../../lib/utils";

/**
 * Motion tokens shared with framer-motion transitions across sheets, modals
 * and route surfaces. Kept as plain constants so nothing subscribes to scroll.
 */
export const EASE_CINEMATIC: [number, number, number, number] = [0.23, 1, 0.32, 1];
export const EASE_IN_OUT: [number, number, number, number] = [0.77, 0, 0.175, 1];
export const EASE_DRAWER: [number, number, number, number] = [0.32, 0.72, 0, 1];

export const SPRING_CRISP = {
  type: "spring" as const,
  stiffness: 440,
  damping: 36,
  mass: 0.9,
};

export const SPRING_SHEET = {
  type: "spring" as const,
  stiffness: 320,
  damping: 34,
  mass: 0.9,
};

export const SPRING_SOFT = {
  type: "spring" as const,
  stiffness: 190,
  damping: 26,
  mass: 1,
};

export const MICRO: Transition = { duration: 0.2, ease: EASE_CINEMATIC };
export const CINEMATIC: Transition = { duration: 0.78, ease: EASE_CINEMATIC };
export const STAGGER = 0.06;

interface CinematicRevealProps {
  children: ReactNode;
  className?: string;
  delay?: number;
  distance?: number;
  once?: boolean;
  direction?: "up" | "down" | "left" | "right";
}

/** Scroll-triggered reveal with a soft clip and translate. Visible for reduced motion. */
export function CinematicReveal({
  children,
  className,
  delay = 0,
  distance = 22,
  once = true,
  direction = "up",
}: CinematicRevealProps) {
  const reduced = useReducedMotion();
  if (reduced) return <div className={className}>{children}</div>;

  const offset =
    direction === "left"
      ? { x: distance, y: 0 }
      : direction === "right"
        ? { x: -distance, y: 0 }
        : direction === "down"
          ? { x: 0, y: -distance }
          : { x: 0, y: distance };

  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, ...offset }}
      whileInView={{ opacity: 1, x: 0, y: 0 }}
      viewport={{ once, margin: "-10% 0px -8% 0px" }}
      transition={{ duration: 0.72, delay, ease: EASE_CINEMATIC }}
    >
      {children}
    </motion.div>
  );
}

interface StaggerListProps {
  children: ReactNode;
  className?: string;
  delay?: number;
  stagger?: number;
}

export function StaggerList({ children, className, delay = 0, stagger = STAGGER }: StaggerListProps) {
  const reduced = useReducedMotion();
  if (reduced) return <div className={className}>{children}</div>;
  return (
    <motion.div
      className={className}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, margin: "-8% 0px" }}
      variants={{
        hidden: {},
        show: { transition: { staggerChildren: stagger, delayChildren: delay } },
      }}
    >
      {children}
    </motion.div>
  );
}

interface StaggerItemProps {
  children: ReactNode;
  className?: string;
  distance?: number;
}

export function StaggerItem({ children, className, distance = 18 }: StaggerItemProps) {
  const reduced = useReducedMotion();
  if (reduced) return <div className={className}>{children}</div>;
  return (
    <motion.div
      className={className}
      variants={{
        hidden: { opacity: 0, y: distance },
        show: {
          opacity: 1,
          y: 0,
          transition: { duration: 0.68, ease: EASE_CINEMATIC },
        },
      }}
    >
      {children}
    </motion.div>
  );
}

interface MagneticProps {
  children: ReactNode;
  className?: string;
  strength?: number;
}

/**
 * Magnetic pointer attraction for hero CTAs. Fine pointers only; disabled for
 * reduced-motion. The child stays fully keyboard operable because only the
 * wrapper transform moves.
 */
export function Magnetic({ children, className, strength = 0.22 }: MagneticProps) {
  const reduced = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const sx = useSpring(x, { stiffness: 260, damping: 22, mass: 0.6 });
  const sy = useSpring(y, { stiffness: 260, damping: 22, mass: 0.6 });
  const [fine, setFine] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const query = window.matchMedia("(pointer: fine)");
    const sync = () => setFine(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);

  const enabled = fine && !reduced;

  const onMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!enabled || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const dx = event.clientX - (rect.left + rect.width / 2);
    const dy = event.clientY - (rect.top + rect.height / 2);
    x.set(dx * strength);
    y.set(dy * strength);
  };

  const onLeave = () => {
    x.set(0);
    y.set(0);
  };

  return (
    <motion.div
      ref={ref}
      className={cn("inline-flex", className)}
      style={enabled ? { x: sx, y: sy } : undefined}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      onPointerCancel={onLeave}
    >
      {children}
    </motion.div>
  );
}

interface AnimatedMetricProps {
  value: number;
  suffix?: string;
  prefix?: string;
  duration?: number;
  className?: string;
  decimals?: number;
}

/**
 * Counts up once when scrolled into view. Screen readers always receive the
 * final value; reduced-motion renders the final value immediately.
 */
export function AnimatedMetric({
  value,
  suffix = "",
  prefix = "",
  duration = 1.1,
  className,
  decimals = 0,
}: AnimatedMetricProps) {
  const reduced = useReducedMotion();
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "-8% 0px" });
  const [display, setDisplay] = useState(reduced ? value : 0);
  // Accept seconds (framer convention) while tolerating legacy millisecond
  // callers (e.g. duration={700}); cap the beat so counters never crawl.
  const seconds = Math.min(2.4, Math.max(0.15, duration > 10 ? duration / 1000 : duration));

  const format = (n: number) =>
    n.toLocaleString("en-US", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });

  useEffect(() => {
    if (reduced) {
      setDisplay(value);
      return;
    }
    if (!inView) return;
    const controls = animate(0, value, {
      duration: seconds,
      ease: EASE_CINEMATIC,
      onUpdate: (latest) => setDisplay(latest),
    });
    return () => controls.stop();
  }, [inView, reduced, value, seconds]);

  const finalText = `${prefix}${format(value)}${suffix}`;

  return (
    <span ref={ref} className={cn("tabular-nums", className)}>
      <span className="sr-only">{finalText}</span>
      <span aria-hidden="true">
        {prefix}
        {format(display)}
        {suffix}
      </span>
    </span>
  );
}

interface ScrollProgressRailProps {
  containerRef?: RefObject<HTMLElement | null>;
  className?: string;
}

/** Disabled: a top progress line is decorative weight with no navigation value. */
export function ScrollProgressRail(_props: ScrollProgressRailProps) {
  return null;
}

interface AmbientParallaxProps {
  children: ReactNode;
  containerRef?: RefObject<HTMLElement | null>;
  className?: string;
  offsetY?: number;
}

export function AmbientParallax({ children, className }: AmbientParallaxProps) {
  return <div className={cn("relative", className)}>{children}</div>;
}
