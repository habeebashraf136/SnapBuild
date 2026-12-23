import crypto from "node:crypto";
import { GoogleGenAI } from "@google/genai";
import { env } from "../../config/env.js";

let client = null;

function getClient() {
  if (!client) {
    client = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
  }
  return client;
}

function toGeminiContents(messages) {
  const contents = [];

  for (const msg of messages) {
    if (msg.role === "user") {
      contents.push({
        role: "user",
        parts: [{ text: msg.content || "" }],
      });
    } else if (msg.role === "assistant") {
      const parts = [];
      if (msg.content) {
        parts.push({ text: msg.content });
      }
      if (Array.isArray(msg.toolCalls)) {
        for (const tc of msg.toolCalls) {
          parts.push({
            functionCall: {
              name: tc.name,
              args: tc.args || {},
            },
            thoughtSignature:
              tc.thoughtSignature || "skip_thought_signature_validator",
          });
        }
      }
      if (parts.length > 0) {
        contents.push({ role: "model", parts });
      }
    } else if (msg.role === "tool") {
      const responsePart = {
        functionResponse: {
          name: msg.name,
          response: { result: msg.content },
        },
      };

      const prev = contents[contents.length - 1];
      if (
        prev &&
        prev.role === "user" &&
        prev.parts.every((p) => p.functionResponse)
      ) {
        prev.parts.push(responsePart);
      } else {
        contents.push({
          role: "user",
          parts: [responsePart],
        });
      }
    }
  }

  return contents;
}

export async function chatWithTools({
  systemPrompt,
  messages,
  tools,
  signal,
  onTextDelta,
}) {
  const ai = getClient();
  const model =
    process.env.GEMINI_MODEL || env.GEMINI_MODEL || "gemini-3.1-flash-lite";

  const config = {
    temperature: 0.2,
  };

  if (systemPrompt) {
    config.systemInstruction = systemPrompt;
  }

  if (Array.isArray(tools) && tools.length > 0) {
    config.tools = [
      {
        functionDeclarations: tools.map((tool) => ({
          name: tool.name,
          description: tool.description,
          parameters: tool.parameters,
        })),
      },
    ];
  }

  const params = {
    model,
    contents: toGeminiContents(messages),
    config,
  };

  if (typeof onTextDelta === "function") {
    return generateStreamWithRetry(ai, params, onTextDelta, 3, signal);
  }

  const response = await generateWithRetry(ai, params, 3, signal);

  const parts = response.candidates?.[0]?.content?.parts || [];
  const textParts = parts
    .filter((part) => typeof part.text === "string" && part.text.length > 0)
    .map((part) => part.text);

  const text = textParts.length > 0 ? textParts.join("\n") : null;

  const functionCallParts = parts.filter((p) => p.functionCall);

  const toolCalls = functionCallParts.map((part) => ({
    id: part.functionCall.id || `call_${crypto.randomUUID()}`,
    name: part.functionCall.name,
    args: part.functionCall.args || {},
    thoughtSignature: part.thoughtSignature || null,
  }));

  return { text, toolCalls };
}

async function generateStreamWithRetry(
  ai,
  params,
  onTextDelta,
  maxAttempts = 3,
  signal = null
) {
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    if (signal?.aborted) {
      throw createAbortError();
    }

    let emittedAny = false;
    try {
      const stream = await ai.models.generateContentStream(params);
      let textAcc = "";
      const toolCalls = [];

      for await (const chunk of stream) {
        if (signal?.aborted) {
          throw createAbortError();
        }

        const parts = chunk.candidates?.[0]?.content?.parts || [];
        for (const part of parts) {
          if (typeof part.text === "string" && part.text.length > 0) {
            emittedAny = true;
            textAcc += part.text;
            onTextDelta(part.text);
          }
          if (part.functionCall) {
            toolCalls.push({
              id: part.functionCall.id || `call_${crypto.randomUUID()}`,
              name: part.functionCall.name,
              args: part.functionCall.args || {},
              thoughtSignature: part.thoughtSignature || null,
            });
          }
        }
      }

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
      const isTransient =
        (typeof status === "number" && status >= 500 && status < 600) ||
        status === 429 ||
        msg.includes('"code":503') ||
        msg.includes('"code":500') ||
        msg.includes("UNAVAILABLE") ||
        msg.includes("timed out");

      if (emittedAny || attempt === maxAttempts || !isTransient) {
        throw err;
      }

      await new Promise((resolve) => setTimeout(resolve, attempt * 2000));
    }
  }
}

export async function summarizeText(prompt) {
  const ai = getClient();
  const model =
    process.env.GEMINI_MODEL || env.GEMINI_MODEL || "gemini-3.1-flash-lite";

  const response = await generateWithRetry(ai, {
    model,
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    config: {
      systemInstruction:
        "You summarize coding session histories into concise, accurate technical state summaries.",
      temperature: 0.1,
    },
  });

  return (response.text || "").trim();
}

function createAbortError() {
  const err = new Error("Generation stopped by user");
  err.name = "AbortError";
  return err;
}

async function generateWithRetry(ai, params, maxAttempts = 3, signal = null) {
  const TIMEOUT_MS = 60 * 1000;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    if (signal?.aborted) {
      throw createAbortError();
    }

    let timer;
    let onAbort;
    try {
      const racers = [
        ai.models.generateContent(params),
        new Promise((_, reject) => {
          timer = setTimeout(
            () => reject(new Error("Gemini request timed out after 60s")),
            TIMEOUT_MS
          );
        }),
      ];

      if (signal) {
        racers.push(
          new Promise((_, reject) => {
            onAbort = () => reject(createAbortError());
            signal.addEventListener("abort", onAbort, { once: true });
          })
        );
      }

      return await Promise.race(racers).finally(() => {
        clearTimeout(timer);
        if (signal && onAbort) {
          signal.removeEventListener("abort", onAbort);
        }
      });
    } catch (err) {
      if (signal?.aborted || err?.name === "AbortError") {
        throw err;
      }

      const status = err?.status;
      const msg = err?.message || "";
      const isTransient =
        (typeof status === "number" && status >= 500 && status < 600) ||
        status === 429 ||
        msg.includes('"code":503') ||
        msg.includes('"code":500') ||
        msg.includes("UNAVAILABLE") ||
        msg.includes("timed out");

      if (attempt === maxAttempts || !isTransient) {
        throw err;
      }

      await new Promise((resolve) => setTimeout(resolve, attempt * 2000));
    }
  }
}

