from unittest.mock import MagicMock, patch
from django.core.cache import cache
import pytest
from routing.services.routing_provider import RoutingError, fetch_routes
from routing.services.weather_provider import _get_session, fetch_hourly_forecasts


@pytest.fixture(autouse=True)
def clear_cache():
    cache.clear()
    yield
    cache.clear()


def _mock_osrm_ok(distance=100000.0, duration=3600.0):
    resp = MagicMock()
    resp.status_code = 200
    resp.raise_for_status.return_value = None
    resp.json.return_value = {
        "code": "Ok",
        "routes": [
            {
                "distance": distance,
                "duration": duration,
                "geometry": {"type": "LineString", "coordinates": [[-87.6, 41.8], [-88.6, 41.8]]},
                "legs": [{"steps": [{"distance": distance, "duration": duration}]}],
            }
        ],
    }
    return resp


@patch("routing.services.routing_provider.requests.get")
def test_osrm_caching_hit_miss_and_reversed_od(mock_get):
    mock_get.return_value = _mock_osrm_ok()

    # First call -> cache miss
    r1, _ = fetch_routes(41.8781, -87.6298, 39.7392, -104.9903)
    assert mock_get.call_count >= 1
    calls_after_first = mock_get.call_count

    # Identical call -> cache hit (0 new HTTP calls)
    r2, _ = fetch_routes(41.8781, -87.6298, 39.7392, -104.9903)
    assert mock_get.call_count == calls_after_first
    assert r1 == r2

    # Reversed origin/destination -> cache miss
    fetch_routes(39.7392, -104.9903, 41.8781, -87.6298)
    assert mock_get.call_count > calls_after_first


@patch("routing.services.routing_provider.requests.get")
def test_osrm_error_not_cached(mock_get):
    mock_get.side_effect = RuntimeError("OSRM down")
    with pytest.raises(RoutingError):
        fetch_routes(41.8781, -87.6298, 39.7392, -104.9903)

    mock_get.side_effect = None
    mock_get.return_value = _mock_osrm_ok()
    routes, _ = fetch_routes(41.8781, -87.6298, 39.7392, -104.9903)
    assert len(routes) == 1


@patch("routing.services.weather_provider._get_session")
def test_weather_caching_and_partial_batch_failure(mock_get_session):
    session = MagicMock()
    mock_get_session.return_value = session

    def _side_effect(url, params=None, timeout=None):
        lats = params["latitude"].split(",")
        if len(lats) == 45:
            # Simulate first batch succeeding
            resp = MagicMock()
            resp.raise_for_status.return_value = None
            resp.json.return_value = [
                {"hourly": {"time": ["2026-12-17T00:00"], "wind_speed_10m": [12.0], "rain": [0.0], "snowfall": [0.0]}}
                for _ in lats
            ]
            return resp
        raise RuntimeError("Second batch failed")

    session.get.side_effect = _side_effect

    # 47 unique coordinates -> 2 batches (45 + 2)
    coords = [(40.0 + i * 0.05, -90.0) for i in range(47)]
    res = fetch_hourly_forecasts(coords)
    assert len(res) == 47
    # First batch succeeded and was cached; second batch failed gracefully with {}
    assert any(v != {} for v in res.values())
    assert any(v == {} for v in res.values())


def test_thread_local_session_isolation():
    import threading
    sessions = []
    def _worker():
        sessions.append(_get_session())
    t1 = threading.Thread(target=_worker)
    t2 = threading.Thread(target=_worker)
    t1.start(); t2.start()
    t1.join(); t2.join()
    assert len(sessions) == 2
    assert sessions[0] is not sessions[1]
