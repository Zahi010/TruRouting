# Spotter Route Planner — Weather-Aware Truck Routing

> **Assessment Prototype Notice:** This application is a Full Stack Developer assessment prototype and is **not** a certified commercial navigation or transportation safety system.

## Overview

Spotter Route Planner is a weather-aware truck routing and risk intelligence dashboard built with **React + TypeScript + Vite + Tailwind CSS + MapLibre GL JS** on the frontend and **Django + Django REST Framework** on the backend.

It evaluates up to three genuine alternative driving routes between an origin and destination, samples weather checkpoints along actual route geometry at 10, 25, or 50-mile intervals, fetches hourly weather forecasts aligned to each checkpoint's estimated arrival time (ETA), applies deterministic weather and load-dependent risk escalation rules, recommends the safest eligible route, and renders an interactive 0–48 hour corridor weather heatmap.

## Technology Stack

- **Frontend:** React, TypeScript, Vite, Tailwind CSS, MapLibre GL JS, Lucide Icons, Vitest
- **Backend:** Python, Django, Django REST Framework, django-cors-headers, Gunicorn, WhiteNoise, Pytest
- **External APIs:**
  - **Geocoding:** Photon (Komoot) with Nominatim (OpenStreetMap) fallback
  - **Routing:** OSRM (`router.project-osrm.org`) with `alternatives=3` and perpendicular midpoint fallback
  - **Weather:** Open-Meteo (`api.open-meteo.com/v1/forecast`) batched hourly forecasts in UTC

## Risk Classification & Load Escalation

| Condition | Low (0) | Moderate (1) | High (2) | Severe (3) | No Travel (4) |
|---|---|---|---|---|---|
| Wind (mph) | `< 25` | `25–34.9` | `35–44.9` | `45–54.9` | `>= 55` |
| Rain (in/hr) | `< 0.10` | `0.10–0.24` | `0.25–0.49` | `0.50–1.00` | `> 1.00` |
| Snow (in/hr) | `< 0.5` | `0.5–0.99` | `1.0–1.99` | `2.0–3.0` | `> 3.0` |

### Mandatory Load Rules
- **Wind >= 55 mph:** No Travel for any load.
- **Wind >= 45 and < 55 mph with load > 30,000 lb:** Escalated to **No Travel**.
- **Wind >= 35 and < 45 mph with load > 40,000 lb:** Escalated to **Severe**.

## Route Recommendation Algorithm

Routes containing any `No Travel` segment are excluded. Eligible routes are ranked lexicographically by:
1. Fewest **Severe** miles
2. Fewest **High** miles
3. Lowest distance-weighted **average risk**
4. Shortest **travel duration**

## Local Installation & Running

### Backend
```bash
cd backend
python -m venv venv
.\venv\Scripts\activate
pip install -r requirements.txt
python manage.py runserver 127.0.0.1:8000
```

### Frontend
```bash
cd frontend
npm install
npm run dev
```

## Testing

- **Backend (Pytest):** `cd backend && .\venv\Scripts\pytest.exe -v` (41 tests covering wind/rain/snow thresholds, load escalation boundaries, snowfall unit parsing, detour/U-turn fallback validation, checkpoint spacing, aggregation, and recommendation priority)
- **Frontend (Vitest):** `cd frontend && npx vitest run` (2 tests)
- **Frontend Build:** `cd frontend && npm run build`

## Deployment

- **Backend (Render / Railway):**
  - Build command: `pip install -r requirements.txt && python manage.py collectstatic --noinput`
  - Start command: `gunicorn config.wsgi:application --bind 0.0.0.0:$PORT`
  - Set `DJANGO_SECRET_KEY`, `DJANGO_DEBUG=False`, `DJANGO_ALLOWED_HOSTS`, and `CORS_ALLOWED_ORIGINS`.
- **Frontend (Vercel):**
  - Root directory: `frontend`
  - Build command: `npm run build`, Output directory: `dist`
  - Set `VITE_API_BASE_URL` to the deployed backend `/api` URL.
