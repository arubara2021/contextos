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
      <div className="relative min-h-[100dvh] overflow-y-auto bg-void text-bone">
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 opacity-70"
          style={{ background: "var(--ambient-bg)" }}
        />

        <header className="relative z-10 mx-auto flex max-w-[1180px] items-center justify-between px-5 py-5 sm:px-9 sm:py-6">
          <button
            type="button"
            onClick={this.goHome}
            className="inline-flex min-h-[44px] items-center gap-2.5 transition-opacity hover:opacity-80"
            aria-label="ContextOS home"
          >
            <Logo size={28} animated={false} />
            <span className="font-display text-[18px] font-semibold tracking-[-0.02em] text-bone">
              Context<span className="text-ember">OS</span>
            </span>
          </button>
          <div className="inline-flex items-center gap-2 rounded-full border border-line-strong bg-coal/90 px-3 py-1.5 shadow-soft">
            <span className="h-2 w-2 rounded-full bg-flare" />
            <span className="font-mono text-[12px]  tracking-[0.01em] text-stone tabular-nums">
              {code} · +{elapsed}s
            </span>
          </div>
        </header>

        <main className="relative z-10 mx-auto grid w-full max-w-[1180px] items-center gap-10 px-5 pb-20 pt-6 sm:px-9 lg:grid-cols-[1.05fr_0.95fr] lg:gap-14 lg:pt-12">
          <section>
            <p className="mb-3 font-mono text-[12px] font-medium  tracking-[0.01em] text-flare">
              Interface Recovery
            </p>
            <h1 className="font-display text-[clamp(2.25rem,5vw,3.75rem)] font-semibold leading-[1.04] tracking-[-0.03em] text-bone">
              Something interrupted the view.
            </h1>
            <p className="mt-5 max-w-[46ch] text-[15.5px] leading-relaxed text-stone">
              A component threw an unexpected render error. Your stored documents and memories remain
              intact. Retry this view or return to the home screen with a fresh session state.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Button variant="primary" onClick={this.goHome}>
                Return home
                <Icon name="chevron" size={15} className="-rotate-90" />
              </Button>
              <Button variant="ghost" onClick={this.retry} icon={<Icon name="refresh" size={14} />}>
                Retry this page
              </Button>
            </div>

            <button
              type="button"
              onClick={this.wipeOnly}
              className="mt-5 inline-flex min-h-[44px] items-center gap-2 font-mono text-[12px]  tracking-[0.01em] text-faint transition-colors hover:text-ember"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-faint" />
              Clear local cache &amp; reload
            </button>
          </section>

          <section className="relative overflow-hidden rounded-2xl border border-line-strong bg-coal/95 shadow-lift backdrop-blur-md">
            <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
              <div className="flex items-center gap-2.5">
                <span className="h-2 w-2 rounded-full bg-flare" />
                <span className="font-mono text-[12px] font-medium  tracking-[0.01em] text-stone">
                  Diagnostic report
                </span>
              </div>
              <button
                type="button"
                onClick={this.copyReport}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-line-strong bg-soot/80 px-3 py-1 font-mono text-[12px]  tracking-[0.01em] text-stone transition-colors hover:text-bone"
              >
                <Icon name={copied ? "check" : "copy"} size={12} />
                {copied ? "Copied" : "Copy"}
              </button>
            </div>
            <div className="max-h-[44vh] overflow-y-auto overscroll-contain px-5 py-4">
              <p className="text-[13.5px] font-medium leading-relaxed text-bone">
                {error?.message ?? "An unknown error was caught by the boundary."}
              </p>
              {stack && (
                <pre className="mt-4 whitespace-pre-wrap break-words rounded-xl border border-line bg-soot/70 p-3.5 font-mono text-[12px] leading-relaxed text-stone">
                  {stack.trim()}
                </pre>
              )}
            </div>
          </section>
        </main>
      </div>
    );
  }
}
