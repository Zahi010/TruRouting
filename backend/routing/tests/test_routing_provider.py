from routing.services.routing_provider import _is_valid_alternative


def test_rejects_excessive_detour_or_uturn_fallback():
    primary = {"distance": 20000.0, "duration": 1500.0, "legs": []}

    # Excessive distance (> 1.45x)
    detour = {"distance": 35000.0, "duration": 2000.0, "legs": []}
    assert _is_valid_alternative(detour, primary) is False

    # Dead-end U-turn maneuver
    uturn = {
        "distance": 22000.0,
        "duration": 1700.0,
        "legs": [{"steps": [{"maneuver": {"modifier": "uturn"}}]}],
    }
    assert _is_valid_alternative(uturn, primary) is False

    # Valid alternative
    valid = {
        "distance": 24000.0,
        "duration": 1800.0,
        "legs": [{"steps": [{"maneuver": {"modifier": "right"}}]}],
    }
    assert _is_valid_alternative(valid, primary) is True
