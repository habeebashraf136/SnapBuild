import pg from "pg";
import { env } from "../config/env.js";
import { logger } from "../config/logger.js";

const { Pool } = pg;

const isLocal =
  env.DATABASE_URL.includes("localhost") ||
  env.DATABASE_URL.includes("127.0.0.1");

const pool = new Pool({
  connectionString: env.DATABASE_URL,
  ssl: isLocal ? false : { rejectUnauthorized: false },
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
  keepAlive: true,
});

pool.on("error", (err) => {
  logger.error("Unexpected PostgreSQL pool error:", err);
});

const connectDB = async (maxAttempts = 3) => {
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      await pool.query("select 1");
      logger.info("database : connected to postgresql");
      return;
    } catch (error) {
      if (attempt === maxAttempts) {
        logger.error("Error connecting to PostgreSQL:", error);
        process.exit(1);
      }
      logger.warn(
        `PostgreSQL connection attempt ${attempt}/${maxAttempts} failed (${error.message}). Retrying...`
      );
      await new Promise((resolve) => setTimeout(resolve, 1500));
    }
  }
};

export async function query(text, params = []) {
  return pool.query(text, params);
}

export default connectDB;
export { pool };
