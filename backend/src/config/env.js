import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

const envSchema = z
  .object({
    PORT: z.coerce.number().int().positive().default(4000),
    FRONTEND_URL: z.string().url().default("http://localhost:5173"),
    DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
    REDIS_URL: z.string().min(1).default("redis://localhost:6379"),
    REDIS_HOST: z.string().optional(),
    REDIS_PORT: z.coerce.number().int().positive().default(6379),
    REDIS_PASSWORD: z.string().optional(),
    JWT_SECRET: z.string().min(1, "JWT_SECRET is required"),
    E2B_API_KEY: z.string().min(1, "E2B_API_KEY is required"),
    E2B_TEMPLATE: z.string().min(1).default("lovable-react-vite"),
    E2B_PREVIEW_PORT: z.coerce.number().int().positive().default(5173),
    TAVILY_API_KEY: z.string().default(""),
    LLM_PROVIDER: z
      .string()
      .default("gemini")
      .transform((v) => v.toLowerCase())
      .pipe(z.enum(["groq", "gemini"])),
    GROQ_API_KEY: z.string().default(""),
    GROQ_MODEL: z.string().min(1).default("openai/gpt-oss-20b"),
    GEMINI_API_KEY: z.string().default(""),
    GEMINI_MODEL: z.string().min(1).default("gemini-3.1-flash-lite"),
    // Usage & Credit Billing (USD rates; 1 credit = $CREDIT_VALUE_USD)
    FREE_CREDITS_ON_SIGNUP: z.coerce.number().int().min(0).default(5),
    CREDIT_VALUE_USD: z.coerce.number().positive().default(0.01),
    SNAPBUILD_PROFIT_MARGIN: z.coerce.number().min(0).max(5).default(0.4),
    E2B_COST_PER_SECOND_USD: z.coerce.number().min(0).default(0.0001),
    NODE_ENV: z
      .enum(["development", "production", "test"])
      .default("development"),
  })
  .superRefine((data, ctx) => {
    if (data.LLM_PROVIDER === "groq" && !data.GROQ_API_KEY) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["GROQ_API_KEY"],
        message: "GROQ_API_KEY is required when LLM_PROVIDER is 'groq'",
      });
    }
    if (data.LLM_PROVIDER === "gemini" && !data.GEMINI_API_KEY) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["GEMINI_API_KEY"],
        message: "GEMINI_API_KEY is required when LLM_PROVIDER is 'gemini'",
      });
    }
  });

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  const details = parsed.error.issues
    .map((issue) => `${issue.path.join(".") || "env"}: ${issue.message}`)
    .join("; ");
  throw new Error(`Invalid environment configuration: ${details}`);
}

export const env = parsed.data;
