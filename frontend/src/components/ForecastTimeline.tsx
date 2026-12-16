import { Play, Pause, Layers } from "lucide-react";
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
  weatherOverlay,
  onWeatherOverlayChange,
  showHeatmap,
  onToggleHeatmap,
}: ForecastTimelineProps) {
  const maxHours = corridorHeatmap?.hours ?? 48;
  const currentTs = corridorHeatmap?.timestamps[forecastHour];
  const localTz = Intl.DateTimeFormat().resolvedOptions().timeZone;

  return (
    <footer className="border-t border-slate-800 bg-slate-950 px-4 py-3 flex flex-col lg:flex-row items-center justify-between gap-4 shrink-0">
      <div className="flex items-center gap-3.5 w-full lg:flex-1 min-w-0">
        <button
          type="button"
          disabled={!corridorHeatmap}
          onClick={onTogglePlay}
          className="w-9 h-9 rounded-md bg-slate-900 hover:bg-slate-800 disabled:opacity-40 border border-slate-700 flex items-center justify-center text-slate-200 cursor-pointer shrink-0"
          title={isPlaying ? "Pause forecast animation" : "Play forecast animation"}
        >
          {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
        </button>

        <div className="flex-1 flex flex-col gap-1 min-w-0">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="text-slate-300 font-medium truncate">
              Corridor Forecast Timeline (+{forecastHour}h)
              <span className="hidden sm:inline text-slate-500 font-normal">
                {" "}
                · Preview only (does not alter arrival-time recommendation)
              </span>
            </span>
            <span className="text-sky-300 font-semibold shrink-0">
              {currentTs ? `${formatLocalTime(currentTs)} (${localTz})` : "Awaiting route"}
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={maxHours}
            value={forecastHour}
            disabled={!corridorHeatmap}
            onChange={(e) => onForecastHourChange(Number(e.target.value))}
            aria-label="0 to 48 hour forecast slider"
            className="w-full accent-sky-500 cursor-pointer disabled:opacity-40"
          />
          <div className="flex justify-between text-[11px] text-slate-500 px-0.5">
            <span>0h</span>
            <span>12h</span>
            <span>24h</span>
            <span>36h</span>
            <span>48h</span>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2.5 flex-wrap shrink-0">
        <button
          type="button"
          onClick={onToggleHeatmap}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
            showHeatmap
              ? "bg-sky-600/20 text-sky-300 border-sky-500/40"
              : "bg-slate-900 text-slate-400 border-slate-700"
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          Heatmap {showHeatmap ? "On" : "Off"}
        </button>

        <div className="flex items-center bg-slate-900 border border-slate-800 rounded-md p-0.5">
          {(
            [
              { id: "combined", label: "Risk" },
              { id: "wind", label: "Wind" },
              { id: "rain", label: "Rain" },
              { id: "snow", label: "Snow" },
            ] as const
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => onWeatherOverlayChange(m.id)}
              className={`px-3 py-1 text-xs rounded transition-colors cursor-pointer ${
                weatherOverlay === m.id
                  ? "bg-slate-700 text-white font-medium"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>
    </footer>
  );
}
