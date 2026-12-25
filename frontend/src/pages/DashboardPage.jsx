import {
  ArrowUp,
  ArrowUpRight,
  Clock,
  FolderGit2,
  Loader2,
  Menu,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { projectsApi } from "../api/client.js";
import { AuthModal } from "../components/AuthModal.jsx";
import { ConfirmDeleteModal } from "../components/ConfirmDeleteModal.jsx";
import { ProjectSidebar } from "../components/ProjectSidebar.jsx";
import { ThemeToggle } from "../components/ThemeToggle.jsx";
import { useAuth } from "../context/AuthContext.jsx";

const STARTER_PROMPTS = [
  {
    label: "Issue Tracker",
    description: "Status columns, priority filters, detail drawer & persistence",
    prompt:
      "Build a sleek Linear-style issue tracker with Backlog, In Progress, In Review, and Done views, priority badges, status filters, search, a slide-over detail dialog to edit title/description/priority/labels, and localStorage persistence. Use crisp semantic light/dark tokens and seed with 8 realistic engineering issues.",
  },
  {
    label: "Revenue Dashboard",
    description: "KPI cards, interactive Recharts trends & customer table",
    prompt:
      "Build a modern SaaS revenue and growth dashboard with 4 KPI cards (MRR, Active Customers, Net Retention, Churn), interactive Recharts area and bar charts with a date-range filter (7d/30d/90d/12m), a searchable customer ledger table with status badges, and a light/dark mode toggle. Seed realistic metrics.",
  },
  {
    label: "Habit Tracker",
    description: "Daily check-ins, streak counters & 12-week heatmap",
    prompt:
      "Build a clean habit and streak tracker with daily check-off toggles, current and best streak counters, a 12-week contribution heatmap grid, a Recharts weekly completion chart, add/delete habits dialog, and localStorage persistence.",
  },
  {
    label: "Invoice Builder",
    description: "Split-pane editor, live totals & print-ready preview",
    prompt:
      "Build a professional split-pane invoice builder. Left side: client details, invoice number/dates, dynamic line items (add/remove/edit qty and rate), tax and discount percentage. Right side: live crisp print-ready invoice preview with auto-calculated subtotal, tax, and total, plus a Print / Save PDF button and toast confirmations.",
  },
  {
    label: "Expense Tracker",
    description: "Category budgets, spending charts & CSV export",
    prompt:
      "Build a personal finance and expense tracker with income vs. expense summary cards, a Recharts donut chart by category, monthly budget progress bars, add/delete transactions with search and category filters, CSV export button, and localStorage persistence.",
  },
  {
    label: "Pricing Page",
    description: "Billing toggle, comparison table & interactive FAQ",
    prompt:
      "Build a sharp developer-tool pricing page with a monthly/annual billing toggle (showing 20% savings), 3 clear plan cards (Starter, Pro, Team) with the recommended plan subtly highlighted, an interactive team-seat estimator slider, a clean feature comparison table, and an accordion FAQ.",
  },
];

const PENDING_PROMPT_KEY = "snapbuild_pending_prompt";

export function DashboardPage() {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  const [projects, setProjects] = useState([]);
  const [loadingProjects, setLoadingProjects] = useState(false);

  const [prompt, setPrompt] = useState(
    () => sessionStorage.getItem(PENDING_PROMPT_KEY) || ""
  );
  const [creating, setCreating] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [projectToDelete, setProjectToDelete] = useState(null);
  const [error, setError] = useState(null);

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const [bottomTab, setBottomTab] = useState("projects");
  const [drawerQuery, setDrawerQuery] = useState("");

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState("login");
  const [pendingSubmit, setPendingSubmit] = useState(false);
  const textareaRef = useRef(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    const maxHeight = 240;
    const nextHeight = Math.min(el.scrollHeight, maxHeight);
    el.style.height = `${nextHeight}px`;
    el.style.overflowY = el.scrollHeight > maxHeight ? "auto" : "hidden";
  }, [prompt]);

  useEffect(() => {
    if (!user) {
      setProjects([]);
      setBottomTab("templates");
      return;
    }

    setBottomTab("projects");
    setLoadingProjects(true);
    projectsApi
      .list()
      .then((data) => setProjects(data.projects || []))
      .catch((err) => setError(err.message))
      .finally(() => setLoadingProjects(false));
  }, [user]);

  const launchProject = useCallback(
    async (promptText) => {
      const trimmed = promptText.trim();
      if (!trimmed) return;

      setError(null);
      setCreating(true);
      try {
        sessionStorage.removeItem(PENDING_PROMPT_KEY);
        const { project, previewUrl } = await projectsApi.create({
          prompt: trimmed,
        });
        navigate(`/project/${project.id}`, { state: { previewUrl } });
      } catch (err) {
        setError(err.message);
        setCreating(false);
      }
    },
    [navigate]
  );

  async function handleSubmit(e) {
    e?.preventDefault();
    const trimmed = prompt.trim();
    if (!trimmed || creating || authLoading) return;

    if (!user) {
      sessionStorage.setItem(PENDING_PROMPT_KEY, trimmed);
      setPendingSubmit(true);
      setAuthModalMode("register");
      setAuthModalOpen(true);
      return;
    }

    await launchProject(trimmed);
  }

  function handleKeyDown(e) {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      e.preventDefault();
      void handleSubmit();
      return;
    }
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void handleSubmit();
    }
  }

  async function handleAuthSuccess() {
    setAuthModalOpen(false);
    if (pendingSubmit && prompt.trim()) {
      setPendingSubmit(false);
      await launchProject(prompt);
    }
  }

  function requestDelete(e, projectId) {
    e.preventDefault();
    e.stopPropagation();
    const target = projects.find((p) => p.id === projectId);
    setProjectToDelete(target || { id: projectId, title: "this project" });
  }

  async function confirmDelete() {
    if (!projectToDelete) return;
    const projectId = projectToDelete.id;
    setDeletingId(projectId);
    try {
      await projectsApi.remove(projectId);
      setProjects((prev) => prev.filter((p) => p.id !== projectId));
      setProjectToDelete(null);
    } catch (err) {
      setError(err.message);
      setProjectToDelete(null);
    } finally {
      setDeletingId(null);
    }
  }

  const filteredProjects = drawerQuery.trim()
    ? projects.filter((p) =>
        p.title?.toLowerCase().includes(drawerQuery.trim().toLowerCase())
      )
    : projects;

  const filteredTemplates = drawerQuery.trim()
    ? STARTER_PROMPTS.filter(
        (t) =>
          t.label.toLowerCase().includes(drawerQuery.trim().toLowerCase()) ||
          t.description.toLowerCase().includes(drawerQuery.trim().toLowerCase())
      )
    : STARTER_PROMPTS;

  return (
    <div className="flex h-screen overflow-hidden bg-[var(--bg)] text-[var(--text-primary)]">
      {/* Left Project History Sidebar */}
      <ProjectSidebar
        projects={projects}
        loading={loadingProjects}
        deletingId={deletingId}
        onDelete={requestDelete}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((v) => !v)}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
      />

      {/* Main Content */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        {/* Tight 48px Top Bar */}
        <header className="flex h-12 shrink-0 items-center justify-between border-b border-[var(--border)] bg-[var(--surface)] px-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              className="inline-flex h-7 items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-2 text-xs font-medium text-[var(--text-primary)] md:hidden"
            >
              <Menu className="h-3.5 w-3.5" />
              Projects
            </button>
            <span className="hidden text-xs font-medium text-[var(--text-muted)] md:inline">
              {user ? "Workspace" : "Home"}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            {!user && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setPendingSubmit(false);
                    setAuthModalMode("login");
                    setAuthModalOpen(true);
                  }}
                  className="inline-flex h-7 items-center rounded-md px-2.5 text-xs font-medium text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)]"
                >
                  Sign in
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPendingSubmit(false);
                    setAuthModalMode("register");
                    setAuthModalOpen(true);
                  }}
                  className="inline-flex h-7 items-center rounded-md bg-[var(--text-primary)] px-3 text-xs font-medium text-[var(--bg)] transition-opacity hover:opacity-90"
                >
                  Get started
                </button>
              </>
            )}
          </div>
        </header>

        {/* Scrollable Workspace Canvas */}
        <main className="min-h-0 flex-1 overflow-y-auto px-4 py-10 sm:px-8 sm:py-14">
          <div className="mx-auto w-full max-w-3xl">
            <div className="mb-5">
              <h1 className="text-[20px] font-semibold leading-7 tracking-tight text-[var(--text-primary)]">
                {user
                  ? `What are we building, ${user.username}?`
                  : "Build a web app from a prompt"}
              </h1>
              <p className="mt-1 text-[13px] text-[var(--text-muted)]">
                Describe your app, preview it live, and deploy in one click.
              </p>
            </div>

            {/* Crisp Utilitarian Prompt Composer */}
            <form
              onSubmit={handleSubmit}
              className="rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-3 transition-colors focus-within:border-[var(--accent)]"
            >
              <textarea
                ref={textareaRef}
                rows={2}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask Snap Build to build a web app..."
                className="min-h-[60px] w-full resize-none overflow-hidden bg-transparent px-1 pt-0.5 pb-2 text-[13px] leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none"
              />

              {error && (
                <div className="mb-2 rounded-md border border-[var(--danger)]/30 bg-[var(--danger-muted)] px-3 py-2 text-xs text-[var(--danger)]">
                  {error}
                </div>
              )}

              <div className="flex items-center justify-between border-t border-[var(--border)] pt-2">
                <button
                  type="button"
                  onClick={() => setBottomTab("templates")}
                  title="Browse starter templates"
                  className="inline-flex h-7 items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-2 text-xs font-medium text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Templates</span>
                </button>

                <button
                  type="submit"
                  disabled={creating || !prompt.trim()}
                  title="Start building"
                  aria-label="Start building"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-[var(--text-primary)] text-[var(--bg)] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-35"
                >
                  {creating ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <ArrowUp className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            </form>

            {/* Starter Chips */}
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              {STARTER_PROMPTS.slice(0, 4).map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => setPrompt(item.prompt)}
                  className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-xs font-medium text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)]"
                >
                  {item.label}
                </button>
              ))}
            </div>

            {/* Projects / Templates Section */}
            <section className="mt-10">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-3">
                <div className="flex items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] p-0.5">
                  {user && (
                    <button
                      type="button"
                      onClick={() => setBottomTab("projects")}
                      className={`rounded-[5px] px-2.5 py-1 text-xs font-medium transition-colors ${
                        bottomTab === "projects"
                          ? "border border-[var(--border)] bg-[var(--surface)] text-[var(--text-primary)]"
                          : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      Projects
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setBottomTab("templates")}
                    className={`rounded-[5px] px-2.5 py-1 text-xs font-medium transition-colors ${
                      bottomTab === "templates"
                        ? "border border-[var(--border)] bg-[var(--surface)] text-[var(--text-primary)]"
                        : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    Templates
                  </button>
                </div>

                <div className="flex h-8 items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs text-[var(--text-muted)]">
                  <Search className="h-3.5 w-3.5" />
                  <input
                    type="text"
                    value={drawerQuery}
                    onChange={(e) => setDrawerQuery(e.target.value)}
                    placeholder="Filter..."
                    className="w-36 bg-transparent text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none sm:w-44"
                  />
                </div>
              </div>

              <div className="mt-4">
                {bottomTab === "projects" && user ? (
                  loadingProjects ? (
                    <div className="flex h-24 items-center justify-center">
                      <Loader2 className="h-4 w-4 animate-spin text-[var(--text-muted)]" />
                    </div>
                  ) : filteredProjects.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-[var(--border)] py-10 text-center text-xs text-[var(--text-muted)]">
                      {drawerQuery
                        ? "No matching projects found."
                        : "No projects yet. Enter a prompt above or pick a template."}
                    </div>
                  ) : (
                    <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                      {filteredProjects.map((project) => (
                        <Link
                          key={project.id}
                          to={`/project/${project.id}`}
                          title={project.title}
                          className="group flex flex-col justify-between rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3.5 transition-colors hover:bg-[var(--surface-elevated)]"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex min-w-0 items-center gap-2">
                              <FolderGit2 className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
                              <p className="truncate text-[13px] font-medium text-[var(--text-primary)]">
                                {project.title}
                              </p>
                            </div>

                            <div className="flex shrink-0 items-center gap-0.5">
                              <button
                                type="button"
                                onClick={(e) => requestDelete(e, project.id)}
                                disabled={deletingId === project.id}
                                title="Delete project"
                                aria-label="Delete project"
                                className="rounded p-1 text-[var(--text-muted)] opacity-0 transition hover:bg-[var(--danger-muted)] hover:text-[var(--danger)] group-hover:opacity-100"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                              <ArrowUpRight className="h-3.5 w-3.5 text-[var(--text-muted)] transition group-hover:text-[var(--text-primary)]" />
                            </div>
                          </div>

                          <div className="mt-3 flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                            <span className="inline-flex items-center gap-1 font-mono">
                              <Clock className="h-3 w-3" />
                              {new Date(project.updated_at).toLocaleDateString()}
                            </span>
                            {project.deploy_url && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--success-muted)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--success)]">
                                <span className="h-1.5 w-1.5 rounded-full bg-[var(--success)]" />
                                Live
                              </span>
                            )}
                          </div>
                        </Link>
                      ))}
                    </div>
                  )
                ) : (
                  <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                    {filteredTemplates.map((item) => (
                      <button
                        key={item.label}
                        type="button"
                        onClick={() => setPrompt(item.prompt)}
                        className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3.5 text-left transition-colors hover:bg-[var(--surface-elevated)]"
                      >
                        <p className="text-[13px] font-medium text-[var(--text-primary)]">
                          {item.label}
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
                          {item.description}
                        </p>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </section>
          </div>
        </main>
      </div>

      <AuthModal
        isOpen={authModalOpen}
        initialMode={authModalMode}
        onClose={() => {
          setAuthModalOpen(false);
          setPendingSubmit(false);
        }}
        onSuccess={handleAuthSuccess}
        subtitle={
          pendingSubmit
            ? "Sign in or create an account to start building."
            : undefined
        }
      />
      <ConfirmDeleteModal
        isOpen={Boolean(projectToDelete)}
        projectTitle={projectToDelete?.title}
        deleting={Boolean(deletingId)}
        onConfirm={confirmDelete}
        onCancel={() => !deletingId && setProjectToDelete(null)}
      />
    </div>
  );
}
