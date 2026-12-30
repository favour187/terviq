import { SERVICES, LANGUAGE_NAMES, BODY_REGIONS, PICTURE_BOARD } from "../../../shared/catalog";
import { rankFacilities } from "../../../shared/matching";
import { distanceKm } from "../../../shared/matching";
import type { Facility, PatientNeeds, Role } from "../../../shared/types";
import { ROLES } from "../../../shared/types";
import { randomToken, sha256Hex, signToken, verifyPassword, randomId } from "../crypto";
import { audit, loadFacilities } from "../db";
import { HttpError, json, num, readJson, str, oneOf } from "../http";
import type { Env } from "../env";
import { currentUser, requireUser } from "../auth";
import { DEMO_ACCOUNTS } from "../demo";
import { PHRASES } from "../../../shared/phrasebank";
import { rateLimit, clientIp } from "../ratelimit";
import { facilitiesNear, geocode } from "../live";

const TOKEN_TTL_S = 12 * 60 * 60;

export async function health(): Promise<Response> {
  return json({ ok: true, service: "terviq", time: new Date().toISOString() });
}

export async function meta(): Promise<Response> {
  return json({ services: SERVICES, languages: LANGUAGE_NAMES, bodyRegions: BODY_REGIONS, pictureBoard: PICTURE_BOARD, phrases: PHRASES, roles: ROLES });
}

export async function demoAccounts(): Promise<Response> {
  return json({ note: "Demo accounts use synthetic people. Facilities are real OpenStreetMap records. These accounts are not affiliated with any facility.", accounts: DEMO_ACCOUNTS });
}

export async function login(req: Request, env: Env): Promise<Response> {
  const body = await readJson(req);
  const email = str(body.email, "email", 200).toLowerCase();
  const password = str(body.password, "password", 200);
  await rateLimit(env, `login:ip:${clientIp(req)}`, 120, 900);
  await rateLimit(env, `login:email:${email}`, 25, 900);
  const row = await env.DB.prepare("SELECT id, email, name, role, password_hash, facility_id, is_demo FROM users WHERE email = ?")
    .bind(email)
    .first<{ id: string; email: string; name: string; role: Role; password_hash: string; facility_id: string | null; is_demo: number }>();
  const ok = row ? await verifyPassword(password, row.password_hash) : false;
  if (!row || !ok) {
    await audit(env, null, "login_failed", "user", null);
    throw new HttpError(401, "invalid_credentials", "Email or password is incorrect.");
  }
  const token = await signToken({ sub: row.id, role: row.role, exp: Math.floor(Date.now() / 1000) + TOKEN_TTL_S }, env.TOKEN_SECRET);
  await audit(env, { id: row.id, role: row.role }, "login", "user", row.id);
  return json({
    token,
    expiresInSeconds: TOKEN_TTL_S,
    user: { id: row.id, email: row.email, name: row.name, role: row.role, facilityId: row.facility_id, isDemo: row.is_demo === 1 },
  });
}

export async function me(req: Request, env: Env): Promise<Response> {
  const u = await requireUser(req, env);
  return json({ user: u });
}

export async function facilities(url: URL, env: Env): Promise<Response> {
  const all = await loadFacilities(env);
  const service = url.searchParams.get("service") ?? "";
  const q = (url.searchParams.get("q") ?? "").toLowerCase().trim();
  const type = url.searchParams.get("type") ?? "";
  const wheelchair = url.searchParams.get("wheelchair") === "true";
  const signLanguage = url.searchParams.get("signLanguage") === "true";
  const verifiedPrice = url.searchParams.get("verifiedPrice") === "true";
  const maxPrice = url.searchParams.get("maxPrice") ? Number(url.searchParams.get("maxPrice")) : null;
  const lat = url.searchParams.get("lat") ? Number(url.searchParams.get("lat")) : null;
  const lng = url.searchParams.get("lng") ? Number(url.searchParams.get("lng")) : null;
  const maxKm = url.searchParams.get("maxKm") ? Number(url.searchParams.get("maxKm")) : null;

  let list = all.filter((f) => {
    if (service && !f.services.some((s) => s.code === service && s.available)) return false;
    if (type && f.type !== type) return false;
    if (q && !`${f.name} ${f.district} ${f.address}`.toLowerCase().includes(q)) return false;
    if (wheelchair && f.accessibility.wheelchair !== "full") return false;
    if (signLanguage && f.accessibility.signLanguage !== true) return false;
    if (verifiedPrice && !f.prices.some((p) => p.kind === "verified" && (!service || p.serviceCode === service))) return false;
    if (maxPrice != null && service) {
      const p = f.prices.find((x) => x.serviceCode === service);
      if (!p || p.amountNgn > maxPrice) return false;
    }
    return true;
  });

  const withDistance = list.map((f) => ({
    facility: f,
    distanceKm: lat != null && lng != null ? Math.round(distanceKm(lat, lng, f.lat, f.lng) * 10) / 10 : null,
  }));
  const filtered = maxKm != null && lat != null ? withDistance.filter((x) => (x.distanceKm ?? 0) <= maxKm) : withDistance;
  filtered.sort((a, b) => (a.distanceKm ?? 0) - (b.distanceKm ?? 0) || a.facility.name.localeCompare(b.facility.name));
  return json({ count: filtered.length, total: all.length, results: filtered });
}

export async function facilityDetail(id: string, env: Env): Promise<Response> {
  const [f] = await loadFacilities(env, id);
  if (!f) throw new HttpError(404, "not_found", "Facility not found.");
  return json({ facility: f });
}

export async function matchRoute(req: Request, env: Env): Promise<Response> {
  const b = await readJson(req);
  const codes = SERVICES.map((s) => s.code);
  const needs: PatientNeeds = {
    serviceCode: oneOf(b.serviceCode, "serviceCode", codes),
    lat: num(b.lat, "lat", -90, 90, false) ?? undefined,
    lng: num(b.lng, "lng", -180, 180, false) ?? undefined,
    maxDistanceKm: num(b.maxDistanceKm, "maxDistanceKm", 1, 100, false) ?? undefined,
    requireWheelchair: b.requireWheelchair === true,
    requireSignLanguage: b.requireSignLanguage === true,
    requiredLanguages: Array.isArray(b.requiredLanguages) ? (b.requiredLanguages as unknown[]).filter((x): x is string => typeof x === "string").slice(0, 5) : [],
    maxBudgetNgn: num(b.maxBudgetNgn, "maxBudgetNgn", 0, 10_000_000, false) ?? undefined,
    preferNearest: b.preferNearest === true,
    preferFinancialAssistance: b.preferFinancialAssistance === true,
  };
  // Live mode searches OpenStreetMap around the chosen point, in any country. Otherwise use the seeded dataset.
  const live = b.live === true;
  if (live && (needs.lat === undefined || needs.lng === undefined)) throw new HttpError(422, "validation", "Choose a place or use your location for live search.");
  if (live) await rateLimit(env, `live:ip:${clientIp(req)}`, 60, 3600);
  const liveResult = live ? await facilitiesNear(env, needs.lat as number, needs.lng as number, needs.maxDistanceKm ?? 15) : null;
  const all = liveResult ? liveResult.facilities : await loadFacilities(env);
  const ranked = rankFacilities(all, needs);
  const byId = new Map(all.map((f) => [f.id, f]));
  const toItem = (r: ReturnType<typeof rankFacilities>[number]) => ({ ...r, facility: byId.get(r.facilityId) as Facility });
  const top = ranked.slice(0, 10).map(toItem);
  const alternatives = ranked.filter((r) => r.status !== "eligible").slice(0, 3).map(toItem);
  const best = ranked[0];
  const note = best?.status === "eligible"
    ? "Best option meets all essential needs. Scores are a guide; confirm details with the facility."
    : "No facility meets every essential need from the information available. Review the missing requirements and alternatives, and confirm with facilities.";
  return json({
    needs,
    searchRadiusKm: liveResult ? liveResult.radiusKm : null,
    note,
    weights: { service: 25, distance: 20, accessibility: 20, language: 15, affordability: 10, availability: 5, preferences: 5 },
    results: top,
    alternatives,
  });
}

export async function navigate(req: Request, env: Env): Promise<Response> {
  const body = await readJson(req);
  const q = str(body.question, "question", 300).toLowerCase();
  const rules: { match: RegExp; answer: string; go: string }[] = [
    { match: /wheelchair|step|ramp|access/, answer: "Use Find care, tick 'Wheelchair access (confirmed)'. Open a facility profile to see confirmed and unconfirmed accessibility items.", go: "/app/discover" },
    { match: /sign|deaf|interpret/, answer: "Choose the sign language filter, then ask the facility to confirm interpreter availability before you travel.", go: "/app/discover" },
    { match: /cost|price|afford|pay|money|insurance|fee/, answer: "Prices are shown as verified only when a facility has confirmed them. Otherwise ask the facility before you go. Ask about health insurance (NHIA) enrolment and any assistance programmes.", go: "/app/discover" },
    { match: /refer|handover|send|doctor/, answer: "Build your summary on the Communicate page, then send a handover to a facility. You choose what is shared and can revoke access later.", go: "/app/communicate" },
    { match: /prepare|checklist|question|visit/, answer: "Open Prepare for a checklist, questions to ask, and an explanation of the usual steps.", go: "/app/prepare" },
    { match: /follow|appointment|reminder|journey/, answer: "Your journey page shows referrals, appointments, reminders and feedback.", go: "/app/journey" },
  ];
  const hit = rules.find((r) => r.match.test(q));
  const answer = hit?.answer ?? "I can help you find care, compare costs and accessibility, prepare a summary, prepare for a visit, or track follow-up. Try asking about wheelchair access, interpreters, costs, or preparing for a visit.";
  const go = hit?.go ?? "/app";
  return json({ answer, go, generatedBy: "deterministic", note: "Navigation guidance is rule-based and does not give medical advice." });
}

export async function sharedSummary(token: string, env: Env): Promise<Response> {
  const hash = await sha256Hex(token);
  const link = await env.DB.prepare("SELECT l.id, l.expires_at, l.revoked_at, s.data_json, s.created_at, s.generated_by, u.name FROM share_links l JOIN summaries s ON s.id = l.summary_id JOIN users u ON u.id = l.patient_id WHERE l.token_hash = ?")
    .bind(hash)
    .first<{ id: string; expires_at: string; revoked_at: string | null; data_json: string; created_at: string; generated_by: string; name: string }>();
  if (!link || link.revoked_at || Date.parse(link.expires_at) < Date.now()) throw new HttpError(404, "not_found", "This link is invalid or has expired.");
  await audit(env, null, "view_shared_summary", "share_link", link.id);
  return json({ patientName: link.name, expiresAt: link.expires_at, summary: JSON.parse(link.data_json), createdAt: link.created_at, generatedBy: link.generated_by });
}

export { randomToken, randomId, currentUser };

export async function placeSearch(req: Request, url: URL, env: Env): Promise<Response> {
  await rateLimit(env, `geo:ip:${clientIp(req)}`, 60, 3600);
  const q = str(url.searchParams.get("q") ?? "", "q", 120);
  if (q.length < 2) throw new HttpError(422, "validation", "Type at least 2 characters.");
  const country = (url.searchParams.get("country") ?? "").slice(0, 2);
  return json({ results: await geocode(env, q, country), source: "OpenStreetMap Nominatim" });
}
