import { motion, useReducedMotion } from "framer-motion";
import { Link } from "react-router-dom";
import { useAuthContext } from "../auth/AuthProvider";
import { useStats } from "../hooks/useStats";
import { Icon } from "../components/shared/Icon";
import { LampGlyph } from "../components/shared/LampGlyph";
import {
  AnimatedMetric,
  EASE_CINEMATIC,
} from "../components/shared/MotionPrimitives";
import { ROUTES } from "../constants";

const STEPS = [
  {
    number: "01",
    icon: "upload" as const,
    title: "Feed the archive",
    body: "Drop in a paper, notes, code, or a book. One extraction pass turns it into living concepts—no rereading ever.",
    action: "Open Archive",
    to: ROUTES.archive,
  },
  {
    number: "02",
    icon: "dive" as const,
    title: "Ask a question",
    body: "Start a Dive. Relevant memories ignite, join the conversation with cited traces, and strengthen every time they are used.",
    action: "Start a Dive",
    to: ROUTES.dive,
  },
  {
    number: "03",
    icon: "cortex" as const,
    title: "Watch it live",
    body: "Every memory is a node on the Cortex map. Strong ones stay bright, idle ones cool—and alerts catch important drift early.",
    action: "Enter Cortex",
    to: ROUTES.cortex,
  },
];

export function OnboardingPage() {
  const { user } = useAuthContext();
  const { stats } = useStats(false);
  const reduced = useReducedMotion();
  const alive = (stats?.totalBuckets ?? 0) > 0;
  const firstName = (user?.displayName ?? "friend").split(" ")[0];

  return (
    <div className="onb-page">
      <div className="onb-shell">
        <header className="onb-hero">
          <motion.div
            className="onb-hero-copy"
            initial={reduced ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.68, ease: EASE_CINEMATIC }}
          >
            <p className="onb-kicker">Ignition guide</p>
            <h1 className="onb-title">
              Welcome, <em>{firstName}.</em>
            </h1>
            <p className="onb-lede">
              Three steps bring your second brain online. Extraction happens
              once—<strong>recall happens forever.</strong>
            </p>
          </motion.div>
          <motion.div
            className="onb-emblem"
            aria-hidden="true"
            initial={reduced ? false : { opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.7, delay: 0.08, ease: EASE_CINEMATIC }}
          >
            <LampGlyph size={78} />
          </motion.div>
        </header>

        <ol className="onb-acts">
          {STEPS.map((step, index) => (
            <motion.li
              key={step.number}
              className="onb-act"
              initial={reduced ? false : { opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.64,
                delay: 0.1 + index * 0.08,
                ease: EASE_CINEMATIC,
              }}
            >
              <span className="onb-act-num" aria-hidden="true">
                {step.number}
              </span>
              <span className="onb-act-seal" aria-hidden="true">
                <Icon name={step.icon} size={18} />
              </span>
              <div className="onb-act-copy">
                <h2 className="onb-act-title">{step.title}</h2>
                <p className="onb-act-body">{step.body}</p>
              </div>
              <Link to={step.to} className="onb-act-link">
                {step.action}
                <Icon name="chevron" size={14} className="onb-act-arrow" />
              </Link>
            </motion.li>
          ))}
        </ol>

        {alive && stats && (
          <motion.section
            className="onb-alive"
            aria-label="Archive status"
            initial={reduced ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: 0.64,
              delay: 0.34,
              ease: EASE_CINEMATIC,
            }}
          >
            <div className="onb-alive-body">
              <span className="onb-alive-pulse" aria-hidden="true" />
              <p className="onb-alive-text">
                Your graph is already alive with{" "}
                <strong className="onb-alive-num">
                  <AnimatedMetric value={stats.totalBuckets} duration={0.9} />
                </strong>{" "}
                memories,{" "}
                <strong className="onb-alive-num">
                  <AnimatedMetric value={stats.strongCount} duration={0.9} />
                </strong>{" "}
                strong, and{" "}
                <strong className="onb-alive-num">
                  <AnimatedMetric
                    value={stats.totalRelationships}
                    duration={0.9}
                  />
                </strong>{" "}
                connections.
              </p>
            </div>
            <Link to={ROUTES.cortex} className="onb-alive-cta">
              Open Cortex
              <Icon name="cortex" size={15} />
            </Link>
          </motion.section>
        )}
      </div>
    </div>
  );
}
