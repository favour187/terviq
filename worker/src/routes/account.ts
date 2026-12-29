import { hashPassword, randomId, randomToken, sha256Hex, signToken, verifyPassword } from "../crypto";
import { audit, nowIso } from "../db";
import { HttpError, json, num, oneOf, readJson, str } from "../http";
import type { Env } from "../env";
import { requireUser } from "../auth";
import { distanceKm } from "../../../shared/matching";
import { rateLimit, clientIp } from "../ratelimit";
import { emailConfigured, sendEmail, appUrl } from "../email";

const TOKEN_TTL_S = 12 * 60 * 60;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const validEmail = (v: string) => {
  if (!EMAIL_RE.test(v)) throw new HttpError(422, "invalid_email", "Enter a valid email address.");
  return v;
};
const validPassword = (v: string) => {
  if (v.length < 10) throw new HttpError(422, "weak_password", "Use at least 10 characters for your password.");
  return v;
};

async function issueSession(env: Env, u: { id: string; role: string }) {
  return signToken({ sub: u.id, role: u.role, exp: Math.floor(Date.now() / 1000) + TOKEN_TTL_S }, env.TOKEN_SECRET);
}

// One-time link tokens. Only a hash is stored; the raw token only travels in the email link.
async function createToken(env: Env, userId: string, kind: "verify_email" | "reset_password", ttlS: number): Promise<string> {
  const raw = randomToken(32);
  const expires = new Date(Date.now() + ttlS * 1000).toISOString();
  await env.DB.prepare("INSERT INTO auth_tokens (token_hash, user_id, kind, expires_at, used_at, created_at) VALUES (?,?,?,?,NULL,?)")
    .bind(await sha256Hex(raw), userId, kind, expires, nowIso()).run();
  return raw;
}

async function consumeToken(env: Env, raw: string, kind: "verify_email" | "reset_password"): Promise<string> {
  const row = await env.DB.prepare("SELECT token_hash, user_id, expires_at, used_at FROM auth_tokens WHERE token_hash = ? AND kind = ?")
    .bind(await sha256Hex(raw), kind).first<{ token_hash: string; user_id: string; expires_at: string; used_at: string | null }>();
  if (!row || row.used_at || Date.parse(row.expires_at) < Date.now()) {
    throw new HttpError(422, "link_invalid", "This link has expired or was already used. Request a new one.");
  }
  await env.DB.prepare("UPDATE auth_tokens SET used_at = ? WHERE token_hash = ?").bind(nowIso(), row.token_hash).run();
  return row.user_id;
}

// Self sign-up for patients and caregivers. Facility and platform roles are created by administrators only.
export async function register(req: Request, env: Env): Promise<Response> {
  await rateLimit(env, `register:ip:${clientIp(req)}`, 10, 3600);
  const b = await readJson(req);
  const name = str(b.name, "name", 80);
  const email = validEmail(str(b.email, "email", 200).toLowerCase());
  const password = validPassword(str(b.password, "password", 200));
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
  // Verification email is sent when email is configured. Sign-up still succeeds if sending fails; the user can request it again.
  let verificationSent = false;
  if (emailConfigured(env)) {
    try {
      const raw = await createToken(env, id, "verify_email", 3 * 24 * 3600);
      await sendEmail(env, email, "Confirm your Terviq email",
        `Hello ${name},\n\nConfirm your email address for Terviq:\n${appUrl(env)}/verify-email?token=${raw}\n\nThe link works for 3 days. If you did not create this account, ignore this email.\n\nTerviq helps you find and prepare for care. It does not give medical advice.`);
      verificationSent = true;
    } catch {
      verificationSent = false;
    }
  }
  await audit(env, { id, role }, "register", "user", id);
  const token = await issueSession(env, { id, role });
  return json({
    token,
    expiresInSeconds: TOKEN_TTL_S,
    verificationSent,
    user: { id, email, name, role, facilityId: null, isDemo: false },
  }, 201);
}

// Account status for banners: is the email confirmed, and can email be sent on this site.
export async function accountStatus(req: Request, env: Env): Promise<Response> {
  const u = await requireUser(req, env);
  const row = await env.DB.prepare("SELECT email_verified_at FROM users WHERE id = ?").bind(u.id).first<{ email_verified_at: string | null }>();
  return json({ emailVerified: Boolean(row?.email_verified_at), emailConfigured: emailConfigured(env), isDemo: u.isDemo });
}

export async function requestVerification(req: Request, env: Env): Promise<Response> {
  const u = await requireUser(req, env);
  await rateLimit(env, `verify:user:${u.id}`, 5, 3600);
  const row = await env.DB.prepare("SELECT email_verified_at FROM users WHERE id = ?").bind(u.id).first<{ email_verified_at: string | null }>();
  if (row?.email_verified_at) return json({ ok: true, message: "Your email is already confirmed." });
  const raw = await createToken(env, u.id, "verify_email", 3 * 24 * 3600);
  await sendEmail(env, u.email, "Confirm your Terviq email",
    `Hello ${u.name},\n\nConfirm your email address for Terviq:\n${appUrl(env)}/verify-email?token=${raw}\n\nThe link works for 3 days. If you did not ask for this, ignore this email.`);
  return json({ ok: true, message: "We sent a confirmation link to your email." });
}

export async function confirmVerification(req: Request, env: Env): Promise<Response> {
  const b = await readJson(req);
  const raw = str(b.token, "token", 200);
  const userId = await consumeToken(env, raw, "verify_email");
  await env.DB.prepare("UPDATE users SET email_verified_at = ? WHERE id = ?").bind(nowIso(), userId).run();
  await audit(env, { id: userId }, "verify_email", "user", userId);
  return json({ ok: true, message: "Your email is confirmed. Thank you." });
}

// Always answers the same way, so the form cannot be used to find out which emails have accounts.
export async function requestReset(req: Request, env: Env): Promise<Response> {
  const b = await readJson(req);
  const email = str(b.email, "email", 200).toLowerCase();
  await rateLimit(env, `reset:ip:${clientIp(req)}`, 10, 3600);
  await rateLimit(env, `reset:email:${email}`, 5, 3600);
  if (!emailConfigured(env)) {
    throw new HttpError(503, "email_not_configured", "Password reset by email is not set up for this site yet. Please contact the Terviq team.");
  }
  const row = await env.DB.prepare("SELECT id, name, is_demo FROM users WHERE email = ?").bind(email).first<{ id: string; name: string; is_demo: number }>();
  if (row && row.is_demo !== 1) {
    const raw = await createToken(env, row.id, "reset_password", 3600);
    await sendEmail(env, email, "Reset your Terviq password",
      `Hello ${row.name},\n\nUse this link to choose a new password. It works for one hour:\n${appUrl(env)}/reset-password?token=${raw}\n\nIf you did not ask for this, you can ignore this email. Your password will not change.`);
  }
  return json({ ok: true, message: "If an account exists for this email, we have sent reset instructions." });
}

export async function confirmReset(req: Request, env: Env): Promise<Response> {
  const b = await readJson(req);
  const raw = str(b.token, "token", 200);
  const password = validPassword(str(b.password, "password", 200));
  const userId = await consumeToken(env, raw, "reset_password");
  const now = nowIso();
  await env.DB.prepare("UPDATE users SET password_hash = ?, password_changed_at = ? WHERE id = ?").bind(await hashPassword(password), now, userId).run();
  // Invalidate any other reset links for this account.
  await env.DB.prepare("UPDATE auth_tokens SET used_at = ? WHERE user_id = ? AND kind = 'reset_password' AND used_at IS NULL").bind(now, userId).run();
  await audit(env, { id: userId }, "reset_password", "user", userId);
  return json({ ok: true, message: "Your password is changed. Sign in with the new one." });
}

export async function changePassword(req: Request, env: Env): Promise<Response> {
  const u = await requireUser(req, env);
  const b = await readJson(req);
  const current = str(b.currentPassword, "currentPassword", 200);
  const next = validPassword(str(b.newPassword, "newPassword", 200));
  if (u.isDemo) throw new HttpError(403, "demo_account", "Demo accounts cannot change their password.");
  await rateLimit(env, `changepw:user:${u.id}`, 10, 3600);
  const row = await env.DB.prepare("SELECT password_hash FROM users WHERE id = ?").bind(u.id).first<{ password_hash: string }>();
  if (!row || !(await verifyPassword(current, row.password_hash))) throw new HttpError(401, "invalid_credentials", "Your current password is not correct.");
  const now = nowIso();
  await env.DB.prepare("UPDATE users SET password_hash = ?, password_changed_at = ? WHERE id = ?").bind(await hashPassword(next), now, u.id).run();
  const token = await issueSession(env, { id: u.id, role: u.role });
  await audit(env, { id: u.id, role: u.role }, "change_password", "user", u.id);
  return json({ ok: true, token, message: "Password changed. Other devices are signed out." });
}

// Deletes the account and, through foreign-key cascades, the profile, care plan, reminders, links and records tied to it.
export async function deleteAccount(req: Request, env: Env): Promise<Response> {
  const u = await requireUser(req, env);
  if (u.isDemo) throw new HttpError(403, "demo_account", "Demo accounts cannot be deleted.");
  if (u.role !== "patient" && u.role !== "caregiver") throw new HttpError(403, "forbidden", "Staff accounts are removed by an administrator.");
  const b = await readJson(req);
  const password = str(b.password, "password", 200);
  await rateLimit(env, `delete:user:${u.id}`, 5, 3600);
  const row = await env.DB.prepare("SELECT password_hash FROM users WHERE id = ?").bind(u.id).first<{ password_hash: string }>();
  if (!row || !(await verifyPassword(password, row.password_hash))) throw new HttpError(401, "invalid_credentials", "Your password is not correct.");
  // Audit keeps the event without the personal details.
  await audit(env, { role: u.role }, "delete_account", "user", "deleted");
  await env.DB.prepare("DELETE FROM users WHERE id = ?").bind(u.id).run();
  return json({ ok: true, message: "Your account and its information are deleted." });
}

// ---------- Nearby pharmacies and hospitals ----------

interface NearbyItem { id: string; name: string; address: string; lat: number; lng: number; distanceKm: number; openNow: boolean | null; rating: number | null; phone: string | null; mapsUrl: string | null; status: string | null; }
const OVERPASS = ["https://overpass.openstreetmap.fr/api/interpreter", "https://overpass-api.de/api/interpreter"];
const CACHE_TTL_MS = 60 * 60 * 1000;

async function osmNearby(env: Env, lat: number, lng: number, type: "pharmacy" | "hospital", radiusM: number): Promise<{ results: NearbyItem[]; cached: boolean; fetchedAt: string }> {
  const key = `osm:${type}:${lat.toFixed(3)}:${lng.toFixed(3)}:${radiusM}`;
  const hit = await env.DB.prepare("SELECT payload_json, fetched_at FROM nearby_cache WHERE cache_key = ?").bind(key).first<{ payload_json: string; fetched_at: string }>();
  if (hit && Date.parse(hit.fetched_at) > Date.now() - CACHE_TTL_MS) {
    return { results: JSON.parse(hit.payload_json) as NearbyItem[], cached: true, fetchedAt: hit.fetched_at };
  }
  const amenity = type === "pharmacy" ? "pharmacy" : "hospital";
  const ql = `[out:json][timeout:20];(nwr(around:${radiusM},${lat},${lng})["amenity"="${amenity}"];);out center tags 80;`;
  type OverpassEl = { type: string; id: number; lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Record<string, string> };
  let data = null as { elements?: OverpassEl[] } | null;
  for (const url of OVERPASS) {
    try {
      const res = await fetch(url, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", "user-agent": "Terviq/1.0 (health access app)" }, body: "data=" + encodeURIComponent(ql), signal: AbortSignal.timeout(12000) });
      if (res.ok) { data = (await res.json()) as { elements?: OverpassEl[] }; break; }
    } catch {
      // try the next mirror
    }
  }
  if (!data) throw new HttpError(502, "map_data_unavailable", "The map data service is not responding right now. Try again in a few minutes.");
  const results: NearbyItem[] = (data.elements ?? []).flatMap((e) => {
    const la = e.lat ?? e.center?.lat;
    const lo = e.lon ?? e.center?.lon;
    if (la === undefined || lo === undefined) return [];
    const t = e.tags ?? {};
    const addr = t["addr:full"] || [t["addr:housenumber"], t["addr:street"], t["addr:suburb"] || t["addr:neighbourhood"], t["addr:city"]].filter(Boolean).join(", ");
    return [{
      id: `${e.type}/${e.id}`,
      name: t.name || (type === "pharmacy" ? "Unnamed pharmacy" : "Unnamed hospital"),
      address: addr || "Address not recorded",
      lat: la, lng: lo,
      distanceKm: Math.round(distanceKm(lat, lng, la, lo) * 10) / 10,
      openNow: null,
      rating: null,
      phone: t.phone || t["contact:phone"] || null,
      mapsUrl: `https://www.openstreetmap.org/${e.type}/${e.id}`,
      status: null,
    }];
  }).sort((a, b) => a.distanceKm - b.distanceKm);
  const fetchedAt = nowIso();
  await env.DB.prepare("INSERT INTO nearby_cache (cache_key, payload_json, fetched_at) VALUES (?,?,?) ON CONFLICT(cache_key) DO UPDATE SET payload_json = excluded.payload_json, fetched_at = excluded.fetched_at")
    .bind(key, JSON.stringify(results), fetchedAt).run();
  return { results, cached: false, fetchedAt };
}

const GOOGLE_FIELDS = [
  "places.id", "places.displayName", "places.formattedAddress", "places.location", "places.internationalPhoneNumber",
  "places.regularOpeningHours.openNow", "places.rating", "places.googleMapsUri", "places.businessStatus",
].join(",");

async function googleNearby(env: Env, lat: number, lng: number, type: "pharmacy" | "hospital", radiusM: number): Promise<NearbyItem[]> {
  let res: Response;
  try {
    res = await fetch("https://places.googleapis.com/v1/places:searchNearby", {
      method: "POST",
      headers: { "content-type": "application/json", "X-Goog-Api-Key": env.GOOGLE_PLACES_API_KEY as string, "X-Goog-FieldMask": GOOGLE_FIELDS },
      body: JSON.stringify({
        includedTypes: [type], maxResultCount: 12, rankPreference: "DISTANCE", languageCode: "en",
        locationRestriction: { circle: { center: { latitude: lat, longitude: lng }, radius: radiusM } },
      }),
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    throw new HttpError(502, "places_unreachable", "Nearby search timed out. Try again in a moment.");
  }
  if (!res.ok) throw new HttpError(502, "places_error", "Google nearby search is unavailable right now. Try the OpenStreetMap source.");
  const data = (await res.json()) as { places?: Array<{ id: string; displayName?: { text?: string }; formattedAddress?: string; location?: { latitude: number; longitude: number }; internationalPhoneNumber?: string; regularOpeningHours?: { openNow?: boolean }; rating?: number; googleMapsUri?: string; businessStatus?: string }> };
  return (data.places ?? []).filter((p) => p.location).map((p) => ({
    id: p.id, name: p.displayName?.text ?? "Unnamed place", address: p.formattedAddress ?? "",
    lat: p.location!.latitude, lng: p.location!.longitude,
    distanceKm: Math.round(distanceKm(lat, lng, p.location!.latitude, p.location!.longitude) * 10) / 10,
    openNow: p.regularOpeningHours?.openNow ?? null, rating: p.rating ?? null,
    phone: p.internationalPhoneNumber ?? null, mapsUrl: p.googleMapsUri ?? null, status: p.businessStatus ?? null,
  })).sort((a, b) => a.distanceKm - b.distanceKm);
}

export async function nearby(req: Request, url: URL, env: Env): Promise<Response> {
  const u = await requireUser(req, env);
  await rateLimit(env, `nearby:user:${u.id}`, 60, 3600);
  const lat = num(url.searchParams.get("lat"), "lat", -90, 90) as number;
  const lng = num(url.searchParams.get("lng"), "lng", -180, 180) as number;
  const type = oneOf(url.searchParams.get("type") ?? "pharmacy", "type", ["pharmacy", "hospital"] as const);
  const radiusM = Math.round(num(url.searchParams.get("radiusM") ?? "5000", "radiusM", 500, 20000) as number);
  const source = oneOf(url.searchParams.get("source") ?? "osm", "source", ["osm", "google"] as const);

  if (source === "google") {
    if (!env.GOOGLE_PLACES_API_KEY) {
      return json({ error: { code: "not_configured", message: "Google Places is not connected for this site yet. Choose OpenStreetMap, which needs no key." } }, 503);
    }
    const results = await googleNearby(env, lat, lng, type, radiusM);
    return json({ source: "Google Places", attribution: "Powered by Google", type, radiusM, results, fetchedAt: nowIso(), cached: false }, 200, { "cache-control": "no-store" });
  }
  const osm = await osmNearby(env, lat, lng, type, radiusM);
  return json({ source: "OpenStreetMap", attribution: "Map data © OpenStreetMap contributors (ODbL). Opening hours and phone numbers come from volunteer mapping and may be out of date.", type, radiusM, results: osm.results, fetchedAt: osm.fetchedAt, cached: osm.cached }, 200);
}
