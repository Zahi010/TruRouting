from dataclasses import dataclass
from typing import Optional

RISK_LEVELS = {
    0: "Low",
    1: "Moderate",
    2: "High",
    3: "Severe",
    4: "No Travel",
}

RISK_SCORES = {v: k for k, v in RISK_LEVELS.items()}
UNKNOWN_RISK = "Unknown"


@dataclass(frozen=True)
class RiskEvaluation:
    overall_risk: str
    risk_score: Optional[int]
    wind_risk: str
    rain_risk: str
    snow_risk: str
    load_escalated: bool
    explanation: str


def classify_wind(wind_mph: Optional[float]) -> Optional[int]:
    if wind_mph is None:
        return None
    if wind_mph >= 55.0:
        return 4
    if wind_mph >= 45.0:
        return 3
    if wind_mph >= 35.0:
        return 2
    if wind_mph >= 25.0:
        return 1
    return 0


def classify_rain(rain_in_hr: Optional[float]) -> Optional[int]:
    if rain_in_hr is None:
        return None
    if rain_in_hr > 1.00:
        return 4
    if rain_in_hr >= 0.50:
        return 3
    if rain_in_hr >= 0.25:
        return 2
    if rain_in_hr >= 0.10:
        return 1
    return 0


def classify_snow(snow_in_hr: Optional[float]) -> Optional[int]:
    if snow_in_hr is None:
        return None
    if snow_in_hr > 3.0:
        return 4
    if snow_in_hr >= 2.0:
        return 3
    if snow_in_hr >= 1.0:
        return 2
    if snow_in_hr >= 0.5:
        return 1
    return 0


def evaluate_checkpoint_risk(
    wind_mph: Optional[float],
    rain_in_hr: Optional[float],
    snow_in_hr: Optional[float],
    load_weight_lbs: float,
    forecast_available: bool = True,
) -> RiskEvaluation:
    """
    Evaluate weather risk for a single checkpoint using deterministic thresholds
    and mandatory load-dependent escalation rules.
    """
    wind_score = classify_wind(wind_mph)
    rain_score = classify_rain(rain_in_hr)
    snow_score = classify_snow(snow_in_hr)

    # Check if any available variable already triggers No Travel (score 4)
    # so a known No Travel condition is never hidden by missing values in another variable.
    available_scores = [s for s in (wind_score, rain_score, snow_score) if s is not None]
    load_escalated = False
    escalation_reason = ""
    if wind_mph is not None and 45.0 <= wind_mph < 55.0 and load_weight_lbs > 30000.0:
        available_scores.append(4)
        load_escalated = True
        escalation_reason = (
            "Severe wind risk escalated to No Travel because the load exceeds 30,000 lb."
        )

    if 4 in available_scores:
        return RiskEvaluation(
            overall_risk=RISK_LEVELS[4],
            risk_score=4,
            wind_risk=RISK_LEVELS[wind_score] if wind_score is not None else UNKNOWN_RISK,
            rain_risk=RISK_LEVELS[rain_score] if rain_score is not None else UNKNOWN_RISK,
            snow_risk=RISK_LEVELS[snow_score] if snow_score is not None else UNKNOWN_RISK,
            load_escalated=load_escalated,
            explanation=escalation_reason
            or "No Travel risk triggered by extreme weather condition.",
        )

    if not forecast_available or wind_mph is None or rain_in_hr is None or snow_in_hr is None:
        return RiskEvaluation(
            overall_risk=UNKNOWN_RISK,
            risk_score=None,
            wind_risk=RISK_LEVELS[wind_score] if wind_score is not None else UNKNOWN_RISK,
            rain_risk=RISK_LEVELS[rain_score] if rain_score is not None else UNKNOWN_RISK,
            snow_risk=RISK_LEVELS[snow_score] if snow_score is not None else UNKNOWN_RISK,
            load_escalated=False,
            explanation="Weather forecast data is unavailable for this checkpoint time/location.",
        )

    assert wind_score is not None and rain_score is not None and snow_score is not None

    base_score = max(wind_score, rain_score, snow_score)
    final_score = base_score
    load_escalated = False
    escalation_reason = ""

    # Mandatory load rules (never reduce an existing higher risk)
    if 35.0 <= wind_mph < 45.0 and load_weight_lbs > 40000.0:
        if final_score < 3:
            final_score = 3
            load_escalated = True
            escalation_reason = (
                "High wind risk escalated to Severe because the load exceeds 40,000 lb."
            )

    drivers = []
    if wind_score == base_score and base_score > 0:
        drivers.append(f"wind {wind_mph:.1f} mph ({RISK_LEVELS[wind_score]})")
    if rain_score == base_score and base_score > 0:
        drivers.append(f"rain {rain_in_hr:.2f} in/hr ({RISK_LEVELS[rain_score]})")
    if snow_score == base_score and base_score > 0:
        drivers.append(f"snow {snow_in_hr:.2f} in/hr ({RISK_LEVELS[snow_score]})")

    if final_score == 0:
        explanation = (
            f"Low risk: wind {wind_mph:.1f} mph, rain {rain_in_hr:.2f} in/hr, "
            f"snow {snow_in_hr:.2f} in/hr are all within safe thresholds."
        )
    elif load_escalated:
        explanation = escalation_reason
    else:
        driver_text = ", ".join(drivers) if drivers else RISK_LEVELS[final_score]
        explanation = f"{RISK_LEVELS[final_score]} risk driven by {driver_text}."

    return RiskEvaluation(
        overall_risk=RISK_LEVELS[final_score],
        risk_score=final_score,
        wind_risk=RISK_LEVELS[wind_score],
        rain_risk=RISK_LEVELS[rain_score],
        snow_risk=RISK_LEVELS[snow_score],
        load_escalated=load_escalated,
        explanation=explanation,
    )
