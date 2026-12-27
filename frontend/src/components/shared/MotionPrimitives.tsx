import type { ReactNode, RefObject } from "react";
import { cn } from "../../lib/utils";

/**
 * Motion tokens shared with framer-motion transitions across sheets, modals and
 * route surfaces. Kept as plain constants so nothing subscribes to scroll.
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
  stiffness: 360,
  damping: 34,
};

interface CinematicRevealProps {
  children: ReactNode;
  className?: string;
  delay?: number;
  distance?: number;
  once?: boolean;
}

/**
 * Reveal wrappers are intentionally static. Content is visible on first paint
 * — no in-view observers, no repeated bounce as the user scrolls.
 */
export function CinematicReveal({ children, className }: CinematicRevealProps) {
  return <div className={className}>{children}</div>;
}

interface StaggerListProps {
  children: ReactNode;
  className?: string;
  delay?: number;
  stagger?: number;
}

export function StaggerList({ children, className }: StaggerListProps) {
  return <div className={className}>{children}</div>;
}

interface StaggerItemProps {
  children: ReactNode;
  className?: string;
  distance?: number;
}

export function StaggerItem({ children, className }: StaggerItemProps) {
  return <div className={className}>{children}</div>;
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

export function AnimatedMetric({
  value,
  suffix = "",
  prefix = "",
}: {
  value: number;
  suffix?: string;
  prefix?: string;
  duration?: number;
}) {
  return (
    <span className="tabular-nums">
      {prefix}
      {value.toLocaleString("en-US")}
      {suffix}
    </span>
  );
}
