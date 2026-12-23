import {
  LayoutGrid,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  SquarePen,
  Trash2,
  Loader2,
} from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";

function SnapBuildMark() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-5 w-5 shrink-0"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="snapBuildMark" x1="0" y1="0" x2="24" y2="24">
          <stop offset="0%" stopColor="#FF6B9A" />
          <stop offset="50%" stopColor="#FF5277" />
          <stop offset="100%" stopColor="#7C5CFF" />
        </linearGradient>
      </defs>
      <path
        d="M13 2L4.5 13h6l-1 9L19.5 11h-6l-.5-9z"
        fill="url(#snapBuildMark)"
      />
    </svg>
  );
}

export function ProjectSidebar({
  projects = [],
  loading = false,
  deletingId = null,
  onDelete,
  collapsed = false,
  onToggleCollapse,
  mobileOpen = false,
  onCloseMobile,
}) {
  const { user, logout } = useAuth();
  const { projectId: activeProjectId } = useParams();
  const navigate = useNavigate();
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");

  async function handleLogout() {
    await logout();
    onCloseMobile?.();
    navigate("/");
  }

  const initial = (user?.username?.[0] || user?.email?.[0] || "U").toUpperCase();

  const filteredProjects = query.trim()
    ? projects.filter((p) =>
        p.title?.toLowerCase().includes(query.trim().toLowerCase())
      )
    : projects;

  if (collapsed) {
    return (
      <aside className="hidden h-screen w-14 shrink-0 flex-col items-center justify-between border-r border-white/[0.06] bg-[#111113] py-3 md:flex">
        <div className="flex flex-col items-center gap-3">
          <button
            type="button"
            onClick={onToggleCollapse}
            title="Expand sidebar"
            className="rounded-lg p-2 text-zinc-400 transition hover:bg-white/[0.06] hover:text-zinc-100"
          >
            <PanelLeftOpen className="h-4 w-4" />
          </button>

          <Link
            to="/"
            title="New project"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/[0.08] bg-[#1A1A1F] text-zinc-200 transition hover:bg-white/[0.08] hover:text-white"
          >
            <SquarePen className="h-4 w-4" />
          </Link>
        </div>

        {user && (
          <div className="flex flex-col items-center gap-2">
            <Link
              to="/profile"
              title="Profile"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FF4D8D] text-xs font-semibold text-white shadow-sm transition hover:brightness-110"
            >
              {initial}
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              title="Sign out"
              className="rounded-lg p-2 text-zinc-400 transition hover:bg-white/[0.06] hover:text-zinc-100"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        )}
      </aside>
    );
  }

  const sidebarContent = (
    <div className="flex h-full w-60 flex-col border-r border-white/[0.06] bg-[#111113]">
      {/* Top Logo + Collapse */}
      <div className="flex h-12 shrink-0 items-center justify-between px-3.5">
        <Link
          to="/"
          onClick={onCloseMobile}
          className="flex items-center gap-2 font-semibold tracking-tight text-zinc-100"
        >
          <SnapBuildMark />
          <span className="text-sm font-semibold">Snap Build</span>
        </Link>

        {onToggleCollapse && (
          <button
            type="button"
            onClick={onToggleCollapse}
            title="Collapse sidebar"
            className="hidden rounded-lg p-1.5 text-zinc-500 transition hover:bg-white/[0.06] hover:text-zinc-200 md:inline-flex"
          >
            <PanelLeftClose className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Workspace Pill */}
      {user && (
        <div className="px-2.5 pb-2">
          <Link
            to="/profile"
            onClick={onCloseMobile}
            className="flex items-center gap-2.5 rounded-xl border border-white/[0.08] bg-[#18181C] px-2.5 py-2 text-xs font-medium text-zinc-100 transition hover:border-white/[0.15] hover:bg-[#1E1E24]"
          >
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[#FF4D8D] text-[11px] font-bold text-white">
              {initial}
            </span>
            <span className="truncate">{user.username}&apos;s Snap Build</span>
          </Link>
        </div>
      )}

      {/* Primary Sidebar Navigation */}
      <nav className="space-y-0.5 px-2.5 pb-3">
        <Link
          to="/"
          onClick={onCloseMobile}
          className="flex items-center gap-2.5 rounded-lg bg-white/[0.07] px-2.5 py-2 text-xs font-medium text-white transition hover:bg-white/[0.1]"
        >
          <SquarePen className="h-3.5 w-3.5 text-zinc-300" />
          <span>New</span>
        </Link>

        {user && (
          <button
            type="button"
            onClick={() => {
              setSearchOpen((v) => !v);
              setQuery("");
            }}
            className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-zinc-400 transition hover:bg-white/[0.05] hover:text-zinc-100"
          >
            <Search className="h-3.5 w-3.5" />
            <span>Search</span>
          </button>
        )}

        <Link
          to="/"
          onClick={onCloseMobile}
          className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-zinc-400 transition hover:bg-white/[0.05] hover:text-zinc-100"
        >
          <LayoutGrid className="h-3.5 w-3.5" />
          <span>Projects</span>
        </Link>
      </nav>

      {searchOpen && user && (
        <div className="px-2.5 pb-2">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter projects..."
            autoFocus
            className="w-full rounded-lg border border-white/[0.08] bg-[#18181C] px-2.5 py-1.5 text-xs text-zinc-100 placeholder-zinc-500 outline-none focus:border-white/20"
          />
        </div>
      )}

      {/* Projects History */}
      <div className="flex-1 overflow-y-auto px-2.5 py-1">
        <div className="px-2.5 pb-1.5 text-[11px] font-medium text-zinc-500">
          Projects
        </div>

        {!user ? (
          <div className="mx-1 rounded-xl border border-white/[0.06] bg-[#16161A] p-3 text-xs leading-relaxed text-zinc-400">
            Sign in from the top bar to save your projects and revisit your
            workspace history.
          </div>
        ) : loading ? (
          <div className="flex h-20 items-center justify-center">
            <Loader2 className="h-4 w-4 animate-spin text-zinc-400" />
          </div>
        ) : filteredProjects.length === 0 ? (
          <p className="px-2.5 py-3 text-xs text-zinc-500">
            {query ? "No matching projects" : "No projects yet"}
          </p>
        ) : (
          <ul className="space-y-0.5">
            {filteredProjects.map((project) => {
              const isActive = project.id === activeProjectId;
              const badgeLetter = (project.title?.[0] || "P").toUpperCase();
              return (
                <li key={project.id}>
                  <Link
                    to={`/project/${project.id}`}
                    title={project.title}
                    onClick={onCloseMobile}
                    className={`group flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-xs transition ${
                      isActive
                        ? "bg-white/[0.08] font-medium text-white"
                        : "text-zinc-300 hover:bg-white/[0.05] hover:text-white"
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded border border-white/[0.08] bg-[#1C1C22] text-[10px] font-medium text-zinc-400">
                        {badgeLetter}
                      </span>
                      <span className="truncate">{project.title}</span>
                    </div>

                    {onDelete && (
                      <button
                        type="button"
                        onClick={(e) => onDelete(e, project.id)}
                        disabled={deletingId === project.id}
                        title="Delete project"
                        className="shrink-0 rounded p-1 text-zinc-500 opacity-0 transition hover:bg-white/[0.08] hover:text-rose-400 group-hover:opacity-100 disabled:opacity-50"
                      >
                        {deletingId === project.id ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Trash2 className="h-3 w-3" />
                        )}
                      </button>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Bottom Profile Avatar + Sign Out */}
      {user && (
        <div className="flex shrink-0 items-center justify-between border-t border-white/[0.06] px-3 py-2.5">
          <Link
            to="/profile"
            onClick={onCloseMobile}
            title="Profile"
            className="flex items-center gap-2.5 rounded-lg p-1 transition hover:bg-white/[0.05]"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#FF4D8D] text-xs font-semibold text-white">
              {initial}
            </span>
            <span className="text-xs font-medium text-zinc-300">
              {user.username}
            </span>
          </Link>

          <button
            type="button"
            onClick={handleLogout}
            title="Sign out"
            className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-white/[0.06] hover:text-zinc-100"
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );

  return (
    <>
      <aside className="hidden h-screen shrink-0 md:block">
        {sidebarContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 h-full">{sidebarContent}</aside>
        </div>
      )}
    </>
  );
}
