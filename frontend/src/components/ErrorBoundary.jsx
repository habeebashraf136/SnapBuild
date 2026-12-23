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
        <div className="flex min-h-screen flex-col items-center justify-center bg-[#09090B] px-4 text-center text-zinc-100">
          <div className="max-w-md rounded-2xl border border-white/[0.08] bg-[#111116] p-6 shadow-2xl">
            <h2 className="text-base font-semibold text-white">
              Something went wrong
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-zinc-400">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.assign("/")}
              className="mt-5 rounded-xl bg-zinc-100 px-4 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-white"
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

