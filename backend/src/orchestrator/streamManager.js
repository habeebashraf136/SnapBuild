import { logger } from "../config/logger.js";
import { redisClient } from "../config/redis.js";

const SSE_CHANNEL = "snapbuild:sse";
const clients = new Map();
let pubSubReady = false;
let subscriber = null;

function deliverLocal(projectId, event, data) {
  const projectClients = clients.get(projectId);
  if (!projectClients || projectClients.size === 0) return;

  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const res of projectClients) {
    try {
      res.write(payload);
    } catch {
      projectClients.delete(res);
    }
  }
}

export async function initStreamPubSub() {
  if (pubSubReady || !redisClient.isReady) return;
  try {
    subscriber = redisClient.duplicate();
    subscriber.on("error", (err) => {
      logger.warn("[StreamManager] Redis subscriber error:", err.message);
    });
    await subscriber.connect();
    await subscriber.subscribe(SSE_CHANNEL, (raw) => {
      try {
        const { projectId, event, data } = JSON.parse(raw);
        if (projectId && event) {
          deliverLocal(projectId, event, data);
        }
      } catch {
        // Ignore malformed pub/sub message
      }
    });
    pubSubReady = true;
    logger.info("[StreamManager] Redis Pub/Sub SSE enabled");
  } catch (err) {
    pubSubReady = false;
    logger.warn(`[StreamManager] Falling back to local SSE only: ${err.message}`);
  }
}

export function addClient(projectId, req, res) {
  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
  });
  res.flushHeaders?.();

  res.write(": connected\n\n");

  if (!clients.has(projectId)) {
    clients.set(projectId, new Set());
  }
  const projectClients = clients.get(projectId);
  projectClients.add(res);

  const keepaliveTimer = setInterval(() => {
    try {
      res.write(": keepalive\n\n");
    } catch {
      clearInterval(keepaliveTimer);
    }
  }, 10000);

  req.on("close", () => {
    clearInterval(keepaliveTimer);
    projectClients.delete(res);
    if (projectClients.size === 0) {
      clients.delete(projectId);
    }
  });
}

export function emit(projectId, event, data) {
  if (pubSubReady && redisClient.isReady) {
    redisClient
      .publish(SSE_CHANNEL, JSON.stringify({ projectId, event, data }))
      .catch(() => {
        deliverLocal(projectId, event, data);
      });
    return;
  }

  deliverLocal(projectId, event, data);
}

