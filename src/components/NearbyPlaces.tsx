import { useState } from "react";
import { api, ApiError } from "../lib/api";
import { Alert, Badge, Button, Field, Select } from "./ui";

interface Place { id: string; name: string; address: string; distanceKm: number; openNow: boolean | null; rating: number | null; phone: string | null; mapsUrl: string | null; status: string | null; }
interface NearbyResp { source: string; attribution: string; results: Place[]; fetchedAt: string; cached?: boolean; }

// Live nearby search through Google Places. Location is sent to Google only when the user presses the button.
export default function NearbyPlaces({ lat, lng, areaName }: { lat: number; lng: number; areaName: string }) {
  const [type, setType] = useState<"pharmacy" | "hospital">("pharmacy");
  const [radius, setRadius] = useState(5000);
  const [source, setSource] = useState<"osm" | "google">("osm");
  const [busy, setBusy] = useState(false);
  const [resp, setResp] = useState<NearbyResp | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function search() {
    setBusy(true); setErr(null); setResp(null);
    try {
      const q = new URLSearchParams({ lat: String(lat), lng: String(lng), type, radiusM: String(radius), source });
      setResp(await api<NearbyResp>(`/api/nearby?${q}`));
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : "Nearby search failed. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="nearby-h" className="rounded-xl2 border border-navy-100 bg-white p-5 shadow-card">
      <h2 id="nearby-h" className="text-lg font-semibold text-navy-800">Nearby pharmacies and hospitals</h2>
      <p className="mt-1 text-sm text-slate-700">Sorted by distance from {areaName}. Your search point is sent to the map data service only when you press the button.</p>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4 sm:items-end">
        <Field id="nb-source" label="Map data">
          <Select id="nb-source" value={source} onChange={(e) => setSource(e.target.value as "osm" | "google")}>
            <option value="osm">OpenStreetMap (free)</option>
            <option value="google">Google Places (needs a key)</option>
          </Select>
        </Field>
        <Field id="nb-type" label="Show">
          <Select id="nb-type" value={type} onChange={(e) => setType(e.target.value as "pharmacy" | "hospital")}>
            <option value="pharmacy">Pharmacies</option>
            <option value="hospital">Hospitals</option>
          </Select>
        </Field>
        <Field id="nb-radius" label="Within">
          <Select id="nb-radius" value={radius} onChange={(e) => setRadius(Number(e.target.value))}>
            <option value={2000}>2 km</option>
            <option value={5000}>5 km</option>
            <option value={10000}>10 km</option>
            <option value={20000}>20 km</option>
          </Select>
        </Field>
        <Button type="button" onClick={search} disabled={busy}>{busy ? "Searching…" : "Search nearby"}</Button>
      </div>

      {err && <div className="mt-4"><Alert tone="warn">{err}</Alert></div>}

      <p className="mt-4 text-sm text-slate-800">
        Want to compare on Google Maps?{" "}
        <a href={`https://www.google.com/maps/search/${type}/@${lat},${lng},14z`} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[44px] items-center font-semibold text-teal-700 underline">
          Search {type === "pharmacy" ? "pharmacies" : "hospitals"} near {areaName} in Google Maps
        </a>. Opening it sends your search point to Google.
      </p>

      {resp && (
        <div className="mt-4">
          {resp.results.length === 0 ? (
            <p className="text-slate-700">No {type === "pharmacy" ? "pharmacies" : "hospitals"} found within {radius / 1000} km. Try a larger distance.</p>
          ) : (
            <ul className="space-y-3">
              {resp.results.map((p) => (
                <li key={p.id} className="rounded-xl border border-navy-100 p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-navy-800">{p.name}</span>
                    {p.openNow === true && <Badge tone="ok">Open now</Badge>}
                    {p.openNow === false && <Badge tone="warn">Closed now</Badge>}
                    {p.status && p.status !== "OPERATIONAL" && <Badge tone="warn">{p.status.replace(/_/g, " ").toLowerCase()}</Badge>}
                  </div>
                  <p className="mt-1 text-sm text-slate-700">{p.address}</p>
                  <p className="mt-1 text-sm text-slate-700">{p.distanceKm} km away{p.rating ? ` · rated ${p.rating}` : ""}{p.phone ? ` · ${p.phone}` : ""}</p>
                  {p.mapsUrl && <a href={p.mapsUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-[44px] items-center font-semibold text-teal-700 underline">{resp.source === "Google Places" ? "Open in Google Maps" : "View on OpenStreetMap"}</a>}
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 text-xs text-slate-700">{resp.attribution.replace(/\.$/, "")}. Checked {new Date(resp.fetchedAt).toLocaleTimeString("en-GB", { timeZone: "Africa/Lagos" })} (Lagos time){resp.cached ? ", from a recent search" : ""}. Confirm opening hours by phone.</p>
        </div>
      )}
    </section>
  );
}
