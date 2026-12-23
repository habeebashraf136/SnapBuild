import { chatWithTools } from "../services/llm/index.js";
import * as streamManager from "./streamManager.js";
import { SUBAGENT_SYSTEM_PROMPT } from "./systemPrompt.js";
import { BASE_TOOL_DEFINITIONS, executeTool } from "./tools.js";

const MAX_SUBAGENT_STEPS = 8;

export async function runSubAgent({
  projectId,
  sandbox,
  task,
  focusPath,
  signal = null,
}) {
  streamManager.emit(projectId, "subagent_start", {
    task,
    focusPath: focusPath || ".",
  });

  const userPrompt = focusPath
    ? `Subtask: ${task}\nFocus path inside /app: ${focusPath}`
    : `Subtask: ${task}`;

  const messages = [{ role: "user", content: userPrompt }];
  let finalReport = "Sub-agent completed without a final summary.";

  try {
    for (let step = 0; step < MAX_SUBAGENT_STEPS; step++) {
      if (signal?.aborted) {
        finalReport = "Sub-agent stopped by user.";
        break;
      }

      const response = await chatWithTools({
        systemPrompt: SUBAGENT_SYSTEM_PROMPT,
        messages,
        tools: BASE_TOOL_DEFINITIONS,
        signal,
      });

      if (!response.toolCalls || response.toolCalls.length === 0) {
        finalReport = response.text || finalReport;
        break;
      }

      messages.push({
        role: "assistant",
        content: response.text,
        toolCalls: response.toolCalls,
      });

      for (const tc of response.toolCalls) {
        if (signal?.aborted) {
          finalReport = "Sub-agent stopped by user.";
          break;
        }

        const output = await executeTool({
          name: tc.name,
          args: tc.args,
          sandbox,
          projectId,
          allowSubagent: false,
          signal,
        });

        messages.push({
          role: "tool",
          toolCallId: tc.id,
          name: tc.name,
          content: output,
        });
      }

      if (step === MAX_SUBAGENT_STEPS - 1) {
        finalReport =
          response.text ||
          "Sub-agent reached maximum step limit (8) before finishing.";
      }
    }
  } catch (err) {
    finalReport = `Sub-agent failed: ${err.message}`;
  }

  streamManager.emit(projectId, "subagent_done", {
    task,
    focusPath: focusPath || ".",
    report: finalReport,
  });

  return finalReport;
}

