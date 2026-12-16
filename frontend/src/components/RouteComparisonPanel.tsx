import { CheckCircle2, AlertTriangle } from "lucide-react";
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
      <aside className="w-full lg:w-96 bg-slate-950 border-l border-slate-800 p-4 flex flex-col justify-center items-center text-center text-slate-500 text-xs shrink-0">
        <p className="max-w-[240px]">
          Enter an origin, destination, departure time, and load weight to compare weather-aware
          trucking routes.
        </p>
      </aside>
    );
  }

  return (
    <aside className="w-full lg:w-96 bg-slate-950 border-l border-slate-800 p-4 flex flex-col gap-3 overflow-y-auto shrink-0">
      <div className="flex items-center justify-between">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          Route Comparison ({routes.length})
        </h2>
      </div>

      {warnings.map((w, i) => (
        <div
          key={i}
          className="text-xs bg-amber-500/10 border border-amber-500/30 text-amber-300 rounded-md p-2.5"
        >
          {w}
        </div>
      ))}

      {recommendation && (
        <div
          className={`rounded-md p-3 border text-xs ${
            recommendation.all_unsafe
              ? "bg-red-500/10 border-red-500/30 text-red-200"
              : "bg-emerald-500/10 border-emerald-500/30 text-emerald-200"
          }`}
        >
          <div className="flex items-center gap-1.5 font-semibold mb-1">
            {recommendation.all_unsafe ? (
              <>
                <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
                <span>No Eligible Route</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Recommended: {recommendation.recommended_route_id}</span>
              </>
            )}
          </div>
          <p className="text-slate-300 leading-relaxed">{recommendation.reason}</p>
        </div>
      )}

      <div className="flex flex-col gap-2.5">
        {routes.map((r) => {
          const isSelected = r.id === selectedRouteId;
          const isRecommended = recommendation?.recommended_route_id === r.id;
          const total = r.distance_miles || 1;
          const s = r.summary;

          return (
            <button
              key={r.id}
              type="button"
              onClick={() => onSelectRoute(r.id)}
              className={`w-full text-left rounded-lg p-3 border transition-colors cursor-pointer ${
                isSelected
                  ? "bg-slate-900 border-sky-500"
                  : "bg-slate-900/50 border-slate-800 hover:border-slate-700"
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-slate-100">{r.id}</span>
                  {isRecommended && (
                    <span className="text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                      Recommended
                    </span>
                  )}
                </div>
                <span
                  className={`text-[11px] font-medium px-2 py-0.5 rounded border ${
                    RISK_BADGE_CLASSES[s.max_risk]
                  }`}
                >
                  Max: {s.max_risk}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 text-xs mb-2.5">
                <div>
                  <div className="text-slate-500 text-[11px]">Distance</div>
                  <div className="text-slate-200 font-medium">{r.distance_miles} mi</div>
                </div>
                <div>
                  <div className="text-slate-500 text-[11px]">Duration</div>
                  <div className="text-slate-200 font-medium">
                    {formatDuration(r.duration_seconds)}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500 text-[11px]">Avg Risk</div>
                  <div className="text-slate-200 font-medium">{s.average_risk.toFixed(2)}</div>
                </div>
              </div>

              <div className="text-[11px] text-slate-400 mb-2">
                ETA: <span className="text-slate-200">{formatLocalTime(r.eta_utc)}</span> ·{" "}
                {s.checkpoint_count} checkpoints
              </div>

              {/* Risk Distribution Bar */}
              <div className="w-full h-2 rounded-full overflow-hidden bg-slate-800 flex mb-2">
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

              <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-400">
                <span>Severe: {s.severe_miles} mi</span>
                <span>High: {s.high_miles} mi</span>
                <span>No Travel: {s.no_travel_miles} mi</span>
              </div>
            </button>
          );
        })}
      </div>
    </aside>
  );
}
