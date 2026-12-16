from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
import logging
import threading
from typing import Any
import requests
from django.conf import settings
from django.core.cache import cache

_THREAD_LOCAL = threading.local()


def _get_session() -> requests.Session:
    """Return a thread-local requests.Session for safe connection pooling."""
    session = getattr(_THREAD_LOCAL, "session", None)
    if session is None:
        session = requests.Session()
        _THREAD_LOCAL.session = session
    return session

logger = logging.getLogger(__name__)

OPEN_METEO_URL = "https://api.open-meteo.com/v1/forecast"
CM_TO_INCHES = 1.0 / 2.54
BATCH_SIZE = 45

WMO_DESCRIPTIONS = {
    0: "Clear sky",
    1: "Mainly clear",
    2: "Partly cloudy",
    3: "Overcast",
    45: "Fog",
    48: "Depositing rime fog",
    51: "Light drizzle",
    53: "Moderate drizzle",
    55: "Dense drizzle",
    61: "Slight rain",
    63: "Moderate rain",
    65: "Heavy rain",
    71: "Slight snow",
    73: "Moderate snow",
    75: "Heavy snow",
    77: "Snow grains",
    80: "Slight rain showers",
    81: "Moderate rain showers",
    82: "Violent rain showers",
    85: "Slight snow showers",
    86: "Heavy snow showers",
    95: "Thunderstorm",
    96: "Thunderstorm with hail",
    99: "Thunderstorm with heavy hail",
}


class WeatherProviderError(Exception):
    pass


def _coord_key(lat: float, lon: float) -> str:
    return f"{round(lat, 2):.2f},{round(lon, 2):.2f}"


def fetch_hourly_forecasts(coords: list[tuple[float, float]]) -> dict[str, dict[str, Any]]:
    """
    Fetch hourly weather forecasts from Open-Meteo for a list of (lat, lon) pairs.
    Deduplicates by rounded coordinate and caches results for 15 minutes.
    """
    unique_coords: dict[str, tuple[float, float]] = {}
    for lat, lon in coords:
        key = _coord_key(lat, lon)
        if key not in unique_coords:
            unique_coords[key] = (round(lat, 2), round(lon, 2))

    results: dict[str, dict[str, Any]] = {}
    missing_keys: list[str] = []

    for key in unique_coords:
        cached = cache.get(f"weather:{key}")
        if cached is not None:
            results[key] = cached
        else:
            missing_keys.append(key)

    timeout = getattr(settings, "WEATHER_TIMEOUT_SECONDS", 15.0)
    batches = [
        missing_keys[i : i + BATCH_SIZE] for i in range(0, len(missing_keys), BATCH_SIZE)
    ]

    def _fetch_batch(batch_keys: list[str]) -> dict[str, dict[str, Any]]:
        lats = ",".join(str(unique_coords[k][0]) for k in batch_keys)
        lons = ",".join(str(unique_coords[k][1]) for k in batch_keys)
        batch_out: dict[str, dict[str, Any]] = {}
        try:
            resp = _get_session().get(
                OPEN_METEO_URL,
                params={
                    "latitude": lats,
                    "longitude": lons,
                    "hourly": "wind_speed_10m,wind_gusts_10m,rain,snowfall,temperature_2m,weather_code",
                    "wind_speed_unit": "mph",
                    "precipitation_unit": "inch",
                    "temperature_unit": "fahrenheit",
                    "timezone": "UTC",
                    "forecast_days": 7,
                },
                timeout=timeout,
            )
            resp.raise_for_status()
            payload = resp.json()
            items = payload if isinstance(payload, list) else [payload]
            for key, item in zip(batch_keys, items):
                hourly = item.get("hourly", {})
                batch_out[key] = hourly
                cache.set(f"weather:{key}", hourly, timeout=900)
        except Exception as exc:
            logger.error("Open-Meteo batch request failed: %s", exc)
            for key in batch_keys:
                batch_out[key] = {}
        return batch_out

    if len(batches) == 1:
        results.update(_fetch_batch(batches[0]))
    elif len(batches) > 1:
        with ThreadPoolExecutor(max_workers=min(4, len(batches))) as pool:
            for batch_res in pool.map(_fetch_batch, batches):
                results.update(batch_res)

    return results


def extract_weather_at_time(
    hourly: dict[str, Any], target_utc: datetime
) -> dict[str, Any]:
    """
    Extract hourly weather values closest to `target_utc`.
    Returns forecast_available=False if outside forecast horizon or missing.
    """
    times = hourly.get("time", [])
    if not times:
        return {"forecast_available": False}

    if target_utc.tzinfo is None:
        target_utc = target_utc.replace(tzinfo=timezone.utc)
    else:
        target_utc = target_utc.astimezone(timezone.utc)

    best_idx = None
    best_diff = float("inf")
    for idx, t_str in enumerate(times):
        try:
            dt = datetime.fromisoformat(t_str).replace(tzinfo=timezone.utc)
            diff = abs((dt - target_utc).total_seconds())
            if diff < best_diff:
                best_diff = diff
                best_idx = idx
        except ValueError:
            continue

    if best_idx is None or best_diff > 3600:
        return {"forecast_available": False}

    def _val(field: str) -> float | None:
        arr = hourly.get(field, [])
        if best_idx < len(arr) and arr[best_idx] is not None:
            return float(arr[best_idx])
        return None

    wind_mph = _val("wind_speed_10m")
    gust_mph = _val("wind_gusts_10m")
    rain_in_hr = _val("rain")
    # Open-Meteo returns snowfall in inches when precipitation_unit=inch
    snow_raw = _val("snowfall")
    snow_in_hr = round(snow_raw, 3) if snow_raw is not None else None
    temp_f = _val("temperature_2m")
    wmo_raw = _val("weather_code")
    wmo_code = int(wmo_raw) if wmo_raw is not None else None

    if wind_mph is None or rain_in_hr is None or snow_in_hr is None:
        return {"forecast_available": False}

    return {
        "forecast_available": True,
        "forecast_time_utc": times[best_idx] + "Z",
        "wind_mph": round(wind_mph, 1),
        "wind_gusts_mph": round(gust_mph, 1) if gust_mph is not None else None,
        "rain_in_hr": round(rain_in_hr, 3),
        "snow_in_hr": snow_in_hr,
        "temperature_f": round(temp_f, 1) if temp_f is not None else None,
        "condition": WMO_DESCRIPTIONS.get(wmo_code, "Unknown") if wmo_code is not None else None,
    }
