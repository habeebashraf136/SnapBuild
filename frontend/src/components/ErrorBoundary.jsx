import { Component } from "react";

export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      message: error?.message || "An unexpected UI error occurred.",
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--bg)] px-4 text-center text-[var(--text-primary)]">
          <div className="w-full max-w-sm rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6">
            <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">
              Something went wrong
            </h2>
            <p className="mt-1.5 text-[13px] leading-relaxed text-[var(--text-muted)]">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.assign("/")}
              className="mt-4 inline-flex h-8 items-center rounded-md bg-[var(--text-primary)] px-3.5 text-xs font-medium text-[var(--bg)] transition-opacity hover:opacity-90"
            >
              Return to Home
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
