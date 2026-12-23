import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { logger } from "../config/logger.js";
import { pool } from "./pool.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const schemaPath = path.join(__dirname, "schema.sql");

async function migrate() {
  try {
    const sql = await fs.readFile(schemaPath, "utf8");
    await pool.query(sql);
    logger.info("Database migration completed successfully.");
  } catch (error) {
    logger.error("Database migration failed:", error);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

await migrate();

