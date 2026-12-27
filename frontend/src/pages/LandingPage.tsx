import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { useAuthContext } from "../auth/AuthProvider";
import { enterDevPreview } from "../api";
import { ROUTES } from "../constants";
import { Logo } from "../components/shared/Logo";
import { Icon } from "../components/shared/Icon";
import { ThemeToggle } from "../components/shared/ThemeToggle";
import { SPRING_CRISP } from "../components/shared/MotionPrimitives";
import { DecayDemo } from "../components/landing/DecayDemo";
import { MiniGraph } from "../components/landing/MiniGraph";
import { DemoEntry } from "../components/landing/DemoEntry";
import {
  EngineMicroDiagram,
  MemoryTopography,
  PipelineSpine,
} from "../components/landing/Schematics";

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
    body: "Drop in PDFs, DOCX, markdown, notes or source files. Parsed and structured once locally — never re-read on future queries.",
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

function scrollToId(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
}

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

      <div className="lp-transcript-body" role="tabpanel" key={sc.short}>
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
      </div>

      <div className="lp-transcript-foot">
        <span className="lp-transcript-bar" aria-hidden="true">
          <span
            className="lp-transcript-bar-fill"
            style={{ width: `${(sc.budget / 20) * 100}%` }}
          />
        </span>
        <span>
          {sc.budget}/20 slots · {sc.latency}
        </span>
      </div>
    </div>
  );
}

export function LandingPage() {
  const { isAuthenticated, initializing } = useAuthContext();
  const navigate = useNavigate();
  const scrollRef = useRef<HTMLDivElement>(null);
  const [scrolled, setScrolled] = useState(false);
  const authed = isAuthenticated && !initializing;

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const onScroll = () => setScrolled(el.scrollTop > 28);
    onScroll();
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, []);

  const openDevPreview = () => {
    enterDevPreview();
    navigate(ROUTES.cortex);
  };

  return (
    <div ref={scrollRef} className="lp">
      <div aria-hidden="true" className="lp-backdrop" />

      <header className={`lp-nav${scrolled ? " is-scrolled" : ""}`}>
        <div className="lp-nav-inner">
          <button
            type="button"
            onClick={() => scrollRef.current?.scrollTo({ top: 0, behavior: "smooth" })}
            className="lp-brand"
            aria-label="ContextOS home"
          >
            <Logo size={24} />
            <span className="lp-brand-word">ContextOS</span>
          </button>

          <nav className="lp-nav-links" aria-label="Sections">
            {NAV_LINKS.map((link) => (
              <button
                key={link.id}
                type="button"
                onClick={() => scrollToId(link.id)}
                className="lp-nav-link"
              >
                {link.label}
              </button>
            ))}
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

      <main className="lp-main">
        {/* Hero */}
        <section className="lp-wrap lp-hero">
          <div className="lp-hero-copy">
            <h1 className="lp-h1">
              A second brain that remembers — and stays honest about forgetting.
            </h1>

            <p className="lp-lede">
              ContextOS distills documents and conversations into a living knowledge
              graph once. Every future prompt retrieves against bounded memory
              strength that fades with neglect and strengthens with use.
            </p>

            <div className="lp-hero-actions">
              {authed ? (
                <Link to={ROUTES.cortex} className="btn-orbit btn-orbit--primary">
                  Enter the Cortex
                  <Icon name="cortex" size={15} />
                </Link>
              ) : (
                <Link to={ROUTES.signup} className="btn-orbit btn-orbit--primary">
                  Start free
                  <Icon name="plus" size={15} />
                </Link>
              )}

              <button
                type="button"
                onClick={() => scrollToId("model")}
                className="btn-orbit btn-orbit--ghost"
              >
                Explore decay model
              </button>

              {import.meta.env.DEV && (
                <button
                  type="button"
                  onClick={openDevPreview}
                  className="lp-dev-link"
                >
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
            <MemoryTopography />
          </div>
        </section>

        {/* Retention model */}
        <section id="model" className="lp-section">
          <div className="lp-wrap">
            <div className="lp-sec-head">
              <h2 className="lp-h2">Strength behaves like temperature.</h2>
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
          <div className="lp-wrap lp-pipeline">
            <div className="lp-pipeline-intro">
              <h2 className="lp-h2">One pass in. Recall forever.</h2>
              <p className="lp-sec-lede">
                Instead of dumping raw text chunks into every prompt, ContextOS
                structures your knowledge once inside a single transactional
                database.
              </p>
              <blockquote className="lp-quote">
                “Extraction happens once. Retrieval is free forever.”
              </blockquote>
            </div>

            <div className="lp-pipeline-track">
              <PipelineSpine />
              <ol className="lp-steps">
                {PIPELINE.map((item) => (
                  <li key={item.step} className="lp-step">
                    <div className="lp-step-top">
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

        {/* Surfaces: alternating editorial bands, zero notched card grids */}
        <section id="surfaces" className="lp-section">
          <div className="lp-wrap">
            <div className="lp-sec-head">
              <h2 className="lp-h2">Read it as a place. Talk to it as a mind.</h2>
              <p className="lp-sec-lede">
                Cortex maps every concept spatially. Dive turns those connected
                concepts into cited, memory-aware conversations.
              </p>
            </div>

            <div className="lp-showcase-row">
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
              <div className="lp-showcase-visual lp-showcase-visual--map">
                <MiniGraph />
              </div>
            </div>

            <div className="lp-showcase-row lp-showcase-row--reverse">
              <div className="lp-showcase-visual">
                <DivePreview />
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

        {/* Engine specification ledger (no 3-column gradient-top cards) */}
        <section id="engine" className="lp-section">
          <div className="lp-wrap">
            <div className="lp-sec-head">
              <h2 className="lp-h2">Built for clarity, not bloat.</h2>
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

        {/* Deep felt-navy horizon band: live sandbox + closing invitation */}
        <DemoEntry />

        <div className="lp-horizon-cta-band">
          <div className="lp-wrap lp-closing-actions">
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
              <button
                key={link.id}
                type="button"
                onClick={() => scrollToId(link.id)}
              >
                {link.label}
              </button>
            ))}
          </nav>
        </div>
      </footer>
    </div>
  );
}
