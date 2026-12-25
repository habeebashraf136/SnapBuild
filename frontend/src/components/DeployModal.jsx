import { Check, Copy, ExternalLink, Loader2, X } from "lucide-react";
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
        className="absolute inset-0 bg-black/50"
        onClick={() => !deploying && onClose()}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Publish"
        className="relative z-10 w-full max-w-[400px] overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow-modal)] animate-fade-in"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-5 pt-4 pb-3.5">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h2 className="text-[15px] font-semibold tracking-tight text-[var(--text-primary)]">
                Publish
              </h2>
              <span
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                  deploying
                    ? "bg-[var(--warning-muted)] text-[var(--warning)]"
                    : deployUrl
                    ? "bg-[var(--success-muted)] text-[var(--success)]"
                    : "bg-[var(--surface-elevated)] text-[var(--text-muted)]"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    deploying
                      ? "animate-pulse bg-[var(--warning)]"
                      : deployUrl
                      ? "bg-[var(--success)]"
                      : "bg-[var(--text-muted)]"
                  }`}
                />
                {deploying ? "Publishing" : deployUrl ? "Live" : "Unpublished"}
              </span>
            </div>
            <p className="mt-0.5 truncate text-xs text-[var(--text-muted)]">
              {projectTitle || "Untitled project"}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={deploying}
            aria-label="Close"
            className="-mt-0.5 -mr-1 shrink-0 rounded-md p-1.5 text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)] disabled:opacity-40"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-3 border-t border-[var(--border)] px-5 py-4">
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
                        ? "text-[var(--text-muted)]"
                        : active
                        ? "font-medium text-[var(--text-primary)]"
                        : "text-[var(--text-muted)] opacity-60"
                    }`}
                  >
                    {done ? (
                      <Check className="h-3.5 w-3.5 shrink-0 text-[var(--success)]" />
                    ) : active ? (
                      <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-[var(--text-primary)]" />
                    ) : (
                      <span className="h-3.5 w-3.5 shrink-0 rounded-full border border-[var(--border)]" />
                    )}
                    <span>{label}</span>
                  </div>
                );
              })}
            </div>
          ) : deployUrl ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                <span>Public URL</span>
                <a
                  href={deployUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)]"
                >
                  Open
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
              <div className="flex items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--bg)] p-1">
                <span className="min-w-0 flex-1 truncate px-2 font-mono text-xs text-[var(--text-primary)]">
                  {deployUrl}
                </span>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex h-7 shrink-0 items-center gap-1 rounded-[5px] border border-[var(--border)] bg-[var(--surface-elevated)] px-2.5 text-[11px] font-medium text-[var(--text-primary)] transition-opacity hover:opacity-85"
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
            </div>
          ) : (
            <p className="text-xs leading-relaxed text-[var(--text-muted)]">
              Publish your project to get a shareable public link. Any new
              changes can be updated here anytime.
            </p>
          )}

          {deployError && (
            <div className="rounded-md border border-[var(--danger)]/30 bg-[var(--danger-muted)] px-3 py-2 text-xs text-[var(--danger)]">
              {deployError}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-[var(--border)] bg-[var(--bg)] px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            disabled={deploying}
            className="inline-flex h-8 items-center rounded-md px-3 text-xs font-medium text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)] disabled:opacity-40"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={onDeploy}
            disabled={deploying || !canDeploy}
            className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[var(--text-primary)] px-3.5 text-xs font-semibold text-[var(--bg)] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45"
          >
            {deploying && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {deploying ? "Publishing..." : deployUrl ? "Update" : "Publish"}
          </button>
        </div>
      </div>
    </div>
  );
}
