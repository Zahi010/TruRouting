export type RiskLevel = "Low" | "Moderate" | "High" | "Severe" | "No Travel" | "Unknown";
export type WeatherOverlayMode = "combined" | "wind" | "rain" | "snow";

export interface GeocodeResult {
  label: string;
  lat: number;
  lon: number;
  city: string;
  state: string;
  country: string;
}

export interface Checkpoint {
  index: number;
  lat: number;
  lon: number;
  mile: number;
  cumulative_duration_seconds: number;
  eta_utc: string;
  is_origin: boolean;
  is_destination: boolean;
  forecast_available: boolean;
  wind_mph: number | null;
  wind_gusts_mph: number | null;
  rain_in_hr: number | null;
  snow_in_hr: number | null;
  temperature_f: number | null;
  condition: string | null;
  overall_risk: RiskLevel;
  risk_score: number | null;
  wind_risk: RiskLevel;
  rain_risk: RiskLevel;
  snow_risk: RiskLevel;
  load_escalated: boolean;
  explanation: string;
}

export interface RouteSummary {
  low_miles: number;
  moderate_miles: number;
  high_miles: number;
  severe_miles: number;
  no_travel_miles: number;
  unknown_miles: number;
  average_risk: number;
  max_risk: RiskLevel;
  checkpoint_count: number;
  forecast_coverage: number;
}

export interface AnalyzedRoute {
  id: string;
  distance_miles: number;
  duration_seconds: number;
  eta_utc: string;
  geometry: {
    type: "LineString";
    coordinates: [number, number][];
  };
  checkpoints: Checkpoint[];
  summary: RouteSummary;
}

export interface Recommendation {
  recommended_route_id: string | null;
  all_unsafe: boolean;
  reason: string;
}

export interface CorridorPointHourly {
  wind_mph: number | null;
  rain_in_hr: number | null;
  snow_in_hr: number | null;
  risk_score: number | null;
  overall_risk: RiskLevel;
}

export interface CorridorHeatmap {
  reference_time_utc: string;
  hours: number;
  timestamps: string[];
  points: {
    lat: number;
    lon: number;
    hourly: CorridorPointHourly[];
  }[];
  methodology: string;
}

export interface AnalyzeResponse {
  origin: { label: string; lat: number; lon: number };
  destination: { label: string; lat: number; lon: number };
  departure_time_utc: string;
  load_weight_lbs: number;
  interval_miles: 10 | 25 | 50;
  warnings: string[];
  recommendation: Recommendation;
  routes: AnalyzedRoute[];
  corridor_heatmap: CorridorHeatmap;
}
