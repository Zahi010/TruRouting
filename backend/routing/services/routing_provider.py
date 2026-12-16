import logging
import math
from typing import Any
import requests
from django.conf import settings
from django.core.cache import cache

logger = logging.getLogger(__name__)

OSRM_BASE_URL = "https://router.project-osrm.org/route/v1/driving"
METERS_PER_MILE = 1609.344


class RoutingError(Exception):
    pass


def _extract_step_segments(route: dict[str, Any]) -> list[dict[str, float]]:
    """Extract step-level distance (miles) and duration (seconds) from OSRM legs."""
    segments: list[dict[str, float]] = []
    for leg in route.get("legs", []):
        for step in leg.get("steps", []):
            dist_m = float(step.get("distance", 0.0))
            dur_s = float(step.get("duration", 0.0))
            if dist_m > 0 or dur_s > 0:
                segments.append(
                    {
                        "distance_miles": dist_m / METERS_PER_MILE,
                        "duration_seconds": dur_s,
                    }
                )
    return segments


def _is_valid_alternative(candidate: dict[str, Any], primary: dict[str, Any]) -> bool:
    """
    Reject waypoint-generated fallback routes that introduce excessive detours
    or dead-end U-turn backtracking.
    """
    p_dist = float(primary.get("distance", 0.0))
    p_dur = float(primary.get("duration", 0.0))
    c_dist = float(candidate.get("distance", 0.0))
    c_dur = float(candidate.get("duration", 0.0))

    if p_dist > 0 and c_dist > p_dist * 1.45:
        return False
    if p_dur > 0 and c_dur > p_dur * 1.60:
        return False

    for leg in candidate.get("legs", []):
        for step in leg.get("steps", []):
            maneuver = step.get("maneuver", {})
            if maneuver.get("modifier") == "uturn":
                return False
    return True
def _route_signature(route: dict[str, Any]) -> tuple[int, int]:
    return (
        round(float(route.get("distance", 0.0)) / 500.0),
        round(float(route.get("duration", 0.0)) / 60.0),
    )


def fetch_routes(
    origin_lat: float,
    origin_lon: float,
    dest_lat: float,
    dest_lon: float,
) -> tuple[list[dict[str, Any]], list[str]]:
    """
    Fetch up to 3 genuine alternative routes from OSRM (cached for 15 minutes).
    Returns (routes, warnings).
    """
    cache_key = (
        f"osrm:{round(origin_lat, 4)}:{round(origin_lon, 4)}:"
        f"{round(dest_lat, 4)}:{round(dest_lon, 4)}"
    )
    cached = cache.get(cache_key)
    if cached is not None:
        return cached

    timeout = getattr(settings, "ROUTING_TIMEOUT_SECONDS", 15.0)
    coords = f"{origin_lon},{origin_lat};{dest_lon},{dest_lat}"
    url = f"{OSRM_BASE_URL}/{coords}"
    params = {
        "alternatives": "3",
        "steps": "true",
        "geometries": "geojson",
        "overview": "full",
    }

    try:
        resp = requests.get(url, params=params, timeout=timeout)
        resp.raise_for_status()
        data = resp.json()
    except Exception as exc:
        logger.error("OSRM routing request failed: %s", exc)
        raise RoutingError("Routing provider is temporarily unavailable.") from exc

    if data.get("code") != "Ok" or not data.get("routes"):
        raise RoutingError(data.get("message") or "No drivable route found between origin and destination.")

    raw_routes = data["routes"][:3]
    seen_sigs = {_route_signature(r) for r in raw_routes}
    warnings: list[str] = []

    # If OSRM returned fewer than 3 alternatives, attempt a perpendicular midpoint waypoint
    if len(raw_routes) < 3:
        mid_lat = (origin_lat + dest_lat) / 2.0
        mid_lon = (origin_lon + dest_lon) / 2.0
        dlat = dest_lat - origin_lat
        dlon = dest_lon - origin_lon
        span = math.hypot(dlat, dlon)
        if span > 0.05:
            offset = min(max(span * 0.12, 0.08), 0.6)
            perp_lat = -dlon / span
            perp_lon = dlat / span
            for sign in (1.0, -1.0):
                if len(raw_routes) >= 3:
                    break
                wp_lat = mid_lat + sign * offset * perp_lat
                wp_lon = mid_lon + sign * offset * perp_lon
                wp_coords = f"{origin_lon},{origin_lat};{wp_lon},{wp_lat};{dest_lon},{dest_lat}"
                try:
                    wp_resp = requests.get(
                        f"{OSRM_BASE_URL}/{wp_coords}",
                        params={"steps": "true", "geometries": "geojson", "overview": "full"},
                        timeout=timeout,
                    )
                    if wp_resp.status_code == 200:
                        wp_data = wp_resp.json()
                        if wp_data.get("code") == "Ok" and wp_data.get("routes"):
                            candidate = wp_data["routes"][0]
                            sig = _route_signature(candidate)
                            if sig not in seen_sigs and _is_valid_alternative(candidate, raw_routes[0]):
                                seen_sigs.add(sig)
                                raw_routes.append(candidate)
                except Exception:
                    pass

    if len(raw_routes) < 3:
        warnings.append(
            f"Routing provider returned {len(raw_routes)} genuine alternative route(s) for this corridor."
        )

    formatted: list[dict[str, Any]] = []
    labels = ["Route A", "Route B", "Route C"]
    for idx, r in enumerate(raw_routes[:3]):
        distance_miles = float(r["distance"]) / METERS_PER_MILE
        duration_seconds = float(r["duration"])
        geometry = r.get("geometry", {})
        formatted.append(
            {
                "id": labels[idx],
                "geometry": geometry,
                "distance_miles": round(distance_miles, 2),
                "duration_seconds": round(duration_seconds, 1),
                "step_segments": _extract_step_segments(r),
            }
        )

    cache.set(cache_key, (formatted, warnings), timeout=900)
    return formatted, warnings
