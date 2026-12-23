import * as streamManager from "../../orchestrator/streamManager.js";
import * as projectsService from "./projects.service.js";

export async function listProjects(req, res, next) {
  try {
    const projects = await projectsService.listUserProjects(req.user.id);
    return res.status(200).json({ projects });
  } catch (err) {
    return next(err);
  }
}

export async function createProject(req, res, next) {
  try {
    const { title, prompt } = req.body;
    const result = await projectsService.createNewProject({
      userId: req.user.id,
      title,
      prompt,
    });
    return res.status(201).json(result);
  } catch (err) {
    return next(err);
  }
}

export async function getProject(req, res, next) {
  try {
    const result = await projectsService.getProjectDetails(req.project);
    return res.status(200).json(result);
  } catch (err) {
    return next(err);
  }
}

export async function deleteProject(req, res, next) {
  try {
    await projectsService.removeProject(req.project);
    return res.status(200).json({ ok: true });
  } catch (err) {
    return next(err);
  }
}

export async function postPrompt(req, res, next) {
  try {
    const { prompt } = req.body;
    const result = await projectsService.sendFollowUpPrompt(req.project, prompt);
    return res.status(202).json(result);
  } catch (err) {
    return next(err);
  }
}

export function stopProject(req, res) {
  const result = projectsService.stopProjectAgent(req.project);
  return res.status(200).json(result);
}

export function streamProject(req, res) {
  streamManager.addClient(req.project.id, req, res);
}

export async function getProjectStatus(req, res, next) {
  try {
    const after = typeof req.query.after === "string" ? req.query.after : null;
    const status = await projectsService.getIncrementalStatus(req.project, after);
    return res.status(200).json(status);
  } catch (err) {
    return next(err);
  }
}

export async function updateProject(req, res, next) {
  try {
    const project = await projectsService.renameProject(
      req.project,
      req.body.title
    );
    return res.status(200).json({ project });
  } catch (err) {
    return next(err);
  }
}

export async function getFiles(req, res, next) {
  try {
    const dirPath = typeof req.query.path === "string" ? req.query.path : ".";
    const files = await projectsService.listProjectFiles(req.project, dirPath);
    return res.status(200).json({ files });
  } catch (err) {
    return next(err);
  }
}

export async function getFileContent(req, res, next) {
  try {
    const file = await projectsService.readProjectFileContent(
      req.project,
      req.query.path
    );
    return res.status(200).json(file);
  } catch (err) {
    return next(err);
  }
}

export async function verifyBuild(req, res, next) {
  try {
    const result = await projectsService.verifyProjectBuild(req.project);
    return res.status(200).json(result);
  } catch (err) {
    return next(err);
  }
}

export async function deployProject(req, res, next) {
  try {
    const result = await projectsService.deployProjectToS3(req.project);
    return res.status(200).json(result);
  } catch (err) {
    return next(err);
  }
}

export async function downloadProject(req, res, next) {
  try {
    const { filename, buffer } = await projectsService.downloadProjectArchive(
      req.project
    );
    res.setHeader("Content-Type", "application/zip");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    res.setHeader("Content-Length", String(buffer.length));
    return res.status(200).send(buffer);
  } catch (err) {
    return next(err);
  }
}

