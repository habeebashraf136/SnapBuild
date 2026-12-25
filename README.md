# Snap Build — AI App Builder

A full-stack AI-powered web app builder. Describe an app in plain English, watch an autonomous AI agent build it inside an isolated cloud sandbox with live preview and streaming updates, inspect the generated codebase, and publish directly to AWS S3 + CloudFront in one click.

---

## Key Features

- **Autonomous AI Coding Agent**: Multi-step tool-calling loop (`list_files`, `read_file`, `write_file`, `delete_file`, `run_bash`, `web_search`, `delegate_subagent`) with duplicate-read protection, automatic build verification, starter-placeholder guardrails, and UI lint checks.
- **Dual LLM Provider with Streaming & Fallback**: Supports **Google Gemini** (default, recommended) and **Groq** with live SSE token streaming and automatic retry/fallback on rate limits, timeouts, and tool-parsing errors.
- **Isolated Cloud Sandboxes (E2B)**: 1 Project = 1 E2B sandbox built on a custom Vite 6 + React 19 + Tailwind CSS v4 template (`lovable-react-vite`) with pre-bundled dependencies, React `dedupe`, `SandboxErrorBoundary`, and hot-reload preview.
- **Live Preview Error Loop**: Runtime errors inside the preview iframe are captured cleanly and surfaced with a 1-click **Fix with Snap Build** action.
- **One-Click Static Deployment (AWS S3 + CloudFront)**: Builds the sandbox app with `npx vite build --base=./`, uploads binary `dist/` artifacts with exact MIME types to S3 under `deploys/<shortId>/`, returns a shareable CloudFront HTTPS URL, and automatically cleans up S3 files when a project is deleted.
- **Real-Time Streaming & Multi-Instance Scaling**: Server-Sent Events (SSE) backed by optional **Redis Pub/Sub** (`snapbuild:sse`) with automatic fallback to local delivery, plus incremental `?after=` polling fallback.
- **Read-Only Code Showcase & ZIP Export**: Browse and copy generated files from `/app` (read-only so agent context stays in sync) and download the full project as a `.zip`.
- **Developer-Tool UI with Light & Dark Mode**: Restrained Linear/Vercel/Raycast-inspired interface (`frontend/DESIGN.md`) with persistent Light/Dark theming (no-flash init, `prefers-color-scheme` fallback), mobile `Chat | Preview` tab switch below `768px`, project delete confirmation modal, and 6 starter templates.
- **Per-User Credits & Usage Metering**: Tracks LLM token cost + E2B runtime cost + configurable profit margin in `usage_logs`, blocks prompts at `0` credits (HTTP `402`), and displays remaining/used credits on the Profile page.
- **Secure Auth & Production Readiness**: JWT in `httpOnly` cookies (`sameSite: "none"` + `secure: true` in production for cross-domain deploys), Redis `jti` token blacklisting on logout, bcryptjs hashing, Zod validation, ownership middleware, and rate limiting.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| **Frontend** | React 19, Vite 6, Tailwind CSS v4, React Router v7 (lazy code-split), `lucide-react`, `react-markdown`, `remark-gfm` |
| **Backend** | Node.js (ESM), Express, PostgreSQL (`pg`), Redis (`redis`), Zod, Winston |
| **AI & Search** | `@google/genai` (Gemini), `openai` SDK (Groq), Tavily Search API |
| **Sandboxes** | E2B Build System 2.0 (`lovable-react-vite` template) |
| **Hosting / Deploy** | AWS S3 (`@aws-sdk/client-s3`, `mime-types`) + Amazon CloudFront |

---

## Project Structure

```text
lovable/
├── .gitignore
├── README.md
├── mark.md                     # Architecture & engineering handoff notes
├── backend/
│   ├── .env.example
│   ├── package.json
│   ├── scripts/
│   │   └── build-template.js   # E2B custom template builder
│   └── src/
│       ├── index.js
│       ├── app.js
│       ├── config/             # env.js, logger.js, redis.js, pricing.js
│       ├── db/                 # pool.js, schema.sql, migrate.js, queries/
│       ├── middleware/         # auth, ownership, rateLimit, validate, error
│       ├── modules/
│       │   ├── auth/           # register, login, logout, me, usage
│       │   └── projects/       # CRUD, prompt, stop, status, stream, files, verify, download, deploy
│       ├── orchestrator/       # agentManager, agentLoop, subAgent, contextManager, tools, systemPrompt, streamManager
│       └── services/           # sandbox.service.js, deploy.service.js, search.service.js, llm/
└── frontend/
    ├── .gitignore
    ├── .env.example
    ├── DESIGN.md               # Light & Dark semantic token design system
    ├── package.json
    ├── vite.config.js
    └── src/
        ├── App.jsx             # ThemeProvider + lazy-loaded routes + Suspense
        ├── api/client.js
        ├── context/            # AuthContext.jsx, ThemeContext.jsx
        ├── utils/formatError.js
        ├── components/         # ChatTimeline, ConfirmDeleteModal, DeployModal, FileExplorer, SandboxLoader, ThemeToggle, ProjectSidebar, AuthModal, ErrorBoundary, ProtectedRoute
        └── pages/              # DashboardPage, ProjectWorkspacePage, ProfilePage, LoginPage, RegisterPage
```

---

## API Overview

### Auth (`/api/auth`)
- `POST /api/auth/register` — Create account (starts with `FREE_CREDITS_ON_SIGNUP`, default `5`)
- `POST /api/auth/login` — Authenticate and set `httpOnly` cookie
- `POST /api/auth/logout` — Blacklist JWT in Redis and clear cookie
- `GET /api/auth/me` — Current user profile + credit balance
- `GET /api/auth/usage` — Recent per-run usage & credit breakdown

### Projects (`/api/projects`)
- `GET /api/projects` — List user projects
- `POST /api/projects` — Create project, provision E2B sandbox, start agent
- `GET /api/projects/:projectId` — Fetch project details, messages, preview URL, running state
- `PATCH /api/projects/:projectId` — Rename project
- `DELETE /api/projects/:projectId` — Kill sandbox, delete S3 deployment folder, delete DB record
- `POST /api/projects/:projectId/prompt` — Send follow-up prompt (enforces credit balance)
- `POST /api/projects/:projectId/stop` — Abort active agent loop
- `GET /api/projects/:projectId/status?after=<iso>` — Lightweight incremental polling fallback
- `GET /api/projects/:projectId/stream` — Live SSE stream
- `GET /api/projects/:projectId/files?path=<dir>` — List directory in `/app`
- `GET /api/projects/:projectId/files/content?path=<file>` — Read-only file content
- `POST /api/projects/:projectId/verify` — Run `npm run build` check inside sandbox
- `GET /api/projects/:projectId/download` — Export project as `.zip`
- `POST /api/projects/:projectId/deploy` — Build & deploy static bundle to AWS S3 + CloudFront

---

## Local Setup

### 1. Backend
```bash
cd backend
npm install
cp .env.example .env
# Fill in DATABASE_URL, REDIS_*, JWT_SECRET, E2B_API_KEY, GEMINI_API_KEY / GROQ_API_KEY, AWS_*, etc.
npm run db:migrate
npm run dev:stable
```

### 2. Build E2B Sandbox Template (once, or after template changes)
```bash
cd backend
npm run build:template
```

### 3. Frontend
```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

For production builds:
```bash
cd frontend
npm run build
```

---

## Environment Variables

See [backend/.env.example](backend/.env.example) and [frontend/.env.example](frontend/.env.example) for the complete list.

### Key Production Variables
**Backend:**
- `NODE_ENV=production`
- `FRONTEND_URL=https://<your-frontend-domain>`
- `DATABASE_URL`, `REDIS_HOST` / `REDIS_PORT` / `REDIS_PASSWORD` (or `REDIS_URL`)
- `JWT_SECRET` (strong random string)
- `E2B_API_KEY`, `E2B_TEMPLATE=lovable-react-vite`
- `LLM_PROVIDER=gemini`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `GROQ_API_KEY`, `GROQ_MODEL`
- `TAVILY_API_KEY` (optional, enables web search)
- `FREE_CREDITS_ON_SIGNUP=5`, `CREDIT_VALUE_USD=0.01`, `SNAPBUILD_PROFIT_MARGIN=0.4`, `E2B_COST_PER_SECOND_USD=0.0001`
- `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_REGION`, `S3_BUCKET_NAME`, `CLOUDFRONT_URL`

**Frontend:**
- `VITE_API_URL=https://<your-backend-domain>`

---

## Security Notes
- Never commit `.env` files — root [.gitignore](.gitignore) blocks `.env`, `.env.*`, `node_modules/`, and `dist/`.
- AWS credentials stay strictly server-side and are never logged or sent to the frontend.
- Generated project files are showcased read-only in the UI to keep agent context consistent.

