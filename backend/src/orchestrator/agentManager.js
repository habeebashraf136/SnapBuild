import { logger } from "../config/logger.js";
import { query } from "../db/pool.js";
import { insertMessage } from "../db/queries/messages.queries.js";
import {
  findProjectById,
  touchProjectUpdatedAt,
} from "../db/queries/projects.queries.js";
import * as agentLoop from "./agentLoop.js";

const projectQueues = new Map();

function getQueueState(projectId) {
  if (!projectQueues.has(projectId)) {
    projectQueues.set(projectId, {
      isRunning: false,
      pendingPrompts: [],
      abortController: null,
    });
  }
  return projectQueues.get(projectId);
}

async function processQueue(project) {
  const state = getQueueState(project.id);

  try {
    logger.info(`[AgentManager] Starting agent loop for project ${project.id}`);
    state.abortController = new AbortController();
    await agentLoop.run(project, { signal: state.abortController.signal });

    while (state.pendingPrompts.length > 0 && !state.abortController.signal.aborted) {
      state.pendingPrompts.shift();
      logger.info(`[AgentManager] Draining queued prompt for project ${project.id}`);
      const freshProject = (await findProjectById(project.id)) || project;
      state.abortController = new AbortController();
      await agentLoop.run(freshProject, { signal: state.abortController.signal });
    }
  } finally {
    state.isRunning = false;
    state.abortController = null;
    if (state.pendingPrompts.length === 0) {
      projectQueues.delete(project.id);
    }
    logger.info(`[AgentManager] Finished agent loop for project ${project.id}`);
  }
}

export function isProjectRunning(projectId) {
  return projectQueues.get(projectId)?.isRunning === true;
}

export function stopProject(projectId) {
  const state = projectQueues.get(projectId);
  if (!state || !state.isRunning) {
    return false;
  }

  state.pendingPrompts.length = 0;
  state.abortController?.abort(new Error("Generation stopped by user"));
  return true;
}

export function stopAllProjects() {
  for (const projectId of projectQueues.keys()) {
    stopProject(projectId);
  }
}

export async function enqueuePrompt(project, prompt) {
  await insertMessage({
    projectId: project.id,
    role: "user",
    type: "text",
    content: { text: prompt },
  });

  await touchProjectUpdatedAt(project.id);

  const state = getQueueState(project.id);

  if (state.isRunning) {
    state.pendingPrompts.push(prompt);
    logger.info(`[AgentManager] Queued follow-up prompt for project ${project.id} (queue size: ${state.pendingPrompts.length})`);
    return { status: "queued" };
  }

  state.isRunning = true;
  void processQueue(project).catch((err) => {
    logger.error(`[AgentManager] Unhandled processQueue error for ${project.id}:`, err);
  });

  return { status: "queued" };
}

export async function resumeInterruptedProjects() {
  try {
    const { rows } = await query(
      `SELECT p.*, latest.type AS latest_type, latest.content AS latest_content
       FROM projects p
       CROSS JOIN LATERAL (
         SELECT role, type, content
         FROM messages m
         WHERE m.project_id = p.id
         ORDER BY m.created_at DESC
         LIMIT 1
       ) latest
       WHERE p.updated_at > NOW() - INTERVAL '10 minutes'
         AND (latest.role = 'user' OR latest.type IN ('tool_call', 'tool_result'))`
    );

    for (const row of rows) {
      if (row.latest_type === "tool_call") {
        const calls = Array.isArray(row.latest_content?.toolCalls)
          ? row.latest_content.toolCalls
          : [];
        for (const tc of calls) {
          await insertMessage({
            projectId: row.id,
            role: "tool",
            type: "tool_result",
            content: {
              toolCallId: tc.id || tc.toolCallId,
              name: tc.name,
              output: "Interrupted by server restart. Please continue.",
            },
          });
        }
      }

      const state = getQueueState(row.id);
      if (!state.isRunning) {
        state.isRunning = true;
        logger.info(`[AgentManager] Auto-resuming interrupted project ${row.id}`);
        void processQueue(row).catch((err) => {
          logger.error(`[AgentManager] Resume failed for ${row.id}:`, err);
        });
      }
    }
  } catch (err) {
    logger.warn(`[AgentManager] Failed to check interrupted projects: ${err.message}`);
  }
}
