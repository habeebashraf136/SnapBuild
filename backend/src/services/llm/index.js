import { env } from "../../config/env.js";
import { logger } from "../../config/logger.js";
import * as groqProvider from "./groq.provider.js";
import * as geminiProvider from "./gemini.provider.js";

function getProvider(name = env.LLM_PROVIDER) {
  return name === "gemini" ? geminiProvider : groqProvider;
}

function getFallbackProviderName() {
  if (env.LLM_PROVIDER === "gemini" && env.GROQ_API_KEY) {
    return "groq";
  }
  if (env.LLM_PROVIDER === "groq" && env.GEMINI_API_KEY) {
    return "gemini";
  }
  return null;
}

function isTransientProviderError(err) {
  const status = err?.status;
  const msg = err?.message || "";
  const lower = msg.toLowerCase();
  return (
    (typeof status === "number" &&
      (status === 413 || status === 429 || status >= 500)) ||
    msg.includes("413") ||
    msg.includes("Request too large") ||
    msg.includes("500 Internal Server Error") ||
    msg.includes("UNAVAILABLE") ||
    msg.includes('"code":503') ||
    msg.includes("timed out") ||
    lower.includes("tool call validation failed") ||
    lower.includes("failed to parse tool call") ||
    lower.includes("parse tool call arguments") ||
    lower.includes("parsing failed") ||
    lower.includes("failed_generation") ||
    lower.includes("could not be parsed") ||
    lower.includes("tool_use_failed") ||
    lower.includes("json_validate_failed") ||
    lower.includes("invalid json") ||
    lower.includes("malformed tool") ||
    lower.includes("thought_signature")
  );
}

export async function chatWithTools({
  systemPrompt,
  messages,
  tools,
  signal,
  onTextDelta,
}) {
  const primary = getProvider();
  try {
    return await primary.chatWithTools({
      systemPrompt,
      messages,
      tools,
      signal,
      onTextDelta,
    });
  } catch (err) {
    if (signal?.aborted || err?.name === "AbortError") {
      throw err;
    }

    const fallbackName = getFallbackProviderName();
    if (fallbackName && isTransientProviderError(err)) {
      logger.warn(
        `[LLM] Primary provider "${env.LLM_PROVIDER}" failed (${err.message}). Falling back to "${fallbackName}".`
      );
      return getProvider(fallbackName).chatWithTools({
        systemPrompt,
        messages,
        tools,
        signal,
        onTextDelta,
      });
    }

    throw err;
  }
}

export async function summarizeText(prompt) {
  const primary = getProvider();
  try {
    return await primary.summarizeText(prompt);
  } catch (err) {
    const fallbackName = getFallbackProviderName();
    if (fallbackName && isTransientProviderError(err)) {
      logger.warn(
        `[LLM] Primary provider "${env.LLM_PROVIDER}" summarize failed (${err.message}). Falling back to "${fallbackName}".`
      );
      return getProvider(fallbackName).summarizeText(prompt);
    }
    throw err;
  }
}
