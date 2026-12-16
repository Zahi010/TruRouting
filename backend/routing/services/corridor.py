from datetime import datetime, timedelta, timezone
from typing import Any
from routing.services.checkpoints import haversine_miles
from routing.services.risk_engine import evaluate_checkpoint_risk
from routing.services.weather_provider import _coord_key, extract_weather_at_time, fetch_hourly_forecasts


def sample_corridor_points(routes: list[dict[str, Any]]) -> list[tuple[float, float]]:
    """Sample spatial points along the route corridors (capped at 55 points)."""
    sample_points: list[tuple[float, float]] = []
    seen_keys: set[str] = set()

    for route in routes:
        coords = route.get("geometry", {}).get("coordinates", [])
        if not coords:
            continue
        last_lat, last_lon = coords[0][1], coords[0][0]
        for pt in coords:
            lon, lat = pt[0], pt[1]
            if len(sample_points) == 0 or haversine_miles(last_lat, last_lon, lat, lon) >= 22.0:
                key = _coord_key(lat, lon)
                if key not in seen_keys:
                    seen_keys.add(key)
                    sample_points.append((round(lat, 3), round(lon, 3)))
                last_lat, last_lon = lat, lon

        end_lon, end_lat = coords[-1][0], coords[-1][1]
        end_key = _coord_key(end_lat, end_lon)
        if end_key not in seen_keys:
            seen_keys.add(end_key)
            sample_points.append((round(end_lat, 3), round(end_lon, 3)))

    return sample_points[:55]


def build_corridor_heatmap(
    routes: list[dict[str, Any]],
    reference_utc: datetime,
    load_weight_lbs: float,
    hours: int = 48,
    prefetched_forecasts: dict[str, dict[str, Any]] | None = None,
    sample_points: list[tuple[float, float]] | None = None,
) -> dict[str, Any]:
    """
    Sample spatial points along the route corridors and return 0..48h hourly
    weather intensity/risk data for the interactive forecast slider.
    """
    if reference_utc.tzinfo is None:
        reference_utc = reference_utc.replace(tzinfo=timezone.utc)
    else:
        reference_utc = reference_utc.astimezone(timezone.utc)

    ref_hour = reference_utc.replace(minute=0, second=0, microsecond=0)
    if sample_points is None:
        sample_points = sample_corridor_points(routes)

    if prefetched_forecasts is not None:
        forecasts = prefetched_forecasts
    else:
        forecasts = fetch_hourly_forecasts(sample_points) if sample_points else {}

    timestamps = [
        (ref_hour + timedelta(hours=h)).isoformat().replace("+00:00", "Z")
        for h in range(hours + 1)
    ]

    points_payload: list[dict[str, Any]] = []
    for lat, lon in sample_points:
        key = _coord_key(lat, lon)
        hourly = forecasts.get(key, {})
        series: list[dict[str, Any]] = []
        for h in range(hours + 1):
            t_dt = ref_hour + timedelta(hours=h)
            w = extract_weather_at_time(hourly, t_dt)
            if w.get("forecast_available"):
                risk = evaluate_checkpoint_risk(
                    wind_mph=w["wind_mph"],
                    rain_in_hr=w["rain_in_hr"],
                    snow_in_hr=w["snow_in_hr"],
                    load_weight_lbs=load_weight_lbs,
                    forecast_available=True,
                )
                series.append(
                    {
                        "wind_mph": w["wind_mph"],
                        "rain_in_hr": w["rain_in_hr"],
                        "snow_in_hr": w["snow_in_hr"],
                        "risk_score": risk.risk_score,
                        "overall_risk": risk.overall_risk,
                    }
                )
            else:
                series.append(
                    {
                        "wind_mph": None,
                        "rain_in_hr": None,
                        "snow_in_hr": None,
                        "risk_score": None,
                        "overall_risk": "Unknown",
                    }
                )
        points_payload.append({"lat": lat, "lon": lon, "hourly": series})

    return {
        "reference_time_utc": ref_hour.isoformat().replace("+00:00", "Z"),
        "hours": hours,
        "timestamps": timestamps,
        "points": points_payload,
        "methodology": (
            "Estimated corridor visualization derived from sampled Open-Meteo hourly forecasts "
            "along the route geometry, not a live radar product."
        ),
    }
