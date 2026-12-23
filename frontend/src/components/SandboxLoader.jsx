import { Check, Loader2 } from "lucide-react";

export function SandboxLoader({ stage = "connecting", label }) {
  const isConnected = stage === "connected";
  const text = label || (isConnected ? "Connected" : "Connecting...");

  return (
    <div className="flex h-screen flex-col items-center justify-center gap-4 bg-[#09090B] text-zinc-200">
      <div className="relative flex h-12 w-12 items-center justify-center">
        <div
          aria-hidden="true"
          className={`absolute inset-0 rounded-full blur-md transition-colors duration-300 ${
            isConnected ? "bg-emerald-500/30" : "bg-[#FF549A]/25"
          }`}
        />
        <div
          className={`relative flex h-12 w-12 items-center justify-center rounded-2xl border bg-[#111116] shadow-xl transition-colors duration-300 ${
            isConnected ? "border-emerald-500/40" : "border-white/[0.1]"
          }`}
        >
          {isConnected ? (
            <Check className="h-5 w-5 text-emerald-400" />
          ) : (
            <Loader2 className="h-5 w-5 animate-spin text-[#FF7AB0]" />
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 rounded-full border border-white/[0.08] bg-[#111116] px-3.5 py-1.5 text-xs font-medium shadow-lg">
        <span
          className={`h-1.5 w-1.5 rounded-full transition-colors duration-300 ${
            isConnected ? "bg-emerald-400" : "animate-pulse bg-[#FF7AB0]"
          }`}
        />
        <span
          className={`transition-colors duration-300 ${
            isConnected ? "text-emerald-300" : "text-zinc-200"
          }`}
        >
          {text}
        </span>
      </div>
    </div>
  );
}

