import {
  AlertCircle,
  Bot,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Copy,
  Cpu,
  FileCode2,
  FolderOpen,
  Globe,
  Loader2,
  RotateCcw,
  Terminal,
  Trash2,
  User,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { formatErrorMessage } from "../utils/formatError.js";

function CodeBlock({ language, code }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard permission errors
    }
  }

  return (
    <div className="my-3 overflow-hidden rounded-xl border border-white/[0.08] bg-[#09090B]">
      <div className="flex items-center justify-between border-b border-white/[0.06] bg-[#141419] px-3 py-1.5 text-[11px] text-zinc-400">
        <span className="font-mono">{language || "code"}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] text-zinc-400 transition hover:bg-white/[0.06] hover:text-zinc-100"
        >
          {copied ? (
            <>
              <Check className="h-3 w-3 text-emerald-400" />
              <span className="text-emerald-400">Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="overflow-x-auto p-3.5 font-mono text-xs leading-relaxed text-zinc-200">
        <code>{code}</code>
      </pre>
    </div>
  );
}

function AssistantMarkdown({ text }) {
  return (
    <div className="prose-invert max-w-none text-sm leading-relaxed text-zinc-200">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: ({ children }) => (
            <h1 className="mt-3 mb-2 text-base font-semibold tracking-tight text-white first:mt-0">
              {children}
            </h1>
          ),
          h2: ({ children }) => (
            <h2 className="mt-3 mb-1.5 text-sm font-semibold tracking-tight text-white first:mt-0">
              {children}
            </h2>
          ),
          h3: ({ children }) => (
            <h3 className="mt-2.5 mb-1 text-sm font-medium text-zinc-100 first:mt-0">
              {children}
            </h3>
          ),
          p: ({ children }) => (
            <p className="mb-2.5 last:mb-0 leading-relaxed text-zinc-200">
              {children}
            </p>
          ),
          strong: ({ children }) => (
            <strong className="font-semibold text-white">{children}</strong>
          ),
          ul: ({ children }) => (
            <ul className="mb-2.5 list-disc space-y-1 pl-5 text-zinc-300 last:mb-0">
              {children}
            </ul>
          ),
          ol: ({ children }) => (
            <ol className="mb-2.5 list-decimal space-y-1 pl-5 text-zinc-300 last:mb-0">
              {children}
            </ol>
          ),
          li: ({ children }) => <li className="leading-relaxed">{children}</li>,
          a: ({ href, children }) => (
            <a
              href={href}
              target="_blank"
              rel="noreferrer"
              className="font-medium text-zinc-100 underline decoration-zinc-500 underline-offset-2 hover:decoration-white"
            >
              {children}
            </a>
          ),
          blockquote: ({ children }) => (
            <blockquote className="my-2.5 border-l-2 border-zinc-700 pl-3 text-zinc-400">
              {children}
            </blockquote>
          ),
          code: ({ className, children, ...props }) => {
            const raw = String(children ?? "").replace(/\n$/, "");
            const match = /language-(\w+)/.exec(className || "");
            const isBlock = Boolean(match) || raw.includes("\n");

            if (isBlock) {
              return <CodeBlock language={match?.[1]} code={raw} />;
            }

            return (
              <code
                className="rounded-md border border-white/[0.08] bg-[#18181F] px-1.5 py-0.5 font-mono text-[12px] text-zinc-100"
                {...props}
              >
                {children}
              </code>
            );
          },
          pre: ({ children }) => <>{children}</>,
        }}
      >
        {text || ""}
      </ReactMarkdown>
    </div>
  );
}

function ToolIcon({ name }) {
  switch (name) {
    case "write_file":
    case "read_file":
      return <FileCode2 className="h-3.5 w-3.5 text-zinc-300" />;
    case "list_files":
      return <FolderOpen className="h-3.5 w-3.5 text-amber-400" />;
    case "delete_file":
      return <Trash2 className="h-3.5 w-3.5 text-rose-400" />;
    case "run_bash":
      return <Terminal className="h-3.5 w-3.5 text-emerald-400" />;
    case "web_search":
      return <Globe className="h-3.5 w-3.5 text-sky-400" />;
    case "delegate_subagent":
      return <Cpu className="h-3.5 w-3.5 text-sky-400" />;
    default:
      return <Terminal className="h-3.5 w-3.5 text-zinc-400" />;
  }
}

function formatActionVerb(name) {
  switch (name) {
    case "write_file":
      return "Wrote";
    case "read_file":
      return "Read";
    case "list_files":
      return "Listed";
    case "delete_file":
      return "Deleted";
    case "run_bash":
      return "Ran";
    case "web_search":
      return "Searched";
    case "delegate_subagent":
      return "Delegated";
    default:
      return name;
  }
}

function getToolTarget(name, args) {
  if (
    name === "write_file" ||
    name === "read_file" ||
    name === "delete_file" ||
    name === "list_files"
  ) {
    return args?.path || ".";
  }
  if (name === "run_bash") {
    return args?.command || "bash";
  }
  if (name === "web_search") {
    return args?.query || "";
  }
  if (name === "delegate_subagent") {
    return args?.task || "subagent";
  }
  return "";
}

function formatDuration(ms) {
  if (!ms || ms < 0) return null;
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

function ToolRow({ name, args, output, status = "done", durationMs }) {
  const [expanded, setExpanded] = useState(false);
  const verb = formatActionVerb(name);
  const target = getToolTarget(name, args);
  const durationLabel = formatDuration(durationMs);

  return (
    <div className="text-xs">
      <button
        type="button"
        onClick={() => output && setExpanded((v) => !v)}
        className={`flex w-full items-center justify-between gap-2.5 px-3.5 py-2 text-left transition-colors duration-150 ${
          output ? "cursor-pointer hover:bg-white/[0.03]" : "cursor-default"
        }`}
      >
        <div className="flex min-w-0 items-center gap-2">
          <ToolIcon name={name} />
          <span className="shrink-0 text-zinc-400">{verb}</span>
          <span className="truncate font-mono text-[11px] text-zinc-200">
            {target}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {durationLabel && (
            <span className="font-mono text-[10px] text-zinc-500">
              {durationLabel}
            </span>
          )}
          {status === "running" ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-zinc-300" />
          ) : (
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400/90" />
          )}
          {output &&
            (expanded ? (
              <ChevronDown className="h-3.5 w-3.5 text-zinc-500" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5 text-zinc-500" />
            ))}
        </div>
      </button>

      {expanded && output && (
        <pre className="max-h-48 overflow-auto border-t border-white/[0.06] bg-[#09090B]/90 px-3.5 py-2.5 font-mono text-[11px] leading-relaxed text-zinc-300 whitespace-pre-wrap break-words">
          {typeof output === "string" ? output : JSON.stringify(output, null, 2)}
        </pre>
      )}
    </div>
  );
}

function SubagentRow({ task, focusPath, report, status = "done" }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="text-xs">
      <button
        type="button"
        onClick={() => report && setExpanded((v) => !v)}
        className={`flex w-full items-center justify-between gap-2.5 px-3.5 py-2 text-left transition-colors duration-150 ${
          report ? "cursor-pointer hover:bg-white/[0.03]" : "cursor-default"
        }`}
      >
        <div className="flex min-w-0 items-center gap-2">
          <Cpu className="h-3.5 w-3.5 shrink-0 text-sky-400" />
          <span className="shrink-0 text-zinc-400">Sub-agent</span>
          <span className="truncate font-mono text-[11px] text-sky-200">
            {focusPath || "."}: {task}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {status === "running" ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-400" />
          ) : (
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400/90" />
          )}
          {report &&
            (expanded ? (
              <ChevronDown className="h-3.5 w-3.5 text-zinc-500" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5 text-zinc-500" />
            ))}
        </div>
      </button>

      {expanded && report && (
        <p className="border-t border-white/[0.06] bg-[#09090B]/90 px-3.5 py-2.5 text-[11px] leading-relaxed text-sky-200/85 whitespace-pre-wrap">
          {report}
        </p>
      )}
    </div>
  );
}

function buildGroupSummary(steps, hasRunning) {
  let writes = 0;
  let reads = 0;
  let commands = 0;
  let searches = 0;
  let subagents = 0;
  let totalDurationMs = 0;

  for (const s of steps) {
    if (s.durationMs) totalDurationMs += s.durationMs;
    if (s.kind === "subagent") {
      subagents += 1;
    } else if (s.name === "write_file" || s.name === "delete_file") {
      writes += 1;
    } else if (s.name === "read_file" || s.name === "list_files") {
      reads += 1;
    } else if (s.name === "run_bash") {
      commands += 1;
    } else if (s.name === "web_search") {
      searches += 1;
    }
  }

  if (hasRunning) {
    const activeStep = [...steps].reverse().find((s) => s.status === "running");
    if (activeStep?.kind === "tool") {
      return {
        label: `${formatActionVerb(activeStep.name)} ${getToolTarget(activeStep.name, activeStep.args)}...`,
        duration: null,
      };
    }
    return {
      label: `Working in sandbox (${steps.length} ${steps.length === 1 ? "step" : "steps"})...`,
      duration: null,
    };
  }

  const parts = [];
  if (writes > 0) parts.push(`${writes} ${writes === 1 ? "file" : "files"} edited`);
  if (commands > 0) parts.push(`${commands} ${commands === 1 ? "command" : "commands"}`);
  if (searches > 0) parts.push(`${searches} ${searches === 1 ? "search" : "searches"}`);
  if (reads > 0 && writes === 0 && commands === 0) {
    parts.push(`${reads} ${reads === 1 ? "file" : "files"} inspected`);
  }
  if (subagents > 0) parts.push(`${subagents} sub-agent`);

  return {
    label:
      parts.length > 0
        ? parts.join(" • ")
        : `${steps.length} ${steps.length === 1 ? "step" : "steps"}`,
    duration: formatDuration(totalDurationMs),
  };
}

function ToolActivityGroup({ entries, toolOutputsById }) {
  const steps = [];
  const notes = [];

  for (const entry of entries) {
    if (entry.type === "tool_call") {
      if (entry.content?.text) {
        notes.push(entry.content.text);
      }
      const toolCalls = Array.isArray(entry.content?.toolCalls)
        ? entry.content.toolCalls
        : [];
      for (let i = 0; i < toolCalls.length; i++) {
        const tc = toolCalls[i];
        const callId = tc.id || tc.toolCallId || `${entry.id || "tc"}-${i}`;
        steps.push({
          kind: "tool",
          key: callId,
          name: tc.name,
          args: tc.args || (tc.path ? { path: tc.path } : {}),
          output: tc.output ?? toolOutputsById.get(callId),
          status: tc.status === "running" ? "running" : "done",
          durationMs: tc.durationMs || null,
        });
      }
    } else if (entry.type === "subagent") {
      steps.push({
        kind: "subagent",
        key: entry.id || `sub-${steps.length}`,
        task: entry.content?.task,
        focusPath: entry.content?.focusPath,
        report: entry.content?.report,
        status: entry.content?.status === "running" ? "running" : "done",
      });
    }
  }

  const hasRunning = steps.some((s) => s.status === "running");
  const [expanded, setExpanded] = useState(hasRunning);
  const wasRunningRef = useRef(hasRunning);

  useEffect(() => {
    if (hasRunning && !wasRunningRef.current) {
      setExpanded(true);
    } else if (!hasRunning && wasRunningRef.current) {
      setExpanded(false);
    }
    wasRunningRef.current = hasRunning;
  }, [hasRunning]);

  if (steps.length === 0) return null;

  const { label, duration } = buildGroupSummary(steps, hasRunning);

  return (
    <div className="space-y-2 pl-10 animate-fade-in">
      {notes.map((note, i) => (
        <p key={i} className="text-xs leading-relaxed text-zinc-400">
          {note}
        </p>
      ))}

      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="inline-flex items-center gap-2 rounded-lg border border-white/[0.06] bg-[#111116] px-2.5 py-1.5 text-xs font-medium text-zinc-300 transition-colors duration-150 hover:border-white/[0.12] hover:bg-[#18181F] hover:text-white"
      >
        {hasRunning ? (
          <Loader2 className="h-3 w-3 animate-spin text-zinc-300" />
        ) : (
          <CheckCircle2 className="h-3 w-3 text-emerald-400" />
        )}
        <span>{label}</span>
        {duration && (
          <span className="font-mono text-[10px] text-zinc-500">
            {duration}
          </span>
        )}
        {expanded ? (
          <ChevronDown className="h-3.5 w-3.5 text-zinc-500" />
        ) : (
          <ChevronRight className="h-3.5 w-3.5 text-zinc-500" />
        )}
      </button>

      {expanded && (
        <div className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#111116] divide-y divide-white/[0.06] animate-fade-in">
          {steps.map((step) =>
            step.kind === "subagent" ? (
              <SubagentRow
                key={step.key}
                task={step.task}
                focusPath={step.focusPath}
                report={step.report}
                status={step.status}
              />
            ) : (
              <ToolRow
                key={step.key}
                name={step.name}
                args={step.args}
                output={step.output}
                status={step.status}
                durationMs={step.durationMs}
              />
            )
          )}
        </div>
      )}
    </div>
  );
}

export function ChatTimeline({ items, isRunning, onRetryLastPrompt }) {
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [items.length, isRunning]);

  const toolOutputsById = new Map();
  for (const item of items) {
    if (
      item.role === "tool" &&
      item.type === "tool_result" &&
      item.content?.toolCallId
    ) {
      toolOutputsById.set(item.content.toolCallId, item.content.output);
    }
  }

  const blocks = [];
  let currentToolEntries = [];

  function flushToolEntries() {
    if (currentToolEntries.length > 0) {
      blocks.push({
        kind: "tool_group",
        key: currentToolEntries[0].id || `group-${blocks.length}`,
        entries: currentToolEntries,
      });
      currentToolEntries = [];
    }
  }

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (item.role === "tool" && item.type === "tool_result") {
      continue;
    }
    if (
      (item.role === "assistant" && item.type === "tool_call") ||
      (item.role === "assistant" && item.type === "subagent")
    ) {
      currentToolEntries.push(item);
      continue;
    }

    flushToolEntries();
    blocks.push({
      kind: "message",
      key: item.id || `msg-${i}`,
      item,
    });
  }
  flushToolEntries();

  return (
    <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
      {blocks.length === 0 && (
        <div className="flex h-full items-center justify-center text-sm text-zinc-500">
          Waiting for the agent to start...
        </div>
      )}

      {blocks.map((block, blockIdx) => {
        if (block.kind === "tool_group") {
          return (
            <ToolActivityGroup
              key={block.key}
              entries={block.entries}
              toolOutputsById={toolOutputsById}
            />
          );
        }

        const item = block.item;

        if (item.role === "user" && item.type === "text") {
          return (
            <div key={block.key} className="flex min-w-0 items-start gap-3 animate-fade-in">
              <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/[0.08] bg-[#18181F] text-zinc-300">
                <User className="h-3.5 w-3.5" />
              </div>
              <div className="min-w-0 max-w-full flex-1 rounded-2xl rounded-tl-sm border border-white/[0.08] bg-[#18181F] px-4 py-2.5 text-sm leading-relaxed text-zinc-100 whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
                {item.content?.text}
              </div>
            </div>
          );
        }

        if (item.role === "assistant" && item.type === "text") {
          return (
            <div key={block.key} className="flex min-w-0 items-start gap-3 animate-fade-in">
              <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/[0.1] bg-[#111116] text-zinc-200">
                <Bot className="h-3.5 w-3.5" />
              </div>
              <div className="min-w-0 flex-1 overflow-hidden rounded-2xl rounded-tl-sm border border-white/[0.06] bg-[#111116]/70 px-4 py-3 break-words [overflow-wrap:anywhere]">
                <AssistantMarkdown text={item.content?.text} />
              </div>
            </div>
          );
        }

        if (item.type === "error") {
          const isLastBlock = blockIdx === blocks.length - 1;
          return (
            <div key={block.key} className="pl-10 animate-fade-in">
              <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-rose-500/25 bg-rose-950/25 px-3.5 py-2.5 text-xs text-rose-200">
                <div className="flex min-w-0 items-start gap-2.5">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                  <span className="leading-relaxed">
                    {formatErrorMessage(item.content?.message)}
                  </span>
                </div>

                {isLastBlock && onRetryLastPrompt && !isRunning && (
                  <button
                    type="button"
                    onClick={onRetryLastPrompt}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-rose-400/25 bg-rose-500/15 px-2.5 py-1 text-[11px] font-medium text-rose-100 transition hover:bg-rose-500/25"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Retry last prompt
                  </button>
                )}
              </div>
            </div>
          );
        }

        return null;
      })}

      {isRunning && (
        <div className="flex items-center gap-2 pl-10 text-xs text-zinc-400">
          <Loader2 className="h-3.5 w-3.5 animate-spin text-zinc-300" />
          <span>Agent is working in sandbox...</span>
        </div>
      )}

      <div ref={bottomRef} />
    </div>
  );
}
