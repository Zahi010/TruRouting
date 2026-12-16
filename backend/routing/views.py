from datetime import timedelta, timezone
import logging
from typing import Any
from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.response import Response

from routing.serializers import RouteAnalyzeRequestSerializer
from routing.services.aggregation import aggregate_route_risk
from routing.services.checkpoints import generate_checkpoints
from routing.services.corridor import build_corridor_heatmap, sample_corridor_points
from routing.services.geocoding import GeocodingError, search_places
from routing.services.recommendation import recommend_route
from routing.services.risk_engine import evaluate_checkpoint_risk
from routing.services.routing_provider import RoutingError, fetch_routes
from routing.services.weather_provider import (
    _coord_key,
    extract_weather_at_time,
    fetch_hourly_forecasts,
)

logger = logging.getLogger(__name__)


@api_view(["GET"])
def health_check(request):
    return Response({"status": "ok", "service": "spotter-route-planner"})


@api_view(["GET"])
def geocode_view(request):
    query = request.query_params.get("q", "").strip()
    if len(query) < 2:
        return Response({"results": []})
    try:
        results = search_places(query, limit=5)
        return Response({"results": results})
    except GeocodingError as exc:
        return Response(
            {"error": str(exc)},
            status=status.HTTP_503_SERVICE_UNAVAILABLE,
        )


@api_view(["POST"])
def analyze_routes_view(request):
    serializer = RouteAnalyzeRequestSerializer(data=request.data)
    if not serializer.is_valid():
        return Response(
            {"error": "Invalid input parameters.", "details": serializer.errors},
            status=status.HTTP_400_BAD_REQUEST,
        )

    data = serializer.validated_data
    departure_utc = data["departure_time_utc"]
    if departure_utc.tzinfo is None:
        departure_utc = departure_utc.replace(tzinfo=timezone.utc)
    else:
        departure_utc = departure_utc.astimezone(timezone.utc)

    load_weight = float(data["load_weight_lbs"])
    interval_miles = int(data["interval_miles"])

    try:
        raw_routes, warnings = fetch_routes(
            origin_lat=data["origin_lat"],
            origin_lon=data["origin_lon"],
            dest_lat=data["dest_lat"],
            dest_lon=data["dest_lon"],
        )
    except RoutingError as exc:
        return Response({"error": str(exc)}, status=status.HTTP_502_BAD_GATEWAY)

    # Generate checkpoints for all routes
    all_coords: list[tuple[float, float]] = []
    route_checkpoints: dict[str, list[dict[str, Any]]] = {}

    for r in raw_routes:
        cps = generate_checkpoints(
            geometry=r["geometry"],
            interval_miles=interval_miles,
            departure_utc=departure_utc,
            total_duration_seconds=r["duration_seconds"],
            reported_distance_miles=r["distance_miles"],
            step_segments=r.get("step_segments"),
        )
        route_checkpoints[r["id"]] = cps
        for cp in cps:
            all_coords.append((cp["lat"], cp["lon"]))

    # Combine checkpoint and corridor coordinates into one deduplicated parallel fetch
    corridor_points = sample_corridor_points(raw_routes)
    forecasts = fetch_hourly_forecasts(all_coords + corridor_points)

    analyzed_routes: list[dict[str, Any]] = []
    for r in raw_routes:
        cps = route_checkpoints[r["id"]]
        enriched_cps: list[dict[str, Any]] = []

        for cp in cps:
            key = _coord_key(cp["lat"], cp["lon"])
            hourly = forecasts.get(key, {})
            eta_dt = departure_utc + timedelta(seconds=cp["cumulative_duration_seconds"])
            weather = extract_weather_at_time(hourly, eta_dt)

            if weather.get("forecast_available"):
                risk_eval = evaluate_checkpoint_risk(
                    wind_mph=weather["wind_mph"],
                    rain_in_hr=weather["rain_in_hr"],
                    snow_in_hr=weather["snow_in_hr"],
                    load_weight_lbs=load_weight,
                    forecast_available=True,
                )
            else:
                risk_eval = evaluate_checkpoint_risk(
                    wind_mph=None,
                    rain_in_hr=None,
                    snow_in_hr=None,
                    load_weight_lbs=load_weight,
                    forecast_available=False,
                )

            enriched_cps.append(
                {
                    **cp,
                    "forecast_available": weather.get("forecast_available", False),
                    "wind_mph": weather.get("wind_mph"),
                    "wind_gusts_mph": weather.get("wind_gusts_mph"),
                    "rain_in_hr": weather.get("rain_in_hr"),
                    "snow_in_hr": weather.get("snow_in_hr"),
                    "temperature_f": weather.get("temperature_f"),
                    "condition": weather.get("condition"),
                    "overall_risk": risk_eval.overall_risk,
                    "risk_score": risk_eval.risk_score,
                    "wind_risk": risk_eval.wind_risk,
                    "rain_risk": risk_eval.rain_risk,
                    "snow_risk": risk_eval.snow_risk,
                    "load_escalated": risk_eval.load_escalated,
                    "explanation": risk_eval.explanation,
                }
            )

        summary = aggregate_route_risk(enriched_cps, r["distance_miles"])
        eta_final = (
            departure_utc + timedelta(seconds=r["duration_seconds"])
        ).isoformat().replace("+00:00", "Z")

        analyzed_routes.append(
            {
                "id": r["id"],
                "distance_miles": r["distance_miles"],
                "duration_seconds": r["duration_seconds"],
                "eta_utc": eta_final,
                "geometry": r["geometry"],
                "checkpoints": enriched_cps,
                "summary": summary,
            }
        )

    recommendation = recommend_route(analyzed_routes)
    corridor_heatmap = build_corridor_heatmap(
        routes=raw_routes,
        reference_utc=departure_utc,
        load_weight_lbs=load_weight,
        hours=48,
        prefetched_forecasts=forecasts,
        sample_points=corridor_points,
    )

    return Response(
        {
            "origin": {
                "label": data["origin_label"],
                "lat": data["origin_lat"],
                "lon": data["origin_lon"],
            },
            "destination": {
                "label": data["dest_label"],
                "lat": data["dest_lat"],
                "lon": data["dest_lon"],
            },
            "departure_time_utc": departure_utc.isoformat().replace("+00:00", "Z"),
            "load_weight_lbs": load_weight,
            "interval_miles": interval_miles,
            "warnings": warnings,
            "recommendation": recommendation,
            "routes": analyzed_routes,
            "corridor_heatmap": corridor_heatmap,
        }
    )
