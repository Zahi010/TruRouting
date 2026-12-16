import pytest
from routing.services.risk_engine import (
    UNKNOWN_RISK,
    classify_rain,
    classify_snow,
    classify_wind,
    evaluate_checkpoint_risk,
)


@pytest.mark.parametrize(
    "wind,expected",
    [
        (0.0, 0),
        (24.9, 0),
        (25.0, 1),
        (34.9, 1),
        (35.0, 2),
        (44.9, 2),
        (45.0, 3),
        (54.9, 3),
        (55.0, 4),
        (70.0, 4),
    ],
)
def test_wind_thresholds(wind, expected):
    assert classify_wind(wind) == expected


@pytest.mark.parametrize(
    "rain,expected",
    [
        (0.0, 0),
        (0.09, 0),
        (0.10, 1),
        (0.24, 1),
        (0.25, 2),
        (0.49, 2),
        (0.50, 3),
        (1.00, 3),
        (1.01, 4),
    ],
)
def test_rain_thresholds(rain, expected):
    assert classify_rain(rain) == expected


@pytest.mark.parametrize(
    "snow,expected",
    [
        (0.0, 0),
        (0.49, 0),
        (0.5, 1),
        (0.99, 1),
        (1.0, 2),
        (1.99, 2),
        (2.0, 3),
        (3.0, 3),
        (3.01, 4),
    ],
)
def test_snow_thresholds(snow, expected):
    assert classify_snow(snow) == expected


def test_load_escalation_30000_boundary():
    # Exactly 30,000 lb with 48 mph wind -> remains Severe (3)
    res_exact = evaluate_checkpoint_risk(48.0, 0.0, 0.0, load_weight_lbs=30000.0)
    assert res_exact.overall_risk == "Severe"
    assert res_exact.risk_score == 3
    assert res_exact.load_escalated is False

    # > 30,000 lb with 48 mph wind -> escalated to No Travel (4)
    res_over = evaluate_checkpoint_risk(48.0, 0.0, 0.0, load_weight_lbs=30001.0)
    assert res_over.overall_risk == "No Travel"
    assert res_over.risk_score == 4
    assert res_over.load_escalated is True
    assert "30,000 lb" in res_over.explanation


def test_load_escalation_40000_boundary():
    # Exactly 40,000 lb with 38 mph wind -> remains High (2)
    res_exact = evaluate_checkpoint_risk(38.0, 0.0, 0.0, load_weight_lbs=40000.0)
    assert res_exact.overall_risk == "High"
    assert res_exact.risk_score == 2
    assert res_exact.load_escalated is False

    # > 40,000 lb with 38 mph wind -> escalated to Severe (3)
    res_over = evaluate_checkpoint_risk(38.0, 0.0, 0.0, load_weight_lbs=40001.0)
    assert res_over.overall_risk == "Severe"
    assert res_over.risk_score == 3
    assert res_over.load_escalated is True
    assert "40,000 lb" in res_over.explanation


def test_load_rule_never_reduces_existing_higher_risk():
    # Wind 38 mph + load 45,000 lb -> Severe (3), but rain 1.2 in/hr -> No Travel (4)
    res = evaluate_checkpoint_risk(38.0, 1.2, 0.0, load_weight_lbs=45000.0)
    assert res.overall_risk == "No Travel"
    assert res.risk_score == 4


def test_missing_weather_returns_unknown():
    res = evaluate_checkpoint_risk(None, 0.0, 0.0, load_weight_lbs=25000.0, forecast_available=True)
    assert res.overall_risk == UNKNOWN_RISK
    assert res.risk_score is None

    res_unavail = evaluate_checkpoint_risk(10.0, 0.0, 0.0, load_weight_lbs=25000.0, forecast_available=False)
    assert res_unavail.overall_risk == UNKNOWN_RISK
    assert res_unavail.risk_score is None


def test_no_travel_not_hidden_by_missing_other_variable():
    res = evaluate_checkpoint_risk(60.0, None, 0.0, load_weight_lbs=20000.0, forecast_available=True)
    assert res.overall_risk == "No Travel"
    assert res.risk_score == 4

    res_load = evaluate_checkpoint_risk(48.0, None, None, load_weight_lbs=35000.0, forecast_available=True)
    assert res_load.overall_risk == "No Travel"
    assert res_load.risk_score == 4
    assert res_load.load_escalated is True
