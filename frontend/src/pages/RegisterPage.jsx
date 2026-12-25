import { ArrowLeft, Loader2, Zap } from "lucide-react";
import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { ThemeToggle } from "../components/ThemeToggle.jsx";
import { useAuth } from "../context/AuthContext.jsx";

export function RegisterPage() {
  const { user, register } = useAuth();
  const navigate = useNavigate();

  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  if (user) {
    return <Navigate to="/" replace />;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await register({ username, email, password });
      navigate("/");
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center bg-[var(--bg)] px-4">
      <div className="absolute top-4 right-4">
        <ThemeToggle />
      </div>

      <div className="w-full max-w-[380px] rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6 shadow-[var(--shadow-modal)] animate-fade-in">
        <Link
          to="/"
          className="mb-5 inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to home
        </Link>

        <div className="mb-5 flex flex-col items-start">
          <div className="mb-3 flex h-8 w-8 items-center justify-center rounded-md bg-[var(--text-primary)] text-[var(--bg)]">
            <Zap className="h-4 w-4 fill-current" />
          </div>
          <h1 className="text-[20px] font-semibold leading-7 tracking-tight text-[var(--text-primary)]">
            Create account
          </h1>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            Start building web apps with Snap Build
          </p>
        </div>

        <div className="mb-4 grid grid-cols-2 rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] p-0.5">
          <Link
            to="/login"
            className="rounded-[5px] py-1.5 text-center text-xs font-medium text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)]"
          >
            Sign in
          </Link>
          <span className="rounded-[5px] border border-[var(--border)] bg-[var(--surface)] py-1.5 text-center text-xs font-medium text-[var(--text-primary)]">
            Sign up
          </span>
        </div>

        {error && (
          <div className="mb-4 rounded-md border border-[var(--danger)]/30 bg-[var(--danger-muted)] px-3 py-2 text-xs text-[var(--danger)]">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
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
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
              className="h-9 w-full rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-3 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none transition-colors focus:border-[var(--accent)]"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex h-9 w-full items-center justify-center gap-2 rounded-md bg-[var(--text-primary)] px-4 text-xs font-semibold text-[var(--bg)] transition-opacity hover:opacity-90 disabled:opacity-55"
          >
            {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Create account
          </button>
        </form>

        <p className="mt-4 text-center text-xs text-[var(--text-muted)]">
          Already have an account?{" "}
          <Link
            to="/login"
            className="font-medium text-[var(--accent)] hover:text-[var(--accent-hover)]"
          >
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
