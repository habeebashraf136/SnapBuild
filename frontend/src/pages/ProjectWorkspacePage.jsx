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
import { ThemeToggle } from "../components/ThemeToggle.jsx";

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
  const [mobilePane, setMobilePane] = useState("chat"); // "chat" | "preview" below md (768px)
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
      <div className="flex h-screen flex-col items-center justify-center gap-3 bg-[var(--bg)] px-4 text-center">
        <p className="text-sm text-[var(--danger)]">{loadError}</p>
        <Link
          to="/"
          className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--surface-elevated)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Projects
        </Link>
      </div>
    );
  }

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[var(--bg)] text-[var(--text-primary)]">
      {/* Top Bar (48px) */}
      <header className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface)] px-3 sm:px-4">
        <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
          <Link
            to="/"
            className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-2 text-xs font-medium text-[var(--text-primary)] transition-opacity hover:opacity-85"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Projects</span>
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
              className="h-7 max-w-[180px] rounded-md border border-[var(--accent)] bg-[var(--surface-elevated)] px-2 text-xs font-semibold text-[var(--text-primary)] outline-none sm:max-w-[320px] sm:text-sm"
            />
          ) : (
            <button
              type="button"
              onClick={() => {
                setTitleDraft(project?.title || "");
                setEditingTitle(true);
              }}
              title="Click to rename project"
              className="group inline-flex min-w-0 items-center gap-1.5 rounded-md px-1 py-0.5 text-left transition-colors hover:bg-[var(--surface-elevated)]"
            >
              <h1 className="max-w-[130px] truncate text-xs font-semibold tracking-tight text-[var(--text-primary)] sm:max-w-[300px] sm:text-[13px]">
                {project?.title}
              </h1>
              <Pencil className="h-3 w-3 shrink-0 text-[var(--text-muted)] opacity-0 transition-opacity group-hover:opacity-100" />
            </button>
          )}

          <span
            className={`hidden shrink-0 items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium sm:inline-flex ${
              isRunning
                ? "bg-[var(--warning-muted)] text-[var(--warning)]"
                : "bg-[var(--success-muted)] text-[var(--success)]"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                isRunning
                  ? "animate-pulse bg-[var(--warning)]"
                  : "bg-[var(--success)]"
              }`}
            />
            {isRunning ? "Building..." : "Ready"}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <ThemeToggle />

          {/* Preview | Files Segmented Toggle */}
          <div className="flex shrink-0 items-center gap-0.5 rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] p-0.5">
            <button
              type="button"
              onClick={() => {
                setActiveTab("preview");
                setMobilePane("preview");
              }}
              className={`inline-flex h-6 items-center gap-1.5 rounded-[5px] px-2.5 text-xs font-medium transition-colors ${
                activeTab === "preview"
                  ? "border border-[var(--border)] bg-[var(--surface)] text-[var(--text-primary)]"
                  : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              }`}
            >
              <Globe className="h-3 w-3" />
              <span className="hidden sm:inline">Preview</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab("files");
                setMobilePane("preview");
              }}
              className={`inline-flex h-6 items-center gap-1.5 rounded-[5px] px-2.5 text-xs font-medium transition-colors ${
                activeTab === "files"
                  ? "border border-[var(--border)] bg-[var(--surface)] text-[var(--text-primary)]"
                  : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              }`}
            >
              <FolderTree className="h-3 w-3" />
              <span className="hidden sm:inline">Files</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Chat | Preview Tab Switch (< 768px) */}
      <div className="flex shrink-0 items-center border-b border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 md:hidden">
        <div className="grid w-full grid-cols-2 rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] p-0.5">
          <button
            type="button"
            onClick={() => setMobilePane("chat")}
            className={`rounded-[5px] py-1 text-xs font-medium transition-colors ${
              mobilePane === "chat"
                ? "border border-[var(--border)] bg-[var(--surface)] text-[var(--text-primary)]"
                : "text-[var(--text-muted)]"
            }`}
          >
            Chat
          </button>
          <button
            type="button"
            onClick={() => setMobilePane("preview")}
            className={`rounded-[5px] py-1 text-xs font-medium transition-colors ${
              mobilePane === "preview"
                ? "border border-[var(--border)] bg-[var(--surface)] text-[var(--text-primary)]"
                : "text-[var(--text-muted)]"
            }`}
          >
            {activeTab === "files" ? "Files" : "Preview"}
          </button>
        </div>
      </div>

      {/* Split Workspace */}
      <div
        ref={splitContainerRef}
        className={`flex min-h-0 flex-1 flex-col md:flex-row ${
          isDragging ? "select-none" : ""
        }`}
      >
        {/* Left: Chat & Tool Timeline */}
        <section
          style={{ "--chat-width": `${chatWidth}px` }}
          className={`${
            mobilePane === "chat" ? "flex" : "hidden"
          } min-h-0 flex-1 flex-col bg-[var(--bg)] md:flex md:h-full md:w-[var(--chat-width)] md:flex-none md:shrink-0 md:border-r md:border-[var(--border)]`}
        >
          <ChatTimeline
            items={items}
            isRunning={isRunning}
            onRetryLastPrompt={handleRetryLastPrompt}
          />

          <form
            onSubmit={handleSendPrompt}
            className="border-t border-[var(--border)] bg-[var(--surface)] p-3"
          >
            <div className="flex items-end gap-2 rounded-[10px] border border-[var(--border)] bg-[var(--surface-elevated)] p-2 transition-colors focus-within:border-[var(--accent)]">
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
                className="min-h-[44px] flex-1 resize-none overflow-hidden bg-transparent px-1.5 pt-0.5 pb-1 text-[13px] leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none"
              />
              {isRunning ? (
                <button
                  type="button"
                  onClick={handleStop}
                  disabled={stopping}
                  title="Stop generating"
                  aria-label="Stop generating"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[var(--text-primary)] text-[var(--bg)] transition-opacity hover:opacity-90 disabled:opacity-50"
                >
                  {stopping ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Square className="h-3 w-3 fill-current" />
                  )}
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!promptInput.trim() || sending}
                  title="Send prompt"
                  aria-label="Send prompt"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[var(--text-primary)] text-[var(--bg)] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-35"
                >
                  {sending ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <ArrowUp className="h-3.5 w-3.5" />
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
          className={`hidden w-1 shrink-0 cursor-col-resize transition-colors md:block ${
            isDragging
              ? "bg-[var(--accent)]"
              : "bg-transparent hover:bg-[var(--border)]"
          }`}
        />

        {/* Right: Preview / File Explorer */}
        <section
          className={`${
            mobilePane === "preview" ? "flex" : "hidden"
          } min-h-0 flex-1 flex-col overflow-hidden bg-[var(--bg)] md:flex`}
        >
          {activeTab === "preview" ? (
            <div className="flex h-full min-h-0 flex-col p-2.5">
              {/* Browser Frame Card */}
              <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--surface)]">
                {/* Preview Toolbar */}
                <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5">
                  {/* Left: Viewport Switcher */}
                  <div className="flex items-center gap-0.5 rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] p-0.5">
                    <button
                      type="button"
                      onClick={() => setViewport("desktop")}
                      title="Desktop view"
                      className={`rounded-[5px] p-1 transition-colors ${
                        viewport === "desktop"
                          ? "bg-[var(--surface)] text-[var(--text-primary)]"
                          : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      <Monitor className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewport("tablet")}
                      title="Tablet view (768px)"
                      className={`rounded-[5px] p-1 transition-colors ${
                        viewport === "tablet"
                          ? "bg-[var(--surface)] text-[var(--text-primary)]"
                          : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      <Tablet className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewport("mobile")}
                      title="Mobile view (375px)"
                      className={`rounded-[5px] p-1 transition-colors ${
                        viewport === "mobile"
                          ? "bg-[var(--surface)] text-[var(--text-primary)]"
                          : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      <Smartphone className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {/* Center: Address Bar */}
                  <div className="flex h-7 min-w-0 flex-1 items-center rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5">
                    <span className="truncate font-mono text-xs text-[var(--text-muted)]">
                      {previewUrl || "Preview URL unavailable"}
                    </span>
                  </div>

                  {/* Right: Reload, Copy URL, Open, Deploy */}
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setRuntimeError(null);
                        setIframeKey((k) => k + 1);
                      }}
                      title="Reload preview"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)]"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={handleCopyUrl}
                      disabled={!previewUrl}
                      title="Copy preview URL"
                      className="inline-flex h-7 items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-2 text-xs text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)] disabled:opacity-40"
                    >
                      {copiedUrl ? (
                        <>
                          <Check className="h-3 w-3 text-[var(--success)]" />
                          <span className="hidden text-[var(--success)] sm:inline">
                            Copied
                          </span>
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
                        className="inline-flex h-7 items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-2 text-xs text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)]"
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
                      className="inline-flex h-7 items-center gap-1.5 rounded-md bg-[var(--text-primary)] px-2.5 text-xs font-medium text-[var(--bg)] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      {deployUrl && !deploying && (
                        <span className="h-1.5 w-1.5 rounded-full bg-[var(--success)]" />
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
                  <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--danger)]/30 bg-[var(--danger-muted)] px-3 py-1.5 text-xs text-[var(--danger)]">
                    <div className="flex min-w-0 items-center gap-2">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate text-xs">
                        Something went wrong in the preview.
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleFixRuntimeError}
                        disabled={isRunning}
                        className="inline-flex h-6 items-center gap-1 rounded border border-[var(--danger)]/30 bg-[var(--surface)] px-2 text-[11px] font-medium text-[var(--danger)] transition-opacity hover:opacity-85 disabled:opacity-40"
                      >
                        <Wrench className="h-3 w-3" />
                        Fix with Snap Build
                      </button>
                      <button
                        type="button"
                        onClick={() => setRuntimeError(null)}
                        title="Dismiss"
                        className="rounded p-0.5 text-[var(--danger)] transition-opacity hover:opacity-75"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                )}

                {/* Responsive Iframe Container */}
                <div className="flex min-h-0 flex-1 items-stretch justify-center overflow-auto bg-[var(--bg)]">
                  {previewUrl ? (
                    <iframe
                      key={iframeKey}
                      src={previewUrl}
                      title="Live App Preview"
                      style={{ width: VIEWPORT_WIDTHS[viewport] }}
                      className={`h-full max-w-full border-0 bg-white transition-[width] duration-200 ease-out ${
                        viewport !== "desktop"
                          ? "border-x border-[var(--border)]"
                          : ""
                      } ${isDragging ? "pointer-events-none" : ""}`}
                      sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-modals"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-3 px-4 text-center">
                      <p className="text-xs text-[var(--text-muted)]">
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
                        className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--surface-elevated)]"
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
