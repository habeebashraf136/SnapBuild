import { env } from "../../config/env.js";
import {
  getRecentUsageByUser,
  getUserCredits,
} from "../../db/queries/usage.queries.js";
import {
  getCurrentUser,
  loginUser,
  logoutUser,
  registerUser,
} from "./auth.service.js";

const isProd = env.NODE_ENV === "production";

const COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: isProd ? "none" : "lax",
  secure: isProd,
  maxAge: 7 * 24 * 60 * 60 * 1000,
  path: "/",
};

export async function register(req, res, next) {
  try {
    const { username, email, password } = req.body;
    const { user, token } = await registerUser({ username, email, password });
    res.cookie("token", token, COOKIE_OPTIONS);
    return res.status(201).json({ user });
  } catch (err) {
    return next(err);
  }
}

export async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    const { user, token } = await loginUser({ email, password });
    res.cookie("token", token, COOKIE_OPTIONS);
    return res.status(200).json({ user });
  } catch (err) {
    return next(err);
  }
}

export async function logout(req, res, next) {
  try {
    let token = req.cookies?.token || null;
    if (!token && req.headers.authorization?.startsWith("Bearer ")) {
      token = req.headers.authorization.slice(7).trim();
    }

    await logoutUser(token);

    res.clearCookie("token", {
      httpOnly: true,
      sameSite: isProd ? "none" : "lax",
      secure: isProd,
      path: "/",
    });
    return res.status(200).json({ ok: true });
  } catch (err) {
    return next(err);
  }
}

export async function me(req, res, next) {
  try {
    const user = await getCurrentUser(req.user.id);
    return res.status(200).json(user);
  } catch (err) {
    return next(err);
  }
}

export async function usage(req, res, next) {
  try {
    const [credits, logs] = await Promise.all([
      getUserCredits(req.user.id),
      getRecentUsageByUser(req.user.id, 20),
    ]);
    return res.status(200).json({
      creditsBalance: credits.credits_balance,
      creditsUsed: credits.credits_used,
      profitMargin: env.SNAPBUILD_PROFIT_MARGIN,
      creditValueUsd: env.CREDIT_VALUE_USD,
      logs,
    });
  } catch (err) {
    return next(err);
  }
}

