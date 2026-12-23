import { env } from "../../config/env.js";
import { query } from "../pool.js";

export async function findUserByEmail(email) {
  const { rows } = await query(
    `SELECT id, username, email, password_hash, credits_balance, credits_used, created_at
     FROM users
     WHERE email = $1
     LIMIT 1`,
    [email]
  );
  return rows[0] || null;
}

export async function findUserById(id) {
  const { rows } = await query(
    `SELECT id, username, email, credits_balance, credits_used, created_at
     FROM users
     WHERE id = $1
     LIMIT 1`,
    [id]
  );
  return rows[0] || null;
}

export async function createUser({ username, email, passwordHash }) {
  const { rows } = await query(
    `INSERT INTO users (username, email, password_hash, credits_balance)
     VALUES ($1, $2, $3, $4)
     RETURNING id, username, email, credits_balance, credits_used, created_at`,
    [username, email, passwordHash, env.FREE_CREDITS_ON_SIGNUP]
  );
  return rows[0];
}

