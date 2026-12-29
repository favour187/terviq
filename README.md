# Terviq

Terviq helps people get care when the usual barriers get in the way: language, hearing, mobility, cost, or not knowing where to go. We built it for HackTheCare (Healthcare Access & Equity track). The demo runs on Abuja, Nigeria, and the data layer is set up so another city can be added with one more file.

**Live demo:** https://terviq.favprojects.workers.dev

Terviq does not diagnose or prescribe. It helps someone say what is happening, find a suitable place to go, and arrive prepared.

## What is in the app

- **Communicate:** picture board, body map, typed words, text-to-speech and speech-to-text where the browser supports them, and a short summary that a patient can hand to a clinic.
- **Find care:** pick a service, set the filters you need (wheelchair access, sign language, languages, price, distance), and see a ranked list with the reasons for each score. Essential needs act as gates, so a high score can't hide a missing one. If nothing fits, the app suggests the closest workable options.
- **Prices:** verified prices and estimates are shown separately. A price with no source is never treated as known.
- **Passport:** the patient's needs, preferences and consent settings. Emergency contacts are never shared.
- **Handover:** a patient sends a summary to a facility only after saying yes. Withdrawing consent cuts off the facility straight away.
- **Share links:** expire after 1 hour, 24 hours or 7 days, and can be revoked.
- **Prepare:** a checklist and questions to ask before a visit.
- **Journey:** timeline, referrals, appointments and reminders.
- **Caregiver:** a caregiver sees only what the patient has approved, scope by scope.
- **Provider and facility admin:** handovers, referrals, appointments, and service and accessibility details.
- **Equity:** service gaps and distance to the nearest facility, on real facility locations. Demand data is synthetic and labelled as such.
- **Platform admin:** users and the audit log. The log records who did what, never patient text.
- **Demo mode:** a guided walk through the app at `/demo`.

## Demo accounts

Password for all of them: `TerviqDemo2026!`

| Role | Email |
|---|---|
| Patient | amina@terviq.demo |
| Patient | chinedu@terviq.demo |
| Patient | grace@terviq.demo |
| Caregiver | caregiver@terviq.demo |
| Provider | provider@terviq.demo |
| Facility admin | facility.admin@terviq.demo |
| Platform admin | platform.admin@terviq.demo |

People, referrals and demand numbers are synthetic. Facility names and locations come from OpenStreetMap (ODbL, © OpenStreetMap contributors).

## Running it locally

You need Node 20 or newer.

```bash
npm install --legacy-peer-deps
cp .dev.vars.example .dev.vars        # put a long random string in TOKEN_SECRET
npm run db:migrate:local
npm run build
npm run worker:dev                    # http://127.0.0.1:8787
```

## Tests

```bash
npm run typecheck
npm test                              # 28 unit tests
npm run test:e2e                      # 27 API tests, needs the local server running
python3 tests/ui/smoke.py             # 83 browser checks, needs Playwright
```

The end-to-end suite changes data (it withdraws consent, for example), so run it against a freshly migrated local database, not the live one.

## Deploying

```bash
export CLOUDFLARE_API_TOKEN=...       # never commit this
npx wrangler d1 create terviq-db      # once
npm run db:migrate:remote
npx wrangler secret put TOKEN_SECRET
npm run deploy
```

The Worker serves the API under `/api` and the built app everywhere else. The database ID in `wrangler.toml` belongs to the Terviq D1 database on our account.

## Limits to know about

- Services are inferred from facility names and types until the facility confirms them.
- Most facilities have no price data yet, so affordability results mostly show "not verified".
- The Nigerian Pidgin phrases are drafts and need a native-speaker review.
- The underserved index on the equity page is a demonstration measure, not a validated one.
- Login has no rate limiting yet.
- Speech features depend on the browser.
- This is not a medical device. A clinician has to review any summary.

## Layout

```
shared/             matching, summaries, visit prep, catalogue, phrases, areas, facility data
worker/src/         API, auth, routes, database access
worker/migrations/  schema and seed data
src/                React app
scripts/            OpenStreetMap import and seed generator
tests/              unit, API and browser tests
```
