import path from "node:path";
import zlib from "node:zlib";
import { Sandbox } from "e2b";
import { env } from "../config/env.js";
import { logger } from "../config/logger.js";
import { updateProjectSandbox } from "../db/queries/projects.queries.js";

const SANDBOX_ROOT = "/app";
const BASH_MAX_LINES = 50;
const BASH_MAX_CHARS = 3000;
const FILE_MAX_CHARS = 16000;

export function resolveSandboxPath(inputPath = ".") {
  const raw = String(inputPath || ".").trim();
  if (raw.includes("..")) {
    throw new Error(`Invalid path "${raw}": path traversal is not allowed`);
  }

  let normalizedInput = raw === "/" ? SANDBOX_ROOT : raw;
  if (normalizedInput === "app") {
    normalizedInput = ".";
  } else if (normalizedInput.startsWith("app/")) {
    normalizedInput = normalizedInput.slice(4);
  }
  const resolved = path.posix.resolve(SANDBOX_ROOT, normalizedInput);

  if (resolved !== SANDBOX_ROOT && !resolved.startsWith(`${SANDBOX_ROOT}/`)) {
    throw new Error(`Invalid path "${raw}": must stay inside ${SANDBOX_ROOT}`);
  }

  return resolved;
}

function truncateTail(text, maxLines = BASH_MAX_LINES, maxChars = BASH_MAX_CHARS) {
  if (!text) return "";
  const lines = String(text).split(/\r?\n/);
  const tailLines = lines.slice(-maxLines).join("\n");
  return tailLines.length <= maxChars ? tailLines : tailLines.slice(-maxChars);
}

const FILE_OP_TIMEOUT_MS = 20 * 1000;
const SANDBOX_CONNECT_TIMEOUT_MS = 30 * 1000;

function withTimeout(promise, ms, label) {
  let timer;
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      timer = setTimeout(
        () => reject(new Error(`${label} timed out after ${ms / 1000}s`)),
        ms
      );
    }),
  ]).finally(() => clearTimeout(timer));
}

const RUNTIME_REPORTER_MARKER = "snapbuild-runtime-reporter";
const RUNTIME_REPORTER_SCRIPT = `<script data-${RUNTIME_REPORTER_MARKER}>
(function () {
  if (window.__snapbuildReporterInstalled) return;
  window.__snapbuildReporterInstalled = true;
  function send(payload) {
    try {
      window.parent.postMessage({ type: "snapbuild:runtime-error", ...payload }, "*");
    } catch (_) {}
  }
  window.addEventListener("error", function (e) {
    send({
      message: (e && e.message) || "Runtime error",
      source: (e && e.filename) || "",
      line: (e && e.lineno) || null
    });
  });
  window.addEventListener("unhandledrejection", function (e) {
    var reason = e && e.reason;
    send({
      message: (reason && (reason.message || String(reason))) || "Unhandled promise rejection",
      source: "promise",
      line: null
    });
  });
})();
</script>`;

export async function injectRuntimeErrorReporter(sandbox) {
  const indexPath = `${SANDBOX_ROOT}/index.html`;
  const html = await withTimeout(
    sandbox.files.read(indexPath),
    FILE_OP_TIMEOUT_MS,
    `readFile(${indexPath})`
  );
  if (html.includes(RUNTIME_REPORTER_MARKER)) return false;
  const updated = html.includes("</head>")
    ? html.replace("</head>", `${RUNTIME_REPORTER_SCRIPT}\n  </head>`)
    : `${RUNTIME_REPORTER_SCRIPT}\n${html}`;
  await withTimeout(
    sandbox.files.write(indexPath, updated),
    FILE_OP_TIMEOUT_MS,
    `writeFile(${indexPath})`
  );
  return true;
}

export async function verifyBuild(sandbox) {
  const result = await runBash(sandbox, "npm run build");
  return {
    ok: (result.exitCode ?? 1) === 0,
    ...result,
  };
}

export async function restartDevServer(sandbox, { clearViteCache = false } = {}) {
  const cacheCmd = clearViteCache ? "rm -rf /app/node_modules/.vite && " : "";
  await sandbox.commands
    .run(
      `pkill -f "[n]ode_modules/.bin/vite" 2>/dev/null || true; ${cacheCmd}sleep 0.2`,
      { cwd: SANDBOX_ROOT, timeoutMs: 10 * 1000 }
    )
    .catch(() => {});

  await sandbox.commands
    .run("npm run dev -- --host 0.0.0.0 --port 5173", {
      cwd: SANDBOX_ROOT,
      background: true,
    })
    .catch((err) => {
      logger.warn(`[Sandbox] restartDevServer start warning: ${err.message}`);
    });

  await sandbox.commands
    .run(
      "for i in 1 2 3 4 5 6 7 8; do curl -fsS http://localhost:5173/ > /dev/null 2>&1 && break; sleep 0.4; done",
      { cwd: SANDBOX_ROOT, timeoutMs: 10 * 1000 }
    )
    .catch(() => {});
}

export async function buildAndReadDistFiles(sandbox) {
  // Always override base to './' so assets resolve cleanly under /deploys/<projectId>/
  const buildResult = await runBash(sandbox, "npx vite build --base=./");
  if ((buildResult.exitCode ?? 1) !== 0) {
    const err = new Error(
      `Build failed:\n${buildResult.stderr || buildResult.stdout || "Unknown build error"}`
    );
    err.status = 400;
    throw err;
  }

  const findResult = await sandbox.commands.run(
    "find dist -type f | sort",
    { cwd: SANDBOX_ROOT, timeoutMs: 20 * 1000 }
  );

  const distFiles = String(findResult.stdout || "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.startsWith("dist/"));

  if (distFiles.length === 0) {
    const err = new Error("Build completed, but no files were found in dist/.");
    err.status = 500;
    throw err;
  }

  const files = [];
  for (const relFromApp of distFiles) {
    const target = resolveSandboxPath(relFromApp);
    const relativePath = relFromApp.slice("dist/".length).replace(/\\/g, "/");
    const bytes = await withTimeout(
      sandbox.files.read(target, { format: "bytes" }),
      FILE_OP_TIMEOUT_MS,
      `readBytes(${target})`
    );
    files.push({
      relativePath,
      buffer: Buffer.from(bytes),
    });
  }

  return files;
}

export async function getOrCreateSandbox(project) {
  if (project.active_sandbox_id) {
    try {
      const sandbox = await withTimeout(
        Sandbox.connect(project.active_sandbox_id, {
          apiKey: env.E2B_API_KEY,
        }),
        SANDBOX_CONNECT_TIMEOUT_MS,
        "Sandbox.connect"
      );
      await sandbox.setTimeout(5 * 60 * 1000).catch(() => {});
      void injectRuntimeErrorReporter(sandbox).catch(() => {});
      return sandbox;
    } catch (err) {
      logger.warn(
        `Saved sandbox ${project.active_sandbox_id} unavailable (${err.message}). Creating a new one.`
      );
    }
  }

  const sandbox = await withTimeout(
    Sandbox.create(env.E2B_TEMPLATE || "lovable-react-vite", {
      apiKey: env.E2B_API_KEY,
      timeoutMs: 5 * 60 * 1000,
      lifecycle: {
        onTimeout: "pause",
        autoResume: true,
      },
      network: { allowPublicTraffic: true },
    }),
    SANDBOX_CONNECT_TIMEOUT_MS,
    "Sandbox.create"
  );

  // Ensure SANDBOX_ROOT exists even when running on the default "base" template
  await withTimeout(
    sandbox.files.makeDir(SANDBOX_ROOT),
    FILE_OP_TIMEOUT_MS,
    "sandbox.files.makeDir"
  );

  void injectRuntimeErrorReporter(sandbox).catch(() => {});

  await updateProjectSandbox(project.id, sandbox.sandboxId);
  project.active_sandbox_id = sandbox.sandboxId;
  return sandbox;
}

export function getPreviewUrl(sandbox) {
  const port = env.E2B_PREVIEW_PORT || 5173;
  return `https://${sandbox.getHost(port)}`;
}

export async function killSandbox(sandboxId) {
  if (!sandboxId) return;
  try {
    await Sandbox.kill(sandboxId, { apiKey: env.E2B_API_KEY });
  } catch (err) {
    logger.warn(`Failed to kill sandbox ${sandboxId}`, { error: err.message });
  }
}

export async function listFiles(sandbox, dirPath = ".") {
  const target = resolveSandboxPath(dirPath);
  const entries = await withTimeout(
    sandbox.files.list(target),
    FILE_OP_TIMEOUT_MS,
    `listFiles(${target})`
  );
  return entries.map((entry) => ({
    name: entry.name,
    path: entry.path,
    type: entry.type,
  }));
}

export async function readFile(sandbox, filePath) {
  const target = resolveSandboxPath(filePath);
  const content = await withTimeout(
    sandbox.files.read(target),
    FILE_OP_TIMEOUT_MS,
    `readFile(${target})`
  );
  if (content.length <= FILE_MAX_CHARS) return content;
  return `${content.slice(0, FILE_MAX_CHARS)}\n\n... [TRUNCATED: file exceeds ${FILE_MAX_CHARS} chars]`;
}

export async function readFileFull(sandbox, filePath) {
  const target = resolveSandboxPath(filePath);
  const content = await withTimeout(
    sandbox.files.read(target),
    FILE_OP_TIMEOUT_MS,
    `readFileFull(${target})`
  );
  return { path: target, content: String(content ?? "") };
}

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = CRC32_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function buildZipBuffer(entries) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name, "utf8");
    const rawBuf = entry.data;
    const compressed = zlib.deflateRawSync(rawBuf);
    const checksum = crc32(rawBuf);

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(0x0800, 6);
    localHeader.writeUInt16LE(8, 8);
    localHeader.writeUInt16LE(0, 10);
    localHeader.writeUInt16LE(0, 12);
    localHeader.writeUInt32LE(checksum, 14);
    localHeader.writeUInt32LE(compressed.length, 18);
    localHeader.writeUInt32LE(rawBuf.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localParts.push(localHeader, nameBuf, compressed);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0x0800, 8);
    centralHeader.writeUInt16LE(8, 10);
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0, 14);
    centralHeader.writeUInt32LE(checksum, 16);
    centralHeader.writeUInt32LE(compressed.length, 20);
    centralHeader.writeUInt32LE(rawBuf.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + compressed.length;
  }

  const centralSize = centralParts.reduce((sum, b) => sum + b.length, 0);
  const endRecord = Buffer.alloc(22);
  endRecord.writeUInt32LE(0x06054b50, 0);
  endRecord.writeUInt16LE(0, 4);
  endRecord.writeUInt16LE(0, 6);
  endRecord.writeUInt16LE(entries.length, 8);
  endRecord.writeUInt16LE(entries.length, 10);
  endRecord.writeUInt32LE(centralSize, 12);
  endRecord.writeUInt32LE(offset, 16);
  endRecord.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, ...centralParts, endRecord]);
}

export async function exportProjectZip(sandbox) {
  const findResult = await sandbox.commands.run(
    `find . -type f -not -path './node_modules/*' -not -path './.git/*' -not -path './dist/*' -not -path './build/*' | sort`,
    { cwd: SANDBOX_ROOT, timeoutMs: 20 * 1000 }
  );

  const relPaths = String(findResult.stdout || "")
    .split(/\r?\n/)
    .map((p) => p.trim().replace(/^\.\//, ""))
    .filter(Boolean)
    .slice(0, 300);

  const entries = [];
  for (const rel of relPaths) {
    try {
      const target = resolveSandboxPath(rel);
      const bytes = await withTimeout(
        sandbox.files.read(target, { format: "bytes" }),
        FILE_OP_TIMEOUT_MS,
        `readBytes(${target})`
      );
      entries.push({
        name: rel.replace(/\\/g, "/"),
        data: Buffer.from(bytes),
      });
    } catch {
      // Skip unreadable/transient files
    }
  }

  return buildZipBuffer(entries);
}

export async function writeFile(sandbox, filePath, content) {
  const target = resolveSandboxPath(filePath);
  await withTimeout(
    sandbox.files.write(target, String(content ?? "")),
    FILE_OP_TIMEOUT_MS,
    `writeFile(${target})`
  );
  return { path: target, status: "written" };
}

export async function deleteFile(sandbox, filePath) {
  const target = resolveSandboxPath(filePath);
  if (target === SANDBOX_ROOT) {
    throw new Error("Cannot delete project root directory");
  }
  await withTimeout(
    sandbox.files.remove(target),
    FILE_OP_TIMEOUT_MS,
    `deleteFile(${target})`
  );
  return { path: target, status: "deleted" };
}

export async function runBash(sandbox, command) {
  try {
    const result = await sandbox.commands.run(command, {
      cwd: SANDBOX_ROOT,
      timeoutMs: 30 * 1000,
    });

    return {
      stdout: truncateTail(result.stdout),
      stderr: truncateTail(result.stderr),
      exitCode: result.exitCode ?? 0,
    };
  } catch (err) {
    if (typeof err.exitCode === "number") {
      return {
        stdout: truncateTail(err.stdout),
        stderr: truncateTail(err.stderr || err.message),
        exitCode: err.exitCode,
      };
    }
    throw err;
  }
}