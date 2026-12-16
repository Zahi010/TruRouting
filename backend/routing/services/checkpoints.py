from datetime import datetime, timedelta, timezone
import math
from typing import Any

EARTH_RADIUS_MILES = 3958.7613


def haversine_miles(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Calculate great-circle distance in miles between two WGS84 points."""
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lon2 - lon1)
    a = math.sin(dphi / 2.0) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2.0) ** 2
    return 2.0 * EARTH_RADIUS_MILES * math.atan2(math.sqrt(a), math.sqrt(1.0 - a))


def _interpolate_coord(
    lon1: float, lat1: float, lon2: float, lat2: float, fraction: float
) -> tuple[float, float]:
    return (
        lon1 + (lon2 - lon1) * fraction,
        lat1 + (lat2 - lat1) * fraction,
    )


def _estimate_duration_at_mile(
    target_mile: float,
    total_miles: float,
    total_duration_seconds: float,
    step_segments: list[dict[str, float]] | None,
) -> float:
    if total_miles <= 0 or target_mile <= 0:
        return 0.0
    if target_mile >= total_miles:
        return total_duration_seconds

    if step_segments:
        cum_dist = 0.0
        cum_dur = 0.0
        for seg in step_segments:
            seg_dist = seg.get("distance_miles", 0.0)
            seg_dur = seg.get("duration_seconds", 0.0)
            if cum_dist + seg_dist >= target_mile:
                frac = (target_mile - cum_dist) / seg_dist if seg_dist > 0 else 0.0
                return cum_dur + seg_dur * frac
            cum_dist += seg_dist
            cum_dur += seg_dur

    return total_duration_seconds * (target_mile / total_miles)


def generate_checkpoints(
    geometry: dict[str, Any],
    interval_miles: int,
    departure_utc: datetime,
    total_duration_seconds: float,
    reported_distance_miles: float | None = None,
    step_segments: list[dict[str, float]] | None = None,
) -> list[dict[str, Any]]:
    """
    Generate weather checkpoints along a GeoJSON LineString at `interval_miles` spacing.
    Always includes Origin (mile 0) and Destination (final mile).
    """
    coords = geometry.get("coordinates", [])
    if not coords or len(coords) < 2:
        return []

    if departure_utc.tzinfo is None:
        departure_utc = departure_utc.replace(tzinfo=timezone.utc)
    else:
        departure_utc = departure_utc.astimezone(timezone.utc)

    # Build cumulative distances along geometry vertices
    cum_distances = [0.0]
    for i in range(1, len(coords)):
        lon1, lat1 = coords[i - 1][0], coords[i - 1][1]
        lon2, lat2 = coords[i][0], coords[i][1]
        d = haversine_miles(lat1, lon1, lat2, lon2)
        cum_distances.append(cum_distances[-1] + d)

    geom_total_miles = cum_distances[-1]
    total_miles = reported_distance_miles if reported_distance_miles and reported_distance_miles > 0 else geom_total_miles

    # Target mileposts
    targets = [0.0]
    next_mile = float(interval_miles)
    while next_mile < total_miles - 0.5:
        targets.append(next_mile)
        next_mile += float(interval_miles)
    if total_miles > 0.01:
        targets.append(total_miles)

    checkpoints: list[dict[str, Any]] = []
    seg_idx = 0

    for idx, target_mile in enumerate(targets):
        # Map target_mile onto geometry cumulative distance
        geom_target = (
            (target_mile / total_miles) * geom_total_miles if total_miles > 0 else 0.0
        )

        while seg_idx < len(cum_distances) - 2 and cum_distances[seg_idx + 1] < geom_target:
            seg_idx += 1

        d_start = cum_distances[seg_idx]
        d_end = cum_distances[seg_idx + 1]
        seg_len = d_end - d_start
        frac = (geom_target - d_start) / seg_len if seg_len > 0 else 0.0
        frac = max(0.0, min(1.0, frac))

        lon, lat = _interpolate_coord(
            coords[seg_idx][0],
            coords[seg_idx][1],
            coords[seg_idx + 1][0],
            coords[seg_idx + 1][1],
            frac,
        )

        dur_sec = _estimate_duration_at_mile(
            target_mile, total_miles, total_duration_seconds, step_segments
        )
        eta_utc = departure_utc + timedelta(seconds=dur_sec)

        checkpoints.append(
            {
                "index": idx,
                "lat": round(lat, 5),
                "lon": round(lon, 5),
                "mile": round(target_mile, 2),
                "cumulative_duration_seconds": round(dur_sec, 1),
                "eta_utc": eta_utc.isoformat().replace("+00:00", "Z"),
                "is_origin": idx == 0,
                "is_destination": idx == len(targets) - 1,
            }
        )

    return checkpoints
