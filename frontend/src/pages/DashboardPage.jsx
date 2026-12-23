import {
  ArrowUp,
  ArrowUpRight,
  Clock,
  FolderGit2,
  Loader2,
  Menu,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { projectsApi } from "../api/client.js";
import { AuthModal } from "../components/AuthModal.jsx";
import { ProjectSidebar } from "../components/ProjectSidebar.jsx";
import { useAuth } from "../context/AuthContext.jsx";

const STARTER_PROMPTS = [
  {
    label: "Kanban Task Board",
    description: "Drag-free columns, priority badges, search & persistence",
    prompt:
      "Build a sleek Kanban task board with To Do, In Progress, and Done columns, priority badges, search filter, and localStorage persistence.",
  },
  {
    label: "SaaS Analytics Dashboard",
    description: "KPI cards, revenue bars, and customer signups table",
    prompt:
      "Build a modern SaaS analytics dashboard with KPI cards, revenue trend bars, recent customer signups table, and date range filter.",
  },
  {
    label: "Markdown Notes App",
    description: "Split-pane live preview, tag filtering & local saving",
    prompt:
      "Build a split-pane Markdown notes app with a sidebar note list, live preview, tag filtering, and localStorage saving.",
  },
  {
    label: "Pomodoro Focus Timer",
    description: "Work/break presets, session log & custom durations",
    prompt:
      "Build a minimalist Pomodoro focus timer with work/break presets, session history log, and customizable durations.",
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
    const maxHeight = 260;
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

  async function handleDelete(e, projectId) {
    e.preventDefault();
    e.stopPropagation();
    setDeletingId(projectId);
    try {
      await projectsApi.remove(projectId);
      setProjects((prev) => prev.filter((p) => p.id !== projectId));
    } catch (err) {
      setError(err.message);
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
    <div className="flex h-screen overflow-hidden bg-[#111113] text-zinc-100">
      {/* Left Project History Sidebar */}
      <ProjectSidebar
        projects={projects}
        loading={loadingProjects}
        deletingId={deletingId}
        onDelete={handleDelete}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((v) => !v)}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
      />

      {/* Main Lovable Mesh-Gradient Canvas */}
      <div className="min-h-0 min-w-0 flex-1 overflow-y-auto p-2 sm:p-3">
        <div
          className="relative flex min-h-full flex-col overflow-x-hidden rounded-2xl border border-white/[0.08]"
          style={{
            background:
              "radial-gradient(ellipse 85% 58% at 50% 48%, rgba(255, 84, 154, 0.58) 0%, rgba(147, 51, 234, 0.42) 30%, rgba(37, 99, 235, 0.36) 56%, #0B0F1E 82%, #09090B 100%)",
          }}
        >
          {/* Subtle Architectural Grid Overlay */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-20"
            style={{
              backgroundImage:
                "radial-gradient(rgba(255,255,255,0.22) 1px, transparent 1px)",
              backgroundSize: "24px 24px",
              maskImage:
                "radial-gradient(ellipse 75% 60% at 50% 35%, black 20%, transparent 100%)",
              WebkitMaskImage:
                "radial-gradient(ellipse 75% 60% at 50% 35%, black 20%, transparent 100%)",
            }}
          />
          {/* Top Bar */}
          <header className="relative flex h-14 shrink-0 items-center justify-between px-4 sm:px-6">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              className="inline-flex items-center gap-2 rounded-lg border border-white/[0.12] bg-black/30 px-2.5 py-1.5 text-xs text-zinc-200 backdrop-blur-md transition hover:bg-black/50 md:hidden"
            >
              <Menu className="h-4 w-4" />
              Projects
            </button>

            <div className="ml-auto flex items-center gap-2">
              {!user && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setPendingSubmit(false);
                      setAuthModalMode("login");
                      setAuthModalOpen(true);
                    }}
                    className="rounded-lg px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:bg-white/[0.08] hover:text-white"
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
                    className="rounded-lg bg-zinc-100 px-3.5 py-1.5 text-xs font-semibold text-zinc-950 shadow-sm transition hover:bg-white"
                  >
                    Get started
                  </button>
                </>
              )}
            </div>
          </header>

          {/* Hero Section */}
          <main className="relative flex flex-1 flex-col items-center justify-between px-4 pt-8 pb-0 sm:px-8 sm:pt-12">
            <div className="w-full max-w-2xl text-center">
              <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-black/25 px-3.5 py-1 text-xs font-medium text-zinc-100 shadow-sm backdrop-blur-md">
                <Sparkles className="h-3.5 w-3.5 text-[#FF6B9A]" />
                <span>Idea to app in seconds</span>
              </div>

              <h1 className="text-3xl font-semibold tracking-tight text-white drop-shadow-sm sm:text-5xl">
                {user
                  ? `Ready to build, ${user.username.charAt(0).toUpperCase()}${user.username.slice(1)}?`
                  : "Ready to build with Snap Build?"}
              </h1>
              <p className="mx-auto mt-3 max-w-md text-sm text-zinc-200/80">
                Describe what you want to create and watch it come together live.
              </p>

              {/* Lovable-style Rounded Composer */}
              <form
                onSubmit={handleSubmit}
                className="mt-6 rounded-3xl border border-white/15 bg-[#141418]/90 p-3.5 text-left shadow-[0_20px_70px_-15px_rgba(0,0,0,0.75)] backdrop-blur-xl transition-all duration-200 focus-within:border-white/30 focus-within:ring-2 focus-within:ring-[#FF549A]/20"
              >
                <textarea
                  ref={textareaRef}
                  rows={2}
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Ask Snap Build to build a web app..."
                  className="min-h-[60px] w-full resize-none overflow-hidden bg-transparent px-2 pt-1 pb-2 text-sm leading-relaxed text-zinc-100 placeholder-zinc-400 outline-none sm:text-[15px]"
                />

                {error && (
                  <div className="mx-2 mb-2 rounded-lg border border-rose-500/30 bg-rose-950/40 px-3 py-2 text-xs text-rose-200">
                    {error}
                  </div>
                )}

                <div className="mt-1.5 flex items-center justify-between px-1">
                  <button
                    type="button"
                    onClick={() => setBottomTab("templates")}
                    title="Browse starter templates"
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/[0.05] text-zinc-300 transition hover:bg-white/[0.12] hover:text-white"
                  >
                    <Plus className="h-4 w-4" />
                  </button>

                  <button
                    type="submit"
                    disabled={creating || !prompt.trim()}
                    title="Start building"
                    aria-label="Start building"
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-r from-[#FF549A] to-[#7C5CFF] text-white shadow-md shadow-[#FF549A]/25 transition hover:brightness-110 disabled:cursor-not-allowed disabled:from-zinc-700 disabled:to-zinc-700 disabled:text-zinc-400 disabled:shadow-none"
                  >
                    {creating ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <ArrowUp className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </form>

              {/* Quick Starter Pills */}
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                {STARTER_PROMPTS.map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => setPrompt(item.prompt)}
                    className="rounded-full border border-white/15 bg-black/25 px-3 py-1 text-xs font-medium text-zinc-200 backdrop-blur-md transition hover:border-white/30 hover:bg-black/45 hover:text-white"
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Bottom Rounded Projects / Templates Drawer */}
            <section className="mt-14 w-full max-w-5xl rounded-t-2xl border border-b-0 border-white/[0.08] bg-[#111114]/95 p-4 backdrop-blur-xl sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1.5 rounded-xl border border-white/[0.08] bg-[#18181D] p-1">
                  <div className="flex items-center gap-1.5 px-2.5 text-xs text-zinc-400">
                    <Search className="h-3.5 w-3.5" />
                    <input
                      type="text"
                      value={drawerQuery}
                      onChange={(e) => setDrawerQuery(e.target.value)}
                      placeholder="Search"
                      className="w-24 bg-transparent text-xs text-zinc-200 placeholder-zinc-500 outline-none sm:w-32"
                    />
                  </div>

                  {user && (
                    <button
                      type="button"
                      onClick={() => setBottomTab("projects")}
                      className={`rounded-lg px-3 py-1 text-xs font-medium transition ${
                        bottomTab === "projects"
                          ? "bg-white/[0.1] text-white"
                          : "text-zinc-400 hover:text-zinc-200"
                      }`}
                    >
                      My projects
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setBottomTab("templates")}
                    className={`rounded-lg px-3 py-1 text-xs font-medium transition ${
                      bottomTab === "templates"
                        ? "bg-white/[0.1] text-white"
                        : "text-zinc-400 hover:text-zinc-200"
                    }`}
                  >
                    Templates
                  </button>
                </div>
              </div>

              <div className="mt-4">
                {bottomTab === "projects" && user ? (
                  loadingProjects ? (
                    <div className="flex h-24 items-center justify-center">
                      <Loader2 className="h-4 w-4 animate-spin text-zinc-400" />
                    </div>
                  ) : filteredProjects.length === 0 ? (
                    <p className="py-6 text-center text-xs text-zinc-500">
                      {drawerQuery
                        ? "No matching projects found."
                        : "No projects yet. Enter a prompt above or pick a template."}
                    </p>
                  ) : (
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {filteredProjects.map((project, idx) => {
                        const gradients = [
                          "from-[#FF549A]/25 via-[#8B5CF6]/20 to-transparent",
                          "from-sky-500/25 via-indigo-500/20 to-transparent",
                          "from-emerald-500/20 via-teal-500/15 to-transparent",
                        ];
                        const cardGrad = gradients[idx % gradients.length];
                        return (
                          <Link
                            key={project.id}
                            to={`/project/${project.id}`}
                            title={project.title}
                            className="group flex flex-col justify-between overflow-hidden rounded-xl border border-white/[0.08] bg-[#16161B] transition-all duration-200 hover:-translate-y-0.5 hover:border-white/20 hover:bg-[#1C1C23] hover:shadow-lg"
                          >
                            <div
                              className={`flex h-12 items-center justify-between border-b border-white/[0.06] bg-gradient-to-r ${cardGrad} px-3.5`}
                            >
                              <FolderGit2 className="h-4 w-4 text-zinc-200" />
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={(e) => handleDelete(e, project.id)}
                                  disabled={deletingId === project.id}
                                  title="Delete project"
                                  className="rounded p-1 text-zinc-400 opacity-0 transition hover:bg-black/30 hover:text-rose-400 group-hover:opacity-100"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </button>
                                <ArrowUpRight className="h-3.5 w-3.5 text-zinc-400 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-white" />
                              </div>
                            </div>

                            <div className="p-3.5">
                              <p className="truncate text-xs font-semibold text-zinc-100">
                                {project.title}
                              </p>
                              <div className="mt-2 flex items-center gap-1.5 text-[11px] text-zinc-500">
                                <Clock className="h-3 w-3" />
                                <span>
                                  {new Date(
                                    project.updated_at
                                  ).toLocaleDateString()}
                                </span>
                              </div>
                            </div>
                          </Link>
                        );
                      })}
                    </div>
                  )
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    {filteredTemplates.map((item) => (
                      <button
                        key={item.label}
                        type="button"
                        onClick={() => setPrompt(item.prompt)}
                        className="rounded-xl border border-white/[0.07] bg-[#18181D] p-3.5 text-left transition hover:border-white/[0.18] hover:bg-[#1E1E25]"
                      >
                        <p className="text-xs font-semibold text-zinc-100">
                          {item.label}
                        </p>
                        <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-zinc-400">
                          {item.description}
                        </p>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </section>
          </main>
        </div>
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
            ? "Sign in or create an account to start building your app."
            : undefined
        }
      />
    </div>
  );
}
