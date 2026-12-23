import { Router } from "express";
import { authMiddleware } from "../../middleware/auth.middleware.js";
import { ownershipMiddleware } from "../../middleware/ownership.middleware.js";
import { promptRateLimiter } from "../../middleware/rateLimit.middleware.js";
import { validate } from "../../middleware/validate.middleware.js";
import {
  createProject,
  deleteProject,
  deployProject,
  downloadProject,
  getFileContent,
  getFiles,
  getProject,
  getProjectStatus,
  listProjects,
  postPrompt,
  stopProject,
  streamProject,
  updateProject,
  verifyBuild,
} from "./projects.controller.js";
import {
  createProjectSchema,
  getFileContentSchema,
  getFilesSchema,
  getStatusSchema,
  postPromptSchema,
  projectIdParamSchema,
  updateProjectSchema,
} from "./projects.validation.js";

const router = Router();

router.use(authMiddleware);

router.get("/", listProjects);
router.post("/", validate(createProjectSchema), createProject);
router.get("/:projectId", validate(projectIdParamSchema), ownershipMiddleware, getProject);
router.patch("/:projectId", validate(updateProjectSchema), ownershipMiddleware, updateProject);
router.delete("/:projectId", validate(projectIdParamSchema), ownershipMiddleware, deleteProject);
router.post("/:projectId/prompt", validate(postPromptSchema), ownershipMiddleware, promptRateLimiter, postPrompt);
router.post("/:projectId/stop", validate(projectIdParamSchema), ownershipMiddleware, stopProject);
router.get("/:projectId/status", validate(getStatusSchema), ownershipMiddleware, getProjectStatus);
router.get("/:projectId/stream", validate(projectIdParamSchema), ownershipMiddleware, streamProject);
router.get("/:projectId/files", validate(getFilesSchema), ownershipMiddleware, getFiles);
router.get("/:projectId/files/content", validate(getFileContentSchema), ownershipMiddleware, getFileContent);
router.post("/:projectId/verify", validate(projectIdParamSchema), ownershipMiddleware, verifyBuild);
router.post("/:projectId/deploy", validate(projectIdParamSchema), ownershipMiddleware, deployProject);
router.get("/:projectId/download", validate(projectIdParamSchema), ownershipMiddleware, downloadProject);

export default router;

