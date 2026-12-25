import { Loader2, X } from "lucide-react";
import { useEffect } from "react";

export function ConfirmDeleteModal({
  isOpen,
  projectTitle,
  deleting = false,
  onConfirm,
  onCancel,
}) {
  useEffect(() => {
    if (!isOpen) return;
    function onKeyDown(e) {
      if (e.key === "Escape" && !deleting) {
        onCancel?.();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, deleting, onCancel]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-black/50"
        onClick={() => !deleting && onCancel?.()}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Delete project"
        className="relative z-10 w-full max-w-[380px] overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow-modal)] animate-fade-in"
      >
        <div className="flex items-start justify-between gap-3 px-5 pt-4 pb-3">
          <div className="min-w-0 flex-1">
            <h2 className="text-[15px] font-semibold tracking-tight text-[var(--text-primary)]">
              Delete project?
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
              This will permanently delete{" "}
              <span className="font-medium text-[var(--text-primary)]">
                {projectTitle || "this project"}
              </span>{" "}
              and its deployed site. This action cannot be undone.
            </p>
          </div>

          <button
            type="button"
            onClick={onCancel}
            disabled={deleting}
            aria-label="Close"
            className="-mt-0.5 -mr-1 shrink-0 rounded-md p-1 text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)] disabled:opacity-40"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-[var(--border)] bg-[var(--bg)] px-5 py-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={deleting}
            className="inline-flex h-8 items-center rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--surface-elevated)] disabled:opacity-40"
          >
            No, keep it
          </button>

          <button
            type="button"
            onClick={onConfirm}
            disabled={deleting}
            className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[var(--danger)] px-3.5 text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-55"
          >
            {deleting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {deleting ? "Deleting..." : "Yes, delete"}
          </button>
        </div>
      </div>
    </div>
  );
}

