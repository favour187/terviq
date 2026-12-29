import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useNavigate } from "react-router-dom";
import { api, ApiError } from "../lib/api";
import { useAuth } from "../lib/auth";
import { AREAS } from "../../shared/areas";
import { SERVICES, LANGUAGE_NAMES } from "../../shared/catalog";
import type { MatchResult, Facility } from "../lib/types";
import { Alert, Button, Check, Field, Input, PageHeader, Select, Stat, Empty, Badge } from "../components/ui";
import FacilityMap, { type MapPoint } from "../components/FacilityMap";
import NearbyPlaces from "../components/NearbyPlaces";
import MatchCard from "../components/MatchCard";
import { naira } from "../lib/format";
import { usePatient } from "../components/PatientPicker";
import { usePrefs } from "../lib/prefs";
import { COUNTRIES } from "../lib/careData";

// Only Nigeria has a loaded facility dataset. Other countries show an honest unavailable state.
const COUNTRIES_WITH_DATA = new Set(["NG", "GH"]);

// Search areas per country. Coordinates are approximate district centres.
const AREAS_BY_COUNTRY: Record<string, { name: string; lat: number; lng: number }[]> = {
  NG: AREAS,
  GH: [
    { name: "Accra Central", lat: 5.6037, lng: -0.187 },
    { name: "Osu", lat: 5.556, lng: -0.183 },
    { name: "East Legon", lat: 5.635, lng: -0.155 },
    { name: "Madina", lat: 5.6806, lng: -0.1666 },
    { name: "Dansoman", lat: 5.559, lng: -0.26 },
    { name: "Tema", lat: 5.6698, lng: -0.0166 },
  ],
};

type Item = MatchResult & { facility: Facility };
interface MatchResp { note: string; results: Item[]; alternatives: Item[]; }
interface FacilityList { count: number; total: number; results: { facility: Facility; distanceKm: number | null }[]; }

export default function Discover() {
  const { user } = useAuth();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const [service, setService] = useState(() => (SERVICES.some((x) => x.code === params.get("service")) ? (params.get("service") as string) : "primary_care"));
  const [geo, setGeo] = useState<{ lat: number; lng: number } | null>(null);
  const [geoMsg, setGeoMsg] = useState<string | null>(null);
  const { prefs } = usePrefs();
  const [country, setCountry] = useState(prefs.country);
  const hasData = COUNTRIES_WITH_DATA.has(country);
  const countryName = COUNTRIES.find((c) => c.code === country)?.name ?? country;
  const countryAreas = AREAS_BY_COUNTRY[country] ?? [];
  const [area, setArea] = useState(() => AREAS_BY_COUNTRY[prefs.country]?.[0]?.name ?? "Garki");
  const [maxKm, setMaxKm] = useState(15);
  const [wheelchair, setWheelchair] = useState(false);
  const [sign, setSign] = useState(false);
  const [langs, setLangs] = useState<string[]>([]);
  const [budget, setBudget] = useState("");
  const [nearest, setNearest] = useState(true);
  const [finAid, setFinAid] = useState(false);
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [resp, setResp] = useState<MatchResp | null>(null);
  const [browse, setBrowse] = useState<FacilityList | null>(null);
  const [compare, setCompare] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const { patient, ready, picker } = usePatient("prep");

  const areaCenter = useMemo(() => countryAreas.find((a) => a.name === area) ?? countryAreas[0] ?? AREAS[0], [area, countryAreas]);
  const center = geo ?? areaCenter;

  function useMyLocation() {
    setGeoMsg(null);
    if (!navigator.geolocation) return setGeoMsg("This browser cannot share your location. Pick an area instead.");
    navigator.geolocation.getCurrentPosition(
      (pos) => { setGeo({ lat: pos.coords.latitude, lng: pos.coords.longitude }); setGeoMsg("Using your location for distances. It is not stored."); },
      () => setGeoMsg("Location was not shared. Pick an area instead."),
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 300_000 },
    );
  }
  const serviceName = SERVICES.find((s) => s.code === service)?.name ?? service;

  async function run() {
    setErr(null);
    if (!hasData) { setResp(null); setBrowse(null); return; }
    setBusy(true);
    try {
      const body = {
        serviceCode: service, lat: center.lat, lng: center.lng, maxDistanceKm: maxKm,
        requireWheelchair: wheelchair, requireSignLanguage: sign, requiredLanguages: langs,
        maxBudgetNgn: budget ? Number(budget) : undefined, preferNearest: nearest, preferFinancialAssistance: finAid,
      };
      const r = await api<MatchResp>("/api/match", { body });
      setResp(r);
      const q = new URLSearchParams({ service, ...(verifiedOnly ? { verifiedPrice: "true" } : {}), lat: String(center.lat), lng: String(center.lng), maxKm: String(maxKm) });
      setBrowse(await api<FacilityList>(`/api/facilities?${q}`));
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : "Search failed. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => { if (ready) run();  }, [ready]);

  const toggleCompare = (id: string) => setCompare((c) => (c.includes(id) ? c.filter((x) => x !== id) : c.length >= 3 ? c : [...c, id]));
  const compared = (resp?.results ?? []).concat(resp?.alternatives ?? []).filter((r) => compare.includes(r.facilityId));
  const points: MapPoint[] = (resp?.results ?? []).slice(0, 15).map((r) => ({ id: r.facilityId, name: r.facility.name, lat: r.facility.lat, lng: r.facility.lng, tone: r.status, label: `Score ${r.score}` }));
  const allowedPicks = user?.role === "caregiver" && !patient?.scopes.includes("prep");

  return (
    <>
      <PageHeader eyebrow="Find care" title="Find care by what you need" subtitle="Choose the service first. Terviq ranks facilities by how well they meet your essential needs, then shows the reasons." />
      {picker && <div className="mb-4">{picker}</div>}
      {!ready && null}
      <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
        <form
          className="space-y-5 self-start rounded-xl2 border border-navy-100 bg-white p-5 shadow-card lg:sticky lg:top-40"
          onSubmit={(e) => { e.preventDefault(); run(); }}
          aria-labelledby="filters-h"
        >
          <h2 id="filters-h" className="text-lg font-semibold text-navy-800">Your needs</h2>
          <Field id="country" label="Country" hint="Facility data is loaded per country. Only countries with a source are searchable.">
            <Select id="country" value={country} onChange={(e) => { const c = e.target.value; setCountry(c); setArea((AREAS_BY_COUNTRY[c] ?? [])[0]?.name ?? ""); setGeo(null); setResp(null); setBrowse(null); }}>
              {COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.name}{COUNTRIES_WITH_DATA.has(c.code) ? "" : " (no data yet)"}</option>)}
            </Select>
          </Field>
          <Field id="service" label="Service needed">
            <Select id="service" value={service} onChange={(e) => setService(e.target.value)}>
              {SERVICES.map((s) => <option key={s.code} value={s.code}>{s.name}</option>)}
            </Select>
          </Field>
          <Field id="area" label="Where you are" hint="Used to measure distance. Your location is used only for this search, and only if you allow it.">
            <div className="mb-2 flex flex-wrap items-center gap-2"><button type="button" onClick={useMyLocation} className="min-h-[44px] rounded-xl border-2 border-navy-100 bg-white px-4 font-semibold text-navy-800 hover:border-teal-600">Use my location</button>{geo && <button type="button" onClick={() => { setGeo(null); setGeoMsg(null); }} className="min-h-[44px] rounded-xl px-3 font-semibold text-navy-800 underline">Use area instead</button>}</div>
            {geoMsg && <p role="status" className="mb-2 text-sm text-slate-800">{geoMsg}</p>}
            <Select id="area" value={area} onChange={(e) => setArea(e.target.value)}>
              {countryAreas.map((a) => <option key={a.name} value={a.name}>{a.name}</option>)}
            </Select>
          </Field>
          <Field id="maxkm" label={`Maximum distance: ${maxKm} km`}>
            <input id="maxkm" type="range" min={2} max={40} step={1} value={maxKm} onChange={(e) => setMaxKm(Number(e.target.value))} className="h-8 w-full accent-teal-600" />
          </Field>
          <fieldset className="space-y-2">
            <legend className="mb-2 font-semibold text-navy-800">Essential requirements</legend>
            <Check id="wc" label="Wheelchair access" hint="Essential. Unconfirmed access is flagged." checked={wheelchair} onChange={setWheelchair} />
            <Check id="sl" label="Sign language support" hint="Essential. Unconfirmed support is flagged." checked={sign} onChange={setSign} />
          </fieldset>
          <fieldset className="space-y-2">
            <legend className="mb-2 font-semibold text-navy-800">Language staff can speak</legend>
            {Object.entries(LANGUAGE_NAMES).filter(([c]) => c !== "nsl").map(([c, n]) => (
              <Check key={c} id={`lang-${c}`} label={n} checked={langs.includes(c)} onChange={(v) => setLangs((l) => (v ? [...l, c] : l.filter((x) => x !== c)))} />
            ))}
          </fieldset>
          <Field id="budget" label="Budget for this visit (₦, optional)">
            <Input id="budget" inputMode="numeric" value={budget} onChange={(e) => setBudget(e.target.value.replace(/[^0-9]/g, ""))} placeholder="e.g. 15000" />
          </Field>
          <fieldset className="space-y-2">
            <legend className="mb-2 font-semibold text-navy-800">Preferences</legend>
            <Check id="near" label="Closest first" checked={nearest} onChange={setNearest} />
            <Check id="fin" label="Prefers facilities listing financial assistance" checked={finAid} onChange={setFinAid} />
            <Check id="ver" label="Show only facilities with a verified price" checked={verifiedOnly} onChange={setVerifiedOnly} />
          </fieldset>
          <Button type="submit" disabled={busy || allowedPicks || !hasData} className="w-full">{busy ? "Matching…" : "Find matching facilities"}</Button>
          {allowedPicks && <p className="text-sm text-amber-900">This patient has not approved preparing visits for them.</p>}
        </form>

        <div className="min-w-0 space-y-6">
          {err && <Alert tone="error">{err}</Alert>}
          <NearbyPlaces lat={center.lat} lng={center.lng} areaName={area} />
          {!hasData && (
            <Alert tone="info">Facility data for {countryName} is not available yet. We could not load a verified source for it, so no facilities are shown rather than guessed. Choose Nigeria or Ghana to search a loaded dataset.</Alert>
          )}
          {resp && (
            <>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                <Stat label="Facilities listing this service" value={browse?.count ?? 0} hint={`of ${browse?.total ?? 0} in the dataset`} />
                <Stat label="Meet all essentials" value={resp.results.filter((r) => r.status === "eligible").length} />
                <Stat label="Need confirmation" value={resp.results.filter((r) => r.status === "partial").length} />
                <Stat label="Verified prices shown" value={resp.results.filter((r) => r.priceKind === "verified").length} hint="Others are not yet verified" />
              </div>
              <Alert tone="info">{resp.note} Service listings are inferred from facility names and types unless a facility has confirmed them.</Alert>
              <FacilityMap points={points} height={340} />
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
                Matches are a guide to help you ask the right questions. They are not a recommendation for medical care.
              </div>
            </>
          )}

          {resp && resp.results.length === 0 && <Empty>No facilities listed for this service. Try a different service or a wider distance.</Empty>}
          <div className="space-y-4" aria-live="polite">
            {resp?.results.map((r) => (
              <MatchCard key={r.facilityId} item={r} selected={compare.includes(r.facilityId)} onToggle={() => toggleCompare(r.facilityId)} />
            ))}
          </div>

          {resp && resp.alternatives.length > 0 && (
            <section aria-labelledby="alt-h" className="space-y-4">
              <h2 id="alt-h" className="text-xl font-semibold text-navy-800">Alternatives to consider</h2>
              <p className="text-slate-700">These facilities do not yet meet every essential need. Check the missing items before you go.</p>
              {resp.alternatives.map((r) => <MatchCard key={r.facilityId} item={r} />)}
            </section>
          )}

          {compared.length >= 2 && (
            <section aria-labelledby="cmp-h" className="overflow-x-auto rounded-xl2 border border-navy-100 bg-white p-4 shadow-card">
              <h2 id="cmp-h" className="mb-3 text-xl font-semibold text-navy-800">Compare ({compared.length})</h2>
              <table className="w-full min-w-[640px] text-left text-sm">
                <caption className="sr-only">Comparison of selected facilities</caption>
                <thead><tr className="border-b border-navy-100"><th scope="col" className="p-2">Measure</th>{compared.map((c) => <th scope="col" key={c.facilityId} className="p-2">{c.facility.name}</th>)}</tr></thead>
                <tbody>
                  <tr className="border-b border-navy-50"><th scope="row" className="p-2">Score</th>{compared.map((c) => <td key={c.facilityId} className="p-2 font-bold">{c.score}</td>)}</tr>
                  <tr className="border-b border-navy-50"><th scope="row" className="p-2">Status</th>{compared.map((c) => <td key={c.facilityId} className="p-2">{c.status}</td>)}</tr>
                  <tr className="border-b border-navy-50"><th scope="row" className="p-2">Distance</th>{compared.map((c) => <td key={c.facilityId} className="p-2">{c.distanceKm != null ? `${c.distanceKm} km` : "Unknown"}</td>)}</tr>
                  <tr className="border-b border-navy-50"><th scope="row" className="p-2">Wheelchair access</th>{compared.map((c) => <td key={c.facilityId} className="p-2">{c.facility.accessibility.wheelchair === "unknown" ? "Not confirmed" : c.facility.accessibility.wheelchair}</td>)}</tr>
                  <tr className="border-b border-navy-50"><th scope="row" className="p-2">Sign language</th>{compared.map((c) => <td key={c.facilityId} className="p-2">{c.facility.accessibility.signLanguage === true ? "Yes" : "Not confirmed"}</td>)}</tr>
                  <tr className="border-b border-navy-50"><th scope="row" className="p-2">Price for {serviceName}</th>{compared.map((c) => <td key={c.facilityId} className="p-2">{c.estimateNgn != null ? <>{naira(c.estimateNgn)} <Badge tone={c.priceKind === "verified" ? "verified" : "estimate"}>{c.priceKind}</Badge></> : <Badge tone="inferred">Not yet verified</Badge>}</td>)}</tr>
                  <tr><th scope="row" className="p-2">Phone</th>{compared.map((c) => <td key={c.facilityId} className="p-2">{c.facility.phone || "Not listed"}</td>)}</tr>
                </tbody>
              </table>
            </section>
          )}

          {browse && (
            <section aria-labelledby="browse-h">
              <h2 id="browse-h" className="mb-3 text-xl font-semibold text-navy-800">All facilities listing {serviceName}</h2>
              <ul className="grid gap-3 md:grid-cols-2">
                {browse.results.map((b) => (
                  <li key={b.facility.id}>
                    <button onClick={() => nav(`/app/facilities/${encodeURIComponent(b.facility.id)}`)} className="w-full rounded-xl border border-navy-100 bg-white p-4 text-left shadow-card hover:border-teal-300 focus-visible:outline-teal-600">
                      <span className="block font-semibold text-navy-800">{b.facility.name}</span>
                      <span className="block text-sm text-slate-700">{b.facility.type.replace("_", " ")}{b.distanceKm != null ? ` · ${b.distanceKm} km from ${area}` : ""}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </>
  );
}
