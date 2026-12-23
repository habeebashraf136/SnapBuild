import { createClient } from "redis";
import { env } from "./env.js";
import { logger } from "./logger.js";

const BLACKLIST_PREFIX = "blacklist:jwt:";

const reconnectStrategy = (retries) => {
  if (retries > 5) {
    return new Error("Redis max reconnection attempts reached");
  }
  return Math.min(retries * 200, 2000);
};

const clientOptions = env.REDIS_HOST
  ? {
      username: "default",
      password: env.REDIS_PASSWORD || undefined,
      socket: {
        host: env.REDIS_HOST,
        port: env.REDIS_PORT,
        reconnectStrategy,
      },
    }
  : {
      url: env.REDIS_URL,
      socket: {
        reconnectStrategy,
      },
    };

export const redisClient = createClient(clientOptions);

redisClient.on("error", (err) => {
  logger.error("Redis client error:", err);
});

export async function connectRedis() {
  try {
    if (!redisClient.isOpen) {
      await redisClient.connect();
    }
    await redisClient.ping();
    logger.info("redis : connected to redis");
  } catch (error) {
    logger.error("Error connecting to Redis:", error);
    process.exit(1);
  }
}

export async function blacklistToken(jti, expSeconds) {
  if (!jti || !redisClient.isReady) return;
  const nowSeconds = Math.floor(Date.now() / 1000);
  const ttl = Math.max(1, (expSeconds || nowSeconds + 7 * 24 * 3600) - nowSeconds);
  await redisClient.set(`${BLACKLIST_PREFIX}${jti}`, "1", { EX: ttl });
}

export async function isTokenBlacklisted(jti) {
  if (!jti || !redisClient.isReady) return false;
  const exists = await redisClient.exists(`${BLACKLIST_PREFIX}${jti}`);
  return exists === 1;
}

