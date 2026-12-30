import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { MapPin, Search, SlidersHorizontal, Navigation, CheckCircle2 } from "lucide-react";
import { api, ApiError } from "../lib/api";
import { useAuth } from "../lib/auth";
import { AREAS } from "../../shared/areas";
import { SERVICES, LANGUAGE_NAMES } from "../../shared/catalog";
import type { MatchResult, Facility } from "../lib/types";
import { Alert, Button, Check, Empty, Field, Input, PageHeader, Select, Stat, Badge } from "../components/ui";
import FacilityMap, { type MapPoint } from "../components/FacilityMap";
import MatchCard from "../components/MatchCard";
import NearbyPlaces from "../components/NearbyPlaces";
import { naira } from "../lib/format";
import { usePatient } from "../components/PatientPicker";
import { usePrefs } from "../lib/prefs";
import { ALL_COUNTRIES, countryName } from "../lib/countries";

type Item = MatchResult & { facility: Facility };
interface MatchResp { note: string; results: Item[]; alternatives: Item[]; searchRadiusKm: number | null; }
interface GeoHit { name: string; lat: number; lng: number; country: string }

// Countries with a curated neighbourhood list. Everywhere else searches live from OpenStreetMap around a place.
const SEEDED_AREAS: Record<string, { name: string; lat: number; lng: number }[]> = {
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

interface Point { name: string; lat: number; lng: number; source: "area" | "place" | "location" }

export default function Discover() {
  const { user } = useAuth();
  const nav = useNavigate();
  const { prefs } = usePrefs();
  const [params] = useSearchParams();
  const { patient, ready, picker } = usePatient("prep");

  const [service, setService] = useState(() => (SERVICES.some((x) => x.code === params.get("service")) ? (params.get("service") as string) : "primary_care"));
  const [country, setCountry] = useState(prefs.country || "NG");
  const [area, setArea] = useState(() => (SEEDED_AREAS[prefs.country || "NG"]?.[0]?.name ?? ""));
  const [placeQ, setPlaceQ] = useState("");
  const [placeHits, setPlaceHits] = useState<GeoHit[] | null>(null);
  const [point, setPoint] = useState<Point | null>(null);
  const [geoMsg, setGeoMsg] = useState<string | null>(null);
  const [maxKm, setMaxKm] = useState(15);
  const [wheelchair, setWheelchair] = useState(false);
  const [sign, setSign] = useState(false);
  const [langs, setLangs] = useState<string[]>([]);
  const [budget, setBudget] = useState("");
  const [nearest, setNearest] = useState(true);
  const [finAid, setFinAid] = useState(false);
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [resp, setResp] = useState<MatchResp | null>(null);
  const [browse, setBrowse] = useState<{ count: number; total: number; results: { facility: Facility; distanceKm: number | null }[] } | null>(null);
  const [mode, setMode] = useState<"seeded" | "live" | null>(null);
  const [compare, setCompare] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const seeded = SEEDED_AREAS[country];
  const seededPoint: Point | null = useMemo(() => {
    if (!seeded) return null;
    const a = seeded.find((x) => x.name === area) ?? seeded[0];
    return a ? { name: a.name, lat: a.lat, lng: a.lng, source: "area" } : null;
  }, [seeded, area]);
  const active: Point | null = point ?? seededPoint;
  const serviceName = SERVICES.find((s) => s.code === service)?.name ?? service;
  const allowedPicks = user?.role === "caregiver" && !patient?.scopes.includes("prep");

  // Changing country resets the chosen place.
  function changeCountry(c: string) {
    setCountry(c); setPoint(null); setPlaceHits(null); setPlaceQ(""); setResp(null); setBrowse(null); setMode(null);
    setArea((SEEDED_AREAS[c] ?? [])[0]?.name ?? "");
  }

  function useMyLocation() {
    setGeoMsg(null);
    if (!navigator.geolocation) return setGeoMsg("This browser cannot share your location. Search a place instead.");
    navigator.geolocation.getCurrentPosition(
      (pos) => { setPoint({ name: "your location", lat: pos.coords.latitude, lng: pos.coords.longitude, source: "location" }); setGeoMsg("Using your location for this search. It is not stored."); },
      () => setGeoMsg("Location was not shared. Search a place instead."),
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 300_000 },
    );
  }

  async function searchPlace(e?: FormEvent) {
    e?.preventDefault();
    setErr(null); setPlaceHits(null);
    if (placeQ.trim().length < 2) return setErr("Type a town, area or landmark (at least 2 letters).");
    setBusy(true);
    try {
      const r = await api<{ results: GeoHit[] }>(`/api/places/search?q=${encodeURIComponent(placeQ.trim())}&country=${encodeURIComponent(country)}`);
      if (r.results.length === 0) { setErr(`No place found called "${placeQ}". Try a nearby town or a larger area name.`); setPlaceHits(null); return; }
      setPlaceHits(r.results);
      // Use the best match straight away, so the search does not stop at a list the user has to act on.
      const first = placeFromHit(r.results[0]);
      setPoint(first);
      setBusy(false);
      await run(first);
      return;
    } catch (e2) {
      setErr(e2 instanceof ApiError ? e2.message : "Place search failed. Please try again.");
    } finally { setBusy(false); }
  }

  function placeFromHit(h: GeoHit): Point {
    return { name: h.name.split(",").slice(0, 2).join(",").trim(), lat: h.lat, lng: h.lng, source: "place" };
  }

  function pickHit(h: GeoHit) {
    const pt = placeFromHit(h);
    setPoint(pt);
    setPlaceHits(null);
    run(pt);
  }

  async function run(at?: Point) {
    setErr(null);
    const target = at ?? active;
    if (!target) return setErr("Choose a place or use your location first.");
    if (allowedPicks) return;
    const live = at ? true : !(seeded && !point);
    setBusy(true);
    try {
      const body: Record<string, unknown> = {
        serviceCode: service, lat: target.lat, lng: target.lng, maxDistanceKm: maxKm,
        requireWheelchair: wheelchair, requireSignLanguage: sign, requiredLanguages: langs,
        maxBudgetNgn: budget ? Number(budget) : undefined, preferNearest: nearest, preferFinancialAssistance: finAid,
        ...(live ? { live: true } : {}),
      };
      const r = await api<MatchResp>("/api/match", { body });
      setResp(r);
      setMode(live ? "live" : "seeded");
      const all = r.results.concat(r.alternatives);
      setBrowse({ count: r.results.length, total: all.length, results: all.map((x) => ({ facility: x.facility, distanceKm: x.distanceKm })) });
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : "Search failed. Please try again.");
    } finally { setBusy(false); }
  }

  useEffect(() => { if (ready && active && !allowedPicks) run(); }, [ready]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggleCompare = (id: string) => setCompare((c) => (c.includes(id) ? c.filter((x) => x !== id) : c.length >= 3 ? c : [...c, id]));
  const compared = (resp?.results ?? []).concat(resp?.alternatives ?? []).filter((r) => compare.includes(r.facilityId));
  const points: MapPoint[] = (resp?.results ?? []).slice(0, 15).map((r) => ({ id: r.facilityId, name: r.facility.name, lat: r.facility.lat, lng: r.facility.lng, tone: r.status, label: `Score ${r.score}` }));
  const center = active ?? { lat: 0, lng: 0, name: "", source: "area" as const };

  return (
    <div className="space-y-8">
      <PageHeader icon={<Search size={24} aria-hidden="true" />}
        eyebrow="Find care"
        title="Find care near you"
        subtitle="Pick what you need, then where you are. Terviq ranks facilities by how well they meet your essential needs and shows the reasons. Works in any country."
      />
      {picker && <div>{picker}</div>}

      <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
        <form
          className="space-y-6 self-start rounded-xl2 border border-navy-100 bg-white p-5 shadow-card lg:sticky lg:top-40"
          onSubmit={(e) => { e.preventDefault(); run(); }}
          aria-labelledby="filters-h"
        >
          <div className="flex items-center gap-2"><SlidersHorizontal size={18} className="text-teal-700" aria-hidden="true" /><h2 id="filters-h" className="text-lg font-semibold text-navy-800">Your search</h2></div>

          <section aria-labelledby="step1" className="space-y-3">
            <h3 id="step1" className="text-sm font-bold uppercase tracking-wide text-teal-700">1. Where</h3>
            <Field id="country" label="Country">
              <Select id="country" value={country} onChange={(e) => changeCountry(e.target.value)}>
                {ALL_COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
              </Select>
            </Field>
            {seeded && !point && (
              <Field id="area" label="Neighbourhood" hint="Curated list for this country.">
                <Select id="area" value={area} onChange={(e) => setArea(e.target.value)}>
                  {seeded.map((a) => <option key={a.name} value={a.name}>{a.name}</option>)}
                </Select>
              </Field>
            )}
            <div role="search" className="space-y-2">
              <Field id="place" label="Or search a town, area or landmark" hint="Uses free OpenStreetMap place search.">
                <div className="flex gap-2">
                  <Input id="place" value={placeQ} onChange={(e) => setPlaceQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); searchPlace(); } }} placeholder="e.g. Kisumu, Nairobi CBD" maxLength={120} />
                  <Button type="button" variant="secondary" onClick={() => searchPlace()} disabled={busy} aria-label="Search place"><Search size={18} aria-hidden="true" /></Button>
                </div>
              </Field>
            </div>
            {placeHits && placeHits.length > 0 && (
              <ul className="space-y-2" aria-label="Place results">
                {placeHits.map((h) => (
                  <li key={`${h.lat}${h.lng}`}>
                    <button type="button" onClick={() => pickHit(h)} className="min-h-[44px] w-full rounded-xl border-2 border-navy-100 bg-white p-3 text-left text-sm text-navy-800 hover:border-teal-600">{h.name}<span className="mt-0.5 block text-xs text-slate-700">{countryName(h.country)}</span></button>
                  </li>
                ))}
              </ul>
            )}
            <div>
              <Button type="button" variant="outline" onClick={useMyLocation} className="w-full"><Navigation size={16} aria-hidden="true" /> Use my location</Button>
              {geoMsg && <p role="status" className="mt-2 text-sm text-slate-800">{geoMsg}</p>}
            </div>
            {point && <p className="rounded-xl bg-teal-50 p-3 text-sm text-navy-800"><MapPin size={14} className="mr-1 inline" aria-hidden="true" />Searching around <strong>{point.name}</strong>. <button type="button" className="font-semibold text-teal-800 underline" onClick={() => setPoint(null)}>Clear</button></p>}
            <Field id="maxkm" label={`Within ${maxKm} km (widens automatically if nothing is found)`}>
              <input id="maxkm" type="range" min={2} max={40} step={1} value={maxKm} onChange={(e) => setMaxKm(Number(e.target.value))} className="h-8 w-full accent-teal-600" />
            </Field>
          </section>

          <section aria-labelledby="step2" className="space-y-3">
            <h3 id="step2" className="text-sm font-bold uppercase tracking-wide text-teal-700">2. What you need</h3>
            <Field id="service" label="Service">
              <Select id="service" value={service} onChange={(e) => setService(e.target.value)}>
                {SERVICES.map((s) => <option key={s.code} value={s.code}>{s.name}</option>)}
              </Select>
            </Field>
            <fieldset className="space-y-2">
              <legend className="mb-2 font-semibold text-navy-800">Essential requirements</legend>
              <Check id="wc" label="Wheelchair access" hint="Unconfirmed access is flagged." checked={wheelchair} onChange={setWheelchair} />
              <Check id="sl" label="Sign language support" hint="Unconfirmed support is flagged." checked={sign} onChange={setSign} />
            </fieldset>
            <fieldset className="space-y-2">
              <legend className="mb-2 font-semibold text-navy-800">Language staff can speak</legend>
              {Object.entries(LANGUAGE_NAMES).filter(([c]) => c !== "nsl").map(([c, n]) => (
                <Check key={c} id={`lang-${c}`} label={n} checked={langs.includes(c)} onChange={(v) => setLangs((l) => (v ? [...l, c] : l.filter((x) => x !== c)))} />
              ))}
            </fieldset>
          </section>

          <section aria-labelledby="step3" className="space-y-3">
            <h3 id="step3" className="text-sm font-bold uppercase tracking-wide text-teal-700">3. Preferences</h3>
            <Field id="budget" label="Budget for this visit (optional)" hint="Entered in local currency. Terviq does not convert currency.">
              <Input id="budget" inputMode="numeric" value={budget} onChange={(e) => setBudget(e.target.value.replace(/[^0-9]/g, ""))} placeholder="e.g. 15000" />
            </Field>
            <Check id="near" label="Closest first" checked={nearest} onChange={setNearest} />
            <Check id="fin" label="Prefers facilities listing financial assistance" checked={finAid} onChange={setFinAid} />
            <Check id="ver" label="Show only facilities with a verified price" checked={verifiedOnly} onChange={setVerifiedOnly} />
          </section>

          <Button type="submit" disabled={busy || allowedPicks || !active} className="w-full">{busy ? "Searching…" : "Find matching facilities"}</Button>
          {!active && <p className="text-sm text-slate-800">Choose a place, search a town, or use your location to start.</p>}
          {allowedPicks && <p className="text-sm text-amber-900">This patient has not approved preparing visits for them.</p>}
        </form>

        <div className="min-w-0 space-y-6">
          {err && <Alert tone="error">{err}</Alert>}

          {resp && mode && (
            <div className={`flex items-start gap-3 rounded-xl2 border p-4 text-sm ${mode === "live" ? "border-teal-200 bg-teal-50 text-navy-800" : "border-navy-100 bg-white text-navy-800"}`}>
              <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-teal-700" aria-hidden="true" />
              <p>
                {mode === "live"
                  ? <>Live search of OpenStreetMap around <strong>{center.name}</strong>{resp.searchRadiusKm && resp.searchRadiusKm > maxKm ? <> (no facilities within {maxKm} km, so the search widened to {resp.searchRadiusKm} km)</> : null}. Facilities and services come from public map data, so most are <strong>inferred</strong> until the facility confirms them.</>
                  : <>Curated dataset for <strong>{area}</strong>. Services are inferred from facility names and types unless a facility has confirmed them.</>}
              </p>
            </div>
          )}

          {!resp && !busy && active && <Empty>Press “Find matching facilities” to see results.</Empty>}

          {resp && (
            <>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                <Stat label="Listing this service" value={browse?.count ?? 0} hint={`of ${browse?.total ?? 0} found`} />
                <Stat label="Meet all essentials" value={resp.results.filter((r) => r.status === "eligible").length} />
                <Stat label="Need confirmation" value={resp.results.filter((r) => r.status === "partial").length} />
                <Stat label="Verified prices" value={resp.results.filter((r) => r.priceKind === "verified").length} hint="Most are not yet verified" />
              </div>
              <Alert tone="info">{resp.note}</Alert>
              {points.length > 0 && <FacilityMap points={points} height={340} />}
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
                Matches help you ask the right questions. They are not a recommendation for medical care.
              </div>
            </>
          )}

          {resp && resp.results.length === 0 && <Empty>No facilities found for this service here. Try a different service, a wider distance, or another place.</Empty>}

          <div className="space-y-4" aria-live="polite">
            {resp?.results.map((r) => (
              <MatchCard key={r.facilityId} item={r} selected={compare.includes(r.facilityId)} onToggle={() => toggleCompare(r.facilityId)} />
            ))}
          </div>

          {resp && resp.alternatives.length > 0 && (
            <section aria-labelledby="alt-h" className="space-y-4">
              <h2 id="alt-h" className="text-xl font-semibold text-navy-800">Alternatives to consider</h2>
              <p className="text-slate-800">These do not yet meet every essential need. Check the missing items before you go.</p>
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
                  <tr className="border-b border-navy-50"><th scope="row" className="p-2">Price for {serviceName}</th>{compared.map((c) => <td key={c.facilityId} className="p-2">{c.estimateNgn != null ? <>{naira(c.estimateNgn)} <Badge tone={c.priceKind === "verified" ? "verified" : "estimate"}>{c.priceKind}</Badge></> : <Badge tone="neutral">No price listed</Badge>}</td>)}</tr>
                  <tr><th scope="row" className="p-2">Phone</th>{compared.map((c) => <td key={c.facilityId} className="p-2">{c.facility.phone || "Not listed"}</td>)}</tr>
                </tbody>
              </table>
            </section>
          )}

          {browse && browse.results.length > 0 && (
            <section aria-labelledby="browse-h">
              <h2 id="browse-h" className="mb-3 text-xl font-semibold text-navy-800">All facilities found</h2>
              <ul className="grid gap-3 md:grid-cols-2">
                {browse.results.map((b) => (
                  <li key={b.facility.id}>
                    <button onClick={() => nav(`/app/facilities/${encodeURIComponent(b.facility.id)}`)} className="w-full rounded-xl border border-navy-100 bg-white p-4 text-left shadow-card hover:border-teal-300 focus-visible:outline-teal-600">
                      <span className="block font-semibold text-navy-800">{b.facility.name}</span>
                      <span className="block text-sm text-slate-800">{b.facility.type.replace("_", " ")}{b.distanceKm != null ? ` · ${b.distanceKm} km` : ""}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {active && <NearbyPlaces lat={center.lat} lng={center.lng} areaName={center.name || area} />}
        </div>
      </div>
    </div>
  );
}
