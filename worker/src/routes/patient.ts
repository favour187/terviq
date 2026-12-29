// Patient, caregiver and care-journey routes.
import { buildSummary, narrativeFacts } from "../../../shared/summary";
import { buildPrep } from "../../../shared/prep";
import { PICTURE_BOARD, SERVICES } from "../../../shared/catalog";
import { randomId, randomToken, sha256Hex } from "../crypto";
import { audit, getPatientProfile, journey, loadFacilities, nowIso } from "../db";
import { HttpError, isoDate, json, num, oneOf, readJson, str } from "../http";
import { plainLanguageNarrative } from "../ai";
import { requireRole, requireUser, resolvePatient, caregiverCanAct, type AuthUser } from "../auth";
import type { Env } from "../env";

const SCOPES = ["journey", "reminders", "prep", "communication", "passport"] as const;
const SHARE_SCOPE = ["summary"] as const;

async function userName(env: Env, id: string): Promise<string> {
  const r = await env.DB.prepare("SELECT name FROM users WHERE id = ?").bind(id).first<{ name: string }>();
  return r?.name ?? "Unknown";
}

// ---------- Passport -------------------------------------------------------
export async function getPassport(req: Request, env: Env): Promise<Response> {
  const u = await requireUser(req, env);
  requireRole(u, ["patient"]);
  const profile = await getPatientProfile(env, u.id);
  return json({ user: { id: u.id, name: u.name, email: u.email }, profile });
}

export async function putPassport(req: Request, env: Env): Promise<Response> {
  const u = await requireUser(req, env);
  requireRole(u, ["patient"]);
  const b = await readJson(req, 16_000);
  const obj = (v: unknown) => (typeof v === "object" && v !== null && !Array.isArray(v) ? v : {});
  const comm = obj(b.communication) as Record<string, unknown>;
  const pref = (Array.isArray(comm.preferred) ? comm.preferred : []).filter((x): x is string => typeof x === "string").slice(0, 10);
  const communication = { preferred: pref, notes: str(comm.notes, "communication.notes", 500, false) };
  const a = obj(b.accessibility) as Record<string, unknown>;
  const accessibility = {
    wheelchair: a.wheelchair === true, lowVision: a.lowVision === true, signLanguage: a.signLanguage === true, needsCompanion: a.needsCompanion === true,
  };
  const h = obj(b.health) as Record<string, unknown>;
  const health = { summary: str(h.summary, "health.summary", 500, false), allergies: str(h.allergies, "health.allergies", 300, false), medications: str(h.medications, "health.medications", 300, false) };
  const e = obj(b.emergency) as Record<string, unknown>;
  const emergency = { name: str(e.name, "emergency.name", 120, false), phone: str(e.phone, "emergency.phone", 40, false), relationship: str(e.relationship, "emergency.relationship", 60, false) };
  const langs = (Array.isArray(b.languages) ? b.languages : []).filter((x): x is string => typeof x === "string").slice(0, 8);
  const budget = num(b.budgetNgn, "budgetNgn", 0, 10_000_000, false);
  const loc = obj(b.location) as Record<string, unknown>;
  const lat = num(loc.lat, "location.lat", -90, 90, false);
  const lng = num(loc.lng, "location.lng", -180, 180, false);

  await env.DB.prepare(`INSERT INTO patient_profiles (user_id, communication_json, accessibility_json, health_json, emergency_json, languages_json, budget_ngn, location_lat, location_lng, updated_at)
    VALUES (?,?,?,?,?,?,?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET communication_json=excluded.communication_json, accessibility_json=excluded.accessibility_json,
    health_json=excluded.health_json, emergency_json=excluded.emergency_json, languages_json=excluded.languages_json, budget_ngn=excluded.budget_ngn,
    location_lat=excluded.location_lat, location_lng=excluded.location_lng, updated_at=excluded.updated_at`)
    .bind(u.id, JSON.stringify(communication), JSON.stringify(accessibility), JSON.stringify(health), JSON.stringify(emergency), JSON.stringify(langs), budget, lat, lng, nowIso())
    .run();
  await audit(env, u, "update_passport", "patient_profile", u.id);
  return json({ profile: await getPatientProfile(env, u.id) });
}

// ---------- Summaries (communication + AI handover prep) -------------------
export async function createSummary(req: Request, env: Env): Promise<Response> {
  const u = await requireUser(req, env);
  const b = await readJson(req, 32_000);
  const patientId = await resolvePatient(env, u, typeof b.patientId === "string" ? b.patientId : null, "communication");
  const board = (Array.isArray(b.board) ? b.board : []).filter((x): x is string => typeof x === "string" && PICTURE_BOARD.some((t) => t.id === x));
  const bodyAreas = (Array.isArray(b.bodyAreas) ? b.bodyAreas : []).slice(0, 20).map((x) => {
    const o = (x ?? {}) as Record<string, unknown>;
    return { region: str(o.region, "bodyAreas.region", 40), side: (o.side === "back" ? "back" : "front") as "front" | "back", note: str(o.note, "bodyAreas.note", 200, false) };
  });
  const freeText = str(b.freeText, "freeText", 1000, false);
  const reasonForVisit = str(b.reasonForVisit, "reasonForVisit", 300, false);
  const serviceCode = typeof b.serviceCode === "string" && SERVICES.some((s) => s.code === b.serviceCode) ? b.serviceCode : undefined;
  const serviceLabel = serviceCode ? SERVICES.find((s) => s.code === serviceCode)?.name : undefined;
  const profile = await getPatientProfile(env, patientId);
  const summary = buildSummary({ board, bodyAreas, freeText, reasonForVisit, serviceLabel }, profile ? { communication: profile.communication, accessibility: profile.accessibility, languages: profile.languages } : null);
  const fallback = narrativeFacts(summary);
  const ai = await plainLanguageNarrative(env, fallback, fallback);
  const payload = { ...summary, generatedBy: ai.generatedBy, aiNarrative: ai.text, aiLabel: ai.generatedBy === "ai-assisted" ? "AI-assisted rewording of the facts above. Check against the structured fields." : "Structured from the patient's selections (no AI used).", sourceFacts: fallback };
  const id = randomId("sum");
  await env.DB.prepare("INSERT INTO summaries (id, patient_id, created_by, data_json, generated_by, created_at) VALUES (?,?,?,?,?,?)")
    .bind(id, patientId, u.id, JSON.stringify(payload), ai.generatedBy, nowIso()).run();
  await journey(env, patientId, "summary", "Health summary created", "Built from the patient's selections and words.", u.role);
  await audit(env, u, "create_summary", "summary", id);
  return json({ id, summary: payload }, 201);
}

export async function listSummaries(req: Request, url: URL, env: Env): Promise<Response> {
  const u = await requireUser(req, env);
  const patientId = await resolvePatient(env, u, url.searchParams.get("patientId"), "communication");
  const rows = await env.DB.prepare("SELECT id, data_json, generated_by, created_by, created_at FROM summaries WHERE patient_id = ? ORDER BY created_at DESC LIMIT 20")
    .bind(patientId).all<{ id: string; data_json: string; generated_by: string; created_by: string; created_at: string }>();
  return json({ summaries: rows.results.map((r) => ({ id: r.id, createdAt: r.created_at, generatedBy: r.generated_by, createdBy: r.created_by, summary: JSON.parse(r.data_json) })) });
}

// ---------- Handover to a facility (explicit consent) ----------------------
export async function createHandover(req: Request, env: Env): Promise<Response> {
  const u = await requireUser(req, env);
  requireRole(u, ["patient"]);
  const b = await readJson(req);
  const summaryId = str(b.summaryId, "summaryId", 60);
  const facilityId = str(b.facilityId, "facilityId", 120);
  const serviceCode = oneOf(b.serviceCode, "serviceCode", SERVICES.map((s) => s.code));
  if (b.consentConfirmed !== true) throw new HttpError(422, "consent_required", "Please confirm consent before sending your summary.");
  const scope = (Array.isArray(b.scope) ? b.scope : []).filter((x) => typeof x === "string" && ["summary", "communication", "accessibility"].includes(x)) as string[];
  if (!scope.includes("summary")) throw new HttpError(422, "validation", "The summary must be included in the handover.");

  const sum = await env.DB.prepare("SELECT id FROM summaries WHERE id = ? AND patient_id = ?").bind(summaryId, u.id).first();
  if (!sum) throw new HttpError(404, "not_found", "Summary not found.");
  const [fac] = await loadFacilities(env, facilityId);
  if (!fac) throw new HttpError(404, "not_found", "Facility not found.");

  const now = nowIso();
  const consentId = randomId("con");
  const refId = randomId("ref");
  await env.DB.batch([
    env.DB.prepare("INSERT INTO consents (id, patient_id, facility_id, purpose, scope_json, status, created_at) VALUES (?,?,?,?,?,?,?)")
      .bind(consentId, u.id, facilityId, "Referral handover", JSON.stringify(scope), "active", now),
    env.DB.prepare("INSERT INTO referrals (id, patient_id, facility_id, service_code, summary_id, consent_id, status, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?)")
      .bind(refId, u.id, facilityId, serviceCode, summaryId, consentId, "sent", now, now),
  ]);
  await journey(env, u.id, "handover", `Handover sent to ${fac.name}`, `With your consent. Shared: ${scope.join(", ")}.`, "patient");
  await audit(env, u, "send_handover", "referral", refId);
  return json({ referralId: refId, consentId }, 201);
}

export async function revokeConsent(req: Request, id: string, env: Env): Promise<Response> {
  const u = await requireUser(req, env);
  requireRole(u, ["patient"]);
  const r = await env.DB.prepare("UPDATE consents SET status = 'revoked', revoked_at = ? WHERE id = ? AND patient_id = ? AND status = 'active'").bind(nowIso(), id, u.id).run();
  if (!r.meta.changes) throw new HttpError(404, "not_found", "Consent not found or already revoked.");
  await journey(env, u.id, "consent", "Consent withdrawn", "The facility can no longer open this handover.", "patient");
  await audit(env, u, "revoke_consent", "consent", id);
  return json({ ok: true });
}

// ---------- Shareable summary link (explicit, expiring) --------------------
export async function createShare(req: Request, env: Env): Promise<Response> {
  const u = await requireUser(req, env);
  requireRole(u, ["patient"]);
  const b = await readJson(req);
  const summaryId = str(b.summaryId, "summaryId", 60);
  const hours = num(b.hours, "hours", 1, 168) ?? 24;
  if (b.consentConfirmed !== true) throw new HttpError(422, "consent_required", "Please confirm you want to create a share link.");
  const sum = await env.DB.prepare("SELECT id FROM summaries WHERE id = ? AND patient_id = ?").bind(summaryId, u.id).first();
  if (!sum) throw new HttpError(404, "not_found", "Summary not found.");
  const token = randomToken(24);
  const id = randomId("shr");
  const expires = new Date(Date.now() + hours * 3600_000).toISOString();
  await env.DB.prepare("INSERT INTO share_links (id, patient_id, summary_id, token_hash, expires_at, created_at) VALUES (?,?,?,?,?,?)")
    .bind(id, u.id, summaryId, await sha256Hex(token), expires, nowIso()).run();
  await journey(env, u.id, "share", "Summary link created", `Expires ${new Date(expires).toLocaleString("en-GB", { timeZone: "Africa/Lagos" })}.`, "patient");
  await audit(env, u, "create_share_link", "share_link", id);
  return json({ id, token, expiresAt: expires, scope: SHARE_SCOPE }, 201);
}

export async function revokeShare(req: Request, id: string, env: Env): Promise<Response> {
  const u = await requireUser(req, env);
  requireRole(u, ["patient"]);
  const r = await env.DB.prepare("UPDATE share_links SET revoked_at = ? WHERE id = ? AND patient_id = ? AND revoked_at IS NULL").bind(nowIso(), id, u.id).run();
  if (!r.meta.changes) throw new HttpError(404, "not_found", "Link not found.");
  await audit(env, u, "revoke_share_link", "share_link", id);
  return json({ ok: true });
}

// ---------- Visit preparation ----------------------------------------------
export async function prepare(req: Request, url: URL, env: Env): Promise<Response> {
  const u = await requireUser(req, env);
  const patientId = await resolvePatient(env, u, url.searchParams.get("patientId"), "prep");
  const serviceCode = oneOf(url.searchParams.get("serviceCode"), "serviceCode", SERVICES.map((s) => s.code));
  const facilityId = url.searchParams.get("facilityId") ?? "";
  const [fac] = facilityId ? await loadFacilities(env, facilityId) : [];
  const profile = await getPatientProfile(env, patientId);
  const plan = buildPrep(serviceCode, profile ? { communication: profile.communication, accessibility: profile.accessibility, languages: profile.languages } : null, fac?.name ?? "the facility", profile?.budgetNgn);
  return json({ plan, facility: fac ? { id: fac.id, name: fac.name, phone: fac.phone } : null });
}

// ---------- Appointments, referrals, journey, reminders, feedback ----------
export async function requestAppointment(req: Request, env: Env): Promise<Response> {
  const u = await requireUser(req, env);
  requireRole(u, ["patient"]);
  const b = await readJson(req);
  const facilityId = str(b.facilityId, "facilityId", 120);
  const serviceCode = oneOf(b.serviceCode, "serviceCode", SERVICES.map((s) => s.code));
  const requestedFor = b.requestedFor ? isoDate(b.requestedFor, "requestedFor") : null;
  const [fac] = await loadFacilities(env, facilityId);
  if (!fac) throw new HttpError(404, "not_found", "Facility not found.");
  if (!fac.services.some((s) => s.code === serviceCode && s.available)) throw new HttpError(422, "service_unavailable", "This facility does not list that service. Choose another facility.");
  const referralId = typeof b.referralId === "string" ? b.referralId : null;
  if (referralId) {
    const ok = await env.DB.prepare("SELECT id FROM referrals WHERE id = ? AND patient_id = ?").bind(referralId, u.id).first();
    if (!ok) throw new HttpError(404, "not_found", "Referral not found.");
  }
  const id = randomId("apt");
  const now = nowIso();
  await env.DB.prepare("INSERT INTO appointments (id, patient_id, facility_id, service_code, referral_id, status, requested_for, notes, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)")
    .bind(id, u.id, facilityId, serviceCode, referralId, "requested", requestedFor, str(b.notes, "notes", 300, false), now, now).run();
  await journey(env, u.id, "appointment", `Appointment requested at ${fac.name}`, requestedFor ? `Preferred date ${requestedFor}.` : "No date chosen yet.", "patient");
  await audit(env, u, "request_appointment", "appointment", id);
  return json({ id }, 201);
}

export async function journeyFor(req: Request, url: URL, env: Env): Promise<Response> {
  const u = await requireUser(req, env);
  const patientId = await resolvePatient(env, u, url.searchParams.get("patientId"), "journey");
  const [events, referrals, appts, reminders, feedback] = await Promise.all([
    env.DB.prepare("SELECT id, kind, title, detail, actor_role, created_at FROM journey_events WHERE patient_id = ? ORDER BY created_at DESC LIMIT 100").bind(patientId).all(),
    env.DB.prepare("SELECT r.id, r.service_code, r.status, r.created_at, r.updated_at, f.name AS facility_name, f.id AS facility_id FROM referrals r JOIN facilities f ON f.id = r.facility_id WHERE r.patient_id = ? ORDER BY r.created_at DESC").bind(patientId).all(),
    env.DB.prepare("SELECT a.id, a.service_code, a.status, a.requested_for, a.scheduled_for, a.notes, a.created_at, f.name AS facility_name, f.phone AS facility_phone FROM appointments a JOIN facilities f ON f.id = a.facility_id WHERE a.patient_id = ? ORDER BY a.created_at DESC").bind(patientId).all(),
    env.DB.prepare("SELECT id, title, due_at, status, created_by FROM reminders WHERE patient_id = ? ORDER BY due_at").bind(patientId).all(),
    env.DB.prepare("SELECT id, appointment_id, rating, accessibility_rating, comment, created_at FROM feedback WHERE patient_id = ? ORDER BY created_at DESC").bind(patientId).all(),
  ]);
  const canEdit = u.role === "patient" || (await caregiverCanAct(env, u.id, patientId, "reminders"));
  return json({ patientId, events: events.results, referrals: referrals.results, appointments: appts.results, reminders: reminders.results, feedback: feedback.results, canEditReminders: canEdit });
}

export async function createReminder(req: Request, url: URL, env: Env): Promise<Response> {
  const u = await requireUser(req, env);
  const b = await readJson(req);
  const patientId = await resolvePatient(env, u, url.searchParams.get("patientId") ?? (typeof b.patientId === "string" ? b.patientId : null), "reminders");
  const title = str(b.title, "title", 160);
  const dueAt = isoDate(b.dueAt, "dueAt");
  const id = randomId("rem");
  await env.DB.prepare("INSERT INTO reminders (id, patient_id, title, due_at, created_by, status, created_at) VALUES (?,?,?,?,?,?,?)")
    .bind(id, patientId, title, dueAt, u.id, "open", nowIso()).run();
  await journey(env, patientId, "reminder", "Reminder added", title, u.role);
  await audit(env, u, "create_reminder", "reminder", id);
  return json({ id }, 201);
}

export async function updateReminder(req: Request, id: string, env: Env): Promise<Response> {
  const u = await requireUser(req, env);
  const row = await env.DB.prepare("SELECT patient_id FROM reminders WHERE id = ?").bind(id).first<{ patient_id: string }>();
  if (!row) throw new HttpError(404, "not_found", "Reminder not found.");
  await resolvePatient(env, u, row.patient_id, "reminders");
  const b = await readJson(req);
  const status = oneOf(b.status, "status", ["open", "done"] as const);
  await env.DB.prepare("UPDATE reminders SET status = ? WHERE id = ?").bind(status, id).run();
  await audit(env, u, "update_reminder", "reminder", id);
  return json({ ok: true });
}

export async function submitFeedback(req: Request, env: Env): Promise<Response> {
  const u = await requireUser(req, env);
  requireRole(u, ["patient"]);
  const b = await readJson(req);
  const rating = num(b.rating, "rating", 1, 5) as number;
  const accessibilityRating = num(b.accessibilityRating, "accessibilityRating", 1, 5, false);
  const appointmentId = typeof b.appointmentId === "string" ? b.appointmentId : null;
  if (appointmentId) {
    const ok = await env.DB.prepare("SELECT id FROM appointments WHERE id = ? AND patient_id = ?").bind(appointmentId, u.id).first();
    if (!ok) throw new HttpError(404, "not_found", "Appointment not found.");
  }
  const id = randomId("fb");
  await env.DB.prepare("INSERT INTO feedback (id, patient_id, appointment_id, rating, accessibility_rating, comment, created_at) VALUES (?,?,?,?,?,?,?)")
    .bind(id, u.id, appointmentId, rating, accessibilityRating, str(b.comment, "comment", 800, false), nowIso()).run();
  await journey(env, u.id, "feedback", "Feedback shared", `Rating ${rating}/5.`, "patient");
  await audit(env, u, "submit_feedback", "feedback", id);
  return json({ id }, 201);
}

// ---------- Caregiver links ------------------------------------------------
export async function listLinks(req: Request, env: Env): Promise<Response> {
  const u = await requireUser(req, env);
  const col = u.role === "caregiver" ? "caregiver_id" : "patient_id";
  if (u.role !== "caregiver" && u.role !== "patient") throw new HttpError(403, "forbidden", "Not available for your role.");
  const rows = await env.DB.prepare(`SELECT l.id, l.status, l.scopes_json, l.caregiver_id, l.patient_id, c.name AS caregiver_name, p.name AS patient_name FROM caregiver_links l JOIN users c ON c.id = l.caregiver_id JOIN users p ON p.id = l.patient_id WHERE l.${col} = ? ORDER BY l.created_at`)
    .bind(u.id).all<Record<string, unknown>>();
  return json({ links: rows.results.map((r) => ({ id: r.id, status: r.status, scopes: JSON.parse(String(r.scopes_json)), caregiverName: r.caregiver_name, patientName: r.patient_name, patientId: r.patient_id, caregiverId: r.caregiver_id })) });
}

export async function requestLink(req: Request, env: Env): Promise<Response> {
  const u = await requireUser(req, env);
  requireRole(u, ["caregiver"]);
  const b = await readJson(req);
  const email = str(b.patientEmail, "patientEmail", 200).toLowerCase();
  const scopes = (Array.isArray(b.scopes) ? b.scopes : []).filter((x): x is string => typeof x === "string" && (SCOPES as readonly string[]).includes(x));
  if (!scopes.length) throw new HttpError(422, "validation", "Choose at least one permission.");
  const p = await env.DB.prepare("SELECT id, role FROM users WHERE email = ?").bind(email).first<{ id: string; role: string }>();
  if (!p || p.role !== "patient") throw new HttpError(404, "not_found", "No patient found with that email.");
  const id = randomId("cl");
  const now = nowIso();
  try {
    await env.DB.prepare("INSERT INTO caregiver_links (id, caregiver_id, patient_id, status, scopes_json, created_at, updated_at) VALUES (?,?,?,?,?,?,?)")
      .bind(id, u.id, p.id, "pending", JSON.stringify(scopes), now, now).run();
  } catch {
    throw new HttpError(409, "exists", "You have already requested access for this patient.");
  }
  await audit(env, u, "request_caregiver_link", "caregiver_link", id);
  return json({ id, status: "pending" }, 201);
}

export async function updateLink(req: Request, id: string, env: Env): Promise<Response> {
  const u = await requireUser(req, env);
  requireRole(u, ["patient"]);
  const b = await readJson(req);
  const status = oneOf(b.status, "status", ["active", "revoked"] as const);
  const scopes = Array.isArray(b.scopes) ? (b.scopes as unknown[]).filter((x): x is string => typeof x === "string" && (SCOPES as readonly string[]).includes(x)) : null;
  const r = await env.DB.prepare("UPDATE caregiver_links SET status = ?, scopes_json = COALESCE(?, scopes_json), updated_at = ? WHERE id = ? AND patient_id = ?")
    .bind(status, scopes ? JSON.stringify(scopes) : null, nowIso(), id, u.id).run();
  if (!r.meta.changes) throw new HttpError(404, "not_found", "Caregiver link not found.");
  await journey(env, u.id, "consent", status === "active" ? "Caregiver access approved" : "Caregiver access removed", "Changed by you.", "patient");
  await audit(env, u, `caregiver_link_${status}`, "caregiver_link", id);
  return json({ ok: true });
}

export async function caregiverPatients(req: Request, env: Env): Promise<Response> {
  const u = await requireUser(req, env);
  requireRole(u, ["caregiver"]);
  const rows = await env.DB.prepare("SELECT l.patient_id, l.scopes_json, p.name FROM caregiver_links l JOIN users p ON p.id = l.patient_id WHERE l.caregiver_id = ? AND l.status = 'active'")
    .bind(u.id).all<{ patient_id: string; scopes_json: string; name: string }>();
  return json({ patients: rows.results.map((r) => ({ id: r.patient_id, name: r.name, scopes: JSON.parse(r.scopes_json) })) });
}

export type { AuthUser };
export { userName };

export async function listConsents(req: Request, env: Env): Promise<Response> {
  const u = await requireUser(req, env);
  requireRole(u, ["patient"]);
  const consents = await env.DB.prepare("SELECT c.id, c.purpose, c.scope_json, c.status, c.created_at, c.revoked_at, f.name AS facility_name FROM consents c LEFT JOIN facilities f ON f.id = c.facility_id WHERE c.patient_id = ? ORDER BY c.created_at DESC")
    .bind(u.id).all<Record<string, unknown>>();
  const shares = await env.DB.prepare("SELECT id, expires_at, revoked_at, created_at FROM share_links WHERE patient_id = ? ORDER BY created_at DESC LIMIT 20").bind(u.id).all();
  return json({
    consents: consents.results.map((c) => ({ id: c.id, purpose: c.purpose, scope: JSON.parse(String(c.scope_json)), status: c.status, createdAt: c.created_at, revokedAt: c.revoked_at, facilityName: c.facility_name })),
    shareLinks: shares.results,
  });
}
