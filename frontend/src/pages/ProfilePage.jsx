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
    <div className="min-h-screen bg-[#09090B] px-4 py-10 text-zinc-100 sm:px-6">
      <div className="mx-auto max-w-xl">
        <Link
          to="/"
          className="mb-6 inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#111116] px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-white/[0.15] hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Projects
        </Link>

        <div className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#111116] shadow-2xl">
          {/* Profile Header */}
          <div className="flex items-center justify-between border-b border-white/[0.08] px-6 py-6">
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-full border border-white/[0.12] bg-[#18181F] text-xl font-semibold text-white">
                {initial}
              </div>
              <div>
                <h1 className="text-lg font-semibold tracking-tight text-white">
                  {user?.username}
                </h1>
                <p className="mt-0.5 text-xs text-zinc-400">
                  Account &amp; Profile Details
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.08] bg-[#18181F] px-3.5 py-2 text-xs font-medium text-zinc-200 transition hover:border-rose-500/30 hover:bg-rose-950/30 hover:text-rose-200"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </button>
          </div>

          {/* Account Details */}
          <div className="divide-y divide-white/[0.06] px-6">
            <div className="flex items-center justify-between py-4">
              <div className="flex items-center gap-2.5 text-xs text-zinc-400">
                <UserIcon className="h-4 w-4 text-zinc-500" />
                <span>Username</span>
              </div>
              <span className="text-sm font-medium text-zinc-100">
                {user?.username}
              </span>
            </div>

            <div className="flex items-center justify-between py-4">
              <div className="flex items-center gap-2.5 text-xs text-zinc-400">
                <Mail className="h-4 w-4 text-zinc-500" />
                <span>Email</span>
              </div>
              <span className="text-sm text-zinc-200">{user?.email}</span>
            </div>

            <div className="flex items-center justify-between py-4">
              <div className="flex items-center gap-2.5 text-xs text-zinc-400">
                <FolderGit2 className="h-4 w-4 text-zinc-500" />
                <span>Projects</span>
              </div>
              <span className="font-mono text-sm text-zinc-200">
                {projectCount === null ? "—" : projectCount}
              </span>
            </div>

            <div className="flex items-center justify-between gap-4 py-4">
              <div className="flex items-center gap-2.5 text-xs text-zinc-400">
                <ShieldCheck className="h-4 w-4 text-zinc-500" />
                <span>Account ID</span>
              </div>
              <span className="truncate font-mono text-xs text-zinc-400">
                {user?.id}
              </span>
            </div>

            <div className="flex items-center justify-between gap-4 py-4">
              <div className="flex items-center gap-2.5 text-xs text-zinc-400">
                <Zap className="h-4 w-4 text-amber-400" />
                <span>Credits Remaining</span>
              </div>
              <span className="font-mono text-sm font-semibold text-zinc-100">
                {usage?.creditsBalance ?? user?.credits_balance ?? "—"}
              </span>
            </div>

            <div className="flex items-center justify-between gap-4 py-4">
              <div className="flex items-center gap-2.5 text-xs text-zinc-400">
                <Zap className="h-4 w-4 text-zinc-500" />
                <span>Credits Used</span>
              </div>
              <span className="font-mono text-sm text-zinc-300">
                {usage?.creditsUsed ?? user?.credits_used ?? 0}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

