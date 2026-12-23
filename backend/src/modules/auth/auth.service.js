import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { env } from "../../config/env.js";
import { blacklistToken } from "../../config/redis.js";
import {
  createUser,
  findUserByEmail,
  findUserById,
} from "../../db/queries/users.queries.js";

function createHttpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

function signToken(user) {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      username: user.username,
      jti: crypto.randomUUID(),
    },
    env.JWT_SECRET,
    { expiresIn: "7d" }
  );
}

export async function registerUser({ username, email, password }) {
  if (!username || !email || !password) {
    throw createHttpError(400, "Username, email, and password are required");
  }

  const normalizedEmail = email.trim().toLowerCase();
  const existing = await findUserByEmail(normalizedEmail);
  if (existing) {
    throw createHttpError(409, "An account with this email already exists");
  }

  if (password.length < 6) {
    throw createHttpError(400, "Password must be at least 6 characters");
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const user = await createUser({
    username: username.trim(),
    email: normalizedEmail,
    passwordHash,
  });

  const token = signToken(user);
  return {
    user: { id: user.id, username: user.username, email: user.email },
    token,
  };
}

export async function loginUser({ email, password }) {
  if (!email || !password) {
    throw createHttpError(400, "Email and password are required");
  }

  const normalizedEmail = email.trim().toLowerCase();
  const user = await findUserByEmail(normalizedEmail);
  if (!user) {
    throw createHttpError(401, "Invalid email or password");
  }

  const valid = await bcrypt.compare(password, user.password_hash);
  if (!valid) {
    throw createHttpError(401, "Invalid email or password");
  }

  const token = signToken(user);
  return {
    user: { id: user.id, username: user.username, email: user.email },
    token,
  };
}

export async function getCurrentUser(userId) {
  const user = await findUserById(userId);
  if (!user) {
    throw createHttpError(404, "User not found");
  }
  return { id: user.id, username: user.username, email: user.email };
}

export async function logoutUser(token) {
  if (!token) return;
  try {
    const decoded = jwt.verify(token, env.JWT_SECRET);
    if (decoded?.jti) {
      await blacklistToken(decoded.jti, decoded.exp);
    }
  } catch {
    // Ignore already expired or invalid tokens on logout
  }
}

