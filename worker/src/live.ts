import type { Env } from "./env";
import type { Facility, Service } from "../../shared/types";
import { HttpError } from "./http";
import { nowIso } from "./db";

// Live, global facility search from OpenStreetMap (ODbL). Free, no key. Results are cached.
const OVERPASS = ["https://overpass.openstreetmap.fr/api/interpreter", "https://overpass-api.de/api/interpreter"];
const NOMINATIM = "https://nominatim.openstreetmap.org/search";
const UA = "Terviq/1.0 (health access app; contact via site)";
const FACILITY_TTL_MS = 24 * 3600 * 1000;
const GEO_TTL_MS = 30 * 24 * 3600 * 1000;

type OsmEl = { type: string; id: number; lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Record<string, string> };

// Services are inferred from the name and OSM tags only. They are marked "inferred" and must be confirmed by the facility.
export function inferServices(name: string, kind: string): Service[] {
  const n = name.toLowerCase();
  const codes = new Set<string>();
  if (["hospital", "clinic", "doctors", "centre", "health_centre"].includes(kind)) codes.add("primary_care");
  if (kind === "dentist") codes.add("dental");
  if (kind === "hospital") codes.add("emergency");
  if (/matern|women|obstet|antenatal|gynae|gynec/.test(n)) codes.add("maternal");
  if (/child|paed|pediat|children/.test(n)) codes.add("paediatrics");
  if (/\beye\b|optical|ophthal/.test(n)) codes.add("eye_care");
  if (/mental|psych/.test(n)) codes.add("mental_health");
  if (/lab|diagnos|scan|imaging|radiolog/.test(n)) codes.add("diagnostics_lab");
  if (/physio|rehab/.test(n)) codes.add("physiotherapy");
  if (/\bent\b|ear, nose|ear nose/.test(n)) codes.add("ent");
  return [...codes].map((code) => ({ code, available: true, source: "inferred" as const, waitDays: null }));
}

function facilityType(kind: string): Facility["type"] {
  if (kind === "hospital") return "hospital";
  if (kind === "dentist") return "specialist";
  if (kind === "health_centre" || kind === "centre") return "health_centre";
  return "clinic";
}

async function overpass(ql: string): Promise<{ elements?: OsmEl[] }> {
  for (const url of OVERPASS) {
    try {
      const res = await fetch(url, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", "user-agent": UA }, body: "data=" + encodeURIComponent(ql), signal: AbortSignal.timeout(14000) });
      if (res.ok) return (await res.json()) as { elements?: OsmEl[] };
    } catch {
      // try the next mirror
    }
  }
  throw new HttpError(502, "map_data_unavailable", "The map data service is not responding right now. Try again in a few minutes.");
}

export async function liveFacilities(env: Env, lat: number, lng: number, radiusM: number): Promise<Facility[]> {
  const key = `live:${lat.toFixed(2)}:${lng.toFixed(2)}:${radiusM}`;
  const hit = await env.DB.prepare("SELECT payload_json, fetched_at FROM nearby_cache WHERE cache_key = ?").bind(key).first<{ payload_json: string; fetched_at: string }>();
  if (hit && Date.parse(hit.fetched_at) > Date.now() - FACILITY_TTL_MS) return JSON.parse(hit.payload_json) as Facility[];

  const ql = `[out:json][timeout:25];(nwr(around:${radiusM},${lat},${lng})["amenity"~"^(hospital|clinic|doctors|dentist)$"]["name"];nwr(around:${radiusM},${lat},${lng})["healthcare"~"^(hospital|clinic|doctor|dentist|centre)$"]["name"];);out center tags 200;`;
  const data = await overpass(ql);
  const retrieved = nowIso().slice(0, 10);
  const seen = new Set<string>();
  const out: Facility[] = [];
  for (const e of data.elements ?? []) {
    const t = e.tags ?? {};
    const name = t.name;
    const kind = t.amenity ?? t.healthcare ?? "";
    const la = e.lat ?? e.center?.lat;
    const lo = e.lon ?? e.center?.lon;
    if (!name || la === undefined || lo === undefined) continue;
    const dedupe = name.toLowerCase().trim();
    if (seen.has(dedupe)) continue;
    seen.add(dedupe);
    const phone = t.phone || t["contact:phone"] || "";
    const address = t["addr:full"] || [t["addr:housenumber"], t["addr:street"], t["addr:suburb"] || t["addr:neighbourhood"], t["addr:city"]].filter(Boolean).join(", ") || "Address not recorded";
    const cc = (t["addr:country"] || "").toUpperCase();
    out.push({
      id: `live-${e.type}-${e.id}`,
      name,
      type: facilityType(kind),
      district: t["addr:suburb"] || t["addr:district"] || t["addr:city"] || "",
      city: t["addr:city"] || "",
      country: /^[A-Z]{2}$/.test(cc) ? cc : "",
      lat: la, lng: lo,
      address,
      phone,
      languages: [],
      accessibility: { wheelchair: t.wheelchair === "yes" ? "full" : t.wheelchair === "limited" ? "partial" : t.wheelchair === "no" ? "none" : "unknown", signLanguage: null, communicationBoard: null, hearingLoop: null, lowVision: null, transport: "unknown", accommodations: [] },
      financialAssistance: [],
      dataSource: { name: "OpenStreetMap", osmId: `${e.type}/${e.id}`, licence: "ODbL © OpenStreetMap contributors", retrieved },
      verification: { location: "osm", contact: phone ? "osm" : "none", services: "inferred", prices: "none", languages: "none", accessibility: t.wheelchair ? "osm" : "unknown" },
      services: inferServices(name, kind),
      prices: [],
    } as Facility);
  }
  await env.DB.prepare("INSERT INTO nearby_cache (cache_key, payload_json, fetched_at) VALUES (?,?,?) ON CONFLICT(cache_key) DO UPDATE SET payload_json = excluded.payload_json, fetched_at = excluded.fetched_at")
    .bind(key, JSON.stringify(out), nowIso()).run();
  return out;
}

export async function facilitiesNear(env: Env, lat: number, lng: number, startKm: number): Promise<{ facilities: Facility[]; radiusKm: number }> {
  // Widen the search until at least 5 facilities are found (or 120 km is reached), so a rural point or a
  // state-sized place still gets useful results. The radius used is returned so the page can say so.
  let best: { facilities: Facility[]; radiusKm: number } = { facilities: [], radiusKm: startKm };
  for (const km of [startKm, 50, 120]) {
    if (km < startKm) continue;
    const facilities = await liveFacilities(env, lat, lng, Math.round(km * 1000));
    if (facilities.length > best.facilities.length) best = { facilities, radiusKm: km };
    if (best.facilities.length >= 5) break;
  }
  return best;
}

export interface GeoHit { name: string; lat: number; lng: number; country: string }

// Free place search (OpenStreetMap Nominatim). Cached to respect the usage policy.
export async function geocode(env: Env, q: string, country: string): Promise<GeoHit[]> {
  const key = `geo2:${q.trim().toLowerCase()}`; // worldwide key; the country no longer filters results
  const hit = await env.DB.prepare("SELECT payload_json, fetched_at FROM nearby_cache WHERE cache_key = ?").bind(key).first<{ payload_json: string; fetched_at: string }>();
  if (hit && Date.parse(hit.fetched_at) > Date.now() - GEO_TTL_MS) return JSON.parse(hit.payload_json) as GeoHit[];
  // Worldwide search. The country picker must not filter place names (it caused "California" to return a Lagos spa).
  void country;
  const params = new URLSearchParams({ q, format: "json", limit: "6", addressdetails: "1" });
  let res: Response;
  try {
    res = await fetch(`${NOMINATIM}?${params}`, { headers: { "user-agent": UA, "accept-language": "en" }, signal: AbortSignal.timeout(10000) });
  } catch {
    throw new HttpError(502, "geocode_unreachable", "Place search is not responding right now. Try again or use your location.");
  }
  if (!res.ok) throw new HttpError(502, "geocode_error", "Place search is not available right now. Try again later.");
  const rows = (await res.json()) as Array<{ display_name: string; lat: string; lon: string; address?: { country_code?: string } }>;
  const out: GeoHit[] = rows.map((r) => ({ name: r.display_name, lat: Number(r.lat), lng: Number(r.lon), country: (r.address?.country_code ?? "").toUpperCase() }));
  await env.DB.prepare("INSERT INTO nearby_cache (cache_key, payload_json, fetched_at) VALUES (?,?,?) ON CONFLICT(cache_key) DO UPDATE SET payload_json = excluded.payload_json, fetched_at = excluded.fetched_at")
    .bind(key, JSON.stringify(out), nowIso()).run();
  return out;
}
