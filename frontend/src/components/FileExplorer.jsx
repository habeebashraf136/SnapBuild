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
    <div className="flex h-full min-h-0 flex-col bg-[#09090B]">
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-white/[0.08] bg-[#111116] px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-2 text-xs">
          <button
            type="button"
            onClick={goUp}
            disabled={currentPath === "."}
            className="inline-flex shrink-0 items-center gap-1 rounded-md border border-white/[0.08] bg-[#18181F] px-2 py-1 text-zinc-300 transition hover:bg-white/[0.08] disabled:opacity-40"
          >
            <ArrowLeft className="h-3 w-3" />
            Up
          </button>
          <span className="truncate font-mono text-zinc-400">
            /app{currentPath === "." ? "" : `/${currentPath}`}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <a
            href={projectsApi.downloadUrl(projectId)}
            download
            title="Download project as ZIP"
            className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.08] bg-[#18181F] px-2.5 py-1 text-xs text-zinc-300 transition hover:bg-white/[0.08] hover:text-white"
          >
            <Download className="h-3 w-3" />
            <span className="hidden sm:inline">Download ZIP</span>
          </a>

          <button
            type="button"
            onClick={() => loadFiles(currentPath)}
            className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.08] bg-[#18181F] px-2.5 py-1 text-xs text-zinc-300 transition hover:bg-white/[0.08]"
          >
            <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        {/* Left: Directory List */}
        <div className="max-h-52 shrink-0 overflow-y-auto border-b border-white/[0.08] p-2 md:max-h-none md:w-56 md:border-r md:border-b-0">
          {loading && files.length === 0 ? (
            <div className="flex h-32 items-center justify-center text-zinc-500">
              <Loader2 className="h-5 w-5 animate-spin text-zinc-400" />
            </div>
          ) : error ? (
            <div className="rounded-xl border border-rose-500/30 bg-rose-950/20 p-3 text-xs text-rose-300">
              {error}
            </div>
          ) : files.length === 0 ? (
            <div className="py-10 text-center text-xs text-zinc-500">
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
                      className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition ${
                        isSelected
                          ? "bg-white/[0.1] font-medium text-white"
                          : isDir
                          ? "text-zinc-200 hover:bg-white/[0.05]"
                          : "text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-200"
                      }`}
                    >
                      {isDir ? (
                        <Folder className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                      ) : (
                        <File className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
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
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          {!selectedPath ? (
            <div className="flex flex-1 items-center justify-center px-4 text-center text-xs text-zinc-500">
              Select a file to view its code
            </div>
          ) : (
            <>
              <div className="flex shrink-0 items-center justify-between gap-2 border-b border-white/[0.06] bg-[#141419] px-3 py-2">
                <div className="flex min-w-0 items-center gap-2 text-xs">
                  <span className="truncate font-mono text-zinc-200">
                    {selectedPath}
                  </span>
                  <span className="shrink-0 rounded border border-white/[0.08] bg-white/[0.04] px-1.5 py-0.5 text-[10px] text-zinc-400">
                    Read-only
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleCopy}
                  disabled={loadingFile || !fileContent}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-white/[0.1] bg-[#18181F] px-2.5 py-1 text-xs font-medium text-zinc-200 transition hover:bg-white/[0.1] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {copied ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-400" />
                      <span className="text-emerald-400">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>

              {fileError && (
                <div className="shrink-0 border-b border-rose-500/20 bg-rose-950/30 px-3 py-2 text-xs text-rose-300">
                  {fileError}
                </div>
              )}

              {loadingFile ? (
                <div className="flex flex-1 items-center justify-center text-zinc-500">
                  <Loader2 className="h-5 w-5 animate-spin text-zinc-400" />
                </div>
              ) : (
                <pre className="min-h-0 flex-1 overflow-auto bg-[#09090B] p-4 font-mono text-xs leading-relaxed text-zinc-200 selection:bg-zinc-700">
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
