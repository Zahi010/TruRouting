from typing import Any


def recommend_route(routes: list[dict[str, Any]]) -> dict[str, Any]:
    """
    Select the safest eligible route using deterministic lexicographic ranking:
      1. Exclude routes with any No Travel miles.
      2. Prefer routes with complete weather coverage when available.
      3. Fewest Severe miles
      4. Fewest High miles
      5. Lowest distance-weighted average risk
      6. Shortest travel time
    """
    if not routes:
        return {
            "recommended_route_id": None,
            "all_unsafe": True,
            "reason": "No eligible route found under the current weather and load conditions. Consider adjusting departure time or route parameters.",
        }

    eligible = [r for r in routes if r["summary"]["no_travel_miles"] == 0]

    if not eligible:
        return {
            "recommended_route_id": None,
            "all_unsafe": True,
            "reason": (
                "No eligible route found under the current weather and load conditions. "
                "All evaluated routes contain No Travel segments. Consider adjusting departure time or route parameters."
            ),
        }

    # Prefer routes with complete forecast coverage if any exist
    fully_covered = [r for r in eligible if r["summary"]["forecast_coverage"] >= 1.0]
    pool = fully_covered if fully_covered else eligible

    ranked = sorted(
        pool,
        key=lambda r: (
            r["summary"]["severe_miles"],
            r["summary"]["high_miles"],
            r["summary"]["average_risk"],
            r["duration_seconds"],
            r["id"],
        ),
    )

    winner = ranked[0]
    w_sum = winner["summary"]
    others = [r for r in routes if r["id"] != winner["id"]]

    if w_sum["forecast_coverage"] < 1.0:
        coverage_note = (
            " Note: weather forecast coverage is incomplete, so this route cannot be confirmed fully safe."
        )
    else:
        coverage_note = ""

    if len(others) == 0:
        reason = f"{winner['id']} is the only eligible route.{coverage_note}"
    else:
        fastest = min(routes, key=lambda r: r["duration_seconds"])
        if fastest["id"] != winner["id"]:
            reason = (
                f"{winner['id']} is recommended because it avoids No Travel conditions and "
                f"minimizes severe ({w_sum['severe_miles']} mi) and high-risk ({w_sum['high_miles']} mi) "
                f"exposure (avg risk {w_sum['average_risk']:.2f}), despite requiring additional travel time "
                f"compared to {fastest['id']}.{coverage_note}"
            )
        else:
            reason = (
                f"{winner['id']} is recommended because it has the lowest severe ({w_sum['severe_miles']} mi) "
                f"and high-risk ({w_sum['high_miles']} mi) exposure with an average risk of "
                f"{w_sum['average_risk']:.2f}, and is also the fastest eligible option.{coverage_note}"
            )

    return {
        "recommended_route_id": winner["id"],
        "all_unsafe": False,
        "reason": reason,
    }
