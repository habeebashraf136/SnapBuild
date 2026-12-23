import { LogOut, Sparkles } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";

export function Navbar({ onOpenAuth }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate("/");
  }

  return (
    <header className="sticky top-0 z-30 border-b border-zinc-800/70 bg-zinc-950/75 backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link
          to="/"
          className="flex items-center gap-2.5 font-semibold tracking-tight text-zinc-100"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-cyan-500 to-indigo-600 text-white shadow-sm shadow-cyan-500/20">
            <Sparkles className="h-4 w-4" />
          </span>
          <span>Snap Build</span>
          <span className="rounded-md border border-zinc-800 bg-zinc-900 px-1.5 py-0.5 text-[10px] font-medium text-zinc-400">
            v1
          </span>
        </Link>

        {user ? (
          <div className="flex items-center gap-3">
            <span className="hidden text-xs font-medium text-zinc-400 sm:inline">
              {user.username}
            </span>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-zinc-700 hover:bg-zinc-800 hover:text-white"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            {onOpenAuth ? (
              <>
                <button
                  type="button"
                  onClick={() => onOpenAuth("login")}
                  className="rounded-lg px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:bg-zinc-900 hover:text-white"
                >
                  Sign in
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAuth("register")}
                  className="rounded-lg bg-gradient-to-r from-cyan-500 to-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white shadow-sm shadow-cyan-500/20 transition hover:from-cyan-400 hover:to-indigo-500"
                >
                  Get started
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-lg px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:bg-zinc-900 hover:text-white"
                >
                  Sign in
                </Link>
                <Link
                  to="/register"
                  className="rounded-lg bg-gradient-to-r from-cyan-500 to-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white shadow-sm shadow-cyan-500/20 transition hover:from-cyan-400 hover:to-indigo-500"
                >
                  Get started
                </Link>
              </>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
