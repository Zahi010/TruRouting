import { RotateCcw, ShieldAlert } from "lucide-react";

interface TopNavProps {
  forecastRefUtc?: string;
  onReset: () => void;
}

export function TopNav({ forecastRefUtc, onReset }: TopNavProps) {
  return (
    <header className="min-h-14 py-2 border-b border-slate-800 bg-slate-950/95 px-4 flex items-center justify-between gap-2 shrink-0">
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-8 h-8 rounded-lg bg-sky-500/15 border border-sky-500/30 flex items-center justify-center text-sky-400 shrink-0">
          <ShieldAlert className="w-4 h-4" />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="text-sm font-semibold text-slate-100 tracking-tight truncate">
              Spotter Route Planner
            </h1>
            <span className="hidden sm:inline-block text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 border border-slate-700 shrink-0">
              Assessment Prototype
            </span>
          </div>
          <p className="text-xs text-slate-400 truncate">Weather-aware truck routing &amp; risk intelligence</p>
        </div>
      </div>

      <div className="flex items-center gap-4">
        {forecastRefUtc && (
          <div className="hidden md:flex items-center gap-2 text-xs text-slate-400 bg-slate-900 border border-slate-800 px-3 py-1.5 rounded-md">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            <span>
              Forecast Ref:{" "}
              <strong className="text-slate-200 font-medium">
                {new Date(forecastRefUtc).toLocaleString(undefined, {
                  month: "short",
                  day: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </strong>
            </span>
          </div>
        )}
        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300 hover:text-white bg-slate-900 hover:bg-slate-800 border border-slate-700 px-3 py-1.5 rounded-md transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          New Trip
        </button>
      </div>
    </header>
  );
}
