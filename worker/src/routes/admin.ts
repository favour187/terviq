// Platform admin and equity analytics.
import { AREAS, nearestArea } from "../../../shared/areas";
import { distanceKm } from "../../../shared/matching";
import { SERVICES } from "../../../shared/catalog";
import { loadFacilities } from "../db";
import { HttpError, json } from "../http";
import { requireRole, requireUser } from "../auth";
import type { Env } from "../env";
import type { Facility } from "../../../shared/types";

const GAP_KM = 5;

export async function overview(req: Request, env: Env): Promise<Response> {
  const u = await requireUser(req, env);
  requireRole(u, ["platform_admin"]);
  const count = async (sql: string) => (await env.DB.prepare(sql).first<{ n: number }>())?.n ?? 0;
  return json({
    facilities: await count("SELECT COUNT(*) AS n FROM facilities"),
    users: await count("SELECT COUNT(*) AS n FROM users"),
    patients: await count("SELECT COUNT(*) AS n FROM users WHERE role='patient'"),
    referrals: await count("SELECT COUNT(*) AS n FROM referrals"),
    appointments: await count("SELECT COUNT(*) AS n FROM appointments"),
    activeConsents: await count("SELECT COUNT(*) AS n FROM consents WHERE status='active'"),
    auditEntries: await count("SELECT COUNT(*) AS n FROM audit_log"),
    verifiedPrices: await count("SELECT COUNT(*) AS n FROM facility_prices WHERE kind='verified'"),
  });
}

export async function users(req: Request, env: Env): Promise<Response> {
  const u = await requireUser(req, env);
  requireRole(u, ["platform_admin"]);
  const rows = await env.DB.prepare("SELECT id, email, name, role, facility_id, is_demo, created_at FROM users ORDER BY role, name").all();
  return json({ users: rows.results });
}

export async function auditLog(req: Request, url: URL, env: Env): Promise<Response> {
  const u = await requireUser(req, env);
  requireRole(u, ["platform_admin"]);
  const limit = Math.min(200, Math.max(1, Number(url.searchParams.get("limit") ?? 100)));
  const rows = await env.DB.prepare("SELECT a.id, a.actor_role, a.action, a.entity, a.entity_id, a.created_at, u.email AS actor_email FROM audit_log a LEFT JOIN users u ON u.id = a.actor_id ORDER BY a.created_at DESC LIMIT ?")
    .bind(limit).all();
  return json({ entries: rows.results, note: "Audit entries record actions and identifiers only, never patient content." });
}

/** Equity analytics computed from real facility locations plus SYNTHETIC demand signals. */
export async function equity(req: Request, env: Env): Promise<Response> {
  const u = await requireUser(req, env);
  requireRole(u, ["platform_admin", "facility_admin", "provider"]);
  const facilities: Facility[] = await loadFacilities(env);
  const sig = await env.DB.prepare("SELECT area, service_code, wheelchair_need, language_need, cost_barrier, no_match, created_at FROM demand_signals").all<{ area: string; service_code: string; wheelchair_need: number; language_need: string | null; cost_barrier: number; no_match: number; created_at: string }>();
  const signals = sig.results;

  const nearestKm = (lat: number, lng: number, code: string): number | null => {
    let best: number | null = null;
    for (const f of facilities) {
      if (!f.services.some((s) => s.code === code && s.available)) continue;
      const d = distanceKm(lat, lng, f.lat, f.lng);
      if (best === null || d < best) best = d;
    }
    return best === null ? null : Math.round(best * 10) / 10;
  };

  const areas = AREAS.map((a) => {
    const here = signals.filter((s) => s.area === a.name);
    const total = here.length;
    const count = (fn: (s: (typeof signals)[number]) => boolean) => here.filter(fn).length;
    const perService = SERVICES.map((svc) => {
      const d = nearestKm(a.lat, a.lng, svc.code);
      return { code: svc.code, name: svc.name, nearestKm: d, gap: d === null || d > GAP_KM };
    });
    const known = perService.map((p) => p.nearestKm).filter((x): x is number => x !== null);
    const avgNearest = known.length ? known.reduce((x, y) => x + y, 0) / known.length : 15;
    const barrierShare = total ? count((s) => s.cost_barrier === 1 || s.wheelchair_need === 1 || s.no_match === 1) / total : 0;
    // Demonstration index only. Not a validated measure.
    const index = Math.round(100 * (0.5 * barrierShare + 0.5 * Math.min(1, avgNearest / 15)));
    return {
      area: a.name, lat: a.lat, lng: a.lng,
      facilities: facilities.filter((f) => nearestArea(f.lat, f.lng) === a.name).length,
      demandSignals: total,
      wheelchairNeeds: count((s) => s.wheelchair_need === 1),
      languageNeeds: count((s) => s.language_need !== null),
      costBarriers: count((s) => s.cost_barrier === 1),
      noMatch: count((s) => s.no_match === 1),
      avgNearestKm: Math.round(avgNearest * 10) / 10,
      gapServices: perService.filter((p) => p.gap).map((p) => p.name),
      perService,
      underservedIndex: index,
    };
  });

  const byService = SERVICES.map((svc) => {
    const offering = facilities.filter((f) => f.services.some((s) => s.code === svc.code && s.available)).length;
    const demand = signals.filter((s) => s.service_code === svc.code).length;
    const areasWithGap = areas.filter((a) => a.perService.find((p) => p.code === svc.code)?.gap).length;
    return { code: svc.code, name: svc.name, facilitiesOffering: offering, demand, areasWithoutNearbyFacility: areasWithGap };
  });

  const byWeek: Record<string, number> = {};
  for (const s of signals) {
    const d = new Date(s.created_at);
    const week = `W${Math.ceil(d.getUTCDate() / 7)}`;
    byWeek[week] = (byWeek[week] ?? 0) + 1;
  }

  const wcConfirmed = facilities.filter((f) => f.accessibility.wheelchair === "full").length;
  const wcPartial = facilities.filter((f) => f.accessibility.wheelchair === "partial").length;
  const wcUnknown = facilities.filter((f) => f.accessibility.wheelchair === "unknown").length;
  const signConfirmed = facilities.filter((f) => f.accessibility.signLanguage === true).length;
  const signUnknown = facilities.filter((f) => f.accessibility.signLanguage === null).length;
  const verifiedPrices = facilities.filter((f) => f.prices.some((p) => p.kind === "verified")).length;
  const noPrices = facilities.filter((f) => f.prices.length === 0).length;
  const inferredServices = facilities.reduce((n, f) => n + f.services.filter((s) => s.source === "inferred").length, 0);

  return json({
    synthetic: { demand: true, people: true, realFacilities: true },
    disclaimer: "Facility locations and names are real (OpenStreetMap). Demand signals, people and referrals are SYNTHETIC demonstration data. Do not read them as real-world statistics.",
    gapThresholdKm: GAP_KM,
    totals: { facilities: facilities.length, demandSignals: signals.length, areas: AREAS.length },
    accessibility: { wheelchairConfirmed: wcConfirmed, wheelchairPartial: wcPartial, wheelchairUnknown: wcUnknown, signLanguageConfirmed: signConfirmed, signLanguageUnknown: signUnknown },
    affordability: { verifiedPriceFacilities: verifiedPrices, facilitiesWithoutAnyPrice: noPrices, inferredServiceListings: inferredServices },
    byService,
    areas,
    demandByWeek: byWeek,
    limitations: [
      "Services are inferred from facility names and types until facilities confirm them.",
      "Prices are not yet collected. Affordability gaps reflect missing data, not confirmed costs.",
      "Area assignment uses approximate district centres.",
    ],
  });
}

export { HttpError };
