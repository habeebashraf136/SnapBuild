import {
  AlertTriangle,
  ArrowLeft,
  ArrowUp,
  Check,
  Copy,
  ExternalLink,
  FolderTree,
  Globe,
  Loader2,
  Monitor,
  Pencil,
  RefreshCw,
  Rocket,
  Smartphone,
  Square,
  Tablet,
  Wrench,
  X,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { projectsApi } from "../api/client.js";
import { ChatTimeline } from "../components/ChatTimeline.jsx";
import { DeployModal } from "../components/DeployModal.jsx";
import { FileExplorer } from "../components/FileExplorer.jsx";
import { SandboxLoader } from "../components/SandboxLoader.jsx";

const VIEWPORT_WIDTHS = {
  desktop: "100%",
  tablet: "768px",
  mobile: "375px",
};

function mergeIncomingMessages(prev, incoming) {
  if (!Array.isArray(incoming) || incoming.length === 0) return prev;
  const next = [...prev];
  const seenIds = new Set(next.map((m) => m.id));

  for (const msg of incoming) {
    if (seenIds.has(msg.id)) continue;

    // Replace optimistic user / live-assistant placeholders with the persisted DB row
    const matchIdx = next.findIndex((existing) => {
      const id = String(existing.id || "");
      if (
        msg.role === "assistant" &&
        msg.type === "text" &&
        id.startsWith("live-assistant-") &&
        existing.role === "assistant" &&
        existing.type === "text" &&
        existing.content?.text === msg.content?.text
      ) {
        return true;
      }
      if (
        msg.role === "user" &&
        msg.type === "text" &&
        id.startsWith("optimistic-user-") &&
        existing.role === "user" &&
        existing.type === "text" &&
        existing.content?.text === msg.content?.text
      ) {
        return true;
      }
      return false;
    });

    if (matchIdx !== -1) {
      next[matchIdx] = msg;
      seenIds.add(msg.id);
    } else {
      next.push(msg);
      seenIds.add(msg.id);
    }
  }

  return next;
}

export function ProjectWorkspacePage() {
  const { projectId } = useParams();
  const location = useLocation();

  const [project, setProject] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(
    location.state?.previewUrl || ""
  );
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sandboxStage, setSandboxStage] = useState("connecting"); // "connecting" | "starting" | "connected" | "ready"
  const [loadError, setLoadError] = useState(null);
  const [sandboxError, setSandboxError] = useState(null);

  const [isRunning, setIsRunning] = useState(false);
  const [stopping, setStopping] = useState(false);
  const [promptInput, setPromptInput] = useState("");
  const [sending, setSending] = useState(false);

  const [activeTab, setActiveTab] = useState("preview");
  const [viewport, setViewport] = useState("desktop");
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [iframeKey, setIframeKey] = useState(0);
  const [filesRefreshKey, setFilesRefreshKey] = useState(0);

  const [runtimeError, setRuntimeError] = useState(null);
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState("");
  const [deploying, setDeploying] = useState(false);
  const [deployUrl, setDeployUrl] = useState("");
  const [deployError, setDeployError] = useState(null);
  const [deployModalOpen, setDeployModalOpen] = useState(false);

  // Resizable split pane state (left chat width in px on lg+)
  const [chatWidth, setChatWidth] = useState(460);
  const [isDragging, setIsDragging] = useState(false);
  const splitContainerRef = useRef(null);
  const promptTextareaRef = useRef(null);

  const eventSourceRef = useRef(null);
  const lastCreatedAtRef = useRef(null);

  useEffect(() => {
    const newest = [...items].reverse().find((m) => m.created_at)?.created_at;
    if (newest) {
      lastCreatedAtRef.current = newest;
    }
  }, [items]);

  useEffect(() => {
    const el = promptTextareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    const maxHeight = 200;
    const nextHeight = Math.min(el.scrollHeight, maxHeight);
    el.style.height = `${nextHeight}px`;
    el.style.overflowY = el.scrollHeight > maxHeight ? "auto" : "hidden";
  }, [promptInput]);

  useEffect(() => {
    let active = true;
    let startingTimer = null;
    let readyTimer = null;

    async function loadProject() {
      setLoading(true);
      setLoadError(null);
      setSandboxStage("connecting");
      startingTimer = setTimeout(() => {
        if (active) setSandboxStage("starting");
      }, 1800);

      try {
        const data = await projectsApi.get(projectId);
        if (!active) return;

        clearTimeout(startingTimer);
        setProject(data.project);
        setPreviewUrl(data.previewUrl || "");
        setDeployUrl(data.project?.deploy_url || "");
        setSandboxError(data.sandboxError || null);
        const msgs = data.messages || [];
        setItems(msgs);
        setIsRunning(Boolean(data.isRunning));

        if (data.previewUrl && !data.sandboxError) {
          setSandboxStage("connected");
          setLoading(false);
          readyTimer = setTimeout(() => {
            if (active) setSandboxStage("ready");
          }, 650);
        } else {
          setSandboxStage("ready");
          setLoading(false);
        }
      } catch (err) {
        clearTimeout(startingTimer);
        if (active) {
          setLoadError(err.message);
          setSandboxStage("ready");
          setLoading(false);
        }
      }
    }

    void loadProject();

    return () => {
      active = false;
      if (startingTimer) clearTimeout(startingTimer);
      if (readyTimer) clearTimeout(readyTimer);
    };
  }, [projectId]);

  useEffect(() => {
    if (!projectId) return;

    const es = new EventSource(projectsApi.streamUrl(projectId), {
      withCredentials: true,
    });
    eventSourceRef.current = es;

    es.addEventListener("tool_start", (event) => {
      const data = JSON.parse(event.data);
      const startedAt = Date.now();
      setIsRunning(true);
      setItems((prev) => [
        ...prev.filter((i) => !String(i.id || "").startsWith("live-stream-")),
        {
          id: `live-tool-${data.toolCallId}`,
          role: "assistant",
          type: "tool_call",
          content: {
            toolCalls: [
              {
                id: data.toolCallId,
                name: data.name,
                args: data.args || {},
                status: "running",
                startedAt,
              },
            ],
          },
        },
      ]);
    });

    es.addEventListener("tool_done", (event) => {
      const data = JSON.parse(event.data);
      const finishedAt = Date.now();
      setItems((prev) =>
        prev.map((item) => {
          if (item.type !== "tool_call" || !Array.isArray(item.content?.toolCalls)) {
            return item;
          }
          const hasMatch = item.content.toolCalls.some(
            (tc) => (tc.id || tc.toolCallId) === data.toolCallId
          );
          if (!hasMatch) return item;

          return {
            ...item,
            content: {
              ...item.content,
              toolCalls: item.content.toolCalls.map((tc) =>
                (tc.id || tc.toolCallId) === data.toolCallId
                  ? {
                      ...tc,
                      status: "done",
                      output: data.output,
                      durationMs: tc.startedAt ? finishedAt - tc.startedAt : null,
                    }
                  : tc
              ),
            },
          };
        })
      );

      if (data.name === "write_file" || data.name === "delete_file") {
        setFilesRefreshKey((k) => k + 1);
      }
    });

    es.addEventListener("subagent_start", (event) => {
      const data = JSON.parse(event.data);
      setIsRunning(true);
      setItems((prev) => [
        ...prev,
        {
          id: `live-subagent-${Date.now()}`,
          role: "assistant",
          type: "subagent",
          content: {
            task: data.task,
            focusPath: data.focusPath,
            status: "running",
          },
        },
      ]);
    });

    es.addEventListener("subagent_done", (event) => {
      const data = JSON.parse(event.data);
      setItems((prev) => {
        const idx = [...prev]
          .reverse()
          .findIndex(
            (i) => i.type === "subagent" && i.content?.status === "running"
          );
        if (idx === -1) return prev;
        const targetIdx = prev.length - 1 - idx;
        return prev.map((item, i) =>
          i === targetIdx
            ? {
                ...item,
                content: {
                  ...item.content,
                  status: "done",
                  report: data.report,
                },
              }
            : item
        );
      });
    });

    es.addEventListener("assistant_delta", (event) => {
      const data = JSON.parse(event.data);
      const streamKey = `live-stream-${data.streamId || "default"}`;
      setIsRunning(true);
      setItems((prev) => {
        const idx = prev.findIndex((i) => i.id === streamKey);
        if (idx === -1) {
          return [
            ...prev,
            {
              id: streamKey,
              role: "assistant",
              type: "text",
              content: { text: data.delta || "" },
            },
          ];
        }
        return prev.map((item, i) =>
          i === idx
            ? {
                ...item,
                content: {
                  ...item.content,
                  text: (item.content?.text || "") + (data.delta || ""),
                },
              }
            : item
        );
      });
    });

    es.addEventListener("assistant_message", (event) => {
      const data = JSON.parse(event.data);
      setItems((prev) => {
        const withoutStreams = prev.filter(
          (i) => !String(i.id || "").startsWith("live-stream-")
        );
        const last = withoutStreams[withoutStreams.length - 1];
        if (
          last &&
          last.role === "assistant" &&
          last.type === "text" &&
          last.content?.text === data.text
        ) {
          return withoutStreams;
        }
        return [
          ...withoutStreams,
          {
            id: `live-assistant-${Date.now()}`,
            role: "assistant",
            type: "text",
            content: { text: data.text },
          },
        ];
      });
    });

    es.addEventListener("done", () => {
      setIsRunning(false);
      setStopping(false);
      setRuntimeError(null);
      setItems((prev) =>
        prev
          .filter((i) => !String(i.id || "").startsWith("live-stream-"))
          .map((item) => {
          if (item.type === "tool_call" && Array.isArray(item.content?.toolCalls)) {
            return {
              ...item,
              content: {
                ...item.content,
                toolCalls: item.content.toolCalls.map((tc) =>
                  tc.status === "running" ? { ...tc, status: "done" } : tc
                ),
              },
            };
          }
          if (item.type === "subagent" && item.content?.status === "running") {
            return {
              ...item,
              content: { ...item.content, status: "done" },
            };
          }
          return item;
        })
      );
      setFilesRefreshKey((k) => k + 1);
      setIframeKey((k) => k + 1);
    });

    let syncTimeout = null;

    es.addEventListener("error", (event) => {
      if (event.data) {
        try {
          const data = JSON.parse(event.data);
          setItems((prev) => [
            ...prev.filter((i) => !String(i.id || "").startsWith("live-stream-")),
            {
              id: `live-error-${Date.now()}`,
              role: "assistant",
              type: "error",
              content: { message: data.message || "Agent error" },
            },
          ]);
        } catch {
          // Ignore non-JSON SSE connection errors
        }
        setIsRunning(false);
        setStopping(false);
        return;
      }

      if (!syncTimeout) {
        syncTimeout = setTimeout(() => {
          syncTimeout = null;
          projectsApi
            .get(projectId)
            .then((data) => {
              setItems(data.messages || []);
              setIsRunning(Boolean(data.isRunning));
              if (data.previewUrl) setPreviewUrl(data.previewUrl);
            })
            .catch(() => {});
        }, 2000);
      }
    });

    return () => {
      if (syncTimeout) clearTimeout(syncTimeout);
      es.close();
      eventSourceRef.current = null;
    };
  }, [projectId]);

  useEffect(() => {
    if (!projectId || !isRunning) return;

    const timer = setInterval(() => {
      projectsApi
        .status(projectId, lastCreatedAtRef.current || null)
        .then((data) => {
          const incoming = Array.isArray(data.messages) ? data.messages : [];
          if (!data.isRunning) {
            if (incoming.length > 0) {
              setItems((prev) => mergeIncomingMessages(prev, incoming));
            }
            setIsRunning(false);
            setStopping(false);
            setFilesRefreshKey((k) => k + 1);
            setIframeKey((k) => k + 1);
          } else if (incoming.length > 0) {
            setItems((prev) => {
              const hasLiveSpinner = prev.some(
                (i) =>
                  i.type === "tool_call" &&
                  i.content?.toolCalls?.some((tc) => tc.status === "running")
              );
              if (hasLiveSpinner) return prev;
              return mergeIncomingMessages(prev, incoming);
            });
          }
        })
        .catch(() => {});
    }, 4000);

    return () => clearInterval(timer);
  }, [projectId, isRunning]);

  // Capture runtime errors posted from the live preview iframe
  useEffect(() => {
    function handlePreviewMessage(event) {
      const data = event?.data;
      if (
        data?.type !== "snapbuild:runtime-error" &&
        data?.type !== "lovable:runtime-error"
      )
        return;
      setRuntimeError({
        message: String(data.message || "Unknown runtime error").slice(0, 400),
        source: data.source || "",
        line: data.line || null,
      });
    }

    window.addEventListener("message", handlePreviewMessage);
    return () => window.removeEventListener("message", handlePreviewMessage);
  }, []);

  // Split-pane drag handling
  useEffect(() => {
    if (!isDragging) return;

    function handleMouseMove(e) {
      if (!splitContainerRef.current) return;
      const rect = splitContainerRef.current.getBoundingClientRect();
      const maxChat = Math.min(720, Math.floor(rect.width * 0.65));
      const next = Math.max(320, Math.min(maxChat, e.clientX - rect.left));
      setChatWidth(next);
    }

    function handleMouseUp() {
      setIsDragging(false);
    }

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, [isDragging]);

  const submitPromptText = useCallback(
    async (text) => {
      const trimmed = text.trim();
      if (!trimmed || sending) return;

      setSending(true);
      setIsRunning(true);
      setItems((prev) => [
        ...prev,
        {
          id: `optimistic-user-${Date.now()}`,
          role: "user",
          type: "text",
          content: { text: trimmed },
        },
      ]);

      try {
        await projectsApi.sendPrompt(projectId, trimmed);
      } catch (err) {
        setItems((prev) => [
          ...prev,
          {
            id: `send-error-${Date.now()}`,
            role: "assistant",
            type: "error",
            content: { message: err.message },
          },
        ]);
        setIsRunning(false);
      } finally {
        setSending(false);
      }
    },
    [projectId, sending]
  );

  async function handleSendPrompt(e) {
    e.preventDefault();
    const trimmed = promptInput.trim();
    if (!trimmed || sending) return;
    setPromptInput("");
    await submitPromptText(trimmed);
  }

  async function handleRetryLastPrompt() {
    const lastUserMsg = [...items]
      .reverse()
      .find((i) => i.role === "user" && i.type === "text" && i.content?.text);
    const fallbackPrompt = lastUserMsg?.content?.text || project?.initial_prompt;
    if (fallbackPrompt) {
      await submitPromptText(fallbackPrompt);
    }
  }

  async function handleStop() {
    if (!isRunning || stopping) return;
    setStopping(true);

    const fallbackTimer = setTimeout(() => {
      setIsRunning(false);
      setStopping(false);
    }, 3000);

    try {
      const res = await projectsApi.stop(projectId);
      if (!res?.stopped) {
        clearTimeout(fallbackTimer);
        setIsRunning(false);
        setStopping(false);
      }
    } catch (err) {
      clearTimeout(fallbackTimer);
      setItems((prev) => [
        ...prev,
        {
          id: `stop-error-${Date.now()}`,
          role: "assistant",
          type: "error",
          content: { message: err.message },
        },
      ]);
      setIsRunning(false);
      setStopping(false);
    }
  }

  function handleKeyDown(e) {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      e.preventDefault();
      if (!isRunning) {
        void handleSendPrompt(e);
      }
      return;
    }
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (!isRunning) {
        void handleSendPrompt(e);
      }
    }
  }

  async function handleCopyUrl() {
    if (!previewUrl) return;
    try {
      await navigator.clipboard.writeText(previewUrl);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 1800);
    } catch {
      // Ignore clipboard errors
    }
  }

  async function handleSaveTitle() {
    const trimmed = titleDraft.trim();
    setEditingTitle(false);
    if (!trimmed || trimmed === project?.title) return;
    try {
      const { project: updated } = await projectsApi.rename(projectId, trimmed);
      setProject(updated);
    } catch {
      // Keep existing title if rename fails
    }
  }

  async function handleFixRuntimeError() {
    if (!runtimeError || isRunning) return;
    const cleanMsg = String(runtimeError.message || "Unexpected preview error")
      .replace(/^Uncaught\s+/i, "")
      .replace(/https?:\/\/\S+/g, "")
      .trim();
    const prompt = `Please fix this issue in the live preview: ${cleanMsg}`;
    setRuntimeError(null);
    await submitPromptText(prompt);
  }

  async function handleDeploy() {
    if (deploying || isRunning) return;
    setDeploying(true);
    setDeployError(null);
    try {
      const data = await projectsApi.deploy(projectId);
      if (data?.deployUrl) {
        setDeployUrl(data.deployUrl);
        setProject((prev) =>
          prev ? { ...prev, deploy_url: data.deployUrl } : prev
        );
      }
    } catch (err) {
      setDeployError(err.message || "Deployment failed. Please try again.");
    } finally {
      setDeploying(false);
    }
  }

  if (loading || sandboxStage === "connected") {
    return <SandboxLoader stage={sandboxStage} />;
  }

  if (loadError) {
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-4 bg-[#09090B] px-4 text-center">
        <p className="text-sm text-rose-400">{loadError}</p>
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#111116] px-3 py-1.5 text-xs text-zinc-200 hover:bg-[#18181F]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Dashboard
        </Link>
      </div>
    );
  }

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#09090B] text-zinc-100">
      {/* Top Bar (52px) */}
      <header className="flex h-[52px] shrink-0 items-center justify-between border-b border-white/[0.08] bg-[#0D0D12] px-4">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            to="/"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#18181F] px-2.5 py-1 text-xs font-medium text-zinc-300 transition hover:border-white/[0.15] hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Projects
          </Link>

          {editingTitle ? (
            <input
              type="text"
              value={titleDraft}
              onChange={(e) => setTitleDraft(e.target.value)}
              onBlur={handleSaveTitle}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void handleSaveTitle();
                } else if (e.key === "Escape") {
                  setEditingTitle(false);
                }
              }}
              autoFocus
              maxLength={120}
              className="max-w-[220px] rounded-md border border-white/20 bg-[#18181F] px-2 py-0.5 text-sm font-semibold text-zinc-100 outline-none sm:max-w-[360px]"
            />
          ) : (
            <button
              type="button"
              onClick={() => {
                setTitleDraft(project?.title || "");
                setEditingTitle(true);
              }}
              title="Click to rename project"
              className="group inline-flex min-w-0 items-center gap-1.5 rounded-md px-1 py-0.5 text-left transition hover:bg-white/[0.06]"
            >
              <h1 className="max-w-[180px] truncate text-sm font-semibold tracking-tight text-zinc-100 sm:max-w-[340px]">
                {project?.title}
              </h1>
              <Pencil className="h-3 w-3 shrink-0 text-zinc-500 opacity-0 transition group-hover:opacity-100" />
            </button>
          )}

          <span
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
              isRunning
                ? "border-amber-500/25 bg-amber-500/10 text-amber-300"
                : "border-emerald-500/25 bg-emerald-500/10 text-emerald-300"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                isRunning ? "animate-pulse bg-amber-400" : "bg-emerald-400"
              }`}
            />
            {isRunning ? "Building..." : "Ready"}
          </span>
        </div>

        {/* Preview | Files Segmented Toggle */}
        <div className="flex shrink-0 items-center gap-1 rounded-full border border-white/[0.08] bg-[#111116] p-0.5">
          <button
            type="button"
            onClick={() => setActiveTab("preview")}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-all duration-150 ${
              activeTab === "preview"
                ? "bg-zinc-100 text-zinc-950 shadow-sm"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            <Globe className="h-3.5 w-3.5" />
            Preview
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("files")}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-all duration-150 ${
              activeTab === "files"
                ? "bg-zinc-100 text-zinc-950 shadow-sm"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            <FolderTree className="h-3.5 w-3.5" />
            Files
          </button>
        </div>
      </header>

      {/* Split Workspace */}
      <div
        ref={splitContainerRef}
        className={`flex min-h-0 flex-1 flex-col lg:flex-row ${
          isDragging ? "select-none" : ""
        }`}
      >
        {/* Left: Chat & Tool Timeline */}
        <section
          style={{ "--chat-width": `${chatWidth}px` }}
          className="flex h-1/2 min-h-0 flex-col border-b border-white/[0.08] lg:h-full lg:w-[var(--chat-width)] lg:shrink-0 lg:border-r lg:border-b-0"
        >
          <ChatTimeline
            items={items}
            isRunning={isRunning}
            onRetryLastPrompt={handleRetryLastPrompt}
          />

          <form
            onSubmit={handleSendPrompt}
            className="border-t border-white/[0.08] bg-[#09090B] p-3"
          >
            <div className="flex items-end gap-2 rounded-2xl border border-white/[0.08] bg-[#111116] p-2.5 shadow-lg transition-all duration-200 ease-out focus-within:border-white/25 focus-within:ring-2 focus-within:ring-white/[0.06]">
              <textarea
                ref={promptTextareaRef}
                rows={2}
                value={promptInput}
                onChange={(e) => setPromptInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={
                  isRunning
                    ? "Agent is running — click Stop to interrupt..."
                    : "Ask Snap Build to add a feature or fix a bug..."
                }
                className="min-h-[48px] flex-1 resize-none overflow-hidden bg-transparent px-2 pt-1 pb-1.5 text-sm leading-relaxed text-zinc-100 placeholder-zinc-500 outline-none"
              />
              {isRunning ? (
                <button
                  type="button"
                  onClick={handleStop}
                  disabled={stopping}
                  title="Stop generating"
                  aria-label="Stop generating"
                  className="group relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-zinc-950 shadow-md transition-all duration-200 ease-out hover:scale-105 hover:bg-white disabled:opacity-50"
                >
                  {stopping ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Square className="h-3.5 w-3.5 fill-current" />
                  )}
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!promptInput.trim() || sending}
                  title="Send prompt"
                  aria-label="Send prompt"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-zinc-950 shadow-sm transition-all duration-200 ease-out hover:bg-white disabled:cursor-not-allowed disabled:opacity-35"
                >
                  {sending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <ArrowUp className="h-4 w-4" />
                  )}
                </button>
              )}
            </div>
          </form>
        </section>

        {/* Draggable Vertical Resizer (Desktop) */}
        <div
          role="separator"
          aria-orientation="vertical"
          title="Drag to resize"
          onMouseDown={() => setIsDragging(true)}
          className={`hidden w-1.5 shrink-0 cursor-col-resize items-center justify-center transition-colors lg:flex ${
            isDragging ? "bg-zinc-400/40" : "bg-transparent hover:bg-white/[0.12]"
          }`}
        />

        {/* Right: Preview / File Explorer */}
        <section className="flex min-h-0 flex-1 flex-col overflow-hidden bg-[#0D0D12]">
          {activeTab === "preview" ? (
            <div className="flex h-full min-h-0 flex-col p-3">
              {/* Browser Frame Card */}
              <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-white/[0.08] bg-[#111116] shadow-2xl">
                {/* Preview Toolbar */}
                <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] bg-[#141419] px-3 py-2">
                  {/* Left: Viewport Switcher */}
                  <div className="flex items-center gap-1 rounded-lg border border-white/[0.08] bg-[#0D0D12] p-0.5">
                    <button
                      type="button"
                      onClick={() => setViewport("desktop")}
                      title="Desktop view"
                      className={`rounded-md p-1.5 transition ${
                        viewport === "desktop"
                          ? "bg-[#18181F] text-white"
                          : "text-zinc-500 hover:text-zinc-200"
                      }`}
                    >
                      <Monitor className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewport("tablet")}
                      title="Tablet view (768px)"
                      className={`rounded-md p-1.5 transition ${
                        viewport === "tablet"
                          ? "bg-[#18181F] text-white"
                          : "text-zinc-500 hover:text-zinc-200"
                      }`}
                    >
                      <Tablet className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewport("mobile")}
                      title="Mobile view (375px)"
                      className={`rounded-md p-1.5 transition ${
                        viewport === "mobile"
                          ? "bg-[#18181F] text-white"
                          : "text-zinc-500 hover:text-zinc-200"
                      }`}
                    >
                      <Smartphone className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {/* Center: Address Bar */}
                  <div className="flex min-w-0 flex-1 items-center gap-2 rounded-lg border border-white/[0.06] bg-[#09090B] px-2.5 py-1">
                    <span className="truncate font-mono text-[11px] text-zinc-400">
                      {previewUrl || "Preview URL unavailable"}
                    </span>
                  </div>

                  {/* Right: Reload, Copy URL, Open in New Tab */}
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setRuntimeError(null);
                        setIframeKey((k) => k + 1);
                      }}
                      title="Reload preview"
                      className="rounded-lg border border-white/[0.08] bg-[#18181F] p-1.5 text-zinc-300 transition hover:bg-white/[0.08] hover:text-white"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={handleCopyUrl}
                      disabled={!previewUrl}
                      title="Copy preview URL"
                      className="inline-flex items-center gap-1 rounded-lg border border-white/[0.08] bg-[#18181F] px-2 py-1 text-[11px] text-zinc-300 transition hover:bg-white/[0.08] hover:text-white disabled:opacity-40"
                    >
                      {copiedUrl ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-400" />
                          <span className="text-emerald-400">Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          <span className="hidden sm:inline">Copy</span>
                        </>
                      )}
                    </button>

                    {previewUrl && (
                      <a
                        href={previewUrl}
                        target="_blank"
                        rel="noreferrer"
                        title="Open in new tab"
                        className="inline-flex items-center gap-1 rounded-lg border border-white/[0.08] bg-[#18181F] px-2 py-1 text-[11px] text-zinc-300 transition hover:bg-white/[0.08] hover:text-white"
                      >
                        <ExternalLink className="h-3 w-3" />
                        <span className="hidden sm:inline">Open</span>
                      </a>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setDeployError(null);
                        setDeployModalOpen(true);
                      }}
                      disabled={isRunning || !previewUrl}
                      title="Publish app"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#FF549A] to-[#7C5CFF] px-2.5 py-1 text-[11px] font-semibold text-white shadow-sm shadow-[#FF549A]/20 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      {deployUrl && !deploying && (
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />
                      )}
                      {deploying ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Rocket className="h-3 w-3" />
                      )}
                      <span>{deploying ? "Publishing..." : "Deploy"}</span>
                    </button>
                  </div>
                </div>

                {/* Runtime Error Feedback Banner */}
                {runtimeError && (
                  <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-rose-500/25 bg-rose-950/40 px-3 py-2 text-xs text-rose-200">
                    <div className="flex min-w-0 items-center gap-2">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-rose-400" />
                      <span className="truncate text-[11px]">
                        Something went wrong in the preview.
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleFixRuntimeError}
                        disabled={isRunning}
                        className="inline-flex items-center gap-1 rounded-md border border-rose-400/30 bg-rose-500/20 px-2 py-1 text-[11px] font-medium text-rose-100 transition hover:bg-rose-500/30 disabled:opacity-40"
                      >
                        <Wrench className="h-3 w-3" />
                        Fix with Snap Build
                      </button>
                      <button
                        type="button"
                        onClick={() => setRuntimeError(null)}
                        title="Dismiss"
                        className="rounded-md p-1 text-rose-300 transition hover:bg-white/[0.08] hover:text-white"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                )}

                {/* Responsive Iframe Container */}
                <div className="flex min-h-0 flex-1 items-stretch justify-center overflow-auto bg-[#09090B]">
                  {previewUrl ? (
                    <iframe
                      key={iframeKey}
                      src={previewUrl}
                      title="Live App Preview"
                      style={{ width: VIEWPORT_WIDTHS[viewport] }}
                      className={`h-full max-w-full border-0 bg-white transition-[width] duration-200 ease-out ${
                        viewport !== "desktop"
                          ? "border-x border-white/[0.1] shadow-2xl"
                          : ""
                      } ${isDragging ? "pointer-events-none" : ""}`}
                      sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-modals"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-3 px-4 text-center">
                      <p className="text-xs text-zinc-400">
                        {sandboxError || "No active sandbox preview URL"}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setSandboxError(null);
                          projectsApi
                            .get(projectId)
                            .then((data) => {
                              setPreviewUrl(data.previewUrl || "");
                              setSandboxError(data.sandboxError || null);
                              setIframeKey((k) => k + 1);
                            })
                            .catch((err) => setSandboxError(err.message));
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#18181F] px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:bg-white/[0.08]"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        Reconnect Sandbox
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <FileExplorer projectId={projectId} refreshKey={filesRefreshKey} />
          )}
        </section>
      </div>

      <DeployModal
        isOpen={deployModalOpen}
        onClose={() => setDeployModalOpen(false)}
        projectTitle={project?.title}
        deployUrl={deployUrl}
        deploying={deploying}
        deployError={deployError}
        onDeploy={handleDeploy}
        canDeploy={!isRunning && Boolean(previewUrl)}
      />
    </div>
  );
}
