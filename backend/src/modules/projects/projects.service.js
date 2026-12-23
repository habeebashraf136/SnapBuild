import { logger } from "../../config/logger.js";
import {
  getMessagesAfter,
  getMessagesByProject,
} from "../../db/queries/messages.queries.js";
import { getUserCredits } from "../../db/queries/usage.queries.js";
import {
  createProject,
  deleteProject,
  listProjectsByUser,
  updateProjectDeploy,
  updateProjectTitle,
} from "../../db/queries/projects.queries.js";
import * as agentManager from "../../orchestrator/agentManager.js";
import * as deployService from "../../services/deploy.service.js";
import * as sandboxService from "../../services/sandbox.service.js";

function createHttpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

async function assertUserHasCredits(userId) {
  try {
    const credits = await getUserCredits(userId);
    if ((credits?.credits_balance ?? 0) <= 0) {
      throw createHttpError(
        402,
        "You have run out of credits. Add more credits to continue building."
      );
    }
  } catch (err) {
    if (err.status === 402) throw err;
    logger.warn(`[Credits] Credit check skipped: ${err.message}`);
  }
}

export async function listUserProjects(userId) {
  return listProjectsByUser(userId);
}

export async function createNewProject({ userId, title, prompt }) {
  if (!prompt || typeof prompt !== "string" || !prompt.trim()) {
    throw createHttpError(400, "Project prompt is required");
  }

  await assertUserHasCredits(userId);

  const trimmedPrompt = prompt.trim();
  const projectTitle =
    title && typeof title === "string" && title.trim()
      ? title.trim()
      : trimmedPrompt.slice(0, 60);

  const project = await createProject({
    userId,
    title: projectTitle,
    initialPrompt: trimmedPrompt,
  });

  let sandbox;
  try {
    sandbox = await sandboxService.getOrCreateSandbox(project);
  } catch (err) {
    await deleteProject(project.id).catch(() => {});
    throw err;
  }

  const previewUrl = sandboxService.getPreviewUrl(sandbox);

  await agentManager.enqueuePrompt(project, trimmedPrompt);

  return { project, previewUrl };
}

export async function getProjectDetails(project) {
  const messages = await getMessagesByProject(project.id);
  const isRunning = agentManager.isProjectRunning(project.id);

  let previewUrl = null;
  let sandboxError = null;

  try {
    const sandbox = await sandboxService.getOrCreateSandbox(project);
    previewUrl = sandboxService.getPreviewUrl(sandbox);
  } catch (err) {
    logger.warn(
      `Failed to connect sandbox for project ${project.id}: ${err.message}`
    );
    sandboxError = err.message;
  }

  return { project, messages, previewUrl, sandboxError, isRunning };
}

export async function getIncrementalStatus(project, after = null) {
  const isRunning = agentManager.isProjectRunning(project.id);
  const messages = after
    ? await getMessagesAfter(project.id, after)
    : await getMessagesByProject(project.id);
  return { isRunning, messages };
}

export async function removeProject(project) {
  if (project.active_sandbox_id) {
    await sandboxService.killSandbox(project.active_sandbox_id);
  }
  try {
    await deployService.deleteBuildFromS3(project.id, project.deploy_url);
  } catch (err) {
    logger.warn(
      `Failed to delete S3 deployment for project ${project.id}: ${err.message}`
    );
  }
  await deleteProject(project.id);
}

export async function sendFollowUpPrompt(project, prompt) {
  if (!prompt || typeof prompt !== "string" || !prompt.trim()) {
    throw createHttpError(400, "Prompt is required");
  }
  await assertUserHasCredits(project.user_id);
  return agentManager.enqueuePrompt(project, prompt.trim());
}

export function stopProjectAgent(project) {
  const stopped = agentManager.stopProject(project.id);
  return { ok: true, stopped };
}

export async function renameProject(project, title) {
  const updated = await updateProjectTitle(project.id, title.trim());
  if (!updated) {
    throw createHttpError(404, "Project not found");
  }
  return updated;
}

export async function listProjectFiles(project, dirPath = ".") {
  const sandbox = await sandboxService.getOrCreateSandbox(project);
  return sandboxService.listFiles(sandbox, dirPath);
}

export async function readProjectFileContent(project, filePath) {
  const sandbox = await sandboxService.getOrCreateSandbox(project);
  return sandboxService.readFileFull(sandbox, filePath);
}

export async function verifyProjectBuild(project) {
  const sandbox = await sandboxService.getOrCreateSandbox(project);
  return sandboxService.verifyBuild(sandbox);
}

export async function deployProjectToS3(project) {
  const sandbox = await sandboxService.getOrCreateSandbox(project);
  const distFiles = await sandboxService.buildAndReadDistFiles(sandbox);
  const deployUrl = await deployService.uploadBuildToS3(
    project.id,
    distFiles,
    project.title
  );
  await updateProjectDeploy(project.id, deployUrl);
  return { success: true, deployUrl };
}

export async function downloadProjectArchive(project) {
  const sandbox = await sandboxService.getOrCreateSandbox(project);
  const zipBuffer = await sandboxService.exportProjectZip(sandbox);
  const safeName =
    String(project.title || "snapbuild-project")
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 50) || "snapbuild-project";
  return { filename: `${safeName}.zip`, buffer: zipBuffer };
}

