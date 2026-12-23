import OpenAI from "openai";
import { env } from "../../config/env.js";

let client = null;

function getClient() {
  if (!client) {
    client = new OpenAI({
      apiKey: env.GROQ_API_KEY,
      baseURL: "https://api.groq.com/openai/v1",
      timeout: 60 * 1000,
      maxRetries: 1,
    });
  }
  return client;
}

function safeJsonParse(raw) {
  if (!raw) return {};
  if (typeof raw === "object") return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

function toGroqMessages(systemPrompt, messages) {
  const formatted = [];

  if (systemPrompt) {
    formatted.push({ role: "system", content: systemPrompt });
  }

  for (const msg of messages) {
    if (msg.role === "user") {
      formatted.push({ role: "user", content: msg.content || "" });
    } else if (msg.role === "assistant") {
      const assistantMsg = {
        role: "assistant",
        content: msg.content || null,
      };
      if (Array.isArray(msg.toolCalls) && msg.toolCalls.length > 0) {
        assistantMsg.tool_calls = msg.toolCalls.map((tc) => ({
          id: tc.id || tc.toolCallId,
          type: "function",
          function: {
            name: tc.name,
            arguments: JSON.stringify(tc.args || {}),
          },
        }));
      }
      formatted.push(assistantMsg);
    } else if (msg.role === "tool") {
      formatted.push({
        role: "tool",
        tool_call_id: msg.toolCallId,
        content:
          typeof msg.content === "string"
            ? msg.content
            : JSON.stringify(msg.content),
      });
    }
  }

  return formatted;
}

export async function chatWithTools({
  systemPrompt,
  messages,
  tools,
  signal,
  onTextDelta,
}) {
  const openai = getClient();
  const model = process.env.GROQ_MODEL || env.GROQ_MODEL || "openai/gpt-oss-20b";

  const payload = {
    model,
    messages: toGroqMessages(systemPrompt, messages),
    temperature: 0.2,
  };

  if (Array.isArray(tools) && tools.length > 0) {
    payload.tools = tools.map((tool) => ({
      type: "function",
      function: {
        name: tool.name,
        description: tool.description,
        parameters: tool.parameters,
      },
    }));
    payload.tool_choice = "auto";
  }

  if (typeof onTextDelta === "function") {
    return streamWithRetry(openai, payload, signal, onTextDelta);
  }

  const response = await createWithRetry(openai, payload, signal);
  const message = response.choices?.[0]?.message || {};

  const toolCalls = Array.isArray(message.tool_calls)
    ? message.tool_calls.map((tc) => ({
        id: tc.id,
        name: tc.function?.name?.split("<|")[0]?.trim(),
        args: safeJsonParse(tc.function?.arguments),
      }))
    : [];

  return {
    text: message.content || null,
    toolCalls,
  };
}

function isMalformedToolCallError(err) {
  const status = err?.status;
  const lower = (err?.message || "").toLowerCase();
  return (
    status === 400 &&
    (lower.includes("tool call validation failed") ||
      lower.includes("failed to parse tool call") ||
      lower.includes("parse tool call arguments") ||
      lower.includes("parsing failed") ||
      lower.includes("failed_generation") ||
      lower.includes("could not be parsed") ||
      lower.includes("tool_use_failed") ||
      lower.includes("json_validate_failed") ||
      lower.includes("invalid json") ||
      lower.includes("malformed tool"))
  );
}

async function streamWithRetry(openai, payload, signal, onTextDelta, maxAttempts = 3) {
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    if (signal?.aborted) {
      const abortErr = new Error("Generation stopped by user");
      abortErr.name = "AbortError";
      throw abortErr;
    }

    let emittedAny = false;
    try {
      const stream = await openai.chat.completions.create(
        { ...payload, stream: true },
        { signal }
      );

      let textAcc = "";
      const toolCallsByIndex = new Map();

      for await (const chunk of stream) {
        if (signal?.aborted) {
          const abortErr = new Error("Generation stopped by user");
          abortErr.name = "AbortError";
          throw abortErr;
        }

        const delta = chunk.choices?.[0]?.delta;
        if (!delta) continue;

        if (typeof delta.content === "string" && delta.content.length > 0) {
          emittedAny = true;
          textAcc += delta.content;
          onTextDelta(delta.content);
        }

        if (Array.isArray(delta.tool_calls)) {
          for (const tcDelta of delta.tool_calls) {
            const idx = tcDelta.index ?? 0;
            const existing = toolCallsByIndex.get(idx) || {
              id: "",
              name: "",
              arguments: "",
            };
            if (tcDelta.id) existing.id = tcDelta.id;
            if (tcDelta.function?.name) existing.name += tcDelta.function.name;
            if (tcDelta.function?.arguments) {
              existing.arguments += tcDelta.function.arguments;
            }
            toolCallsByIndex.set(idx, existing);
          }
        }
      }

      const toolCalls = [...toolCallsByIndex.entries()]
        .sort((a, b) => a[0] - b[0])
        .map(([, tc]) => ({
          id: tc.id || `call_${Math.random().toString(36).slice(2)}`,
          name: tc.name.split("<|")[0]?.trim(),
          args: safeJsonParse(tc.arguments),
        }))
        .filter((tc) => Boolean(tc.name));

      return {
        text: textAcc || null,
        toolCalls,
      };
    } catch (err) {
      if (signal?.aborted || err?.name === "AbortError") {
        throw err;
      }

      const status = err?.status;
      const msg = err?.message || "";
      const isRateLimit = status === 429;
      const isServerError = typeof status === "number" && status >= 500 && status < 600;
      const isMalformedToolCall = isMalformedToolCallError(err);

      if (
        emittedAny ||
        attempt === maxAttempts ||
        (!isRateLimit && !isServerError && !isMalformedToolCall)
      ) {
        throw err;
      }

      const waitMatch = msg.match(/try again in ([\d.]+)s/i);
      const waitMs = isRateLimit
        ? Math.min(15000, Math.ceil((Number(waitMatch?.[1]) || 3) * 1000) + 250)
        : attempt * 1000;

      await new Promise((resolve) => setTimeout(resolve, waitMs));
    }
  }
}

async function createWithRetry(openai, payload, signal, maxAttempts = 3) {
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    if (signal?.aborted) {
      const abortErr = new Error("Generation stopped by user");
      abortErr.name = "AbortError";
      throw abortErr;
    }

    try {
      return await openai.chat.completions.create(payload, { signal });
    } catch (err) {
      if (signal?.aborted || err?.name === "AbortError") {
        throw err;
      }

      const status = err?.status;
      const msg = err?.message || "";
      const isRateLimit = status === 429;
      const isServerError = typeof status === "number" && status >= 500 && status < 600;
      const isMalformedToolCall = isMalformedToolCallError(err);

      if (
        attempt === maxAttempts ||
        (!isRateLimit && !isServerError && !isMalformedToolCall)
      ) {
        throw err;
      }

      const waitMatch = msg.match(/try again in ([\d.]+)s/i);
      const waitMs = isRateLimit
        ? Math.min(15000, Math.ceil((Number(waitMatch?.[1]) || 3) * 1000) + 250)
        : attempt * 1000;

      await new Promise((resolve) => setTimeout(resolve, waitMs));
    }
  }
}

export async function summarizeText(prompt) {
  const openai = getClient();
  const model = process.env.GROQ_MODEL || env.GROQ_MODEL || "openai/gpt-oss-20b";

  const response = await openai.chat.completions.create({
    model,
    messages: [
      {
        role: "system",
        content:
          "You summarize coding session histories into concise, accurate technical state summaries.",
      },
      { role: "user", content: prompt },
    ],
    temperature: 0.1,
  });

  return (response.choices?.[0]?.message?.content || "").trim();
}

