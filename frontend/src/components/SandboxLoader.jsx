import { Check, Loader2 } from "lucide-react";

export function SandboxLoader({ stage = "connecting", label }) {
  const isConnected = stage === "connected";
  const text = label || (isConnected ? "Connected" : "Connecting...");

  return (
    <div className="flex h-screen flex-col items-center justify-center gap-3 bg-[var(--bg)] text-[var(--text-primary)]">
      <div
        className={`flex h-9 w-9 items-center justify-center rounded-lg border bg-[var(--surface)] transition-colors ${
          isConnected ? "border-[var(--success)]" : "border-[var(--border)]"
        }`}
      >
        {isConnected ? (
          <Check className="h-4 w-4 text-[var(--success)]" />
        ) : (
          <Loader2 className="h-4 w-4 animate-spin text-[var(--text-muted)]" />
        )}
      </div>

      <div
        className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
          isConnected
            ? "border-[var(--success)]/30 bg-[var(--success-muted)] text-[var(--success)]"
            : "border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)]"
        }`}
      >
        <span
          className={`h-1.5 w-1.5 rounded-full ${
            isConnected
              ? "bg-[var(--success)]"
              : "animate-pulse bg-[var(--text-muted)]"
          }`}
        />
        <span>{text}</span>
      </div>
    </div>
  );
}
