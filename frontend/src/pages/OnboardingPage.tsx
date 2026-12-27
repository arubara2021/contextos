import { motion, useReducedMotion } from "framer-motion";
import { Link } from "react-router-dom";
import { useAuthContext } from "../auth/AuthProvider";
import { useStats } from "../hooks/useStats";
import { Icon } from "../components/shared/Icon";
import { EASE_CINEMATIC } from "../components/shared/MotionPrimitives";
import { ROUTES } from "../constants";

const STEPS = [
  {
    number: "01",
    icon: "upload" as const,
    title: "Feed the archive",
    body: "Drop in a paper, notes, code, or a book. One extraction pass turns it into living concepts—no rereading ever.",
    action: "Open Archive",
    to: ROUTES.archive,
    accent: "text-ember border-ember/25 bg-ember-faint",
  },
  {
    number: "02",
    icon: "dive" as const,
    title: "Ask a question",
    body: "Start a Dive. Relevant memories ignite, join the conversation with cited traces, and strengthen every time they are used.",
    action: "Start a Dive",
    to: ROUTES.dive,
    accent: "text-mineral border-mineral/25 bg-mineral/10",
  },
  {
    number: "03",
    icon: "cortex" as const,
    title: "Watch it live",
    body: "Every memory is a node on the Cortex map. Strong ones stay bright, idle ones cool—and alerts catch important drift early.",
    action: "Enter Cortex",
    to: ROUTES.cortex,
    accent: "text-moss border-moss/25 bg-moss/10",
  },
];

export function OnboardingPage() {
  const { user } = useAuthContext();
  const { stats } = useStats(false);
  const reduced = useReducedMotion();
  const alive = (stats?.totalBuckets ?? 0) > 0;
  const firstName = (user?.displayName ?? "friend").split(" ")[0];

  return (
    <div className="h-full overflow-y-auto px-5 pb-[calc(88px+env(safe-area-inset-bottom))] pt-20 sm:px-8 lg:px-12 lg:pb-16 lg:pt-24">
      <div className="mx-auto max-w-[1040px]">
        <motion.header
          initial={reduced ? false : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: EASE_CINEMATIC }}
          className="max-w-2xl"
        >
          <p className="font-mono text-[12px] font-medium  tracking-[0.01em] text-ember">
            Ignition sequence
          </p>
          <h1 className="mt-3 font-display text-[clamp(2.1rem,4vw,3.3rem)] font-bold leading-[1.06] tracking-[-0.03em] text-bone">
            Welcome, <span className="text-ember">{firstName}.</span>
          </h1>
          <p className="mt-4 text-[16px] leading-relaxed text-stone">
            Three steps bring your second brain online. Extraction happens once—
            <strong className="font-semibold text-bone">recall happens forever.</strong>
          </p>
        </motion.header>

        {/* Desktop 3-column architectural bento / Mobile clean vertical stack */}
        <div className="mt-10 grid grid-cols-1 gap-4 lg:grid-cols-3">
          {STEPS.map((step, index) => (
            <motion.article
              key={step.number}
              initial={reduced ? false : { opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.52,
                delay: 0.08 + index * 0.07,
                ease: EASE_CINEMATIC,
              }}
              className="flex flex-col justify-between rounded-3xl border border-line-strong bg-coal/90 p-6 shadow-soft transition-all duration-200 hover:-translate-y-1 hover:shadow-lift"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span
                    className={`grid h-12 w-12 place-items-center rounded-2xl border ${step.accent}`}
                  >
                    <Icon name={step.icon} size={20} />
                  </span>
                  <span className="font-mono text-[12px] font-semibold tabular-nums text-faint">
                    {step.number}
                  </span>
                </div>

                <h2 className="mt-6 font-display text-[22px] font-semibold tracking-[-0.02em] text-bone">
                  {step.title}
                </h2>
                <p className="mt-2.5 text-[14.5px] leading-relaxed text-stone">
                  {step.body}
                </p>
              </div>

              <Link
                to={step.to}
                className="mt-7 inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-line-strong bg-soot px-4 text-[13.5px] font-medium text-bone transition-colors hover:border-ember/35 hover:bg-bark"
              >
                {step.action}
                <Icon name="chevron" size={14} className="-rotate-90" />
              </Link>
            </motion.article>
          ))}
        </div>

        {alive && stats && (
          <motion.div
            initial={reduced ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.3, ease: EASE_CINEMATIC }}
            className="mt-6 flex flex-col items-start justify-between gap-4 rounded-3xl border border-ember/25 bg-coal/95 p-6 shadow-soft sm:flex-row sm:items-center"
          >
            <div className="flex items-center gap-4">
              <span className="relative flex h-3 w-3 flex-none">
                <span className="relative inline-flex h-3 w-3 rounded-full bg-ember" />
              </span>
              <p className="text-[14.5px] text-bone">
                Your graph is already alive with{" "}
                <strong className="font-semibold text-ember tabular-nums">
                  {stats.totalBuckets} memories
                </strong>
                , {stats.strongCount} strong, and {stats.totalRelationships} connections.
              </p>
            </div>
            <Link
              to={ROUTES.cortex}
              className="inline-flex h-11 flex-none items-center gap-2 rounded-xl bg-ember px-5 text-[13.5px] font-semibold text-on-accent shadow-soft transition-colors hover:bg-ember-hi"
            >
              Open Cortex
              <Icon name="cortex" size={15} />
            </Link>
          </motion.div>
        )}
      </div>
    </div>
  );
}
