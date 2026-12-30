import { useEffect, useState } from "react";
import { Scale } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis, PieChart, Pie, Cell } from "recharts";
import { api } from "../lib/api";
import { Alert, Badge, Card, PageHeader, Stat, Spinner } from "../components/ui";
import FacilityMap, { type MapPoint } from "../components/FacilityMap";
import { usePrefs } from "../lib/prefs";

interface Area { area: string; lat: number; lng: number; facilities: number; demandSignals: number; wheelchairNeeds: number; languageNeeds: number; costBarriers: number; noMatch: number; avgNearestKm: number; gapServices: string[]; underservedIndex: number; }
interface Eq {
  disclaimer: string; gapThresholdKm: number;
  totals: { facilities: number; demandSignals: number; areas: number };
  accessibility: { wheelchairConfirmed: number; wheelchairPartial: number; wheelchairUnknown: number; signLanguageConfirmed: number; signLanguageUnknown: number };
  affordability: { verifiedPriceFacilities: number; facilitiesWithoutAnyPrice: number; inferredServiceListings: number };
  byService: { code: string; name: string; facilitiesOffering: number; demand: number; areasWithoutNearbyFacility: number }[];
  areas: Area[];
  demandByWeek: Record<string, number>;
  limitations: string[];
}

const COLORS = ["#087F78", "#B45309", "#5B3FA0", "#B91C1C", "#102A43"];

export default function Equity() {
  const [d, setD] = useState<Eq | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const { prefs } = usePrefs();
  useEffect(() => { api<Eq>("/api/equity").then(setD).catch((e) => setErr(e instanceof Error ? e.message : "Could not load equity data.")); }, []);

  if (err) return <Alert tone="error">{err}</Alert>;
  if (!d) return <Spinner label="Loading equity analytics" />;

  const top = [...d.areas].sort((a, b) => b.underservedIndex - a.underservedIndex).slice(0, 5);
  const points: MapPoint[] = d.areas.map((a) => ({ id: a.area, name: a.area, lat: a.lat, lng: a.lng, tone: a.underservedIndex >= 50 ? "ineligible" : a.underservedIndex >= 35 ? "partial" : "eligible", label: `Underserved index ${a.underservedIndex} · ${a.facilities} facilities` }));
  const wcData = [
    { name: "Confirmed", value: d.accessibility.wheelchairConfirmed },
    { name: "Partly", value: d.accessibility.wheelchairPartial },
    { name: "Not confirmed", value: d.accessibility.wheelchairUnknown },
  ];
  const weekData = Object.entries(d.demandByWeek).sort().map(([week, n]) => ({ week, n }));

  return (
    <>
      <PageHeader icon={<Scale size={24} aria-hidden="true" />} eyebrow="Healthcare equity" title="Equity dashboard" subtitle="Where access to care is harder, and which barriers appear most often. Read the disclaimer before drawing conclusions." />
      <Alert tone="warn"><span className="font-semibold">Demonstration analytics.</span> {d.disclaimer}</Alert>
      <div className="my-6 flex flex-wrap gap-2">
        <Badge tone="verified">Facility locations: real (OpenStreetMap)</Badge>
        <Badge tone="synthetic">Demand signals: synthetic</Badge>
        <Badge tone="synthetic">People and referrals: synthetic</Badge>
        {prefs.highContrast && <Badge tone="neutral">High contrast on</Badge>}
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Facilities mapped" value={d.totals.facilities} hint="Real, from OpenStreetMap" />
        <Stat label="Service gap checks" value={d.byService.reduce((n, s) => n + s.areasWithoutNearbyFacility, 0)} hint={`Areas with no facility within ${d.gapThresholdKm} km`} />
        <Stat label="Wheelchair access confirmed" value={d.accessibility.wheelchairConfirmed} hint={`${d.accessibility.wheelchairUnknown} not yet confirmed`} />
        <Stat label="Verified prices" value={d.affordability.verifiedPriceFacilities} hint={`${d.affordability.facilitiesWithoutAnyPrice} facilities have no price data`} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card title="Geographic accessibility: underserved index by area">
          <p className="mb-3 text-sm text-slate-700">Combines barrier share (synthetic signals) with average distance to the nearest facility for each service. A demonstration index, not a validated measure.</p>
          <FacilityMap points={points} height={360} linkBase="/app/discover" />
          <ul className="mt-4 space-y-2">
            {top.map((a) => (
              <li key={a.area} className="flex items-center justify-between gap-3 text-sm">
                <span className="font-semibold text-navy-800">{a.area}</span>
                <span className="flex-1"><span className="block h-3 rounded-full bg-navy-50"><span className="block h-3 rounded-full bg-ai-600" style={{ width: `${a.underservedIndex}%` }} /></span></span>
                <span className="w-24 text-right">{a.underservedIndex} · {a.facilities} fac.</span>
              </li>
            ))}
          </ul>
        </Card>

        <Card title="Service gaps: facilities offering each service">
          <div className="h-[340px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={d.byService} layout="vertical" margin={{ left: 20, right: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#D9E2EC" />
                <XAxis type="number" allowDecimals={false} />
                <YAxis dataKey="name" type="category" width={170} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="facilitiesOffering" name="Facilities offering (inferred unless confirmed)" fill="#087F78" radius={[0, 6, 6, 0]} />
                <Bar dataKey="areasWithoutNearbyFacility" name="Areas with no facility within 5 km" fill="#B91C1C" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card title="Service demand patterns (synthetic)">
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={d.byService}>
                <CartesianGrid strokeDasharray="3 3" stroke="#D9E2EC" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} interval={0} angle={-25} textAnchor="end" height={90} />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="demand" name="Demand signals (synthetic)" fill="#5B3FA0" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="mt-2 text-sm text-slate-700">Weekly signal counts (December): {weekData.map((w) => `${w.week}: ${w.n}`).join(" · ")}</p>
        </Card>

        <Card title="Accessibility barriers by area (synthetic demand)">
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={d.areas.slice(0, 12)}>
                <CartesianGrid strokeDasharray="3 3" stroke="#D9E2EC" />
                <XAxis dataKey="area" tick={{ fontSize: 11 }} interval={0} angle={-30} textAnchor="end" height={70} />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Legend />
                <Bar dataKey="wheelchairNeeds" name="Wheelchair need" fill="#087F78" />
                <Bar dataKey="languageNeeds" name="Language need" fill="#B45309" />
                <Bar dataKey="costBarriers" name="Cost barrier" fill="#B91C1C" />
                <Bar dataKey="noMatch" name="No suitable match" fill="#102A43" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card title="Wheelchair access evidence across facilities">
          <div className="grid items-center gap-4 md:grid-cols-2">
            <div className="h-[220px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={wcData} dataKey="value" nameKey="name" innerRadius={50} outerRadius={85} paddingAngle={2}>
                    {wcData.map((_, i) => <Cell key={i} fill={COLORS[i]} />)}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <ul className="space-y-2 text-sm">
              <li>Sign language confirmed: <strong>{d.accessibility.signLanguageConfirmed}</strong></li>
              <li>Sign language not yet confirmed: <strong>{d.accessibility.signLanguageUnknown}</strong></li>
              <li>Facilities with a verified price: <strong>{d.affordability.verifiedPriceFacilities}</strong></li>
              <li>Service listings still inferred: <strong>{d.affordability.inferredServiceListings}</strong></li>
            </ul>
          </div>
        </Card>
      </div>

      <Card title="Limitations" className="mt-6">
        <ul className="list-disc space-y-1 pl-6 text-slate-800">{d.limitations.map((l) => <li key={l}>{l}</li>)}</ul>
        <p className="mt-4 text-sm text-slate-700">Areas are approximate district centres. Demand figures are generated for the demonstration and are not real-world statistics.</p>
      </Card>
    </>
  );
}
