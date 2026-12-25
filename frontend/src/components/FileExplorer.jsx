import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  File,
  Folder,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { projectsApi } from "../api/client.js";

export function FileExplorer({ projectId, refreshKey }) {
  const [currentPath, setCurrentPath] = useState(".");
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [selectedPath, setSelectedPath] = useState(null);
  const [fileContent, setFileContent] = useState("");
  const [loadingFile, setLoadingFile] = useState(false);
  const [copied, setCopied] = useState(false);
  const [fileError, setFileError] = useState(null);

  const loadFiles = useCallback(
    async (targetPath) => {
      setLoading(true);
      setError(null);
      try {
        const data = await projectsApi.listFiles(projectId, targetPath);
        const sorted = [...(data.files || [])].sort((a, b) => {
          if (a.type === b.type) return a.name.localeCompare(b.name);
          return a.type === "dir" ? -1 : 1;
        });
        setFiles(sorted);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    },
    [projectId]
  );

  useEffect(() => {
    void loadFiles(currentPath);
  }, [currentPath, refreshKey, loadFiles]);

  const openFile = useCallback(
    async (relPath) => {
      setSelectedPath(relPath);
      setLoadingFile(true);
      setFileError(null);
      setCopied(false);
      try {
        const data = await projectsApi.readFile(projectId, relPath);
        setFileContent(data.content ?? "");
      } catch (err) {
        setFileError(err.message);
        setFileContent("");
      } finally {
        setLoadingFile(false);
      }
    },
    [projectId]
  );

  function openEntry(entry) {
    const next =
      currentPath === "." ? entry.name : `${currentPath}/${entry.name}`;
    if (entry.type === "dir") {
      setCurrentPath(next);
    } else {
      void openFile(next);
    }
  }

  function goUp() {
    if (currentPath === ".") return;
    const parts = currentPath.split("/");
    parts.pop();
    setCurrentPath(parts.length > 0 ? parts.join("/") : ".");
  }

  async function handleCopy() {
    if (!fileContent) return;
    try {
      await navigator.clipboard.writeText(fileContent);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard errors
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-[var(--bg)]">
      <div className="flex h-10 shrink-0 items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface)] px-3">
        <div className="flex min-w-0 items-center gap-2 text-xs">
          <button
            type="button"
            onClick={goUp}
            disabled={currentPath === "."}
            className="inline-flex h-7 shrink-0 items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-2 text-xs text-[var(--text-primary)] transition-opacity hover:opacity-85 disabled:opacity-40"
          >
            <ArrowLeft className="h-3 w-3" />
            Up
          </button>
          <span className="truncate font-mono text-xs text-[var(--text-muted)]">
            /app{currentPath === "." ? "" : `/${currentPath}`}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <a
            href={projectsApi.downloadUrl(projectId)}
            download
            title="Download project as ZIP"
            className="inline-flex h-7 items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-2.5 text-xs text-[var(--text-primary)] transition-opacity hover:opacity-85"
          >
            <Download className="h-3 w-3" />
            <span className="hidden sm:inline">Download ZIP</span>
          </a>

          <button
            type="button"
            onClick={() => loadFiles(currentPath)}
            className="inline-flex h-7 items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-2.5 text-xs text-[var(--text-primary)] transition-opacity hover:opacity-85"
          >
            <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        {/* Left: Directory List */}
        <div className="max-h-52 shrink-0 overflow-y-auto border-b border-[var(--border)] bg-[var(--surface)] p-2 md:max-h-none md:w-56 md:border-r md:border-b-0">
          {loading && files.length === 0 ? (
            <div className="flex h-32 items-center justify-center text-[var(--text-muted)]">
              <Loader2 className="h-4 w-4 animate-spin" />
            </div>
          ) : error ? (
            <div className="rounded-md border border-[var(--danger)]/30 bg-[var(--danger-muted)] p-2.5 text-xs text-[var(--danger)]">
              {error}
            </div>
          ) : files.length === 0 ? (
            <div className="py-10 text-center text-xs text-[var(--text-muted)]">
              Directory is empty
            </div>
          ) : (
            <ul className="space-y-0.5">
              {files.map((entry) => {
                const isDir = entry.type === "dir";
                const relPath =
                  currentPath === "."
                    ? entry.name
                    : `${currentPath}/${entry.name}`;
                const isSelected = !isDir && selectedPath === relPath;
                return (
                  <li key={entry.path || entry.name}>
                    <button
                      type="button"
                      onClick={() => openEntry(entry)}
                      className={`flex h-7 w-full items-center gap-2 rounded-md px-2 text-left text-xs transition-colors ${
                        isSelected
                          ? "bg-[var(--surface-elevated)] font-medium text-[var(--text-primary)]"
                          : "text-[var(--text-muted)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      {isDir ? (
                        <Folder className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
                      ) : (
                        <File className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)] opacity-70" />
                      )}
                      <span className="truncate font-mono">{entry.name}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Right: Read-Only Code Viewer */}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-[var(--bg)]">
          {!selectedPath ? (
            <div className="flex flex-1 items-center justify-center px-4 text-center text-xs text-[var(--text-muted)]">
              Select a file to view its code
            </div>
          ) : (
            <>
              <div className="flex h-9 shrink-0 items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface)] px-3">
                <div className="flex min-w-0 items-center gap-2 text-xs">
                  <span className="truncate font-mono text-[var(--text-primary)]">
                    {selectedPath}
                  </span>
                  <span className="shrink-0 rounded-full border border-[var(--border)] bg-[var(--surface-elevated)] px-2 py-0.5 text-[10px] font-medium text-[var(--text-muted)]">
                    Read-only
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleCopy}
                  disabled={loadingFile || !fileContent}
                  className="inline-flex h-6 shrink-0 items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-2 text-[11px] font-medium text-[var(--text-primary)] transition-opacity hover:opacity-85 disabled:opacity-40"
                >
                  {copied ? (
                    <>
                      <Check className="h-3 w-3 text-[var(--success)]" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      Copy
                    </>
                  )}
                </button>
              </div>

              {fileError && (
                <div className="shrink-0 border-b border-[var(--danger)]/30 bg-[var(--danger-muted)] px-3 py-2 text-xs text-[var(--danger)]">
                  {fileError}
                </div>
              )}

              {loadingFile ? (
                <div className="flex flex-1 items-center justify-center text-[var(--text-muted)]">
                  <Loader2 className="h-4 w-4 animate-spin" />
                </div>
              ) : (
                <pre className="min-h-0 flex-1 overflow-auto bg-[var(--bg)] p-4 font-mono text-xs leading-relaxed text-[var(--text-primary)]">
                  <code>{fileContent}</code>
                </pre>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
