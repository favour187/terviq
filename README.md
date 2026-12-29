# Terviq

Healthcare access for everyone: find care that fits your needs, prepare for a visit, follow maternal, child and preventive care, and show where it hurts on a 3D body map.

## What is in the app

- **Overview**: your next step, quick actions, upcoming care, appointments, reminders and sharing consent.
- **Find care**: ranks facilities by essential needs (wheelchair access, sign language, language, distance, cost). Nigeria (Abuja dataset) is searchable. Other countries show an honest "data not available" state until a verified source is loaded.
- **Body map**: 3D body and organ views with a list alternative; records area, severity, duration and symptoms.
- **Maternal, child and prevention**: schedules are reference only and must be confirmed by a clinician or local health authority.
- **Settings**: text size, high contrast, light or dark theme, reduced motion, low-bandwidth mode and country.

## Clinical content

- ANC contacts follow WHO 2016 guidance (12, 20, 26, 30, 34, 36, 38, 40 weeks).
- Postnatal checks: 1 day, 3 days, 7 days and 6 weeks.
- Immunisation follows NPHCDA and Paediatric Association of Nigeria schedules. Sources differ on some items, so every date is labelled for confirmation by a clinician.
- Emergency numbers must be confirmed locally before use.

## Currency

Prices are shown only as labels from their source. Terviq does not convert currencies.

## Stack

React + Vite + Tailwind (frontend), Cloudflare Worker + D1 (API and data), MapLibre GL (maps), React Three Fiber (3D body).

## Development

```bash
npm install --legacy-peer-deps
npm run dev            # frontend
npm run worker:dev     # API on :8787
npm run db:migrate:local
npm run typecheck
npm test               # unit tests (vitest)
```

Browser checks live in `tests/ui/` (`smoke.py`, `journeys.py`, `guide3d.py`).

## Data and licences

Facility data is from OpenStreetMap (ODbL © OpenStreetMap contributors), recorded per facility with its source.

## Not medical advice

Terviq helps you find and prepare for care. It does not diagnose or replace a clinician. In an emergency, call your local emergency number.
