import { z } from "zod";
import * as sandboxService from "../services/sandbox.service.js";
import * as searchService from "../services/search.service.js";
import { runSubAgent } from "./subAgent.js";

const MAX_OUTPUT_LINES = 40;
const MAX_OUTPUT_CHARS = 2000;

export function truncateOutput(text, maxLines = MAX_OUTPUT_LINES, maxChars = MAX_OUTPUT_CHARS) {
  if (text == null) return "";
  const str = typeof text === "string" ? text : JSON.stringify(text, null, 2);
  const lines = str.split(/\r?\n/);
  const slicedLines =
    lines.length > maxLines ? lines.slice(-maxLines).join("\n") : str;
  if (slicedLines.length <= maxChars) {
    return slicedLines;
  }
  return slicedLines.slice(0, maxChars) + "\n...[truncated]";
}

export const BASE_TOOL_DEFINITIONS = [
  {
    name: "list_files",
    description: "List files and directories inside /app in the project sandbox.",
    parameters: {
      type: "object",
      properties: {
        path: {
          type: "string",
          description: "Directory path relative to /app (e.g., '.' or 'src').",
        },
      },
      required: ["path"],
    },
  },
  {
    name: "read_file",
    description: "Read the contents of a file inside /app.",
    parameters: {
      type: "object",
      properties: {
        path: {
          type: "string",
          description: "File path relative to /app (e.g., 'package.json' or 'src/App.jsx').",
        },
      },
      required: ["path"],
    },
  },
  {
    name: "write_file",
    description: "Create or overwrite a file inside /app with the given content.",
    parameters: {
      type: "object",
      properties: {
        path: {
          type: "string",
          description: "File path relative to /app.",
        },
        content: {
          type: "string",
          description: "Complete file content to write.",
        },
      },
      required: ["path", "content"],
    },
  },
  {
    name: "delete_file",
    description: "Delete a file or directory inside /app.",
    parameters: {
      type: "object",
      properties: {
        path: {
          type: "string",
          description: "File path relative to /app.",
        },
      },
      required: ["path"],
    },
  },
  {
    name: "run_bash",
    description:
      "Execute a shell command inside /app (30s timeout). Useful for npm install, npm run build, or diagnostics.",
    parameters: {
      type: "object",
      properties: {
        command: {
          type: "string",
          description: "Shell command to run in /app.",
        },
      },
      required: ["command"],
    },
  },
  {
    name: "web_search",
    description:
      "Search the web via Tavily for up-to-date library documentation, APIs, or external information.",
    parameters: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "Concise search query.",
        },
      },
      required: ["query"],
    },
  },
];

export const MAIN_TOOL_DEFINITIONS = [
  ...BASE_TOOL_DEFINITIONS,
  {
    name: "delegate_subagent",
    description:
      "Delegate a focused subtask (debugging a build error, inspecting multiple files, or refactoring a component) to an isolated sub-agent.",
    parameters: {
      type: "object",
      properties: {
        task: {
          type: "string",
          description: "Clear description of the subtask for the sub-agent.",
        },
        focusPath: {
          type: "string",
          description: "Optional path inside /app to focus on (e.g., 'src/components').",
        },
      },
      required: ["task"],
    },
  },
];

const TOOL_ARG_SCHEMAS = {
  list_files: z.object({
    path: z.string().trim().min(1).default(".").optional(),
  }),
  read_file: z.object({
    path: z.string().trim().min(1, "path is required"),
  }),
  write_file: z.object({
    path: z.string().trim().min(1, "path is required"),
    content: z.string({ required_error: "content is required" }),
  }),
  delete_file: z.object({
    path: z.string().trim().min(1, "path is required"),
  }),
  run_bash: z.object({
    command: z.string().trim().min(1, "command is required"),
  }),
  web_search: z.object({
    query: z.string().trim().min(1, "query is required").max(500),
  }),
  delegate_subagent: z.object({
    task: z.string().trim().min(1, "task is required"),
    focusPath: z.string().trim().min(1).optional(),
  }),
};

function createAbortError() {
  const err = new Error("Generation stopped by user");
  err.name = "AbortError";
  return err;
}

function raceWithAbort(promise, signal) {
  if (!signal) return promise;
  if (signal.aborted) return Promise.reject(createAbortError());

  let onAbort;
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      onAbort = () => reject(createAbortError());
      signal.addEventListener("abort", onAbort, { once: true });
    }),
  ]).finally(() => {
    if (onAbort) signal.removeEventListener("abort", onAbort);
  });
}

function lintGeneratedUiCode(filePath, content) {
  if (!/\.(jsx|tsx|js|ts)$/i.test(filePath || "")) return [];
  const text = String(content || "");
  const warnings = [];
  const lines = text.split(/\r?\n/);

  const badPrimaryFgLines = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (
      line.includes("text-primary-foreground") &&
      !line.includes("bg-primary") &&
      !line.includes("buttonVariants") &&
      !line.includes("badgeVariants")
    ) {
      badPrimaryFgLines.push(i + 1);
    }
  }
  if (badPrimaryFgLines.length > 0) {
    warnings.push(
      `WARNING: "text-primary-foreground" used without "bg-primary" on line(s) ${badPrimaryFgLines.slice(0, 5).join(", ")}. In light mode "--primary-foreground" is #fafafa (invisible white on white). Replace with "text-foreground" (unless the element has "bg-primary").`
    );
  }

  if (/<img\b/i.test(text) && !/onError\s*=/i.test(text)) {
    warnings.push(
      `WARNING: <img> tag found without an onError fallback handler. Add an onError fallback (or wrap in <SafeImage />) so broken image URLs never show a broken icon.`
    );
  }

  if (
    /\b(YOUR_API_KEY|API_KEY_HERE|YOUR_OPENWEATHERMAP_API_KEY|REPLACE_WITH_API_KEY)\b/i.test(
      text
    ) ||
    /api\.openweathermap\.org/i.test(text)
  ) {
    warnings.push(
      `WARNING: Keyed/placeholder weather API detected (OpenWeatherMap / YOUR_API_KEY). Do NOT use APIs requiring a key when none was provided—switch to a keyless CORS-enabled public API such as Open-Meteo (geocoding-api.open-meteo.com + api.open-meteo.com).`
    );
  }

  return warnings;
}

export async function executeTool({
  name,
  args = {},
  sandbox,
  projectId,
  allowSubagent = true,
  signal = null,
}) {
  try {
    if (signal?.aborted) {
      throw createAbortError();
    }

    const schema = TOOL_ARG_SCHEMAS[name];
    if (!schema) {
      return JSON.stringify({ error: `Unknown tool: ${name}` });
    }

    const parsed = schema.safeParse(args);
    if (!parsed.success) {
      return JSON.stringify({
        error: `Invalid arguments for ${name}: ${parsed.error.issues
          .map((i) => `${i.path.join(".") || "args"}: ${i.message}`)
          .join(", ")}`,
      });
    }

    const validArgs = parsed.data;

    switch (name) {
      case "list_files": {
        const entries = await raceWithAbort(
          sandboxService.listFiles(sandbox, validArgs.path || "."),
          signal
        );
        return truncateOutput(entries);
      }
      case "read_file": {
        const content = await raceWithAbort(
          sandboxService.readFile(sandbox, validArgs.path),
          signal
        );
        return truncateOutput(content);
      }
      case "write_file": {
        const result = await raceWithAbort(
          sandboxService.writeFile(sandbox, validArgs.path, validArgs.content),
          signal
        );
        const warnings = lintGeneratedUiCode(validArgs.path, validArgs.content);
        return JSON.stringify(
          warnings.length > 0 ? { ...result, warnings } : result
        );
      }
      case "delete_file": {
        const result = await raceWithAbort(
          sandboxService.deleteFile(sandbox, validArgs.path),
          signal
        );
        return JSON.stringify(result);
      }
      case "run_bash": {
        const result = await raceWithAbort(
          sandboxService.runBash(sandbox, validArgs.command),
          signal
        );
        return truncateOutput(result);
      }
      case "web_search": {
        const result = await raceWithAbort(
          searchService.webSearch(validArgs.query, { signal }),
          signal
        );
        return truncateOutput(result);
      }
      case "delegate_subagent": {
        if (!allowSubagent) {
          return JSON.stringify({
            error: "Sub-agents cannot recursively spawn another sub-agent.",
          });
        }
        const report = await raceWithAbort(
          runSubAgent({
            projectId,
            sandbox,
            task: validArgs.task,
            focusPath: validArgs.focusPath,
            signal,
          }),
          signal
        );
        return truncateOutput(report);
      }
      default:
        return JSON.stringify({ error: `Unknown tool: ${name}` });
    }
  } catch (err) {
    if (err?.name === "AbortError" || signal?.aborted) {
      throw err;
    }
    return JSON.stringify({
      error: err.message || `Tool "${name}" failed`,
    });
  }
}

