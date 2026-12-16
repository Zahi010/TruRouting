import type { RiskLevel } from "../types/routing";

export const RISK_COLORS: Record<RiskLevel, string> = {
  Low: "#22c55e",
  Moderate: "#eab308",
  High: "#f97316",
  Severe: "#ef4444",
  "No Travel": "#9333ea",
  Unknown: "#64748b",
};

export const RISK_BADGE_CLASSES: Record<RiskLevel, string> = {
  Low: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
  Moderate: "bg-yellow-500/15 text-yellow-300 border-yellow-500/30",
  High: "bg-orange-500/15 text-orange-400 border-orange-500/30",
  Severe: "bg-red-500/15 text-red-400 border-red-500/30",
  "No Travel": "bg-purple-500/20 text-purple-300 border-purple-500/40",
  Unknown: "bg-slate-500/15 text-slate-400 border-slate-500/30",
};

export function formatDuration(seconds: number): string {
  const totalMinutes = Math.round(seconds / 60);
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hours === 0) return `${mins}m`;
  return `${hours}h ${mins}m`;
}

export function formatLocalTime(isoUtc: string): string {
  const dt = new Date(isoUtc);
  if (Number.isNaN(dt.getTime())) return isoUtc;
  return dt.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
