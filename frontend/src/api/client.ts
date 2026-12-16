import type { AnalyzeResponse, GeocodeResult } from "../types/routing";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000/api";

export async function searchPlaces(query: string, signal?: AbortSignal): Promise<GeocodeResult[]> {
  if (query.trim().length < 2) return [];
  const res = await fetch(`${API_BASE}/geocode/?q=${encodeURIComponent(query)}`, { signal });
  if (!res.ok) {
    throw new Error("Failed to fetch location suggestions.");
  }
  const data = await res.json();
  return data.results || [];
}

export interface AnalyzePayload {
  origin_label: string;
  origin_lat: number;
  origin_lon: number;
  dest_label: string;
  dest_lat: number;
  dest_lon: number;
  departure_time_utc: string;
  load_weight_lbs: number;
  interval_miles: 10 | 25 | 50;
}

export async function analyzeRoutes(
  payload: AnalyzePayload,
  signal?: AbortSignal
): Promise<AnalyzeResponse> {
  const res = await fetch(`${API_BASE}/routes/analyze/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal,
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || "Route analysis failed.");
  }
  return data;
}
