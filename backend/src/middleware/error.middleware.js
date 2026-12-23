import { ZodError } from "zod";
import { logger } from "../config/logger.js";

export function errorMiddleware(err, req, res, _next) {
  if (err instanceof ZodError) {
    const details = err.issues.map((issue) => ({
      field: issue.path.join("."),
      message: issue.message,
    }));
    return res.status(400).json({
      error: details[0]?.message || "Validation failed",
      details,
    });
  }

  if (err.code === "22P02") {
    return res.status(400).json({ error: "Invalid identifier format" });
  }

  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ error: "Invalid JSON request body" });
  }

  const status = err.status || err.statusCode || 500;
  const message =
    status >= 500 && process.env.NODE_ENV === "production"
      ? "Internal server error"
      : err.message || "Internal server error";

  if (status >= 500) {
    logger.error(`${req.method} ${req.originalUrl} failed: ${err.message}`, {
      stack: err.stack,
    });
  } else {
    logger.warn(`${req.method} ${req.originalUrl} (${status}): ${message}`);
  }

  return res.status(status).json({ error: message });
}

