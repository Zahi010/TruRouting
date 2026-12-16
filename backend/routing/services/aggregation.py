from typing import Any
from routing.services.risk_engine import RISK_LEVELS, UNKNOWN_RISK


def aggregate_route_risk(
    checkpoints: list[dict[str, Any]],
    total_distance_miles: float,
) -> dict[str, Any]:
    """
    Aggregate checkpoint risks into distance-weighted route metrics using
    conservative adjacent-checkpoint maximum for each segment.
    """
    miles_by_risk = {
        "Low": 0.0,
        "Moderate": 0.0,
        "High": 0.0,
        "Severe": 0.0,
        "No Travel": 0.0,
        "Unknown": 0.0,
    }

    if not checkpoints:
        return {
            "low_miles": 0.0,
            "moderate_miles": 0.0,
            "high_miles": 0.0,
            "severe_miles": 0.0,
            "no_travel_miles": 0.0,
            "unknown_miles": round(total_distance_miles, 2),
            "average_risk": 0.0,
            "max_risk": UNKNOWN_RISK,
            "checkpoint_count": 0,
            "forecast_coverage": 0.0,
        }

    known_weighted_sum = 0.0
    known_miles = 0.0
    max_score = -1
    has_unknown = False

    if len(checkpoints) == 1:
        cp = checkpoints[0]
        risk = cp.get("overall_risk", UNKNOWN_RISK)
        miles_by_risk[risk] = total_distance_miles
        if cp.get("risk_score") is not None:
            known_weighted_sum = cp["risk_score"] * total_distance_miles
            known_miles = total_distance_miles
            max_score = cp["risk_score"]
        else:
            has_unknown = True
    else:
        for i in range(len(checkpoints) - 1):
            c1 = checkpoints[i]
            c2 = checkpoints[i + 1]
            seg_miles = max(0.0, float(c2["mile"]) - float(c1["mile"]))
            s1 = c1.get("risk_score")
            s2 = c2.get("risk_score")

            if s1 is None or s2 is None:
                miles_by_risk[UNKNOWN_RISK] += seg_miles
                has_unknown = True
            else:
                seg_score = max(s1, s2)
                seg_label = RISK_LEVELS[seg_score]
                miles_by_risk[seg_label] += seg_miles
                known_weighted_sum += seg_score * seg_miles
                known_miles += seg_miles
                if seg_score > max_score:
                    max_score = seg_score

    if total_distance_miles > 0:
        coverage = max(0.0, min(1.0, (total_distance_miles - miles_by_risk[UNKNOWN_RISK]) / total_distance_miles))
    else:
        available_count = sum(1 for cp in checkpoints if cp.get("forecast_available"))
        coverage = available_count / len(checkpoints)
    avg_risk = (known_weighted_sum / known_miles) if known_miles > 0 else 0.0
    max_risk_label = RISK_LEVELS[max_score] if max_score >= 0 else UNKNOWN_RISK
    if has_unknown and max_score < 0:
        max_risk_label = UNKNOWN_RISK

    return {
        "low_miles": round(miles_by_risk["Low"], 2),
        "moderate_miles": round(miles_by_risk["Moderate"], 2),
        "high_miles": round(miles_by_risk["High"], 2),
        "severe_miles": round(miles_by_risk["Severe"], 2),
        "no_travel_miles": round(miles_by_risk["No Travel"], 2),
        "unknown_miles": round(miles_by_risk["Unknown"], 2),
        "average_risk": round(avg_risk, 3),
        "max_risk": max_risk_label,
        "checkpoint_count": len(checkpoints),
        "forecast_coverage": round(coverage, 3),
    }
