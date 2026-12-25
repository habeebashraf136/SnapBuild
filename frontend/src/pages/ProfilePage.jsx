import {
  ArrowLeft,
  FolderGit2,
  LogOut,
  Mail,
  ShieldCheck,
  User as UserIcon,
  Zap,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { authApi, projectsApi } from "../api/client.js";
import { ThemeToggle } from "../components/ThemeToggle.jsx";
import { useAuth } from "../context/AuthContext.jsx";

export function ProfilePage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [projectCount, setProjectCount] = useState(null);
  const [usage, setUsage] = useState(null);

  useEffect(() => {
    projectsApi
      .list()
      .then((data) => setProjectCount((data.projects || []).length))
      .catch(() => setProjectCount(null));
    authApi
      .usage()
      .then((data) => setUsage(data))
      .catch(() => setUsage(null));
  }, []);

  async function handleLogout() {
    await logout();
    navigate("/");
  }

  const initial = (user?.username?.[0] || user?.email?.[0] || "U").toUpperCase();

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text-primary)]">
      <header className="sticky top-0 z-20 flex h-12 items-center justify-between border-b border-[var(--border)] bg-[var(--surface)] px-4">
        <Link
          to="/"
          className="inline-flex h-7 items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-2.5 text-xs font-medium text-[var(--text-primary)] transition-opacity hover:opacity-85"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Projects
        </Link>
        <ThemeToggle />
      </header>

      <div className="mx-auto max-w-xl px-4 py-10">
        <div className="overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--surface)]">
          {/* Profile Header */}
          <div className="flex items-center justify-between gap-4 border-b border-[var(--border)] px-5 py-5">
            <div className="flex min-w-0 items-center gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-elevated)] text-sm font-semibold text-[var(--text-primary)]">
                {initial}
              </div>
              <div className="min-w-0">
                <h1 className="truncate text-[15px] font-semibold tracking-tight text-[var(--text-primary)]">
                  {user?.username}
                </h1>
                <p className="text-xs text-[var(--text-muted)]">
                  Account &amp; usage details
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-3 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--danger)]/40 hover:bg-[var(--danger-muted)] hover:text-[var(--danger)]"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </button>
          </div>

          {/* Account Details */}
          <div className="divide-y divide-[var(--border)] px-5">
            <div className="flex items-center justify-between py-3.5">
              <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
                <UserIcon className="h-3.5 w-3.5" />
                <span>Username</span>
              </div>
              <span className="text-[13px] font-medium text-[var(--text-primary)]">
                {user?.username}
              </span>
            </div>

            <div className="flex items-center justify-between py-3.5">
              <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
                <Mail className="h-3.5 w-3.5" />
                <span>Email</span>
              </div>
              <span className="text-[13px] text-[var(--text-primary)]">
                {user?.email}
              </span>
            </div>

            <div className="flex items-center justify-between py-3.5">
              <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
                <FolderGit2 className="h-3.5 w-3.5" />
                <span>Projects</span>
              </div>
              <span className="font-mono text-xs text-[var(--text-primary)]">
                {projectCount === null ? "—" : projectCount}
              </span>
            </div>

            <div className="flex items-center justify-between gap-4 py-3.5">
              <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Account ID</span>
              </div>
              <span className="truncate font-mono text-xs text-[var(--text-muted)]">
                {user?.id}
              </span>
            </div>

            <div className="flex items-center justify-between gap-4 py-3.5">
              <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
                <Zap className="h-3.5 w-3.5 text-[var(--warning)]" />
                <span>Credits remaining</span>
              </div>
              <span className="font-mono text-[13px] font-semibold text-[var(--text-primary)]">
                {usage?.creditsBalance ?? user?.credits_balance ?? "—"}
              </span>
            </div>

            <div className="flex items-center justify-between gap-4 py-3.5">
              <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
                <Zap className="h-3.5 w-3.5" />
                <span>Credits used</span>
              </div>
              <span className="font-mono text-[13px] text-[var(--text-muted)]">
                {usage?.creditsUsed ?? user?.credits_used ?? 0}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
