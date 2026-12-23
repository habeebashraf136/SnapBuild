import { logger } from "../config/logger.js";
import { getMessagesAfter } from "../db/queries/messages.queries.js";
import { updateProjectSummary } from "../db/queries/projects.queries.js";
import { summarizeText } from "../services/llm/index.js";

const RECENT_UNCOMPACTED_COUNT = 4;
const SUMMARIZE_THRESHOLD = 16;
const KEEP_RECENT_ON_SUMMARIZE = 6;

function formatToolOutput(output, maxLen = 2000) {
  const str = typeof output === "string" ? output : JSON.stringify(output);
  if (str.length <= maxLen) return str;
  return `${str.slice(0, maxLen)}\n...[truncated]`;
}

function rowToLlmMessage(row, isOlder) {
  const content = row.content || {};

  if (row.role === "user" && row.type === "text") {
    return {
      role: "user",
      content: content.text || "",
    };
  }

  if (row.role === "assistant" && row.type === "text") {
    return {
      role: "assistant",
      content: content.text || "",
    };
  }

  if (row.role === "assistant" && row.type === "tool_call") {
    const rawCalls = Array.isArray(content.toolCalls)
      ? content.toolCalls
      : [content];

    const toolCalls = rawCalls.map((tc) => ({
      id: tc.id || tc.toolCallId,
      name: tc.name,
      args: tc.args || (tc.path ? { path: tc.path } : {}),
      ...(tc.thoughtSignature ? { thoughtSignature: tc.thoughtSignature } : {}),
    }));

    return {
      role: "assistant",
      content: content.text || null,
      toolCalls,
    };
  }

  if (row.role === "tool" && row.type === "tool_result") {
    const rawOutput =
      typeof content.output === "string"
        ? content.output
        : JSON.stringify(content.output ?? "");
    const compactedOutput = isOlder
      ? formatToolOutput(rawOutput, 200)
      : formatToolOutput(rawOutput, 2000);

    return {
      role: "tool",
      toolCallId: content.toolCallId,
      name: content.name,
      content: compactedOutput,
    };
  }

  return null;
}

const MAX_CONTEXT_CHARS = 14000;

function estimateMessageChars(msg) {
  let len = (msg.content || "").length;
  if (Array.isArray(msg.toolCalls)) {
    len += JSON.stringify(msg.toolCalls).length;
  }
  return len;
}

export async function buildContext(project) {
  const rows = await getMessagesAfter(project.id, project.summarized_until);

  const contextParts = [`Project Goal: ${project.initial_prompt}`];
  if (project.context_summary) {
    contextParts.push(`Prior Session Summary:\n${project.context_summary}`);
  }

  const preamble = {
    role: "user",
    content: `[Project Context]\n${contextParts.join("\n\n")}`,
  };

  const history = [];
  const cutoff = Math.max(0, rows.length - RECENT_UNCOMPACTED_COUNT);

  for (let i = 0; i < rows.length; i++) {
    const isOlder = i < cutoff;
    const mapped = rowToLlmMessage(rows[i], isOlder);
    if (mapped) {
      history.push(mapped);
    }
  }

  let totalChars =
    estimateMessageChars(preamble) +
    history.reduce((sum, m) => sum + estimateMessageChars(m), 0);

  while (totalChars > MAX_CONTEXT_CHARS && history.length > 2) {
    const removed = history.shift();
    totalChars -= estimateMessageChars(removed);
    while (history.length > 1 && history[0].role === "tool") {
      const orphan = history.shift();
      totalChars -= estimateMessageChars(orphan);
    }
  }

  return [preamble, ...history];
}

export async function maybeSummarize(project) {
  const rows = await getMessagesAfter(project.id, project.summarized_until);
  if (rows.length <= SUMMARIZE_THRESHOLD) {
    return null;
  }

  const splitIndex = rows.length - KEEP_RECENT_ON_SUMMARIZE;
  const olderRows = rows.slice(0, splitIndex);
  if (olderRows.length === 0) {
    return null;
  }

  const transcript = olderRows
    .map((r) => `[${r.role}/${r.type}] ${JSON.stringify(r.content)}`)
    .join("\n");

  const prompt = [
    `Project Goal: ${project.initial_prompt}`,
    project.context_summary
      ? `Existing Summary:\n${project.context_summary}`
      : "Existing Summary: None",
    `New Events to Merge:\n${transcript}`,
    `Produce a tight technical summary covering: (1) app goal, (2) files built/modified, (3) packages installed, and (4) current build/runtime state.`,
  ].join("\n\n");

  try {
    const newSummary = await summarizeText(prompt);
    const summarizedUntil = olderRows[olderRows.length - 1].created_at;

    await updateProjectSummary(project.id, {
      contextSummary: newSummary,
      summarizedUntil,
    });

    project.context_summary = newSummary;
    project.summarizedUntil = summarizedUntil;
    project.summarized_until = summarizedUntil;
    return newSummary;
  } catch (err) {
    logger.warn(
      `[ContextManager] Summarization skipped for project ${project.id}: ${err.message}`
    );
    return null;
  }
}

