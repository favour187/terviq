# Terviq

**Making healthcare easier to find, explain, and navigate — wherever you are.**

Terviq is a healthcare access and patient-communication web app. It brings facility discovery, visit preparation, a 3D body map, maternal and child health planning, preventive-care reminders, and care coordination into one place.

- **Live app:** https://terviq.favprojects.workers.dev
- **Source code:** https://github.com/favour187/terviq

> Terviq is a navigation and communication aid. It does not diagnose conditions, prescribe treatment, or replace a qualified health professional.

## For reviewers

You can explore the live app using the available demo accounts. Demo accounts use fictional people and are intended for trying the product; they cannot be deleted.

Suggested review path:

1. Open **Find Care** and search the currently supported areas.
2. Open the **3D body map**, select an area, and explore the symptom details and list alternative.
3. Explore the maternal, child, and prevention planning tools.
4. Open **Talk With Your Clinic** to see how a person can prepare information to communicate with a clinic.
5. Review the **Care Journey** and accessibility settings.

Some capabilities depend on configured third-party services or supported geographic data. The sections below identify current limitations.

## Features

### Find care
- Facility discovery and ranking based on available service information, essential needs, and distance.
- Current searchable coverage: Abuja, Nigeria, and Greater Accra, Ghana.
- Other countries show an availability message rather than implying full coverage.
- Nearby hospitals and pharmacies are sourced from OpenStreetMap and sorted by distance.
- Facility attributes may be inferred from map tags and should be confirmed directly with the facility.

### Explain a health concern
- Interactive 3D body and organ views.
- A list-based alternative to the 3D view.
- Record the selected body area, severity, duration, and symptoms.
- Dark theme support.

### Maternal, child, and preventive care
- Planning tools for maternal and child care, plus preventive-care schedules.
- These are reference schedules, not personalised medical instructions. Confirm the appropriate schedule with a qualified clinician or local health authority.

### Communication and care continuity
- Prepare information to share with a clinic using the available communication tools.
- Keep care-related steps, appointments, and reminders together in the app.

### Accessibility and account controls
- Text-size controls, high contrast, light and dark themes, reduced motion, and low-bandwidth mode.
- Country and time-zone settings.
- Account management, including password changes and account deletion.

## Current limitations

This section is intentionally explicit so reviewers can distinguish implemented functionality from planned work.

- Facility coverage is currently limited to Abuja and Greater Accra for the searchable directory. Other locations may not return the same level of service.
- OpenStreetMap data can be incomplete, outdated, or incorrectly tagged. A listing does not verify a facility's quality, opening hours, services, or availability.
- Email confirmation and password-reset flows are implemented but require a configured mail provider and sender details before email can be sent.
- Google Places integration is optional and requires a paid API key; nearby search currently uses OpenStreetMap.
- Data export is not implemented.
- The privacy notice and terms are drafts and require legal review before a public launch. The contact address is currently a placeholder.
- The AI wording option for summaries requires its optional API key; core app functionality should not be described as dependent on it.

## Technology

- **Frontend:** React, Vite, Tailwind CSS, MapLibre GL, React Three Fiber.
- **Backend:** Cloudflare Workers.
- **Database:** Cloudflare D1.
- **Facility and map data:** OpenStreetMap through Overpass API.
- **3D visualisation:** Three.js / React Three Fiber.

## Local development

### Requirements
- Node.js and npm
- Python 3 for the included API and browser test scripts
- Cloudflare Wrangler for local Worker and D1 development

### Install and run

```bash
npm install --legacy-peer-deps

# Run the frontend
npm run dev

# In a separate terminal, run the API worker
npm run worker:dev

# Apply local database migrations
npm run db:migrate:local
```

### Checks

```bash
npm run typecheck
npm test
python3 tests/api/accounts_live.py
python3 tests/ui/smoke.py
```

For browser tests, set `TERVIQ_URL` to the app URL being tested. Additional browser journeys are in `tests/ui/`, including `journeys.py`, `guide3d.py`, `ghana_mobile.py`, and `signup.py`.

The `signup.py` test creates accounts using `@example.com` addresses; delete those test accounts afterwards where applicable.

## Configuration and secrets

Set Worker secrets with Wrangler where required:

| Secret | Purpose | Required |
| --- | --- | --- |
| `TOKEN_SECRET` | Session signing | Yes |
| `RESEND_API_KEY` | Verification and password-reset email | For outbound email |
| `EMAIL_FROM` | Sender address | For outbound email |
| `GOOGLE_PLACES_API_KEY` | Optional Google Places source | No; paid service |
| `GEMINI_API_KEY` | Optional AI wording in summaries | No |

Never commit API keys, tokens, database credentials, or other secrets to the repository.

## Data, privacy, and safety

- OpenStreetMap data is made available under the Open Database License (ODbL). Attribute OpenStreetMap and its contributors when using the data; the app displays attribution.
- Facility information should be independently confirmed with the facility or a qualified health worker.
- Maternal, child, and preventive schedules are references only and should be checked against current local guidance.
- Do not use Terviq as an emergency service. In an emergency, contact local emergency services or go to the nearest appropriate emergency facility.
- Demo accounts use fictional data. Do not enter real patient-identifiable or sensitive health information when evaluating the demo.
- The privacy notice and terms are drafts, not legal advice or a substitute for a completed privacy and security review.

## Project direction

Next priorities are to improve facility-data coverage and verification, complete and review the privacy and terms documents, configure reliable account emails, and test the communication and care-planning flows with users and healthcare professionals.