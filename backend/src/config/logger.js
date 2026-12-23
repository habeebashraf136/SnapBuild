import winston from "winston";
import { env } from "./env.js";

const { combine, timestamp, errors, colorize, printf, json } = winston.format;

const SPLAT = Symbol.for("splat");

const devFormat = combine(
  colorize({ all: true }),
  timestamp({ format: "YYYY-MM-DD HH:mm:ss" }),
  errors({ stack: true }),
  printf(({ timestamp: ts, level, message, stack, [SPLAT]: splatArgs, ...meta }) => {
    const splatErr = Array.isArray(splatArgs)
      ? splatArgs.find((arg) => arg instanceof Error)
      : null;

    const effectiveStack = stack || splatErr?.stack;
    const metaStr =
      Object.keys(meta).length > 0 ? ` ${JSON.stringify(meta)}` : "";

    return effectiveStack
      ? `${ts} [${level}]: ${message}\n${effectiveStack}${metaStr}`
      : `${ts} [${level}]: ${message}${metaStr}`;
  })
);

const prodFormat = combine(timestamp(), errors({ stack: true }), json());

export const logger = winston.createLogger({
  level: env.NODE_ENV === "production" ? "info" : "debug",
  format: env.NODE_ENV === "production" ? prodFormat : devFormat,
  transports: [new winston.transports.Console()],
});
