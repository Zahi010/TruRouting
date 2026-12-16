import { useEffect, useRef, useState } from "react";
import { analyzeRoutes } from "./api/client";
import { ControlPanel } from "./components/ControlPanel";
import { ForecastTimeline } from "./components/ForecastTimeline";
import { RouteComparisonPanel } from "./components/RouteComparisonPanel";
import { RouteMap } from "./components/RouteMap";
import { TopNav } from "./components/TopNav";
import type { AnalyzeResponse, GeocodeResult, WeatherOverlayMode } from "./types/routing";

export function App() {
  const [data, setData] = useState<AnalyzeResponse | null>(null);
  const [selectedRouteId, setSelectedRouteId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resetSignal, setResetSignal] = useState(0);

  const [forecastHour, setForecastHour] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [weatherOverlay, setWeatherOverlay] = useState<WeatherOverlayMode>("combined");
  const [showHeatmap, setShowHeatmap] = useState(true);

  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!isPlaying || !data?.corridor_heatmap) return;
    const maxH = data.corridor_heatmap.hours;
    const timer = setInterval(() => {
      setForecastHour((prev) => (prev >= maxH ? 0 : prev + 1));
    }, 450);
    return () => clearInterval(timer);
  }, [isPlaying, data]);

  const handleAnalyze = async (params: {
    origin: GeocodeResult;
    destination: GeocodeResult;
    departureDate: string;
    departureTime: string;
    loadWeightLbs: number;
    intervalMiles: 10 | 25 | 50;
  }) => {
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;

    setLoading(true);
    setError(null);
    setIsPlaying(false);

    try {
      const localDt = new Date(`${params.departureDate}T${params.departureTime}:00`);
      const res = await analyzeRoutes(
        {
          origin_label: params.origin.label,
          origin_lat: params.origin.lat,
          origin_lon: params.origin.lon,
          dest_label: params.destination.label,
          dest_lat: params.destination.lat,
          dest_lon: params.destination.lon,
          departure_time_utc: localDt.toISOString(),
          load_weight_lbs: params.loadWeightLbs,
          interval_miles: params.intervalMiles,
        },
        ctrl.signal
      );

      setData(res);
      setSelectedRouteId(
        res.recommendation.recommended_route_id || res.routes[0]?.id || null
      );
      setForecastHour(0);
    } catch (err) {
      if ((err as Error).name !== "AbortError") {
        setError((err as Error).message || "Failed to analyze routes.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    abortRef.current?.abort();
    setData(null);
    setSelectedRouteId(null);
    setError(null);
    setIsPlaying(false);
    setForecastHour(0);
    setResetSignal((s) => s + 1);
  };

  return (
    <div className="h-screen w-screen flex flex-col bg-[#07111F] text-[#F1F5F9] overflow-hidden">
      <TopNav
        forecastRefUtc={data?.corridor_heatmap?.reference_time_utc}
        onReset={handleReset}
      />

      <div className="flex-1 flex flex-col gap-3 p-3 min-h-0 overflow-hidden">
        <main className="flex-1 flex flex-col lg:flex-row gap-3 min-h-0 overflow-hidden">
          <ControlPanel
            onAnalyze={handleAnalyze}
            loading={loading}
            error={error}
            resetSignal={resetSignal}
          />

          <RouteMap
            routes={data?.routes ?? []}
            selectedRouteId={selectedRouteId}
            recommendedRouteId={data?.recommendation.recommended_route_id ?? null}
            onSelectRoute={setSelectedRouteId}
            corridorHeatmap={data?.corridor_heatmap ?? null}
            forecastHour={forecastHour}
            weatherOverlay={weatherOverlay}
            onWeatherOverlayChange={setWeatherOverlay}
            showHeatmap={showHeatmap}
            onToggleHeatmap={() => setShowHeatmap((s) => !s)}
          />

          <RouteComparisonPanel
            routes={data?.routes ?? []}
            selectedRouteId={selectedRouteId}
            onSelectRoute={setSelectedRouteId}
            recommendation={data?.recommendation ?? null}
            warnings={data?.warnings ?? []}
          />
        </main>

        <ForecastTimeline
          corridorHeatmap={data?.corridor_heatmap ?? null}
          forecastHour={forecastHour}
          onForecastHourChange={(h) => {
            setIsPlaying(false);
            setForecastHour(h);
          }}
          isPlaying={isPlaying}
          onTogglePlay={() => setIsPlaying((p) => !p)}
          weatherOverlay={weatherOverlay}
          onWeatherOverlayChange={setWeatherOverlay}
          showHeatmap={showHeatmap}
          onToggleHeatmap={() => setShowHeatmap((s) => !s)}
        />
      </div>
    </div>
  );
}

export default App;
