# Terviq

Healthcare access for everyone. Find care that fits your needs, prepare for a visit, follow maternal, child and preventive care, and show where it hurts on a 3D body map.

Live: https://terviq.favprojects.workers.dev

## What works

- **Sign up and sign in.** Patients and caregivers create their own account. Sign-in and sign-up are rate limited. Change password signs out other devices. Account deletion removes your profile, care plan and linked records.
- **Overview.** Next step, quick actions, upcoming care, appointments, reminders, and a banner if your email is not yet confirmed.
- **Find care.** Ranks facilities by essential needs (wheelchair access, sign language, language, distance). Searchable: Nigeria (Abuja) and Ghana (Greater Accra). Other countries show a clear "not available yet" message.
- **Nearby pharmacies and hospitals.** Live from OpenStreetMap (free, no key), sorted by distance. A link opens the same search in Google Maps.
- **3D body map.** Body and organ views with a list alternative. Records area, severity, duration and symptoms. Dark theme supported.
- **Maternal, child and prevention plans.** Reference schedules only. Must be confirmed by a clinician or local health authority.
- **Settings.** Text size, high contrast, light or dark theme, reduced motion, low-bandwidth mode, country and time zone, and your account.
- **Privacy notice and terms.** Drafts. They need a legal review before public launch.

## Not finished

- **Email confirmation and password reset** are built but need a mail provider key (Resend has a free tier) before they can send email.
- **Google Places** results inside the app need a paid key, so the app uses OpenStreetMap instead.
- **Data export** is not built.
- Only the Overview has a bespoke redesign. Other pages share the same palette and components.
- The privacy notice and terms are not reviewed by a lawyer, and the contact address is a placeholder.

## Stack (all free tiers)

- Frontend: React, Vite, Tailwind, MapLibre GL, React Three Fiber.
- Backend: Cloudflare Worker and D1 database.
- Map data: OpenStreetMap via Overpass (ODbL). Contributors must be credited, and the app shows this.

## Secrets (set with `wrangler secret put`)

| Name | Needed for | Required |
| --- | --- | --- |
| `TOKEN_SECRET` | Signing sessions | Yes |
| `RESEND_API_KEY` | Verification and reset email | For email |
| `EMAIL_FROM` | Sender address for email | For email |
| `GOOGLE_PLACES_API_KEY` | Google source for nearby search | Optional, paid |
| `GEMINI_API_KEY` | AI wording in summaries | Optional |

Never commit secrets.

## Development

```bash
npm install --legacy-peer-deps
npm run dev                  # frontend
npm run worker:dev           # API on :8787
npm run db:migrate:local     # apply migrations locally
npm run typecheck
npm test                     # unit tests (vitest)
python3 tests/api/accounts_live.py    # live account and nearby API checks
python3 tests/ui/smoke.py             # browser checks (set TERVIQ_URL)
```

Browser tests are in `tests/ui/` (`smoke.py`, `journeys.py`, `guide3d.py`, `ghana_mobile.py`, `signup.py`). Accounts created by `signup.py` use `@example.com` addresses and should be deleted afterwards.

## Data and safety

- Facility data: OpenStreetMap (ODbL). Services are inferred from names and tags and marked as inferred. Confirm details by phone.
- Demo accounts use made-up people. They are for trying the app and cannot be deleted.
- Terviq helps you find and prepare for care. It does not diagnose or replace a clinician. In an emergency, call your local emergency number first.
- Prices are shown only as labels from their source. There is no currency conversion.
