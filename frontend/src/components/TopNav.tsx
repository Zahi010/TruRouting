import { RotateCcw, Truck } from "lucide-react";

interface TopNavProps {
  forecastRefUtc?: string;
  onReset: () => void;
}

export function TopNav({ forecastRefUtc, onReset }: TopNavProps) {
  return (
    <header className="h-16 bg-[#07111F] border-b border-[#263D57]/80 px-5 flex items-center justify-between gap-4 shrink-0">
      <div className="flex items-center gap-3.5 min-w-0">
        <div className="w-10 h-10 rounded-xl bg-[#00A8F3]/15 border border-[#00A8F3]/40 flex items-center justify-center text-[#00A8F3] shrink-0">
          <Truck className="w-6 h-6" />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl md:text-2xl font-bold text-[#F1F5F9] tracking-tight truncate">
              Spotter Route Planner
            </h1>
            <span className="hidden sm:inline-block text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded bg-[#14263B] text-[#A3B5CB] border border-[#263D57] shrink-0">
              Assessment Prototype
            </span>
          </div>
          <p className="text-xs text-[#A3B5CB] truncate">
            Weather-Aware Truck Routing &amp; Risk Intelligence
          </p>
        </div>
      </div>

      <div className="hidden md:flex items-center gap-2.5 text-xs text-[#F1F5F9] bg-[#0D1B2D] border border-[#263D57] px-4 py-2 rounded-full">
        <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 shrink-0" />
        <span>
          {forecastRefUtc ? (
            <>
              Weather Data:{" "}
              <strong className="font-semibold">
                {new Date(forecastRefUtc).toLocaleString(undefined, {
                  month: "short",
                  day: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </strong>{" "}
              <span className="text-[#A3B5CB]">· Open-Meteo</span>
            </>
          ) : (
            <span className="text-[#A3B5CB]">Ready for live weather &amp; route analysis</span>
          )}
        </span>
      </div>

      <button
        type="button"
        onClick={onReset}
        className="inline-flex items-center gap-2 text-xs font-semibold text-[#F1F5F9] hover:text-white bg-[#14263B] hover:bg-[#1b324d] border border-[#263D57] px-4 py-2 rounded-lg transition-colors cursor-pointer shrink-0"
      >
        <RotateCcw className="w-3.5 h-3.5" />
        Reset Trip
      </button>
    </header>
  );
}
