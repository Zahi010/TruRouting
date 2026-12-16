import { CheckCircle2, AlertTriangle, BarChart3, Route, Clock, Calendar } from "lucide-react";
import type { AnalyzedRoute, Recommendation } from "../types/routing";
import { RISK_BADGE_CLASSES, RISK_COLORS, formatDuration, formatLocalTime } from "../utils/risk";

interface RouteComparisonPanelProps {
  routes: AnalyzedRoute[];
  selectedRouteId: string | null;
  onSelectRoute: (id: string) => void;
  recommendation: Recommendation | null;
  warnings: string[];
}

export function RouteComparisonPanel({
  routes,
  selectedRouteId,
  onSelectRoute,
  recommendation,
  warnings,
}: RouteComparisonPanelProps) {
  if (routes.length === 0) {
    return (
      <aside className="w-full lg:w-[390px] bg-[#0D1B2D] border border-[#263D57] rounded-xl p-5 flex flex-col justify-center items-center text-center text-[#A3B5CB] text-sm shrink-0">
        <p className="max-w-[280px] leading-relaxed">
          Enter an origin, destination, departure time, and load weight to compare weather-aware
          trucking routes.
        </p>
      </aside>
    );
  }

  const fastestId = routes.reduce((best, r) =>
    r.duration_seconds < best.duration_seconds ? r : best
  ).id;

  return (
    <aside className="w-full lg:w-[390px] bg-[#0D1B2D] border border-[#263D57] rounded-xl p-4 flex flex-col gap-3 overflow-y-auto shrink-0">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <BarChart3 className="w-5 h-5 text-[#00A8F3]" />
          <h2 className="text-lg font-bold text-[#F1F5F9]">
            Route Comparison ({routes.length})
          </h2>
        </div>
      </div>

      {warnings.map((w, i) => (
        <div
          key={i}
          className="text-xs bg-amber-500/10 border border-amber-500/30 text-amber-300 rounded-lg p-2.5"
        >
          {w}
        </div>
      ))}

      <div className="flex flex-col gap-3">
        {routes.map((r) => {
          const isSelected = r.id === selectedRouteId;
          const isRecommended = recommendation?.recommended_route_id === r.id;
          const isFastest = r.id === fastestId;
          const total = r.distance_miles || 1;
          const s = r.summary;
          const covPct = Math.round(s.forecast_coverage * 100);

          return (
            <button
              key={r.id}
              type="button"
              onClick={() => onSelectRoute(r.id)}
              className={`w-full text-left rounded-xl p-4 border transition-colors cursor-pointer flex flex-col gap-3 ${
                isRecommended
                  ? "bg-emerald-950/20 border-emerald-500/70"
                  : isSelected
                  ? "bg-[#14263B] border-[#00A8F3] ring-1 ring-[#00A8F3]/40"
                  : "bg-[#14263B]/50 border-[#263D57] hover:border-[#3b5d82]"
              }`}
            >
              {/* Row 1: Route identity & Max risk */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-base font-bold text-[#F1F5F9]">{r.id}</span>
                  {isRecommended && (
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                      ✓ Recommended
                    </span>
                  )}
                  {isSelected && (
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#00A8F3]/20 text-[#00A8F3] border border-[#00A8F3]/40">
                      Selected
                    </span>
                  )}
                  {isFastest && (
                    <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#0D1B2D] text-[#A3B5CB] border border-[#263D57]">
                      Fastest
                    </span>
                  )}
                </div>
                <span
                  className={`text-xs font-semibold px-2 py-0.5 rounded border shrink-0 ${
                    RISK_BADGE_CLASSES[s.max_risk]
                  }`}
                >
                  {covPct < 100 ? `Max Known: ${s.max_risk}` : `Max: ${s.max_risk}`}
                </span>
              </div>

              {/* Row 2: Journey metrics */}
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <div className="flex items-center gap-1 text-xs text-[#A3B5CB]">
                    <Route className="w-3.5 h-3.5 text-[#00A8F3]" />
                    Distance
                  </div>
                  <div className="text-lg font-bold text-[#F1F5F9] tracking-tight">
                    {r.distance_miles} <span className="text-xs font-normal text-[#A3B5CB]">mi</span>
                  </div>
                </div>
                <div>
                  <div className="flex items-center gap-1 text-xs text-[#A3B5CB]">
                    <Clock className="w-3.5 h-3.5 text-[#00A8F3]" />
                    Duration
                  </div>
                  <div className="text-lg font-bold text-[#F1F5F9] tracking-tight">
                    {formatDuration(r.duration_seconds)}
                  </div>
                </div>
                <div>
                  <div className="flex items-center gap-1 text-xs text-[#A3B5CB]">
                    <Calendar className="w-3.5 h-3.5 text-[#00A8F3]" />
                    ETA
                  </div>
                  <div className="text-xs font-semibold text-[#F1F5F9] mt-1">
                    {formatLocalTime(r.eta_utc)}
                  </div>
                </div>
              </div>

              {/* Row 3: Risk visualization */}
              <div className="flex items-center gap-3">
                <div className="shrink-0">
                  <div className="text-[11px] text-[#A3B5CB]">
                    {covPct < 100 ? "Avg Known Risk (0–4)" : "Avg Risk (0–4)"}
                  </div>
                  <div className="text-xl font-bold text-[#F1F5F9] leading-tight">
                    {s.average_risk.toFixed(2)}
                  </div>
                </div>
                <div className="flex-1 flex flex-col gap-1">
                  <div className="w-full h-2.5 rounded-full overflow-hidden bg-[#07111F] flex">
                    {[
                      { val: s.low_miles, color: RISK_COLORS.Low },
                      { val: s.moderate_miles, color: RISK_COLORS.Moderate },
                      { val: s.high_miles, color: RISK_COLORS.High },
                      { val: s.severe_miles, color: RISK_COLORS.Severe },
                      { val: s.no_travel_miles, color: RISK_COLORS["No Travel"] },
                      { val: s.unknown_miles, color: RISK_COLORS.Unknown },
                    ].map((seg, idx) =>
                      seg.val > 0 ? (
                        <div
                          key={idx}
                          style={{
                            width: `${(seg.val / total) * 100}%`,
                            backgroundColor: seg.color,
                          }}
                        />
                      ) : null
                    )}
                  </div>
                  {covPct < 100 && (
                    <div className="text-[11px] text-amber-300">
                      Forecast coverage: {covPct}% ({s.unknown_miles} mi Unknown)
                    </div>
                  )}
                </div>
              </div>

              {/* Row 4: Risk mileage breakdown */}
              <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs">
                <span className="text-emerald-400">Low: {s.low_miles} mi</span>
                <span className="text-yellow-300">Mod: {s.moderate_miles} mi</span>
                <span className="text-orange-400">High: {s.high_miles} mi</span>
                <span className="text-red-400">Sev: {s.severe_miles} mi</span>
                <span className="text-purple-300">No Travel: {s.no_travel_miles} mi</span>
                {s.unknown_miles > 0 && (
                  <span className="text-slate-400">Unknown: {s.unknown_miles} mi</span>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* Dedicated Recommendation Card below the 3 route alternatives */}
      {recommendation && (
        <div
          className={`rounded-xl p-3.5 border text-xs ${
            recommendation.all_unsafe
              ? "bg-red-500/10 border-red-500/40 text-red-200"
              : "bg-emerald-500/10 border-emerald-500/40 text-emerald-200"
          }`}
        >
          <div className="flex items-center gap-2 font-semibold text-sm mb-1">
            {recommendation.all_unsafe ? (
              <>
                <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
                <span>No Eligible Route</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>
                  {routes.find((r) => r.id === recommendation.recommended_route_id)?.summary
                    .forecast_coverage !== undefined &&
                  (routes.find((r) => r.id === recommendation.recommended_route_id)?.summary
                    .forecast_coverage ?? 1) < 1
                    ? `Provisional Recommendation: ${recommendation.recommended_route_id}`
                    : `Recommended: ${recommendation.recommended_route_id}`}
                </span>
              </>
            )}
          </div>
          <p className="text-[#CBD5E1] leading-relaxed">{recommendation.reason}</p>
        </div>
      )}
    </aside>
  );
}
