import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useAuthContext } from "../auth/AuthProvider";
import { enterDevPreview } from "../api";
import { ROUTES } from "../constants";
import { Logo } from "../components/shared/Logo";
import { Icon } from "../components/shared/Icon";
import { ThemeToggle } from "../components/shared/ThemeToggle";
import { Magnetic, SPRING_CRISP } from "../components/shared/MotionPrimitives";
import { useSmoothScroll, scrollToSection } from "../components/system/SmoothScroll";
import { DecayDemo } from "../components/landing/DecayDemo";
import { MiniGraph } from "../components/landing/MiniGraph";
import { DemoEntry } from "../components/landing/DemoEntry";
import {
  EngineMicroDiagram,
  MemoryTopography,
} from "../components/landing/Schematics";

gsap.registerPlugin(useGSAP, ScrollTrigger);

const NAV_LINKS = [
  { label: "Model", id: "model" },
  { label: "Pipeline", id: "pipeline" },
  { label: "Surfaces", id: "surfaces" },
  { label: "Engine", id: "engine" },
];

const PIPELINE = [
  {
    step: "01",
    title: "Feed it anything",
    body: "Drop in PDFs, DOCX, markdown, notes or source files. Parsed and structured once — never re-read on future queries.",
    meta: "Zero duplicate token spend",
  },
  {
    step: "02",
    title: "Distill once",
    body: "One structured extraction pass captures named concepts, definitions, importance weights and directional relationships.",
    meta: "7 concept types, 6 edge types",
  },
  {
    step: "03",
    title: "Wire and embed",
    body: "Every concept becomes a 1024-dim vector inside CockroachDB alongside buckets, edges and transactional graph integrity.",
    meta: "Single distributed store",
  },
  {
    step: "04",
    title: "Recall instantly",
    body: "Questions sweep semantic vectors, lexical matches and graph neighbors in parallel, bounded by an explicit forgetting budget.",
    meta: "Up to 20 cited memories",
  },
];

const ENGINE: Array<{
  kind: "vector" | "hybrid" | "decay";
  metric: string;
  label: string;
  title: string;
  body: string;
}> = [
  {
    kind: "vector",
    metric: "1024-d",
    label: "Dense vector index",
    title: "Vector geometry fixed once",
    body: "Embeddings compute once when a document arrives. Your knowledge map stays crisp, queryable and durable without re-embedding raw chunks every conversation.",
  },
  {
    kind: "hybrid",
    metric: "3-way",
    label: "Hybrid retrieval",
    title: "Three searches, one ranked context",
    body: "Nearest-neighbor vectors, exact lexical matching and single-hop graph expansion fuse into one relevance score combining match, strength and recency.",
  },
  {
    kind: "decay",
    metric: "Live",
    label: "Decay & reinforcement",
    title: "Memory that ages honestly",
    body: "Strength decays on an importance-weighted curve when left idle, and climbs back immediately when recalled — so nothing lingers silently or hallucinates certainty.",
  },
];

const DIVE_SCENARIOS = [
  {
    short: "Cache",
    q: "What did we decide about the cache?",
    a: "You switched to a partitioned LRU to eliminate repeated hot-path reads while keeping p99 latency under 18 ms.",
    traces: ["Partitioned LRU", "Repeated read pattern"],
    budget: 4,
    latency: "28 ms",
  },
  {
    short: "Database",
    q: "Why did we choose CockroachDB?",
    a: "Serializable isolation plus a native distributed VECTOR(1024) index lets relational buckets, edges and embeddings live in one store.",
    traces: ["CockroachDB architecture", "Vector index"],
    budget: 3,
    latency: "24 ms",
  },
  {
    short: "Fading",
    q: "Which memories are fading this week?",
    a: "GRPO reranker training notes dropped to 38% strength after six idle days — worth a quick review in Cortex.",
    traces: ["GRPO reranker", "Decay model"],
    budget: 5,
    latency: "31 ms",
  },
];

function DivePreview() {
  const [idx, setIdx] = useState(0);
  const reduced = useReducedMotion();
  const sc = DIVE_SCENARIOS[idx];

  return (
    <div className="lp-transcript">
      <div className="lp-transcript-top">
        <span className="lp-transcript-live">
          <span className="lp-transcript-dot" aria-hidden="true" />
          Retrieval trace
        </span>
        <div className="lp-transcript-tabs" role="tablist" aria-label="Example questions">
          {DIVE_SCENARIOS.map((item, i) => {
            const active = i === idx;
            return (
              <button
                key={item.short}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setIdx(i)}
                className={`lp-transcript-tab${active ? " is-active" : ""}`}
              >
                {active && (
                  <motion.span
                    layoutId="lp-dive-tab-pill"
                    aria-hidden="true"
                    transition={reduced ? { duration: 0 } : SPRING_CRISP}
                    className="lp-transcript-tab-pill"
                  />
                )}
                <span>{item.short}</span>
              </button>
            );
          })}
        </div>
      </div>

      <motion.div
        key={sc.short}
        className="lp-transcript-body"
        role="tabpanel"
        initial={reduced ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.42, ease: [0.23, 1, 0.32, 1] }}
      >
        <p className="lp-transcript-q">{sc.q}</p>
        <div className="lp-transcript-traces">
          {sc.traces.map((trace, i) => (
            <span key={trace} className="lp-transcript-chip">
              <span className="lp-transcript-chip-idx">{i + 1}</span>
              {trace}
            </span>
          ))}
        </div>
        <p className="lp-transcript-a">{sc.a}</p>
      </motion.div>

      <div className="lp-transcript-foot">
        <span className="lp-transcript-bar" aria-hidden="true">
          <span
            className="lp-transcript-bar-fill"
            style={{ width: `${(sc.budget / 20) * 100}%` }}
          />
        </span>
        <span className="lp-transcript-stat">
          {sc.budget}/20 slots · {sc.latency}
        </span>
      </div>
    </div>
  );
}

export function LandingPage() {
  const { isAuthenticated, initializing } = useAuthContext();
  const navigate = useNavigate();
  const reduced = useReducedMotion();
  const lenis = useSmoothScroll();
  const root = useRef<HTMLDivElement>(null);

  const [scrolled, setScrolled] = useState(false);
  const [activeSection, setActiveSection] = useState<string | null>(null);
  const authed = isAuthenticated && !initializing;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 14);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const sections = [...NAV_LINKS.map((link) => link.id), "demo"]
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => Boolean(el));
    if (!sections.length) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visible) setActiveSection(visible.target.id);
      },
      { rootMargin: "-38% 0px -52% 0px", threshold: [0, 0.2, 0.5] }
    );
    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, []);

  useGSAP(
    () => {
      if (!root.current) return;
      const q = gsap.utils.selector(root);

      // The brass thread runs exactly from the first step dot to the last.
      const stepsWrap = q(".lp-steps-wrap")[0] as HTMLElement | undefined;
      const stepEls = q(".lp-step") as HTMLElement[];
      const syncThread = () => {
        if (!stepsWrap || !stepEls.length) return;
        const last = stepEls[stepEls.length - 1];
        stepsWrap.style.setProperty("--lp-thread-h", `${last.offsetTop}px`);
      };
      syncThread();
      ScrollTrigger.addEventListener("refresh", syncThread);
      const threadObserver = stepsWrap ? new ResizeObserver(syncThread) : null;
      if (threadObserver && stepsWrap) threadObserver.observe(stepsWrap);
      void document.fonts?.ready.then(syncThread);
      const releaseThread = () => {
        ScrollTrigger.removeEventListener("refresh", syncThread);
        threadObserver?.disconnect();
      };

      if (reduced) return releaseThread;

      // Navigation settles in first.
      if (q(".lp-nav")[0]) {
        gsap.from(q(".lp-nav")[0], {
          y: -14,
          opacity: 0,
          duration: 0.7,
          ease: "expo.out",
          clearProps: "transform,opacity",
        });
      }

      // Staged hero entrance: masked headline lines, then supporting copy.
      const tl = gsap.timeline({ defaults: { ease: "expo.out" }, delay: 0.06 });
      tl.from(q(".lp-hero .mask-line > span"), {
        yPercent: 115,
        duration: 1.05,
        stagger: 0.085,
        clearProps: "transform",
      })
        .from(
          q(".lp-hero-copy .lp-lede"),
          { y: 16, opacity: 0, duration: 0.75, clearProps: "transform,opacity" },
          "-=0.68"
        )
        .from(
          q(".lp-hero-actions .lp-anim"),
          {
            y: 12,
            opacity: 0,
            duration: 0.6,
            stagger: 0.07,
            clearProps: "transform,opacity",
          },
          "-=0.52"
        )
        .from(
          q(".lp-facts > *"),
          {
            y: 12,
            opacity: 0,
            duration: 0.55,
            stagger: 0.06,
            clearProps: "transform,opacity",
          },
          "-=0.46"
        )
        .from(
          q(".lp-hero-art-inner"),
          {
            opacity: 0,
            y: 26,
            scale: 0.985,
            duration: 1.05,
            clearProps: "transform,opacity",
          },
          "-=1.0"
        )
        .from(
          q(".lp-topo-node"),
          { opacity: 0, duration: 0.5, stagger: 0.035, clearProps: "opacity" },
          "-=0.6"
        );

      // Hero plate drifts gently as the page scrolls past.
      const hero = q(".lp-hero")[0];
      const heroArt = q(".lp-hero-art-inner")[0];
      if (hero && heroArt) {
        gsap.to(heroArt, {
          yPercent: -7,
          ease: "none",
          scrollTrigger: {
            trigger: hero,
            start: "top top",
            end: "bottom top",
            scrub: true,
          },
        });
      }

      // Section intros
      gsap.utils.toArray<HTMLElement>(".lp-reveal-head", root.current).forEach((el) => {
        gsap.from(el, {
          y: 28,
          opacity: 0,
          duration: 0.85,
          ease: "expo.out",
          clearProps: "transform,opacity",
          scrollTrigger: { trigger: el, start: "top 84%", once: true },
        });
      });

      // Showcase plates uncover with a soft clip reveal.
      gsap.utils.toArray<HTMLElement>(".lp-showcase-visual", root.current).forEach((el) => {
        gsap.fromTo(
          el,
          { clipPath: "inset(6% 5% 6% 5% round 20px)", y: 34, opacity: 0.35 },
          {
            clipPath: "inset(0% 0% 0% 0% round 20px)",
            y: 0,
            opacity: 1,
            duration: 1.05,
            ease: "expo.out",
            clearProps: "clipPath,transform,opacity",
            scrollTrigger: { trigger: el, start: "top 84%", once: true },
          }
        );
      });

      // Life of a memory: thread draws with scroll, steps light as they enter.
      const stepsEl = q(".lp-steps")[0];
      if (stepsEl) {
        gsap.fromTo(
          q(".lp-thread-fill"),
          { scaleY: 0 },
          {
            scaleY: 1,
            ease: "none",
            scrollTrigger: {
              trigger: stepsEl,
              start: "top 68%",
              end: "bottom 72%",
              scrub: 0.5,
            },
          }
        );
        gsap.utils.toArray<HTMLElement>(".lp-step", root.current).forEach((step) => {
          ScrollTrigger.create({
            trigger: step,
            start: "top 70%",
            end: "bottom 45%",
            toggleClass: { targets: step, className: "is-lit" },
          });
        });
      }

      // Engine ledger rows
      gsap.utils.toArray<HTMLElement>(".lp-spec-row", root.current).forEach((row) => {
        gsap.from(row, {
          y: 22,
          opacity: 0,
          duration: 0.75,
          ease: "expo.out",
          clearProps: "transform,opacity",
          scrollTrigger: { trigger: row, start: "top 86%", once: true },
        });
      });

      // After Hours sandbox
      const sandbox = q(".lp-sandbox")[0];
      if (sandbox) {
        gsap.from(q(".lp-sandbox-action"), {
          y: 30,
          opacity: 0,
          duration: 0.9,
          ease: "expo.out",
          clearProps: "transform,opacity",
          scrollTrigger: { trigger: sandbox, start: "top 78%", once: true },
        });
      }

      return releaseThread;
    },
    { scope: root, dependencies: [reduced] }
  );

  const goTo = (id: string) => scrollToSection(id, lenis, -70);

  const openDevPreview = () => {
    enterDevPreview();
    navigate(ROUTES.cortex);
  };

  return (
    <div ref={root} className="lp">
      <a href="#main" className="skip-link">
        Skip to content
      </a>

      <header className={`lp-nav${scrolled ? " is-scrolled" : ""}`}>
        <div className="lp-nav-inner">
          <button
            type="button"
            onClick={() =>
              lenis
                ? lenis.scrollTo(0, { duration: 1.1 })
                : window.scrollTo({ top: 0, behavior: "smooth" })
            }
            className="lp-brand"
            aria-label="ContextOS home"
          >
            <Logo size={26} />
            <span className="lp-brand-word">ContextOS</span>
          </button>

          <nav className="lp-nav-links" aria-label="Sections">
            {NAV_LINKS.map((link) => {
              const active = activeSection === link.id;
              return (
                <button
                  key={link.id}
                  type="button"
                  onClick={() => goTo(link.id)}
                  className={`lp-nav-link${active ? " is-active" : ""}`}
                  aria-current={active ? "true" : undefined}
                >
                  {active && !reduced && (
                    <motion.span
                      layoutId="lp-nav-underline"
                      aria-hidden="true"
                      className="lp-nav-underline"
                      transition={SPRING_CRISP}
                    />
                  )}
                  {active && reduced && <span aria-hidden="true" className="lp-nav-underline" />}
                  {link.label}
                </button>
              );
            })}
          </nav>

          <div className="lp-nav-actions">
            <ThemeToggle variant="icon" className="lp-nav-theme btn-pill" />
            {authed ? (
              <Link to={ROUTES.dive} className="lp-nav-cta btn-orbit btn-orbit--primary btn-pill">
                Open Dive
                <Icon name="dive" size={14} />
              </Link>
            ) : (
              <>
                <Link
                  to={ROUTES.login}
                  className="lp-nav-signin btn-orbit btn-orbit--quiet btn-pill"
                >
                  Sign in
                </Link>
                <Link to={ROUTES.signup} className="lp-nav-cta btn-orbit btn-orbit--primary btn-pill">
                  Start free
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="lp-main" id="main" tabIndex={-1}>
        {/* Hero */}
        <section className="lp-wrap lp-hero" aria-labelledby="lp-hero-title">
          <div className="lp-hero-copy">
            <h1 id="lp-hero-title" className="lp-h1">
              <span className="mask-line">
                <span>A second brain</span>
              </span>
              <span className="mask-line">
                <span>that remembers —</span>
              </span>
              <span className="mask-line">
                <span>and stays honest</span>
              </span>
              <span className="mask-line">
                <span>
                  about <em>forgetting</em>.
                </span>
              </span>
            </h1>

            <p className="lp-lede">
              ContextOS distills documents and conversations into a living knowledge
              graph once. Every future prompt retrieves against bounded memory
              strength that fades with neglect and strengthens with use.
            </p>

            <div className="lp-hero-actions">
              {authed ? (
                <Magnetic>
                  <Link to={ROUTES.cortex} className="btn-orbit btn-orbit--primary lp-anim">
                    Enter the Cortex
                    <Icon name="cortex" size={15} />
                  </Link>
                </Magnetic>
              ) : (
                <Magnetic>
                  <Link to={ROUTES.signup} className="btn-orbit btn-orbit--primary lp-anim">
                    Start free
                    <Icon name="plus" size={15} />
                  </Link>
                </Magnetic>
              )}

              <button
                type="button"
                onClick={() => goTo("model")}
                className="btn-orbit btn-orbit--ghost lp-anim"
              >
                Explore decay model
              </button>

              {import.meta.env.DEV && (
                <button type="button" onClick={openDevPreview} className="lp-dev-link lp-anim">
                  Preview app
                </button>
              )}
            </div>

            <dl className="lp-facts">
              <div>
                <dt>Extracted once</dt>
                <dd>Parsed once, no re-reads</dd>
              </div>
              <div>
                <dt>3-way hybrid</dt>
                <dd>Vector, lexical &amp; graph</dd>
              </div>
              <div>
                <dt>Decay visible</dt>
                <dd>Strength you can inspect</dd>
              </div>
            </dl>
          </div>

          <div className="lp-hero-art">
            <div className="lp-hero-art-inner">
              <div className="lp-hero-plate">
                <MemoryTopography />
              </div>
              <p className="lp-plate-cap">
                <span className="lp-plate-no">Plate I</span>
                The memory field — every concept carries its kind and its remaining
                strength.
              </p>
            </div>
          </div>
        </section>

        {/* Retention model */}
        <section id="model" className="lp-section">
          <div className="lp-wrap">
            <div className="lp-section-head lp-reveal-head">
              <h2 className="lp-h2">
                Strength behaves like <em>temperature</em>.
              </h2>
              <p className="lp-sec-lede">
                Pick a memory, inspect its exponential decay curve, and recall it
                when it cools. The same importance-weighted curve governs every
                bucket of your archive.
              </p>
            </div>
            <DecayDemo />
          </div>
        </section>

        {/* Pipeline */}
        <section id="pipeline" className="lp-section">
          <div className="lp-wrap lp-pipeline-grid">
            <div className="lp-pipeline-intro lp-reveal-head">
              <h2 className="lp-h2">
                One pass in. <em>Recall forever.</em>
              </h2>
              <p className="lp-sec-lede">
                Instead of dumping raw text chunks into every prompt, ContextOS
                structures your knowledge once inside a single transactional
                database.
              </p>
              <blockquote className="lp-quote">
                “Extraction happens once. Retrieval is free forever.”
              </blockquote>
            </div>

            <div className="lp-steps-wrap">
              <span className="lp-thread" aria-hidden="true">
                <span className="lp-thread-fill" />
              </span>
              <ol className="lp-steps">
                {PIPELINE.map((item) => (
                  <li key={item.step} className="lp-step">
                    <span className="lp-step-dot" aria-hidden="true" />
                    <div className="lp-step-head">
                      <span className="lp-step-num">{item.step}</span>
                      <h3 className="lp-step-title">{item.title}</h3>
                      <span className="lp-step-meta">{item.meta}</span>
                    </div>
                    <p className="lp-step-body">{item.body}</p>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>

        {/* Surfaces */}
        <section id="surfaces" className="lp-section">
          <div className="lp-wrap">
            <div className="lp-section-head lp-reveal-head">
              <h2 className="lp-h2">
                Read it as a place. <em>Talk to it as a mind.</em>
              </h2>
              <p className="lp-sec-lede">
                Cortex maps every concept spatially. Dive turns those connected
                concepts into cited, memory-aware conversations.
              </p>
            </div>

            <div className="lp-showcase">
              <div className="lp-showcase-copy">
                <h3 className="lp-showcase-title">The Cortex</h3>
                <p className="lp-showcase-lede">
                  A spatial knowledge graph you can steer. Switch between Orbit,
                  Constellation and Timeline layouts, pin concepts, or trace a
                  decay curve directly on the map.
                </p>
                <ul className="lp-showcase-list">
                  <li>Three layouts over the same living graph</li>
                  <li>Type and strength filters that update as memory changes</li>
                  <li>Inspector for every concept, edge and source document</li>
                </ul>
              </div>
              <div className="lp-showcase-visual">
                <div className="lp-plate lp-plate--graph">
                  <MiniGraph />
                </div>
                <p className="lp-plate-cap">
                  <span className="lp-plate-no">Plate II</span>
                  The Cortex — eight concepts, twelve threads. Drag a node to
                  rearrange the field.
                </p>
              </div>
            </div>

            <div className="lp-showcase lp-showcase--reverse">
              <div className="lp-showcase-visual">
                <div className="lp-plate lp-plate--transcript">
                  <DivePreview />
                </div>
                <p className="lp-plate-cap">
                  <span className="lp-plate-no">Plate III</span>
                  The Dive — each answer carries the memories that shaped it.
                </p>
              </div>
              <div className="lp-showcase-copy">
                <h3 className="lp-showcase-title">The Dive</h3>
                <p className="lp-showcase-lede">
                  Memory-injected chat with live citations. Every message sweeps
                  vector, lexical and graph indexes in parallel inside a bounded
                  20-slot budget.
                </p>
                <ul className="lp-showcase-list">
                  <li>Every answer cites the memories that shaped it</li>
                  <li>Strength and recency re-rank what reaches the prompt</li>
                  <li>Sessions persist as part of your archive</li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* Engine */}
        <section id="engine" className="lp-section">
          <div className="lp-wrap">
            <div className="lp-section-head lp-reveal-head">
              <h2 className="lp-h2">
                Built for clarity, <em>not bloat</em>.
              </h2>
              <p className="lp-sec-lede">
                Three durable primitives power the whole experience on top of
                CockroachDB and multi-provider LLM routing.
              </p>
            </div>

            <div className="lp-spec-ledger">
              {ENGINE.map((item) => (
                <article key={item.metric} className="lp-spec-row">
                  <div className="lp-spec-metric-col">
                    <span className="lp-spec-metric">{item.metric}</span>
                    <span className="lp-spec-label">{item.label}</span>
                  </div>
                  <div className="lp-spec-copy">
                    <h3>{item.title}</h3>
                    <p>{item.body}</p>
                  </div>
                  <div className="lp-spec-diagram">
                    <EngineMicroDiagram kind={item.kind} />
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* After Hours: live sandbox + closing invitation */}
        <section id="demo" className="lp-afterhours">
          <div className="lp-wrap">
            <DemoEntry />

            <div className="lp-closing">
              <div>
                <h2 className="lp-closing-title">
                  Give your AI a memory that <em>ages honestly</em>.
                </h2>
                <p className="lp-closing-copy">
                  Inspect every memory trace openly and stop feeding the same
                  documents back into every prompt.
                </p>
              </div>
              <div className="lp-closing-actions">
                {authed ? (
                  <Link to={ROUTES.dive} className="btn-orbit btn-orbit--primary lp-inv-primary">
                    Enter the Dive
                    <Icon name="dive" size={15} />
                  </Link>
                ) : (
                  <Link to={ROUTES.signup} className="btn-orbit btn-orbit--primary lp-inv-primary">
                    Start free
                    <Icon name="plus" size={15} />
                  </Link>
                )}
                <Link to={ROUTES.login} className="btn-orbit btn-orbit--ghost lp-inv-ghost">
                  Sign in
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="lp-footer">
        <div className="lp-wrap lp-footer-inner">
          <div className="lp-footer-brand">
            <Logo size={20} />
            <span className="lp-footer-word">ContextOS</span>
            <span className="lp-footer-tag">Living memory layer</span>
          </div>
          <nav className="lp-footer-links" aria-label="Footer">
            {NAV_LINKS.map((link) => (
              <button key={link.id} type="button" onClick={() => goTo(link.id)}>
                {link.label}
              </button>
            ))}
            <Link to={ROUTES.login}>Sign in</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
