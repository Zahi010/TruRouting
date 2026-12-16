from datetime import datetime, timezone
import pytest
from routing.services.risk_engine import evaluate_checkpoint_risk
from routing.services.weather_provider import extract_weather_at_time


@pytest.mark.parametrize(
    "snow_in_hr,expected_risk",
    [
        (0.50, "Moderate"),
        (1.00, "High"),
        (1.681, "High"),
        (2.00, "Severe"),
    ],
)
def test_snowfall_inch_no_double_conversion(snow_in_hr, expected_risk):
    hourly = {
        "time": ["2026-12-17T00:00"],
        "wind_speed_10m": [10.0],
        "wind_gusts_10m": [18.0],
        "rain": [0.0],
        "snowfall": [snow_in_hr],
        "temperature_2m": [24.0],
        "weather_code": [73],
    }
    target = datetime(2026, 12, 17, 0, 0, tzinfo=timezone.utc)
    weather = extract_weather_at_time(hourly, target)
    assert weather["forecast_available"] is True
    assert weather["snow_in_hr"] == round(snow_in_hr, 3)
    assert weather["wind_mph"] == 10.0
    assert weather["rain_in_hr"] == 0.0

    risk = evaluate_checkpoint_risk(
        wind_mph=weather["wind_mph"],
        rain_in_hr=weather["rain_in_hr"],
        snow_in_hr=weather["snow_in_hr"],
        load_weight_lbs=35000.0,
        forecast_available=True,
    )
    assert risk.snow_risk == expected_risk
    assert risk.overall_risk == expected_risk
