from datetime import datetime, timezone
from routing.services.aggregation import aggregate_route_risk
from routing.services.checkpoints import generate_checkpoints
from routing.services.recommendation import recommend_route


def test_checkpoint_generation_spacing_and_short_route():
    # ~69 miles per degree of latitude
    geom = {
        "type": "LineString",
        "coordinates": [[-87.6298, 41.8781], [-87.6298, 42.8781]],
    }
    dep = datetime(2026, 12, 16, 12, 0, tzinfo=timezone.utc)
    cps = generate_checkpoints(
        geometry=geom,
        interval_miles=25,
        departure_utc=dep,
        total_duration_seconds=3600.0,
        reported_distance_miles=69.0,
    )
    assert cps[0]["is_origin"] is True
    assert cps[0]["mile"] == 0.0
    assert cps[-1]["is_destination"] is True
    assert cps[-1]["mile"] == 69.0
    assert [c["mile"] for c in cps] == [0.0, 25.0, 50.0, 69.0]

    # Route shorter than interval
    cps_short = generate_checkpoints(
        geometry=geom,
        interval_miles=50,
        departure_utc=dep,
        total_duration_seconds=1200.0,
        reported_distance_miles=18.0,
    )
    assert [c["mile"] for c in cps_short] == [0.0, 18.0]


def test_aggregation_and_recommendation_priority():
    route_a = {
        "id": "Route A",
        "duration_seconds": 3600.0,
        "summary": aggregate_route_risk(
            [
                {"mile": 0.0, "risk_score": 0, "overall_risk": "Low", "forecast_available": True},
                {"mile": 50.0, "risk_score": 3, "overall_risk": "Severe", "forecast_available": True},
            ],
            50.0,
        ),
    }
    route_b = {
        "id": "Route B",
        "duration_seconds": 4200.0,
        "summary": aggregate_route_risk(
            [
                {"mile": 0.0, "risk_score": 0, "overall_risk": "Low", "forecast_available": True},
                {"mile": 50.0, "risk_score": 2, "overall_risk": "High", "forecast_available": True},
            ],
            50.0,
        ),
    }
    rec = recommend_route([route_a, route_b])
    assert rec["recommended_route_id"] == "Route B"
    assert rec["all_unsafe"] is False


def test_recommendation_all_unsafe():
    route_a = {
        "id": "Route A",
        "duration_seconds": 3600.0,
        "summary": aggregate_route_risk(
            [
                {"mile": 0.0, "risk_score": 4, "overall_risk": "No Travel", "forecast_available": True},
                {"mile": 25.0, "risk_score": 0, "overall_risk": "Low", "forecast_available": True},
            ],
            25.0,
        ),
    }
    rec = recommend_route([route_a])
    assert rec["recommended_route_id"] is None
    assert rec["all_unsafe"] is True
    assert "No eligible route found" in rec["reason"]
