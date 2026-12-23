import {
  Check,
  Copy,
  ExternalLink,
  Loader2,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";

const DEPLOY_STEPS = ["Building app", "Uploading files", "Going live"];

export function DeployModal({
  isOpen,
  onClose,
  projectTitle,
  deployUrl,
  deploying,
  deployError,
  onDeploy,
  canDeploy,
}) {
  const [copied, setCopied] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);

  useEffect(() => {
    if (!isOpen) return;
    function onKeyDown(e) {
      if (e.key === "Escape" && !deploying) {
        onClose();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, deploying, onClose]);

  useEffect(() => {
    if (!deploying) {
      setStepIndex(0);
      return;
    }
    setStepIndex(0);
    const t1 = setTimeout(() => setStepIndex(1), 2200);
    const t2 = setTimeout(() => setStepIndex(2), 4800);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [deploying]);

  if (!isOpen) return null;

  async function handleCopy() {
    if (!deployUrl) return;
    try {
      await navigator.clipboard.writeText(deployUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard errors
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-xs"
        onClick={() => !deploying && onClose()}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Publish"
        className="relative z-10 w-full max-w-[400px] overflow-hidden rounded-xl border border-white/[0.09] bg-[#121215] shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-5 pt-5 pb-4">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h2 className="text-[15px] font-semibold tracking-tight text-zinc-100">
                Publish
              </h2>
              <span
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                  deploying
                    ? "bg-amber-500/10 text-amber-300"
                    : deployUrl
                    ? "bg-emerald-500/10 text-emerald-300"
                    : "bg-white/[0.06] text-zinc-400"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    deploying
                      ? "animate-pulse bg-amber-400"
                      : deployUrl
                      ? "bg-emerald-400"
                      : "bg-zinc-500"
                  }`}
                />
                {deploying ? "Publishing" : deployUrl ? "Live" : "Unpublished"}
              </span>
            </div>
            <p className="mt-1 truncate text-xs text-zinc-500">
              {projectTitle || "Untitled project"}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={deploying}
            aria-label="Close"
            className="-mt-0.5 -mr-1 shrink-0 rounded-md p-1.5 text-zinc-500 transition hover:bg-white/[0.06] hover:text-zinc-200 disabled:opacity-40"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="border-t border-white/[0.06] px-5 py-4 space-y-4">
          {deploying ? (
            <div className="space-y-2.5 py-1">
              {DEPLOY_STEPS.map((label, idx) => {
                const done = idx < stepIndex;
                const active = idx === stepIndex;
                return (
                  <div
                    key={label}
                    className={`flex items-center gap-2.5 text-xs ${
                      done
                        ? "text-zinc-400"
                        : active
                        ? "font-medium text-zinc-100"
                        : "text-zinc-600"
                    }`}
                  >
                    {done ? (
                      <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    ) : active ? (
                      <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-zinc-200" />
                    ) : (
                      <span className="h-3.5 w-3.5 shrink-0 rounded-full border border-white/[0.12]" />
                    )}
                    <span>{label}</span>
                  </div>
                );
              })}
            </div>
          ) : deployUrl ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[11px] text-zinc-500">
                <span>Public URL</span>
                <a
                  href={deployUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-zinc-400 transition hover:text-zinc-100"
                >
                  Open
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
              <div className="flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#0A0A0C] p-1.5">
                <span className="min-w-0 flex-1 truncate px-2 font-mono text-xs text-zinc-200">
                  {deployUrl}
                </span>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex shrink-0 items-center gap-1 rounded-md border border-white/[0.08] bg-[#18181C] px-2.5 py-1 text-[11px] font-medium text-zinc-200 transition hover:bg-[#222227]"
                >
                  {copied ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-400" />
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
            </div>
          ) : (
            <p className="text-xs leading-relaxed text-zinc-400">
              Publish your project to get a shareable public link. Any new
              changes can be updated here anytime.
            </p>
          )}

          {deployError && (
            <div className="rounded-lg border border-rose-500/25 bg-rose-950/30 px-3 py-2 text-xs text-rose-200">
              {deployError}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-white/[0.06] bg-[#0E0E11] px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            disabled={deploying}
            className="rounded-lg px-3 py-1.5 text-xs font-medium text-zinc-400 transition hover:bg-white/[0.05] hover:text-zinc-200 disabled:opacity-40"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={onDeploy}
            disabled={deploying || !canDeploy}
            className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-100 px-3.5 py-1.5 text-xs font-semibold text-zinc-950 transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-45"
          >
            {deploying && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {deploying
              ? "Publishing..."
              : deployUrl
              ? "Update"
              : "Publish"}
          </button>
        </div>
      </div>
    </div>
  );
}
