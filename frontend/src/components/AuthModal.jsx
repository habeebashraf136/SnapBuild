import { Loader2, Sparkles, X } from "lucide-react";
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 px-4 backdrop-blur-md animate-fade-in">
      <div className="relative w-full max-w-md">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-1 rounded-3xl bg-gradient-to-r from-[#FF5D8F]/20 via-[#8B5CF6]/15 to-transparent blur-2xl"
        />

        <div className="relative rounded-2xl border border-white/[0.08] bg-[#111116]/95 p-7 shadow-2xl backdrop-blur-xl">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="absolute top-4 right-4 rounded-lg p-1.5 text-zinc-400 transition-all duration-200 ease-out hover:bg-white/[0.06] hover:text-zinc-100"
          >
            <X className="h-4 w-4" />
          </button>

          <div className="mb-6 flex flex-col items-center text-center">
            <div className="mb-3.5 flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#FF5D8F] to-[#8B5CF6] text-white shadow-lg shadow-[#FF5D8F]/20">
              <Sparkles className="h-5 w-5" />
            </div>
            <h2 className="text-lg font-semibold tracking-tight text-white">
              {mode === "register" ? "Create your account" : "Sign in to continue"}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-zinc-400">
              {subtitle ||
                "Sign in or create a free account to start building your app."}
            </p>
          </div>

          <div className="mb-5 grid grid-cols-2 rounded-xl border border-white/[0.08] bg-[#09090B] p-1">
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setError(null);
              }}
              className={`rounded-lg py-1.5 text-xs font-medium transition-all duration-200 ease-out ${
                mode === "login"
                  ? "bg-[#18181F] text-white shadow-sm"
                  : "text-zinc-400 hover:text-zinc-200"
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
              className={`rounded-lg py-1.5 text-xs font-medium transition-all duration-200 ease-out ${
                mode === "register"
                  ? "bg-[#18181F] text-white shadow-sm"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              Sign up
            </button>
          </div>

          {error && (
            <div className="mb-4 rounded-xl border border-rose-500/30 bg-rose-950/30 px-3.5 py-2.5 text-xs text-rose-300">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === "register" && (
              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                  Username
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Alex"
                  className="w-full rounded-xl border border-white/[0.08] bg-[#18181F] px-3.5 py-2.5 text-sm text-zinc-100 placeholder-zinc-500 outline-none transition-all duration-200 ease-out focus:border-[#FF5D8F]/60 focus:ring-2 focus:ring-[#FF5D8F]/20"
                />
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-white/[0.08] bg-[#18181F] px-3.5 py-2.5 text-sm text-zinc-100 placeholder-zinc-500 outline-none transition-all duration-200 ease-out focus:border-[#FF5D8F]/60 focus:ring-2 focus:ring-[#FF5D8F]/20"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">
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
                className="w-full rounded-xl border border-white/[0.08] bg-[#18181F] px-3.5 py-2.5 text-sm text-zinc-100 placeholder-zinc-500 outline-none transition-all duration-200 ease-out focus:border-[#FF5D8F]/60 focus:ring-2 focus:ring-[#FF5D8F]/20"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#FF5D8F] to-[#8B5CF6] px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-[#FF5D8F]/20 transition-all duration-200 ease-out hover:brightness-110 disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {mode === "register"
                ? "Create account & continue"
                : "Sign in & continue"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
