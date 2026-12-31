import { Component, type ErrorInfo, type ReactNode } from "react";
import { Button } from "./Button";
import { Icon } from "./Icon";
import { Logo } from "./Logo";

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  stack: string;
  copied: boolean;
  faultAt: number;
  now: number;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  private tick: ReturnType<typeof setInterval> | null = null;

  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      stack: "",
      copied: false,
      faultAt: 0,
      now: 0,
    };
  }

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    this.setState({
      stack: info.componentStack ?? "",
      faultAt: Date.now(),
      now: Date.now(),
    });
    // eslint-disable-next-line no-console
    console.error("[ContextOS] UI fault boundary caught error", error, info);
    if (this.tick) clearInterval(this.tick);
    this.tick = setInterval(() => this.setState({ now: Date.now() }), 1000);
  }

  componentWillUnmount() {
    if (this.tick) clearInterval(this.tick);
  }

  private clearCache = () => {
    try {
      if (typeof caches !== "undefined") {
        caches.keys().then((keys) => keys.forEach((key) => caches.delete(key)));
      }
    } catch {
      /* cache API unavailable */
    }
    try {
      localStorage.clear();
    } catch {
      /* storage unavailable */
    }
    try {
      sessionStorage.clear();
    } catch {
      /* storage unavailable */
    }
  };

  private goHome = () => {
    this.clearCache();
    window.location.replace("/");
  };

  private retry = () => {
    if (this.tick) clearInterval(this.tick);
    this.setState({ hasError: false, error: null, stack: "", copied: false, faultAt: 0 });
  };

  private wipeOnly = () => {
    this.clearCache();
    window.location.reload();
  };

  private copyReport = async () => {
    const { error, stack } = this.state;
    const text = `${error?.name ?? "Error"}: ${error?.message ?? ""}\n${stack}`.trim();
    try {
      await navigator.clipboard.writeText(text);
      this.setState({ copied: true });
      window.setTimeout(() => this.setState({ copied: false }), 1600);
    } catch {
      /* clipboard unavailable */
    }
  };

  render() {
    if (!this.state.hasError) return this.props.children;

    const { error, stack, copied, faultAt, now } = this.state;
    const elapsed = faultAt ? Math.floor((now - faultAt) / 1000) : 0;
    const code = (error?.name ?? "ERR").toUpperCase().slice(0, 8) || "ERR";

    return (
      <div className="err-page">
        <div className="err-atmosphere" aria-hidden="true" />

        <header className="err-top">
          <button
            type="button"
            onClick={this.goHome}
            className="err-brand"
            aria-label="ContextOS home"
          >
            <Logo size={30} animated={false} />
            <span className="err-brand-word">
              Context<span>OS</span>
            </span>
          </button>
          <span className="err-code" role="status">
            <span className="err-code-dot" aria-hidden="true" />
            {code} · +{elapsed}s
          </span>
        </header>

        <main className="err-main">
          <section className="err-copy">
            <p className="err-kicker">Interface recovery</p>
            <h1 className="err-title">
              The lamp flickered. <em>The archive held.</em>
            </h1>
            <p className="err-lede">
              A component threw an unexpected render error. Your stored
              documents and memories remain intact. Retry this view, or return
              to the home screen with a fresh session state.
            </p>

            <div className="err-actions">
              <Button variant="primary" onClick={this.goHome}>
                Return home
                <Icon name="chevron" size={15} className="-rotate-90" />
              </Button>
              <Button
                variant="ghost"
                onClick={this.retry}
                icon={<Icon name="refresh" size={14} />}
              >
                Retry this page
              </Button>
            </div>

            <button
              type="button"
              onClick={this.wipeOnly}
              className="err-wipe"
            >
              <span className="err-wipe-dot" aria-hidden="true" />
              Clear local cache &amp; reload
            </button>
          </section>

          <section className="err-slip" aria-label="Diagnostic report">
            <div className="err-slip-head">
              <span className="err-slip-label">
                <i aria-hidden="true" />
                Diagnostic report
              </span>
              <button
                type="button"
                onClick={this.copyReport}
                className="err-copy-btn"
              >
                <Icon name={copied ? "check" : "copy"} size={12} />
                {copied ? "Copied" : "Copy"}
              </button>
            </div>
            <div className="err-slip-body">
              <p className="err-msg">
                {error?.message ?? "An unknown error was caught by the boundary."}
              </p>
              {stack && (
                <pre className="err-stack">{stack.trim()}</pre>
              )}
            </div>
          </section>
        </main>
      </div>
    );
  }
}
