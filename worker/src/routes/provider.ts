// Provider and facility-admin routes. Scoped to the staff member's own facility.
import { SERVICES, LANGUAGE_NAMES } from "../../../shared/catalog";
import { audit, journey, loadFacilities, nowIso } from "../db";
import { HttpError, json, num, oneOf, readJson, str } from "../http";
import { randomId } from "../crypto";
import { requireRole, requireUser, type AuthUser } from "../auth";
import type { Env } from "../env";

function ownFacility(u: AuthUser): string {
  if (!u.facilityId) throw new HttpError(403, "forbidden", "Your account is not linked to a facility.");
  return u.facilityId;
}

export async function listReferrals(req: Request, env: Env): Promise<Response> {
  const u = await requireUser(req, env);
  requireRole(u, ["provider", "facility_admin"]);
  const fid = ownFacility(u);
  const rows = await env.DB.prepare(`SELECT r.id, r.service_code, r.status, r.created_at, r.updated_at, r.summary_id, r.consent_id,
      p.name AS patient_name, p.id AS patient_id, c.status AS consent_status, c.scope_json, s.data_json, s.generated_by
    FROM referrals r JOIN users p ON p.id = r.patient_id
    LEFT JOIN consents c ON c.id = r.consent_id
    LEFT JOIN summaries s ON s.id = r.summary_id
    WHERE r.facility_id = ? ORDER BY r.created_at DESC`).bind(fid).all<Record<string, unknown>>();

  const out = [];
  for (const r of rows.results) {
    // Summary is only released while the patient's consent for THIS facility is active.
    const consentActive = r.consent_status === "active";
    if (consentActive) await audit(env, u, "view_handover", "referral", String(r.id));
    out.push({
      id: r.id, serviceCode: r.service_code, status: r.status, createdAt: r.created_at, updatedAt: r.updated_at,
      patientName: consentActive ? r.patient_name : "Patient (consent withdrawn)",
      consentActive,
      scope: consentActive ? JSON.parse(String(r.scope_json)) : [],
      summary: consentActive && r.data_json ? JSON.parse(String(r.data_json)) : null,
    });
  }
  return json({ referrals: out });
}

export async function updateReferral(req: Request, id: string, env: Env): Promise<Response> {
  const u = await requireUser(req, env);
  requireRole(u, ["provider", "facility_admin"]);
  const fid = ownFacility(u);
  const row = await env.DB.prepare("SELECT r.patient_id, c.status AS consent_status FROM referrals r LEFT JOIN consents c ON c.id = r.consent_id WHERE r.id = ? AND r.facility_id = ?")
    .bind(id, fid).first<{ patient_id: string; consent_status: string | null }>();
  if (!row) throw new HttpError(404, "not_found", "Referral not found.");
  // Once the patient withdraws consent, the facility can no longer act on the handover.
  if (row.consent_status !== "active") throw new HttpError(403, "consent_withdrawn", "The patient has withdrawn consent for this handover.");
  const b = await readJson(req);
  const status = oneOf(b.status, "status", ["received", "scheduled", "completed", "declined", "closed"] as const);
  await env.DB.prepare("UPDATE referrals SET status = ?, updated_at = ? WHERE id = ?").bind(status, nowIso(), id).run();
  const [fac] = await loadFacilities(env, fid);
  await journey(env, row.patient_id, "referral", `Referral ${status} by ${fac?.name ?? "facility"}`, "Status updated by facility staff.", u.role);
  await audit(env, u, "update_referral", "referral", id);
  return json({ ok: true });
}

export async function listAppointments(req: Request, env: Env): Promise<Response> {
  const u = await requireUser(req, env);
  requireRole(u, ["provider", "facility_admin"]);
  const fid = ownFacility(u);
  const rows = await env.DB.prepare(`SELECT a.id, a.service_code, a.status, a.requested_for, a.scheduled_for, a.notes, a.created_at, p.name AS patient_name
    FROM appointments a JOIN users p ON p.id = a.patient_id WHERE a.facility_id = ? ORDER BY a.created_at DESC`).bind(fid).all();
  return json({ appointments: rows.results });
}

export async function updateAppointment(req: Request, id: string, env: Env): Promise<Response> {
  const u = await requireUser(req, env);
  requireRole(u, ["provider", "facility_admin"]);
  const fid = ownFacility(u);
  const row = await env.DB.prepare("SELECT patient_id FROM appointments WHERE id = ? AND facility_id = ?").bind(id, fid).first<{ patient_id: string }>();
  if (!row) throw new HttpError(404, "not_found", "Appointment not found.");
  const b = await readJson(req);
  const status = oneOf(b.status, "status", ["confirmed", "rescheduled", "completed", "cancelled"] as const);
  const scheduled = b.scheduledFor ? str(b.scheduledFor, "scheduledFor", 40) : null;
  if (scheduled && Number.isNaN(Date.parse(scheduled))) throw new HttpError(422, "validation", "scheduledFor must be a valid date.");
  const notes = str(b.notes, "notes", 300, false);
  await env.DB.prepare("UPDATE appointments SET status = ?, scheduled_for = COALESCE(?, scheduled_for), notes = CASE WHEN ? = '' THEN notes ELSE ? END, updated_at = ? WHERE id = ?")
    .bind(status, scheduled, notes, notes, nowIso(), id).run();
  const [fac] = await loadFacilities(env, fid);
  const label = { confirmed: "confirmed", rescheduled: "rescheduled", completed: "marked completed", cancelled: "cancelled" }[status];
  await journey(env, row.patient_id, "appointment", `Appointment ${label}`, `${fac?.name ?? "Facility"}${scheduled ? ` · ${new Date(scheduled).toLocaleString("en-GB", { timeZone: "Africa/Lagos" })}` : ""}`, u.role);
  await audit(env, u, "update_appointment", "appointment", id);
  return json({ ok: true });
}

export async function myFacility(req: Request, env: Env): Promise<Response> {
  const u = await requireUser(req, env);
  requireRole(u, ["provider", "facility_admin"]);
  const [f] = await loadFacilities(env, ownFacility(u));
  if (!f) throw new HttpError(404, "not_found", "Facility not found.");
  return json({ facility: f, canEdit: u.role === "facility_admin", languageNames: LANGUAGE_NAMES });
}

export async function putServices(req: Request, env: Env): Promise<Response> {
  const u = await requireUser(req, env);
  requireRole(u, ["facility_admin"]);
  const fid = ownFacility(u);
  const b = await readJson(req, 16_000);
  const list = Array.isArray(b.services) ? b.services : [];
  const codes = SERVICES.map((s) => s.code);
  const clean = list.map((x) => {
    const o = (x ?? {}) as Record<string, unknown>;
    return {
      code: oneOf(o.code, "service.code", codes),
      available: o.available === true,
      waitDays: num(o.waitDays, "service.waitDays", 0, 365, false),
    };
  });
  const stmts = [env.DB.prepare("DELETE FROM facility_services WHERE facility_id = ?").bind(fid)];
  for (const s of clean) {
    stmts.push(env.DB.prepare("INSERT INTO facility_services (facility_id, code, available, wait_days, source) VALUES (?,?,?,?,?)")
      .bind(fid, s.code, s.available ? 1 : 0, s.waitDays, "facility-confirmed"));
  }
  stmts.push(env.DB.prepare("UPDATE facilities SET verification_json = json_set(verification_json, '$.services', 'facility-confirmed'), updated_at = ? WHERE id = ?").bind(nowIso(), fid));
  await env.DB.batch(stmts);
  await audit(env, u, "update_services", "facility", fid);
  return json({ ok: true, count: clean.filter((s) => s.available).length });
}

export async function putPrices(req: Request, env: Env): Promise<Response> {
  const u = await requireUser(req, env);
  requireRole(u, ["facility_admin"]);
  const fid = ownFacility(u);
  const b = await readJson(req, 16_000);
  const list = Array.isArray(b.prices) ? b.prices : [];
  const codes = SERVICES.map((s) => s.code);
  const clean = list.map((x) => {
    const o = (x ?? {}) as Record<string, unknown>;
    const kind = oneOf(o.kind, "price.kind", ["verified", "estimate"] as const);
    const note = str(o.note, "price.note", 200, false);
    if (kind === "verified" && note.length < 5) throw new HttpError(422, "validation", "A verified price needs a note saying who confirmed it and when.");
    return { serviceCode: oneOf(o.serviceCode, "price.serviceCode", codes), amount: num(o.amountNgn, "price.amountNgn", 0, 50_000_000) as number, kind, note };
  });
  const stmts = [env.DB.prepare("DELETE FROM facility_prices WHERE facility_id = ?").bind(fid)];
  for (const p of clean) {
    stmts.push(env.DB.prepare("INSERT INTO facility_prices (facility_id, service_code, amount_ngn, kind, note, updated_at) VALUES (?,?,?,?,?,?)")
      .bind(fid, p.serviceCode, p.amount, p.kind, p.note, nowIso()));
  }
  await env.DB.batch(stmts);
  await audit(env, u, "update_prices", "facility", fid);
  return json({ ok: true, count: clean.length });
}

export async function putProfile(req: Request, env: Env): Promise<Response> {
  const u = await requireUser(req, env);
  requireRole(u, ["facility_admin"]);
  const fid = ownFacility(u);
  const b = await readJson(req, 16_000);
  const [current] = await loadFacilities(env, fid);
  if (!current) throw new HttpError(404, "not_found", "Facility not found.");
  const acc = (b.accessibility ?? {}) as Record<string, unknown>;
  const tri = (v: unknown, fallback: string) => (["full", "partial", "none", "unknown"].includes(String(v)) ? String(v) : fallback);
  const bool = (v: unknown): boolean | null => (v === true ? true : v === false ? false : null);
  const accessibility = {
    wheelchair: tri(acc.wheelchair, current.accessibility.wheelchair),
    signLanguage: bool(acc.signLanguage),
    communicationBoard: bool(acc.communicationBoard),
    hearingLoop: bool(acc.hearingLoop),
    lowVision: bool(acc.lowVision),
    transport: ["accessible_transport", "public_transport", "limited", "unknown"].includes(String(acc.transport)) ? acc.transport : "unknown",
    accommodations: (Array.isArray(acc.accommodations) ? acc.accommodations : []).filter((x): x is string => typeof x === "string").slice(0, 12),
  };
  const langs = (Array.isArray(b.languages) ? b.languages : []).filter((x): x is string => typeof x === "string" && x in LANGUAGE_NAMES);
  const fin = (Array.isArray(b.financialAssistance) ? b.financialAssistance : []).filter((x): x is string => typeof x === "string").map((x) => x.slice(0, 200)).slice(0, 8);
  const phone = str(b.phone, "phone", 40, false);
  const address = str(b.address, "address", 200, false) || current.address;
  await env.DB.prepare(`UPDATE facilities SET accessibility_json = ?, languages_json = ?, financial_json = ?, phone = ?, address = ?,
      verification_json = json_set(verification_json, '$.accessibility', 'facility-confirmed', '$.languages', ?), updated_at = ? WHERE id = ?`)
    .bind(JSON.stringify(accessibility), JSON.stringify(langs), JSON.stringify(fin), phone, address, langs.length ? "facility-confirmed" : "none", nowIso(), fid).run();
  await audit(env, u, "update_facility_profile", "facility", fid);
  return json({ ok: true });
}
