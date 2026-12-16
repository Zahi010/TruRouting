import { useEffect, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import { Maximize2 } from "lucide-react";
import type {
  AnalyzedRoute,
  Checkpoint,
  CorridorHeatmap,
  WeatherOverlayMode,
} from "../types/routing";
import { RISK_COLORS, formatLocalTime } from "../utils/risk";

interface RouteMapProps {
  routes: AnalyzedRoute[];
  selectedRouteId: string | null;
  recommendedRouteId: string | null;
  onSelectRoute: (id: string) => void;
  corridorHeatmap: CorridorHeatmap | null;
  forecastHour: number;
  weatherOverlay: WeatherOverlayMode;
  showHeatmap: boolean;
}

function buildPopupHtml(cp: Checkpoint): string {
  const color = RISK_COLORS[cp.overall_risk];
  const weatherBlock = cp.forecast_available
    ? `
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px 12px;margin-top:6px;font-size:11px;">
        <div><span style="color:#94a3b8">Wind:</span> <strong>${cp.wind_mph ?? "-"} mph</strong></div>
        <div><span style="color:#94a3b8">Rain:</span> <strong>${cp.rain_in_hr ?? "-"} in/hr</strong></div>
        <div><span style="color:#94a3b8">Snow:</span> <strong>${cp.snow_in_hr ?? "-"} in/hr</strong></div>
        <div><span style="color:#94a3b8">Temp:</span> <strong>${cp.temperature_f ?? "-"} °F</strong></div>
      </div>
    `
    : `<div style="margin-top:6px;font-size:11px;color:#94a3b8;">Forecast data unavailable for this time/location.</div>`;

  return `
    <div style="min-width:220px;max-width:280px;font-family:Inter,sans-serif;">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
        <strong style="font-size:12px;">${
          cp.is_origin ? "Origin" : cp.is_destination ? "Destination" : `Mile ${cp.mile}`
        }</strong>
        <span style="font-size:10px;font-weight:600;padding:2px 6px;border-radius:4px;background:${color}22;color:${color};border:1px solid ${color}55;">
          ${cp.overall_risk}
        </span>
      </div>
      <div style="font-size:11px;color:#94a3b8;margin-top:2px;">
        ETA: ${formatLocalTime(cp.eta_utc)} (${Intl.DateTimeFormat().resolvedOptions().timeZone})
      </div>
      ${weatherBlock}
      <div style="margin-top:6px;font-size:11px;color:#cbd5e1;line-height:1.35;">
        ${cp.explanation}
      </div>
    </div>
  `;
}

export function RouteMap({
  routes,
  selectedRouteId,
  recommendedRouteId,
  onSelectRoute,
  corridorHeatmap,
  forecastHour,
  weatherOverlay,
  showHeatmap,
}: RouteMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const popupRef = useRef<maplibregl.Popup | null>(null);
  const [mapError, setMapError] = useState<string | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: "https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json",
      center: [-96.5, 39.5],
      zoom: 4,
    });

    map.addControl(new maplibregl.NavigationControl(), "top-right");
    map.on("error", (e) => {
      const msg = e?.error?.message || "Map rendering error occurred.";
      setMapError(msg);
    });
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  const fitToRoutes = () => {
    const map = mapRef.current;
    if (!map || routes.length === 0) return;
    const bounds = new maplibregl.LngLatBounds();
    routes.forEach((r) => {
      r.geometry.coordinates.forEach(([lon, lat]) => bounds.extend([lon, lat]));
    });
    if (!bounds.isEmpty()) {
      map.fitBounds(bounds, { padding: 60, duration: 700 });
    }
  };

  // Update routes & checkpoints
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const applyLayers = () => {
      // Clean previous layers/sources
      const layerIds = [
        "corridor-heatmap-layer",
        "routes-unselected",
        "routes-selected-casing",
        "routes-selected",
        "checkpoints-layer",
      ];
      layerIds.forEach((id) => {
        if (map.getLayer(id)) map.removeLayer(id);
      });
      ["corridor-heatmap", "routes-source", "checkpoints-source"].forEach((id) => {
        if (map.getSource(id)) map.removeSource(id);
      });

      if (routes.length === 0) return;

      const routeFeatures = routes.map((r) => ({
        type: "Feature" as const,
        properties: {
          id: r.id,
          isSelected: r.id === selectedRouteId,
          isRecommended: r.id === recommendedRouteId,
          color: RISK_COLORS[r.summary.max_risk] || "#38bdf8",
        },
        geometry: r.geometry,
      }));

      map.addSource("routes-source", {
        type: "geojson",
        data: { type: "FeatureCollection", features: routeFeatures },
      });

      map.addLayer({
        id: "routes-unselected",
        type: "line",
        source: "routes-source",
        filter: ["==", ["get", "isSelected"], false],
        paint: {
          "line-color": "#64748b",
          "line-width": 3,
          "line-opacity": 0.55,
          "line-dasharray": [2, 1.5],
        },
      });

      map.addLayer({
        id: "routes-selected-casing",
        type: "line",
        source: "routes-source",
        filter: ["==", ["get", "isSelected"], true],
        paint: {
          "line-color": "#0f172a",
          "line-width": 7,
          "line-opacity": 0.9,
        },
      });

      map.addLayer({
        id: "routes-selected",
        type: "line",
        source: "routes-source",
        filter: ["==", ["get", "isSelected"], true],
        paint: {
          "line-color": ["get", "color"],
          "line-width": 4.5,
          "line-opacity": 0.95,
        },
      });

      const activeRoute = routes.find((r) => r.id === selectedRouteId) || routes[0];
      const cpFeatures = activeRoute.checkpoints.map((cp) => ({
        type: "Feature" as const,
        properties: {
          index: cp.index,
          color: RISK_COLORS[cp.overall_risk],
          isEndpoint: cp.is_origin || cp.is_destination,
          payload: JSON.stringify(cp),
        },
        geometry: {
          type: "Point" as const,
          coordinates: [cp.lon, cp.lat],
        },
      }));

      map.addSource("checkpoints-source", {
        type: "geojson",
        data: { type: "FeatureCollection", features: cpFeatures },
      });

      map.addLayer({
        id: "checkpoints-layer",
        type: "circle",
        source: "checkpoints-source",
        paint: {
          "circle-radius": ["case", ["get", "isEndpoint"], 7, 5],
          "circle-color": ["get", "color"],
          "circle-stroke-color": "#090d16",
          "circle-stroke-width": 1.5,
        },
      });

      map.on("click", "routes-unselected", (e: maplibregl.MapLayerMouseEvent) => {
        const id = e.features?.[0]?.properties?.id;
        if (id) onSelectRoute(id);
      });

      map.on("click", "checkpoints-layer", (e: maplibregl.MapLayerMouseEvent) => {
        const feat = e.features?.[0];
        if (!feat || feat.geometry.type !== "Point") return;
        const cp: Checkpoint = JSON.parse(feat.properties.payload);
        popupRef.current?.remove();
        popupRef.current = new maplibregl.Popup({ offset: 12 })
          .setLngLat(feat.geometry.coordinates as [number, number])
          .setHTML(buildPopupHtml(cp))
          .addTo(map);
      });

      map.on("mouseenter", "checkpoints-layer", () => {
        map.getCanvas().style.cursor = "pointer";
      });
      map.on("mouseleave", "checkpoints-layer", () => {
        map.getCanvas().style.cursor = "";
      });
    };

    if (map.isStyleLoaded()) {
      applyLayers();
    } else {
      map.once("load", applyLayers);
    }
  }, [routes, selectedRouteId, recommendedRouteId, onSelectRoute]);

  // Fit bounds when routes change
  useEffect(() => {
    if (routes.length > 0) {
      fitToRoutes();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routes]);

  // Update GPU-accelerated heatmap layer smoothly via setData()
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const buildHeatmapGeoJson = () => {
      if (!showHeatmap || !corridorHeatmap || corridorHeatmap.points.length === 0) {
        return { type: "FeatureCollection" as const, features: [] };
      }

      const features = corridorHeatmap.points.map((pt) => {
        const h = pt.hourly[forecastHour] || pt.hourly[0];
        let weight = 0;
        if (h) {
          if (weatherOverlay === "wind") {
            const w = h.wind_mph ?? 0;
            // Ensure light winds (5-20 mph) remain visible on the continuous wind scale
            weight = w > 0 ? Math.min(1, 0.15 + (w / 55) * 0.85) : 0;
          } else if (weatherOverlay === "rain") {
            const r = h.rain_in_hr ?? 0;
            weight = r > 0 ? Math.min(1, 0.25 + (r / 1.0) * 0.75) : 0;
          } else if (weatherOverlay === "snow") {
            const s = h.snow_in_hr ?? 0;
            weight = s > 0 ? Math.min(1, 0.25 + (s / 3.0) * 0.75) : 0;
          } else {
            const score = h.risk_score ?? 0;
            weight = Math.min(1, 0.15 + (score / 4) * 0.85);
          }
        }
        return {
          type: "Feature" as const,
          properties: { weight },
          geometry: { type: "Point" as const, coordinates: [pt.lon, pt.lat] },
        };
      });

      return { type: "FeatureCollection", features };
    };

    const colorRamp: maplibregl.ExpressionSpecification =
      weatherOverlay === "wind"
        ? [
            "interpolate",
            ["linear"],
            ["heatmap-density"],
            0,
            "rgba(0,0,0,0)",
            0.2,
            "rgba(56,189,248,0.45)",
            0.45,
            "rgba(34,211,238,0.65)",
            0.7,
            "rgba(250,204,21,0.8)",
            0.9,
            "rgba(249,115,22,0.9)",
            1,
            "rgba(239,68,68,0.95)",
          ]
        : weatherOverlay === "rain"
        ? [
            "interpolate",
            ["linear"],
            ["heatmap-density"],
            0,
            "rgba(0,0,0,0)",
            0.2,
            "rgba(59,130,246,0.45)",
            0.5,
            "rgba(37,99,235,0.7)",
            0.8,
            "rgba(29,78,216,0.85)",
            1,
            "rgba(147,51,234,0.95)",
          ]
        : weatherOverlay === "snow"
        ? [
            "interpolate",
            ["linear"],
            ["heatmap-density"],
            0,
            "rgba(0,0,0,0)",
            0.2,
            "rgba(186,230,253,0.5)",
            0.5,
            "rgba(125,211,252,0.75)",
            0.8,
            "rgba(56,189,248,0.9)",
            1,
            "rgba(255,255,255,0.95)",
          ]
        : [
            "interpolate",
            ["linear"],
            ["heatmap-density"],
            0,
            "rgba(0,0,0,0)",
            0.2,
            "rgba(34,197,94,0.45)",
            0.45,
            "rgba(234,179,8,0.65)",
            0.7,
            "rgba(249,115,22,0.8)",
            0.9,
            "rgba(239,68,68,0.9)",
            1,
            "rgba(147,51,234,0.95)",
          ];

    const updateHeatmap = () => {
      const geojson = buildHeatmapGeoJson();
      const existingSource = map.getSource("corridor-heatmap") as
        | maplibregl.GeoJSONSource
        | undefined;

      if (existingSource) {
        existingSource.setData(geojson);
        if (map.getLayer("corridor-heatmap-layer")) {
          map.setPaintProperty("corridor-heatmap-layer", "heatmap-color", colorRamp);
          map.setLayoutProperty(
            "corridor-heatmap-layer",
            "visibility",
            showHeatmap ? "visible" : "none"
          );
        }
        return;
      }

      map.addSource("corridor-heatmap", {
        type: "geojson",
        data: geojson,
      });

      const beforeId = map.getLayer("routes-unselected") ? "routes-unselected" : undefined;
      map.addLayer(
        {
          id: "corridor-heatmap-layer",
          type: "heatmap",
          source: "corridor-heatmap",
          layout: {
            visibility: showHeatmap ? "visible" : "none",
          },
          paint: {
            "heatmap-weight": ["get", "weight"],
            "heatmap-intensity": 1.45,
            "heatmap-radius": ["interpolate", ["linear"], ["zoom"], 3, 42, 8, 72],
            "heatmap-opacity": 0.76,
            "heatmap-color": colorRamp,
          },
        },
        beforeId
      );
    };

    if (map.isStyleLoaded()) {
      updateHeatmap();
    } else {
      map.once("load", updateHeatmap);
    }
  }, [corridorHeatmap, forecastHour, weatherOverlay, showHeatmap]);

  return (
    <div className="relative flex-1 h-full min-h-[360px] bg-slate-900">
      <div ref={containerRef} className="w-full h-full" />

      {mapError && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 bg-red-950/90 border border-red-500/40 text-red-200 px-3 py-1.5 rounded-md text-xs shadow-lg">
          Map error: {mapError}
        </div>
      )}

      {routes.length > 0 && (
        <button
          type="button"
          onClick={fitToRoutes}
          className="absolute top-3 left-3 z-10 inline-flex items-center gap-1.5 bg-slate-900/90 hover:bg-slate-800 text-slate-200 border border-slate-700 px-2.5 py-1.5 rounded-md text-xs font-medium shadow-lg cursor-pointer"
        >
          <Maximize2 className="w-3.5 h-3.5" />
          Fit to Routes
        </button>
      )}

      {/* Contextual Overlay Status (e.g., zero precipitation) */}
      {showHeatmap &&
        corridorHeatmap &&
        corridorHeatmap.points.length > 0 &&
        (weatherOverlay === "rain" || weatherOverlay === "snow") &&
        corridorHeatmap.points.every((pt) => {
          const h = pt.hourly[forecastHour];
          return weatherOverlay === "rain"
            ? (h?.rain_in_hr ?? 0) === 0
            : (h?.snow_in_hr ?? 0) === 0;
        }) && (
          <div className="absolute top-3 left-1/2 -translate-x-1/2 z-10 bg-slate-950/90 border border-slate-700 text-slate-300 px-3 py-1.5 rounded-md text-xs shadow-lg">
            No {weatherOverlay === "rain" ? "rainfall" : "snowfall"} forecast along the corridor at
            this time.
          </div>
        )}

      {/* Contextual Legend */}
      <div className="absolute bottom-3 left-3 z-10 bg-slate-950/90 border border-slate-800 rounded-md px-3 py-2 text-[11px] flex flex-wrap items-center gap-3 shadow-lg">
        {weatherOverlay === "wind" ? (
          <>
            <span className="text-slate-400 font-medium">Wind (mph):</span>
            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-sky-400 inline-block" />0–24</span>
            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-yellow-400 inline-block" />25–34</span>
            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-orange-500 inline-block" />35–44</span>
            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-red-500 inline-block" />45+</span>
          </>
        ) : weatherOverlay === "rain" ? (
          <>
            <span className="text-slate-400 font-medium">Rain (in/hr):</span>
            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-blue-500 inline-block" />&lt;0.10</span>
            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-blue-600 inline-block" />0.10–0.50</span>
            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-purple-600 inline-block" />&gt;0.50</span>
          </>
        ) : weatherOverlay === "snow" ? (
          <>
            <span className="text-slate-400 font-medium">Snow (in/hr):</span>
            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-sky-200 inline-block" />&lt;0.5</span>
            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-sky-400 inline-block" />0.5–2.0</span>
            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-white inline-block" />&gt;2.0</span>
          </>
        ) : (
          (["Low", "Moderate", "High", "Severe", "No Travel", "Unknown"] as const).map((level) => (
            <div key={level} className="flex items-center gap-1.5">
              <span
                className="w-2.5 h-2.5 rounded-full inline-block"
                style={{ backgroundColor: RISK_COLORS[level] }}
              />
              <span className="text-slate-300">{level}</span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
