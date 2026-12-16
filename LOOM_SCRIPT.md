# Loom Walkthrough Script (5–8 Minutes)

1. **Introduction (0:00–0:45):** Introduce Spotter Route Planner (assessment prototype) and the dark logistics dashboard layout.
2. **Trip Input & Autocomplete (0:45–1:30):** Enter Origin (Chicago, IL) and Destination (Denver, CO), select departure date/time, enter load weight (35,000 lb), and choose 50-mile checkpoint spacing.
3. **Route Generation & Comparison (1:30–2:45):** Click Analyze Routes. Show up to 3 alternative routes on MapLibre GL JS and in the Route Comparison panel.
4. **Checkpoint Inspection (2:45–3:45):** Click checkpoints along the route to inspect Milepost, ETA, Wind/Rain/Snow, Risk Badge, and Load Escalation explanation.
5. **Risk Engine & Recommendation (3:45–5:00):** Explain the deterministic thresholds, >30,000 lb / >40,000 lb load rules, and lexicographic recommendation priority (Severe miles -> High miles -> Avg risk -> Duration).
6. **Weather Heatmap & 0–48h Forecast Slider (5:00–6:15):** Scrub the 0–48h slider, toggle Play/Pause, and switch between Risk, Wind, Rain, and Snow overlays.
7. **Architecture & Testing (6:15–7:30):** Briefly highlight the modular Django services (`risk_engine.py`, `checkpoints.py`, `weather_provider.py`, `recommendation.py`), 35 Pytest tests, Vitest, and deployment readiness.
