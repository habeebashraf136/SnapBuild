import {
  LayoutGrid,
  Loader2,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  SquarePen,
  Trash2,
  Zap,
} from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";

function BrandMark() {
  return (
    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[var(--text-primary)] text-[var(--bg)]">
      <Zap className="h-3.5 w-3.5 fill-current" />
    </span>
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
      <aside className="hidden h-screen w-[52px] shrink-0 flex-col items-center justify-between border-r border-[var(--border)] bg-[var(--surface)] py-2.5 md:flex">
        <div className="flex flex-col items-center gap-2">
          <button
            type="button"
            onClick={onToggleCollapse}
            title="Expand sidebar"
            aria-label="Expand sidebar"
            className="flex h-8 w-8 items-center justify-center rounded-md text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)]"
          >
            <PanelLeftOpen className="h-4 w-4" />
          </button>

          <Link
            to="/"
            title="New project"
            aria-label="New project"
            className="flex h-8 w-8 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text-primary)] transition-opacity hover:opacity-85"
          >
            <SquarePen className="h-3.5 w-3.5" />
          </Link>
        </div>

        {user && (
          <div className="flex flex-col items-center gap-2">
            <Link
              to="/profile"
              title="Profile"
              className="flex h-7 w-7 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-elevated)] text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--text-muted)]"
            >
              {initial}
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              title="Sign out"
              aria-label="Sign out"
              className="flex h-8 w-8 items-center justify-center rounded-md text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)]"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </aside>
    );
  }

  const sidebarContent = (
    <div className="flex h-full w-60 flex-col border-r border-[var(--border)] bg-[var(--surface)]">
      {/* Top Logo + Collapse */}
      <div className="flex h-12 shrink-0 items-center justify-between border-b border-[var(--border)] px-3">
        <Link
          to="/"
          onClick={onCloseMobile}
          className="flex items-center gap-2 text-sm font-semibold tracking-tight text-[var(--text-primary)]"
        >
          <BrandMark />
          <span>Snap Build</span>
        </Link>

        {onToggleCollapse && (
          <button
            type="button"
            onClick={onToggleCollapse}
            title="Collapse sidebar"
            aria-label="Collapse sidebar"
            className="hidden rounded-md p-1 text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)] md:inline-flex"
          >
            <PanelLeftClose className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Primary Sidebar Navigation */}
      <nav className="space-y-0.5 p-2">
        <Link
          to="/"
          onClick={onCloseMobile}
          className="flex h-8 items-center gap-2 rounded-md bg-[var(--surface-elevated)] px-2.5 text-xs font-medium text-[var(--text-primary)] transition-opacity hover:opacity-90"
        >
          <SquarePen className="h-3.5 w-3.5 text-[var(--text-muted)]" />
          <span>New project</span>
        </Link>

        {user && (
          <button
            type="button"
            onClick={() => {
              setSearchOpen((v) => !v);
              setQuery("");
            }}
            className="flex h-8 w-full items-center gap-2 rounded-md px-2.5 text-xs font-medium text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)]"
          >
            <Search className="h-3.5 w-3.5" />
            <span>Search</span>
          </button>
        )}

        <Link
          to="/"
          onClick={onCloseMobile}
          className="flex h-8 items-center gap-2 rounded-md px-2.5 text-xs font-medium text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)]"
        >
          <LayoutGrid className="h-3.5 w-3.5" />
          <span>Projects</span>
        </Link>
      </nav>

      {searchOpen && user && (
        <div className="px-2 pb-2">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter projects..."
            autoFocus
            className="h-8 w-full rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-2.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none focus:border-[var(--accent)]"
          />
        </div>
      )}

      {/* Projects History */}
      <div className="flex-1 overflow-y-auto px-2 py-1">
        <div className="px-2 pb-1.5 text-[11px] font-medium text-[var(--text-muted)]">
          Recent
        </div>

        {!user ? (
          <div className="mx-0.5 rounded-md border border-[var(--border)] bg-[var(--bg)] p-3 text-xs leading-relaxed text-[var(--text-muted)]">
            Sign in to save your projects and revisit your history.
          </div>
        ) : loading ? (
          <div className="flex h-16 items-center justify-center">
            <Loader2 className="h-4 w-4 animate-spin text-[var(--text-muted)]" />
          </div>
        ) : filteredProjects.length === 0 ? (
          <p className="px-2 py-2.5 text-xs text-[var(--text-muted)]">
            {query ? "No matching projects" : "No projects yet"}
          </p>
        ) : (
          <ul className="space-y-0.5">
            {filteredProjects.map((project) => {
              const isActive = project.id === activeProjectId;
              return (
                <li key={project.id}>
                  <Link
                    to={`/project/${project.id}`}
                    title={project.title}
                    onClick={onCloseMobile}
                    className={`group flex h-8 items-center justify-between gap-2 rounded-md px-2 text-xs transition-colors ${
                      isActive
                        ? "bg-[var(--surface-elevated)] font-medium text-[var(--text-primary)]"
                        : "text-[var(--text-muted)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    <span className="truncate">{project.title}</span>

                    {onDelete && (
                      <button
                        type="button"
                        onClick={(e) => onDelete(e, project.id)}
                        disabled={deletingId === project.id}
                        title="Delete project"
                        aria-label="Delete project"
                        className="shrink-0 rounded p-1 text-[var(--text-muted)] opacity-0 transition hover:bg-[var(--danger-muted)] hover:text-[var(--danger)] group-hover:opacity-100 disabled:opacity-50"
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

      {/* Bottom Profile + Credits + Sign Out */}
      {user && (
        <div className="flex shrink-0 items-center justify-between border-t border-[var(--border)] px-2.5 py-2">
          <Link
            to="/profile"
            onClick={onCloseMobile}
            title="Profile & usage"
            className="flex min-w-0 items-center gap-2 rounded-md p-1 transition-colors hover:bg-[var(--surface-elevated)]"
          >
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-elevated)] text-[11px] font-semibold text-[var(--text-primary)]">
              {initial}
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-[var(--text-primary)]">
                {user.username}
              </p>
              {typeof user.credits_balance === "number" && (
                <p className="font-mono text-[10px] text-[var(--text-muted)]">
                  {user.credits_balance} credits
                </p>
              )}
            </div>
          </Link>

          <button
            type="button"
            onClick={handleLogout}
            title="Sign out"
            aria-label="Sign out"
            className="rounded-md p-1.5 text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)]"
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
            className="fixed inset-0 bg-black/50"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 h-full">{sidebarContent}</aside>
        </div>
      )}
    </>
  );
}
