import { env } from "../config/env.js";
import { logger } from "../config/logger.js";
import { calculateUsageCost, estimateTokens } from "../config/pricing.js";
import { insertMessage } from "../db/queries/messages.queries.js";
import { chargeUserCredits } from "../db/queries/usage.queries.js";
import { chatWithTools } from "../services/llm/index.js";
import * as sandboxService from "../services/sandbox.service.js";
import * as contextManager from "./contextManager.js";
import * as streamManager from "./streamManager.js";
import { SYSTEM_PROMPT } from "./systemPrompt.js";
import { executeTool, MAIN_TOOL_DEFINITIONS, truncateOutput } from "./tools.js";

const MAX_STEPS = 30;

function compactToolCallForDb(tc) {
  if (tc.name === "write_file") {
    return {
      toolCallId: tc.id,
      name: "write_file",
      path: tc.args?.path || "",
      status: "executed",
      ...(tc.thoughtSignature ? { thoughtSignature: tc.thoughtSignature } : {}),
    };
  }

  return {
    id: tc.id,
    name: tc.name,
    args: tc.args || {},
    ...(tc.thoughtSignature ? { thoughtSignature: tc.thoughtSignature } : {}),
  };
}

async function handleStopped(project) {
  const stoppedText = "Generation stopped by user.";
  try {
    await insertMessage({
      projectId: project.id,
      role: "assistant",
      type: "text",
      content: { text: stoppedText },
    });
  } catch (dbErr) {
    logger.error("[AgentLoop] Failed to persist stopped message", {
      error: dbErr.message,
    });
  }

  streamManager.emit(project.id, "assistant_message", {
    text: stoppedText,
  });
  streamManager.emit(project.id, "done", {
    projectId: project.id,
    stopped: true,
  });
}

export async function run(project, { signal } = {}) {
  const turnStartedAt = Date.now();
  let llmTokensIn = 0;
  let llmTokensOut = 0;
  let llmSteps = 0;

  try {
    logger.info(`[AgentLoop] Connecting sandbox for project ${project.id}...`);
    const sandbox = await sandboxService.getOrCreateSandbox(project);
    const messages = await contextManager.buildContext(project);
    let emptyRetries = 0;
    let duplicateReadStrikes = 0;
    let dirtySinceBuild = false;
    let wroteAnyFile = false;
    let installedAnyPackage = false;
    let autoBuildFixes = 0;
    let autoAppCheckFixes = 0;
    const readFilesInTurn = new Set();
    const listedDirsInTurn = new Set();

    for (let step = 0; step < MAX_STEPS; step++) {
      if (signal?.aborted) {
        await handleStopped(project);
        return;
      }

      const activeTools =
        duplicateReadStrikes >= 2
          ? MAIN_TOOL_DEFINITIONS.filter(
              (t) => t.name !== "read_file" && t.name !== "list_files"
            )
          : MAIN_TOOL_DEFINITIONS;

      logger.info(`[AgentLoop] Calling LLM (step ${step + 1}/${MAX_STEPS}, ${messages.length} msgs)`);
      const streamId = `stream-${step + 1}-${Date.now()}`;
      llmTokensIn += estimateTokens(SYSTEM_PROMPT);
      for (const m of messages) {
        llmTokensIn += estimateTokens(
          typeof m.content === "string"
            ? m.content
            : JSON.stringify(m.content || "")
        );
        if (Array.isArray(m.toolCalls)) {
          llmTokensIn += estimateTokens(JSON.stringify(m.toolCalls));
        }
      }
      llmSteps += 1;

      const response = await chatWithTools({
        systemPrompt: SYSTEM_PROMPT,
        messages,
        tools: activeTools,
        signal,
        onTextDelta: (delta) => {
          streamManager.emit(project.id, "assistant_delta", {
            streamId,
            delta,
          });
        },
      });

      llmTokensOut += estimateTokens(response.text || "");
      if (Array.isArray(response.toolCalls) && response.toolCalls.length > 0) {
        llmTokensOut += estimateTokens(JSON.stringify(response.toolCalls));
      }

      if (signal?.aborted) {
        await handleStopped(project);
        return;
      }

      const toolCalls = response.toolCalls || [];
      const responseText = response.text?.trim() || "";

      if (toolCalls.length === 0) {
        if (!responseText) {
          emptyRetries += 1;
          logger.warn(
            `[AgentLoop] Project ${project.id} received empty LLM response (attempt ${emptyRetries})`
          );

          if (emptyRetries <= 2) {
            messages.push({
              role: "user",
              content:
                "You returned an empty response. Use write_file to implement the requested application in /app/src/App.jsx (and any supporting files), then summarize what you built.",
            });
            continue;
          }

          const emptyError =
            "The AI model returned an empty response without editing any files. Please try sending your prompt again or switch LLM_PROVIDER/model.";

          await insertMessage({
            projectId: project.id,
            role: "assistant",
            type: "error",
            content: { message: emptyError },
          });
          streamManager.emit(project.id, "error", { message: emptyError });
          return;
        }

        if (autoAppCheckFixes < 2) {
          try {
            const currentAppJsx = await sandboxService.readFile(
              sandbox,
              "src/App.jsx"
            );
            if (
              currentAppJsx.includes("Snap Build Sandbox Ready") ||
              currentAppJsx.includes("Lovable Sandbox Ready")
            ) {
              autoAppCheckFixes += 1;
              logger.warn(
                `[AgentLoop] Project ${project.id} still has untouched starter src/App.jsx (attempt ${autoAppCheckFixes}/2)`
              );
              messages.push({
                role: "assistant",
                content: responseText,
              });
              messages.push({
                role: "user",
                content:
                  "CRITICAL: /app/src/App.jsx STILL contains the default starter screen ('Snap Build Sandbox Ready'), so the live preview did NOT change! You MUST write /app/src/App.jsx to import and render the application you built (completely replacing the starter placeholder), then run `npm run build`.",
              });
              continue;
            }
          } catch {
            // If src/App.jsx can't be read, fall through to build check
          }
        }

        if (dirtySinceBuild && autoBuildFixes < 2) {
          const checkId = `auto-build-${Date.now()}`;
          streamManager.emit(project.id, "tool_start", {
            toolCallId: checkId,
            name: "run_bash",
            args: { command: "npm run build" },
          });
          const buildCheck = await sandboxService.verifyBuild(sandbox);
          const buildOutput = truncateOutput(buildCheck);
          streamManager.emit(project.id, "tool_done", {
            toolCallId: checkId,
            name: "run_bash",
            output: buildOutput,
          });

          if (!buildCheck.ok) {
            autoBuildFixes += 1;
            logger.warn(
              `[AgentLoop] Auto-build verification failed for project ${project.id} (attempt ${autoBuildFixes}/2)`
            );
            messages.push({
              role: "assistant",
              content: responseText,
            });
            messages.push({
              role: "user",
              content: `Automatic build verification (\`npm run build\`) FAILED after your edits:\n\n${buildOutput}\n\nFix the error(s) and re-run \`npm run build\` until it succeeds cleanly.`,
            });
            continue;
          }
          dirtySinceBuild = false;
        }

        if (wroteAnyFile || installedAnyPackage) {
          await sandboxService.restartDevServer(sandbox, {
            clearViteCache: installedAnyPackage,
          });
        }

        await insertMessage({
          projectId: project.id,
          role: "assistant",
          type: "text",
          content: { text: responseText },
        });

        await contextManager.maybeSummarize(project);

        streamManager.emit(project.id, "assistant_message", {
          text: responseText,
        });
        streamManager.emit(project.id, "done", {
          projectId: project.id,
        });
        return;
      }

      emptyRetries = 0;

      messages.push({
        role: "assistant",
        content: response.text,
        toolCalls,
      });

      await insertMessage({
        projectId: project.id,
        role: "assistant",
        type: "tool_call",
        content: {
          text: response.text || null,
          toolCalls: toolCalls.map(compactToolCallForDb),
        },
      });

      for (const tc of toolCalls) {
        if (signal?.aborted) {
          await handleStopped(project);
          return;
        }

        streamManager.emit(project.id, "tool_start", {
          toolCallId: tc.id,
          name: tc.name,
          args:
            tc.name === "write_file"
              ? { path: tc.args?.path || "" }
              : tc.args || {},
        });

        const targetPath = (tc.args?.path || ".").trim();
        let output;

        if (tc.name === "read_file" && readFilesInTurn.has(targetPath)) {
          duplicateReadStrikes += 1;
          output = `Already read "${targetPath}" earlier in this turn and it has not changed. Do not read it again—proceed with write_file or your final response.`;
        } else if (tc.name === "list_files" && listedDirsInTurn.has(targetPath)) {
          duplicateReadStrikes += 1;
          output = `Already listed "${targetPath}" earlier in this turn and it has not changed. Proceed with write_file or your final response.`;
        } else {
          const startedAt = Date.now();
          logger.info(
            `[AgentLoop] Step ${step + 1}/${MAX_STEPS}: ${tc.name}(${tc.name === "run_bash" ? tc.args?.command || "" : targetPath})`
          );
          output = await executeTool({
            name: tc.name,
            args: tc.args,
            sandbox,
            projectId: project.id,
            allowSubagent: true,
            signal,
          });
          logger.info(
            `[AgentLoop] Completed ${tc.name} in ${Date.now() - startedAt}ms`
          );

          if (tc.name === "read_file") {
            readFilesInTurn.add(targetPath);
          } else if (tc.name === "list_files") {
            listedDirsInTurn.add(targetPath);
          } else if (tc.name === "write_file") {
            duplicateReadStrikes = 0;
            dirtySinceBuild = true;
            wroteAnyFile = true;
            readFilesInTurn.delete(targetPath);
            listedDirsInTurn.clear();
          } else if (tc.name === "delete_file") {
            duplicateReadStrikes = 0;
            dirtySinceBuild = true;
            wroteAnyFile = true;
            readFilesInTurn.clear();
            listedDirsInTurn.clear();
          } else if (tc.name === "run_bash") {
            duplicateReadStrikes = 0;
            readFilesInTurn.clear();
            listedDirsInTurn.clear();
            const cmdStr = tc.args?.command || "";
            if (/\bnpm\s+(install|i|add)\b/.test(cmdStr)) {
              installedAnyPackage = true;
            }
            if (
              /\bnpm\s+run\s+build\b|\bvite\s+build\b/.test(cmdStr) &&
              /"exitCode"\s*:\s*0/.test(String(output))
            ) {
              dirtySinceBuild = false;
            }
          }
        }

        const compactedOutput = truncateOutput(output);

        await insertMessage({
          projectId: project.id,
          role: "tool",
          type: "tool_result",
          content: {
            toolCallId: tc.id,
            name: tc.name,
            output: compactedOutput,
          },
        });

        streamManager.emit(project.id, "tool_done", {
          toolCallId: tc.id,
          name: tc.name,
          output: compactedOutput,
        });

        messages.push({
          role: "tool",
          toolCallId: tc.id,
          name: tc.name,
          content: compactedOutput,
        });
      }
    }

    const limitMessage =
      `Reached the maximum step limit (${MAX_STEPS}) for this turn. You can send a follow-up prompt to continue.`;

    await insertMessage({
      projectId: project.id,
      role: "assistant",
      type: "text",
      content: { text: limitMessage },
    });

    await contextManager.maybeSummarize(project);

    streamManager.emit(project.id, "assistant_message", {
      text: limitMessage,
    });
    streamManager.emit(project.id, "done", {
      projectId: project.id,
    });
  } catch (err) {
    if (signal?.aborted || err?.name === "AbortError") {
      logger.info(`[AgentLoop] Project ${project.id} stopped by user`);
      await handleStopped(project);
      return;
    }

    logger.error(`[AgentLoop] Project ${project.id} error: ${err.message}`, {
      stack: err.stack,
    });
    const errorMessage = err.message || "Agent execution failed";

    try {
      await insertMessage({
        projectId: project.id,
        role: "assistant",
        type: "error",
        content: { message: errorMessage },
      });
    } catch (dbErr) {
      logger.error("[AgentLoop] Failed to persist error message", {
        error: dbErr.message,
      });
    }

    streamManager.emit(project.id, "error", {
      message: errorMessage,
    });
  } finally {
    if (llmSteps > 0 && project.user_id) {
      try {
        const sandboxSeconds = Math.max(
          0,
          (Date.now() - turnStartedAt) / 1000
        );
        const provider = env.LLM_PROVIDER;
        const model =
          provider === "gemini" ? env.GEMINI_MODEL : env.GROQ_MODEL;
        const billing = calculateUsageCost({
          provider,
          model,
          tokensIn: llmTokensIn,
          tokensOut: llmTokensOut,
          sandboxSeconds,
        });
        const updatedCredits = await chargeUserCredits({
          userId: project.user_id,
          projectId: project.id,
          provider,
          model,
          tokensIn: llmTokensIn,
          tokensOut: llmTokensOut,
          sandboxSeconds,
          ...billing,
        });
        streamManager.emit(project.id, "usage_update", {
          creditsCharged: billing.creditsCharged,
          creditsBalance: updatedCredits.credits_balance,
          creditsUsed: updatedCredits.credits_used,
        });
      } catch (billErr) {
        logger.warn(
          `[AgentLoop] Usage metering skipped for project ${project.id}: ${billErr.message}`
        );
      }
    }
  }
}

