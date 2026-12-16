import logging
from typing import Any
import requests
from django.conf import settings
from django.core.cache import cache

logger = logging.getLogger(__name__)

PHOTON_URL = "https://photon.komoot.io/api/"
NOMINATIM_URL = "https://nominatim.openstreetmap.org/search"
USER_AGENT = "SpotterRoutePlannerAssessment/1.0"


class GeocodingError(Exception):
    pass


def search_places(query: str, limit: int = 5) -> list[dict[str, Any]]:
    """
    Search for places using Photon (Komoot) with Nominatim fallback.
    Results are cached for 1 hour.
    """
    cleaned = query.strip()
    if len(cleaned) < 2:
        return []

    cache_key = f"geocode:{cleaned.lower()}:{limit}"
    cached = cache.get(cache_key)
    if cached is not None:
        return cached

    timeout = getattr(settings, "GEOCODING_TIMEOUT_SECONDS", 8.0)
    results: list[dict[str, Any]] = []

    try:
        resp = requests.get(
            PHOTON_URL,
            params={"q": cleaned, "limit": limit, "lang": "en"},
            headers={"User-Agent": USER_AGENT},
            timeout=timeout,
        )
        resp.raise_for_status()
        data = resp.json()
        for feat in data.get("features", []):
            coords = feat.get("geometry", {}).get("coordinates", [])
            props = feat.get("properties", {})
            if len(coords) < 2:
                continue
            parts = [
                props.get("name"),
                props.get("city") or props.get("town") or props.get("village"),
                props.get("state"),
                props.get("country"),
            ]
            label = ", ".join(dict.fromkeys(p for p in parts if p))
            if not label:
                label = f"{coords[1]:.4f}, {coords[0]:.4f}"
            results.append(
                {
                    "label": label,
                    "lat": float(coords[1]),
                    "lon": float(coords[0]),
                    "city": props.get("city") or props.get("town") or "",
                    "state": props.get("state") or "",
                    "country": props.get("country") or "",
                }
            )
    except Exception as exc:
        logger.warning("Photon geocoding failed (%s), trying Nominatim fallback", exc)
        try:
            resp = requests.get(
                NOMINATIM_URL,
                params={"q": cleaned, "format": "json", "limit": limit, "addressdetails": 1},
                headers={"User-Agent": USER_AGENT},
                timeout=timeout,
            )
            resp.raise_for_status()
            for item in resp.json():
                results.append(
                    {
                        "label": item.get("display_name", ""),
                        "lat": float(item["lat"]),
                        "lon": float(item["lon"]),
                        "city": item.get("address", {}).get("city", ""),
                        "state": item.get("address", {}).get("state", ""),
                        "country": item.get("address", {}).get("country", ""),
                    }
                )
        except Exception as fallback_exc:
            logger.error("Nominatim geocoding fallback failed: %s", fallback_exc)
            raise GeocodingError("Geocoding service is temporarily unavailable.") from fallback_exc

    cache.set(cache_key, results, timeout=3600)
    return results
