import { z } from "zod";

const projectIdParams = z.object({
  projectId: z.string().uuid("Invalid project ID format"),
});

export const projectIdParamSchema = {
  params: projectIdParams,
};

export const createProjectSchema = {
  body: z.object({
    title: z
      .string()
      .trim()
      .min(1, "Title cannot be empty")
      .max(120, "Title must be at most 120 characters")
      .optional(),
    prompt: z
      .string({ required_error: "Project prompt is required" })
      .trim()
      .min(1, "Project prompt is required")
      .max(20000, "Project prompt is too long"),
  }),
};

export const postPromptSchema = {
  params: projectIdParams,
  body: z.object({
    prompt: z
      .string({ required_error: "Prompt is required" })
      .trim()
      .min(1, "Prompt is required")
      .max(20000, "Prompt is too long"),
  }),
};

export const updateProjectSchema = {
  params: projectIdParams,
  body: z.object({
    title: z
      .string({ required_error: "Title is required" })
      .trim()
      .min(1, "Title cannot be empty")
      .max(120, "Title must be at most 120 characters"),
  }),
};

export const getFilesSchema = {
  params: projectIdParams,
  query: z.object({
    path: z.string().trim().min(1).default(".").optional(),
  }),
};

export const getFileContentSchema = {
  params: projectIdParams,
  query: z.object({
    path: z
      .string({ required_error: "File path is required" })
      .trim()
      .min(1, "File path is required"),
  }),
};

export const getStatusSchema = {
  params: projectIdParams,
  query: z.object({
    after: z.string().trim().optional(),
  }),
};

