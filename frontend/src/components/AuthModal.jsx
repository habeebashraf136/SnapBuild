import { Loader2, X, Zap } from "lucide-react";
import { useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext.jsx";

export function AuthModal({
  isOpen,
  initialMode = "login",
  onClose,
  onSuccess,
  subtitle,
}) {
  const { login, register } = useAuth();

  const [mode, setMode] = useState(initialMode);
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setError(null);
    }
  }, [initialMode, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    function onKeyDown(e) {
      if (e.key === "Escape" && !submitting) onClose?.();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, submitting, onClose]);

  if (!isOpen) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      if (mode === "register") {
        await register({ username, email, password });
      } else {
        await login({ email, password });
      }
      await onSuccess?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4 animate-fade-in">
      <div
        role="dialog"
        aria-modal="true"
        className="relative w-full max-w-[380px] rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6 shadow-[var(--shadow-modal)]"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute top-4 right-4 rounded-md p-1 text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)]"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="mb-5 flex flex-col items-start">
          <div className="mb-3 flex h-8 w-8 items-center justify-center rounded-md bg-[var(--text-primary)] text-[var(--bg)]">
            <Zap className="h-4 w-4 fill-current" />
          </div>
          <h2 className="text-[15px] font-semibold tracking-tight text-[var(--text-primary)]">
            {mode === "register" ? "Create account" : "Sign in to Snap Build"}
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
            {subtitle || "Sign in or create an account to start building."}
          </p>
        </div>

        <div className="mb-4 grid grid-cols-2 rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] p-0.5">
          <button
            type="button"
            onClick={() => {
              setMode("login");
              setError(null);
            }}
            className={`rounded-[5px] py-1.5 text-xs font-medium transition-colors ${
              mode === "login"
                ? "bg-[var(--surface)] text-[var(--text-primary)] border border-[var(--border)]"
                : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            }`}
          >
            Sign in
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("register");
              setError(null);
            }}
            className={`rounded-[5px] py-1.5 text-xs font-medium transition-colors ${
              mode === "register"
                ? "bg-[var(--surface)] text-[var(--text-primary)] border border-[var(--border)]"
                : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            }`}
          >
            Sign up
          </button>
        </div>

        {error && (
          <div className="mb-4 rounded-md border border-[var(--danger)]/30 bg-[var(--danger-muted)] px-3 py-2 text-xs text-[var(--danger)]">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === "register" && (
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--text-primary)]">
                Username
              </label>
              <input
                type="text"
                required
                minLength={2}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Alex"
                className="h-9 w-full rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-3 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none transition-colors focus:border-[var(--accent)]"
              />
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--text-primary)]">
              Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="h-9 w-full rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-3 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none transition-colors focus:border-[var(--accent)]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--text-primary)]">
              Password
            </label>
            <input
              type="password"
              required
              minLength={mode === "register" ? 6 : 1}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={
                mode === "register" ? "At least 6 characters" : "••••••••"
              }
              className="h-9 w-full rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-3 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none transition-colors focus:border-[var(--accent)]"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="mt-1 flex h-9 w-full items-center justify-center gap-2 rounded-md bg-[var(--text-primary)] px-4 text-xs font-semibold text-[var(--bg)] transition-opacity hover:opacity-90 disabled:opacity-55"
          >
            {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {mode === "register" ? "Create account" : "Sign in"}
          </button>
        </form>
      </div>
    </div>
  );
}
