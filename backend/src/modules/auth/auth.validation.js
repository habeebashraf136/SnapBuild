import { z } from "zod";

export const registerSchema = {
  body: z.object({
    username: z
      .string({ required_error: "Username is required" })
      .trim()
      .min(2, "Username must be at least 2 characters")
      .max(50, "Username must be at most 50 characters"),
    email: z
      .string({ required_error: "Email is required" })
      .trim()
      .email("Invalid email address")
      .transform((v) => v.toLowerCase()),
    password: z
      .string({ required_error: "Password is required" })
      .min(6, "Password must be at least 6 characters")
      .max(128, "Password must be at most 128 characters"),
  }),
};

export const loginSchema = {
  body: z.object({
    email: z
      .string({ required_error: "Email is required" })
      .trim()
      .email("Invalid email address")
      .transform((v) => v.toLowerCase()),
    password: z
      .string({ required_error: "Password is required" })
      .min(1, "Password is required"),
  }),
};

