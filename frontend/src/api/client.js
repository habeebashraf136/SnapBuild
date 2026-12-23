import { formatErrorMessage } from "../utils/formatError.js";

const API_BASE = (import.meta.env.VITE_API_URL || "").replace(/\/+$/, "");

async function apiFetch(path, options = {}) {
  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        ...(options.headers || {}),
      },
      ...options,
    });
  } catch (networkErr) {
    throw new Error(formatErrorMessage(networkErr));
  }

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    const friendly = formatErrorMessage(
      data.error || `Request failed (${res.status})`,
      res.status
    );
    const err = new Error(friendly);
    err.status = res.status;
    err.details = data.details || null;
    throw err;
  }

  return data;
}

export const authApi = {
  register: (payload) =>
    apiFetch("/api/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  login: (payload) =>
    apiFetch("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  logout: () =>
    apiFetch("/api/auth/logout", {
      method: "POST",
    }),
  me: () => apiFetch("/api/auth/me"),
  usage: () => apiFetch("/api/auth/usage"),
};

export const projectsApi = {
  list: () => apiFetch("/api/projects"),
  create: (payload) =>
    apiFetch("/api/projects", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  get: (projectId) => apiFetch(`/api/projects/${projectId}`),
  status: (projectId, after = null) =>
    apiFetch(
      `/api/projects/${projectId}/status${after ? `?after=${encodeURIComponent(after)}` : ""}`
    ),
  rename: (projectId, title) =>
    apiFetch(`/api/projects/${projectId}`, {
      method: "PATCH",
      body: JSON.stringify({ title }),
    }),
  remove: (projectId) =>
    apiFetch(`/api/projects/${projectId}`, {
      method: "DELETE",
    }),
  sendPrompt: (projectId, prompt) =>
    apiFetch(`/api/projects/${projectId}/prompt`, {
      method: "POST",
      body: JSON.stringify({ prompt }),
    }),
  stop: (projectId) =>
    apiFetch(`/api/projects/${projectId}/stop`, {
      method: "POST",
    }),
  listFiles: (projectId, dirPath = ".") =>
    apiFetch(
      `/api/projects/${projectId}/files?path=${encodeURIComponent(dirPath)}`
    ),
  readFile: (projectId, filePath) =>
    apiFetch(
      `/api/projects/${projectId}/files/content?path=${encodeURIComponent(filePath)}`
    ),
  verifyBuild: (projectId) =>
    apiFetch(`/api/projects/${projectId}/verify`, {
      method: "POST",
    }),
  deploy: (projectId) =>
    apiFetch(`/api/projects/${projectId}/deploy`, {
      method: "POST",
    }),
  downloadUrl: (projectId) => `${API_BASE}/api/projects/${projectId}/download`,
  streamUrl: (projectId) => `${API_BASE}/api/projects/${projectId}/stream`,
};

