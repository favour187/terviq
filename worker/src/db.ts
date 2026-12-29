// Data access helpers over D1. Keep SQL here so route handlers stay readable.
import type { Facility, Service, PriceItem } from "../../shared/types";
import { randomId } from "./crypto";
import type { Env } from "./env";

type Row = Record<string, unknown>;

export const nowIso = () => new Date().toISOString();

export async function audit(env: Env, actor: { id?: string; role?: string } | null, action: string, entity: string, entityId?: string | null) {
  // Audit rows contain identifiers and actions only. Never store patient content here.
  await env.DB.prepare("INSERT INTO audit_log (id, actor_id, actor_role, action, entity, entity_id, created_at) VALUES (?,?,?,?,?,?,?)")
    .bind(randomId("au"), actor?.id ?? null, actor?.role ?? null, action, entity, entityId ?? null, nowIso())
    .run();
}

export async function journey(env: Env, patientId: string, kind: string, title: string, detail: string, actorRole: string) {
  await env.DB.prepare("INSERT INTO journey_events (id, patient_id, kind, title, detail, actor_role, created_at) VALUES (?,?,?,?,?,?,?)")
    .bind(randomId("ev"), patientId, kind, title, detail, actorRole, nowIso())
    .run();
}

const parse = <T>(s: unknown, fallback: T): T => {
  try {
    return typeof s === "string" ? (JSON.parse(s) as T) : fallback;
  } catch {
    return fallback;
  }
};

/** Load every facility with services and prices, shaped as the shared Facility type. */
export async function loadFacilities(env: Env, facilityId?: string): Promise<Facility[]> {
  const where = facilityId ? "WHERE f.id = ?" : "";
  const binds = facilityId ? [facilityId] : [];
  const facRows = await env.DB.prepare(`SELECT * FROM facilities f ${where} ORDER BY f.name`).bind(...binds).all<Row>();
  const svcRows = await env.DB.prepare("SELECT facility_id, code, available, wait_days, source FROM facility_services").all<Row>();
  const priceRows = await env.DB.prepare("SELECT facility_id, service_code, amount_ngn, kind, note, updated_at FROM facility_prices").all<Row>();

  const servicesBy = new Map<string, Service[]>();
  for (const r of svcRows.results) {
    const k = String(r.facility_id);
    const list = servicesBy.get(k) ?? [];
    list.push({ code: String(r.code), available: Boolean(r.available), waitDays: (r.wait_days as number) ?? null, source: r.source as Service["source"] });
    servicesBy.set(k, list);
  }
  const pricesBy = new Map<string, PriceItem[]>();
  for (const r of priceRows.results) {
    const k = String(r.facility_id);
    const list = pricesBy.get(k) ?? [];
    list.push({
      serviceCode: String(r.service_code),
      serviceName: String(r.service_code),
      amountNgn: Number(r.amount_ngn),
      kind: r.kind as PriceItem["kind"],
      note: String(r.note ?? ""),
      updatedAt: String(r.updated_at),
    });
    pricesBy.set(k, list);
  }

  return facRows.results.map((r) => ({
    id: String(r.id),
    name: String(r.name),
    type: r.type as Facility["type"],
    district: String(r.district),
    city: String(r.city),
    country: String(r.country),
    lat: Number(r.lat),
    lng: Number(r.lng),
    address: String(r.address),
    phone: String(r.phone ?? ""),
    languages: parse<string[]>(r.languages_json, []),
    accessibility: parse(r.accessibility_json, { wheelchair: "unknown", signLanguage: null, communicationBoard: null, hearingLoop: null, lowVision: null, transport: "unknown", accommodations: [] }),
    financialAssistance: parse<string[]>(r.financial_json, []),
    dataSource: parse(r.data_source_json, { name: "unknown", retrieved: "" }),
    verification: parse(r.verification_json, { location: "unknown", contact: "unknown", services: "unknown", prices: "none", languages: "none", accessibility: "unknown" }),
    services: servicesBy.get(String(r.id)) ?? [],
    prices: pricesBy.get(String(r.id)) ?? [],
  }));
}

export async function getPatientProfile(env: Env, userId: string) {
  const r = await env.DB.prepare("SELECT * FROM patient_profiles WHERE user_id = ?").bind(userId).first<Row>();
  if (!r) return null;
  return {
    communication: parse<{ preferred?: string[]; notes?: string }>(r.communication_json, {}),
    accessibility: parse<Record<string, boolean>>(r.accessibility_json, {}),
    health: parse<Record<string, string>>(r.health_json, {}),
    emergency: parse<Record<string, string>>(r.emergency_json, {}),
    languages: parse<string[]>(r.languages_json, []),
    budgetNgn: (r.budget_ngn as number) ?? null,
    location: r.location_lat != null ? { lat: Number(r.location_lat), lng: Number(r.location_lng) } : null,
    updatedAt: String(r.updated_at),
  };
}
