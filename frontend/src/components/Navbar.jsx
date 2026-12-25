import { LogOut, Zap } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { ThemeToggle } from "./ThemeToggle.jsx";

export function Navbar({ onOpenAuth }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate("/");
  }

  return (
    <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--surface)]">
      <div className="mx-auto flex h-12 max-w-6xl items-center justify-between px-4">
        <Link
          to="/"
          className="flex items-center gap-2 text-sm font-semibold tracking-tight text-[var(--text-primary)]"
        >
          <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[var(--text-primary)] text-[var(--bg)]">
            <Zap className="h-3.5 w-3.5 fill-current" />
          </span>
          <span>Snap Build</span>
        </Link>

        <div className="flex items-center gap-2">
          <ThemeToggle />

          {user ? (
            <>
              <span className="hidden text-xs font-medium text-[var(--text-muted)] sm:inline">
                {user.username}
              </span>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex h-7 items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-2.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:opacity-85"
              >
                <LogOut className="h-3 w-3" />
                Sign out
              </button>
            </>
          ) : onOpenAuth ? (
            <>
              <button
                type="button"
                onClick={() => onOpenAuth("login")}
                className="inline-flex h-7 items-center rounded-md px-2.5 text-xs font-medium text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)]"
              >
                Sign in
              </button>
              <button
                type="button"
                onClick={() => onOpenAuth("register")}
                className="inline-flex h-7 items-center rounded-md bg-[var(--text-primary)] px-3 text-xs font-medium text-[var(--bg)] transition-opacity hover:opacity-90"
              >
                Get started
              </button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="inline-flex h-7 items-center rounded-md px-2.5 text-xs font-medium text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)]"
              >
                Sign in
              </Link>
              <Link
                to="/register"
                className="inline-flex h-7 items-center rounded-md bg-[var(--text-primary)] px-3 text-xs font-medium text-[var(--bg)] transition-opacity hover:opacity-90"
              >
                Get started
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
