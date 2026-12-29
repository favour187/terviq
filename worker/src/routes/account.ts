import { hashPassword, randomId, signToken } from "../crypto";
import { audit, nowIso } from "../db";
import { HttpError, json, num, oneOf, readJson, str } from "../http";
import type { Env } from "../env";
import { requireUser } from "../auth";
import { distanceKm } from "../../../shared/matching";

const TOKEN_TTL_S = 12 * 60 * 60;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// Self sign-up for patients and caregivers. Facility and platform roles are created by administrators only.
export async function register(req: Request, env: Env): Promise<Response> {
  const b = await readJson(req);
  const name = str(b.name, "name", 80);
  const email = str(b.email, "email", 200).toLowerCase();
  if (!EMAIL_RE.test(email)) throw new HttpError(422, "invalid_email", "Enter a valid email address.");
  const password = str(b.password, "password", 200);
  if (password.length < 10) throw new HttpError(422, "weak_password", "Use at least 10 characters for your password.");
  const role = oneOf(b.role, "role", ["patient", "caregiver"] as const);
  if (b.consent !== true) throw new HttpError(422, "consent_required", "Please accept the privacy notice to create an account.");

  const exists = await env.DB.prepare("SELECT id FROM users WHERE email = ?").bind(email).first();
  if (exists) throw new HttpError(409, "email_in_use", "An account with this email already exists. Sign in instead.");

  const id = randomId("u");
  const createdAt = nowIso();
  await env.DB.prepare("INSERT INTO users (id, email, name, role, password_hash, facility_id, is_demo, created_at) VALUES (?,?,?,?,?,NULL,0,?)")
    .bind(id, email, name, role, await hashPassword(password), createdAt).run();
  if (role === "patient") {
    await env.DB.prepare(`INSERT INTO patient_profiles (user_id, communication_json, accessibility_json, health_json, emergency_json, languages_json, budget_ngn, location_lat, location_lng, updated_at)
      VALUES (?,?,?,?,?,?,NULL,NULL,NULL,?)`).bind(
      id,
      JSON.stringify({ preferred: ["write"], notes: "", speechRate: "normal" }),
      JSON.stringify({ wheelchair: false, lowVision: false, signLanguage: false, needsCompanion: false }),
      JSON.stringify({ summary: "", allergies: "", medications: "" }),
      JSON.stringify({ name: "", phone: "", relationship: "" }),
      JSON.stringify(["en"]),
      createdAt,
    ).run();
  }
  await audit(env, { id, role }, "register", "user", id);
  const token = await signToken({ sub: id, role, exp: Math.floor(Date.now() / 1000) + TOKEN_TTL_S }, env.TOKEN_SECRET);
  return json({
    token,
    expiresInSeconds: TOKEN_TTL_S,
    user: { id, email, name, role, facilityId: null, isDemo: false },
  }, 201);
}

// Nearby pharmacies or hospitals from Google Places (New). Results are returned live and never stored.
const FIELDS = [
  "places.id", "places.displayName", "places.formattedAddress", "places.location", "places.internationalPhoneNumber",
  "places.regularOpeningHours.openNow", "places.rating", "places.googleMapsUri", "places.businessStatus",
].join(",");

interface GooglePlace {
  id: string;
  displayName?: { text?: string };
  formattedAddress?: string;
  location?: { latitude: number; longitude: number };
  internationalPhoneNumber?: string;
  regularOpeningHours?: { openNow?: boolean };
  rating?: number;
  googleMapsUri?: string;
  businessStatus?: string;
}

export async function nearby(req: Request, url: URL, env: Env): Promise<Response> {
  await requireUser(req, env);
  const lat = num(url.searchParams.get("lat"), "lat", -90, 90) as number;
  const lng = num(url.searchParams.get("lng"), "lng", -180, 180) as number;
  const type = oneOf(url.searchParams.get("type") ?? "pharmacy", "type", ["pharmacy", "hospital"] as const);
  const radiusM = Math.round(num(url.searchParams.get("radiusM") ?? "5000", "radiusM", 500, 20000) as number);

  if (!env.GOOGLE_PLACES_API_KEY) {
    return json({ error: { code: "not_configured", message: "Nearby search from Google is not connected for this site yet. Use the facility list instead." } }, 503);
  }

  let res: Response;
  try {
    res = await fetch("https://places.googleapis.com/v1/places:searchNearby", {
      method: "POST",
      headers: { "content-type": "application/json", "X-Goog-Api-Key": env.GOOGLE_PLACES_API_KEY, "X-Goog-FieldMask": FIELDS },
      body: JSON.stringify({
        includedTypes: [type],
        maxResultCount: 12,
        rankPreference: "DISTANCE",
        languageCode: "en",
        locationRestriction: { circle: { center: { latitude: lat, longitude: lng }, radius: radiusM } },
      }),
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    throw new HttpError(502, "places_unreachable", "Nearby search timed out. Try again in a moment.");
  }
  if (!res.ok) throw new HttpError(502, "places_error", "Nearby search is unavailable right now. Try again later.");

  const data = (await res.json()) as { places?: GooglePlace[] };
  const results = (data.places ?? [])
    .filter((p) => p.location)
    .map((p) => ({
      id: p.id,
      name: p.displayName?.text ?? "Unnamed place",
      address: p.formattedAddress ?? "",
      lat: p.location!.latitude,
      lng: p.location!.longitude,
      distanceKm: Math.round(distanceKm(lat, lng, p.location!.latitude, p.location!.longitude) * 10) / 10,
      openNow: p.regularOpeningHours?.openNow ?? null,
      rating: p.rating ?? null,
      phone: p.internationalPhoneNumber ?? null,
      mapsUrl: p.googleMapsUri ?? null,
      status: p.businessStatus ?? null,
    }))
    .sort((a, b) => a.distanceKm - b.distanceKm);

  return json({ source: "Google Places", attribution: "Powered by Google", type, radiusM, results, fetchedAt: nowIso() }, 200, { "cache-control": "no-store" });
}
