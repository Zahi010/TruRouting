import { Play, Pause, Clock, Calendar } from "lucide-react";
import type { CorridorHeatmap, WeatherOverlayMode } from "../types/routing";
import { formatLocalTime } from "../utils/risk";

interface ForecastTimelineProps {
  corridorHeatmap: CorridorHeatmap | null;
  forecastHour: number;
  onForecastHourChange: (hour: number) => void;
  isPlaying: boolean;
  onTogglePlay: () => void;
  weatherOverlay: WeatherOverlayMode;
  onWeatherOverlayChange: (mode: WeatherOverlayMode) => void;
  showHeatmap: boolean;
  onToggleHeatmap: () => void;
}

export function ForecastTimeline({
  corridorHeatmap,
  forecastHour,
  onForecastHourChange,
  isPlaying,
  onTogglePlay,
}: ForecastTimelineProps) {
  const maxHours = corridorHeatmap?.hours ?? 48;
  const currentTs = corridorHeatmap?.timestamps[forecastHour];
  const refTs = corridorHeatmap?.reference_time_utc;
  const localTz = Intl.DateTimeFormat().resolvedOptions().timeZone;

  return (
    <footer className="min-h-[112px] rounded-xl border border-[#263D57] bg-[#0D1B2D] px-5 py-3 flex flex-col lg:flex-row items-center justify-between gap-5 shrink-0">
      {/* Left: Play/Pause + Heading */}
      <div className="flex items-center gap-3.5 w-full lg:w-72 shrink-0">
        <button
          type="button"
          disabled={!corridorHeatmap}
          onClick={onTogglePlay}
          className="w-12 h-12 rounded-xl bg-[#00A8F3] hover:bg-[#0095d9] disabled:bg-[#14263B] disabled:text-[#A3B5CB] text-white flex items-center justify-center shadow-lg transition-colors cursor-pointer shrink-0"
          title={isPlaying ? "Pause forecast animation" : "Play forecast animation"}
        >
          {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ml-0.5" />}
        </button>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold text-[#F1F5F9]">Forecast Timeline</h2>
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-[#00A8F3]/15 text-[#00A8F3] border border-[#00A8F3]/40">
              +{forecastHour}h
            </span>
          </div>
          <p className="text-xs text-[#A3B5CB] leading-snug mt-0.5">
            Corridor preview only (does not alter route recommendation)
          </p>
        </div>
      </div>

      {/* Middle: Large Horizontal Slider */}
      <div className="w-full lg:flex-1 flex flex-col gap-1.5 min-w-0">
        <input
          type="range"
          min={0}
          max={maxHours}
          value={forecastHour}
          disabled={!corridorHeatmap}
          onChange={(e) => onForecastHourChange(Number(e.target.value))}
          aria-label="0 to 48 hour forecast slider"
          className="w-full h-2.5 accent-[#00A8F3] cursor-pointer disabled:opacity-40"
        />
        <div className="flex justify-between text-xs font-medium text-[#A3B5CB] px-0.5">
          <span>0h</span>
          <span>12h</span>
          <span>24h</span>
          <span>36h</span>
          <span>48h</span>
        </div>
      </div>

      {/* Right: Forecast Time & Reference Time Blocks */}
      <div className="flex items-center gap-3 w-full lg:w-auto justify-end shrink-0">
        <div className="bg-[#14263B] border border-[#263D57] rounded-xl px-3.5 py-2 min-w-[175px]">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#A3B5CB]">
            <Clock className="w-3.5 h-3.5 text-[#00A8F3]" />
            Forecast Time ({localTz})
          </div>
          <div className="text-sm font-bold text-[#F1F5F9] mt-0.5">
            {currentTs ? formatLocalTime(currentTs) : "Awaiting route"}
          </div>
        </div>

        <div className="bg-[#14263B] border border-[#263D57] rounded-xl px-3.5 py-2 min-w-[175px]">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#A3B5CB]">
            <Calendar className="w-3.5 h-3.5 text-emerald-400" />
            Reference Time ({localTz})
          </div>
          <div className="text-sm font-bold text-[#F1F5F9] mt-0.5">
            {refTs ? formatLocalTime(refTs) : "—"}
          </div>
        </div>
      </div>
    </footer>
  );
}
