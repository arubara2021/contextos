import { useEffect, useRef, useState } from "react";
import { useDemo } from "../../hooks/useDemo";
import { enterDevPreview } from "../../api";
import { ROUTES } from "../../constants";
import { Icon } from "../shared/Icon";
import { Button } from "../shared/Button";
import { HorizonSeam, MemoryAperture } from "./Schematics";

const FEATURES = [
  {
    title: "Upload once",
    body: "PDF, DOCX, markdown, notes and code are parsed and distilled a single time.",
  },
  {
    title: "Chat with memory",
    body: "Relevant memories are injected before the answer forms, with a visible trace.",
  },
  {
    title: "Watch it wire",
    body: "Concepts become nodes, definitions become edges, strength becomes temperature.",
  },
];

export function DemoEntry() {
  const { launchSandbox, minting, error } = useDemo();
  const [launched, setLaunched] = useState(false);
  const redirectRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (redirectRef.current !== null) {
        window.clearTimeout(redirectRef.current);
      }
    };
  }, []);

  const handleLaunch = async () => {
    if (minting || launched) return;
    try {
      const success = await launchSandbox();
      if (success) {
        setLaunched(true);
        redirectRef.current = window.setTimeout(() => {
          window.location.replace(ROUTES.cortex);
        }, 700);
      }
    } catch {
      setLaunched(false);
    }
  };

  const status = minting
    ? "Provisioning workspace"
    : launched
      ? "Entering Cortex"
      : "Shared public sandbox";

  return (
    <section id="demo" className="lp-horizon-band">
      <HorizonSeam fill="#020d24" className="lp-horizon-top" />

      <div className="lp-horizon-inner">
        <div className="lp-wrap lp-sandbox">
          <div className="lp-sandbox-copy">
            <h2 className="lp-h2 lp-h2--inv">
              Try a real second brain. No signup required.
            </h2>
            <p className="lp-sandbox-lede">
              A live, disposable ContextOS workspace—not a static mock. Upload a
              paper, query it, and watch concepts wire and decay in real time before
              the space expires automatically.
            </p>

            <ul className="lp-sandbox-list">
              {FEATURES.map((feature) => (
                <li key={feature.title}>
                  <strong>{feature.title}</strong>
                  <span>{feature.body}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="lp-sandbox-action">
            <div className="lp-sandbox-head">
              <span className="lp-sandbox-status">
                <span className="lp-sandbox-dot" aria-hidden="true" />
                {status}
              </span>
              <span className="lp-sandbox-exp">Auto-expires</span>
            </div>

            <MemoryAperture />

            <div className="lp-sandbox-buttons">
              <Button
                type="button"
                variant="primary"
                block
                loading={minting}
                disabled={launched}
                icon={
                  !minting && !launched ? (
                    <Icon name="spark" size={15} />
                  ) : launched ? (
                    <Icon name="check" size={15} />
                  ) : undefined
                }
                onClick={() => void handleLaunch()}
                className="lp-sandbox-primary"
              >
                {minting
                  ? "Igniting sandbox…"
                  : launched
                    ? "Entering…"
                    : "Launch live sandbox"}
              </Button>

              {import.meta.env.DEV && (
                <button
                  type="button"
                  onClick={() => {
                    enterDevPreview();
                    window.location.replace(ROUTES.cortex);
                  }}
                  className="lp-sandbox-secondary"
                >
                  <Icon name="graph" size={14} />
                  Explore local preview
                </button>
              )}
            </div>

            {error && (
              <p role="alert" className="lp-sandbox-msg is-error">
                {error}
              </p>
            )}
            {launched && !error && (
              <p className="lp-sandbox-msg is-ok">Sandbox ignited. Entering Cortex…</p>
            )}
          </div>
        </div>

        {/* Seamless closing invitation on the same deep felt horizon */}
        <div className="lp-wrap lp-closing-open">
          <div className="lp-closing-rule" aria-hidden="true" />
          <h2 className="lp-closing-title">
            Give your AI a memory that ages honestly.
          </h2>
          <p className="lp-closing-copy">
            Inspect every memory trace openly and stop feeding the same documents
            back into every prompt.
          </p>
        </div>
      </div>
    </section>
  );
}
