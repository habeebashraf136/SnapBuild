import { findProjectById } from "../db/queries/projects.queries.js";

export async function ownershipMiddleware(req, res, next) {
  try {
    const { projectId } = req.params;
    const project = await findProjectById(projectId);

    if (!project) {
      return res.status(404).json({ error: "Project not found" });
    }

    if (project.user_id !== req.user.id) {
      return res.status(403).json({ error: "Access denied to this project" });
    }

    req.project = project;
    return next();
  } catch (err) {
    return next(err);
  }
}

