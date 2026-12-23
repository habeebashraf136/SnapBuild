import { env } from "./config/env.js";
import { logger } from "./config/logger.js";
import { connectRedis, redisClient } from "./config/redis.js";
import app from "./app.js";
import connectDB, { pool } from "./db/pool.js";
import {
  resumeInterruptedProjects,
  stopAllProjects,
} from "./orchestrator/agentManager.js";
import { initStreamPubSub } from "./orchestrator/streamManager.js";

await connectDB();
await connectRedis();
await initStreamPubSub();

const server = app.listen(env.PORT, () => {
  logger.info(
    `Snap Build backend listening on port ${env.PORT} (provider: ${env.LLM_PROVIDER})`
  );
  void resumeInterruptedProjects();
});

async function shutdown(signal) {
  logger.info(`Received ${signal}. Shutting down gracefully...`);
  stopAllProjects();
  server.close(async () => {
    try {
      await pool.end();
      if (redisClient.isOpen) {
        await redisClient.quit();
      }
    } catch (err) {
      logger.error("Error during graceful shutdown:", err);
    }
    process.exit(0);
  });
}

process.on("unhandledRejection", (reason) => {
  logger.error("Unhandled promise rejection:", reason);
});

process.on("uncaughtException", (err) => {
  logger.error("Uncaught exception:", err);
  process.exit(1);
});

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
