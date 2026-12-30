import { Link } from "react-router-dom";
import { Badge, Button } from "./ui";
import { naira } from "../lib/format";
import type { MatchResult, Facility } from "../lib/types";

export const STATUS_TEXT: Record<string, string> = {
  eligible: "Meets all essential needs",
  partial: "Needs confirmation",
  ineligible: "Does not list the required service",
};

export function ScoreRing({ score }: { score: number }) {
  const tone = score >= 70 ? "#087F78" : score >= 45 ? "#B45309" : "#B91C1C";
  return (
    <div className="flex h-16 w-16 flex-none items-center justify-center rounded-full text-lg font-bold text-white" style={{ background: tone }} aria-label={`Match score ${score} out of 100`}>
      {score}
    </div>
  );
}

export default function MatchCard({ item, selected, onToggle }: { item: MatchResult & { facility: Facility }; selected?: boolean; onToggle?: () => void }) {
  const f = item.facility;
  const statusTone = item.status === "eligible" ? "ok" : item.status === "partial" ? "estimate" : "warn";
  return (
    <article className="rounded-xl2 border border-navy-100 bg-white p-5 shadow-card" aria-labelledby={`m-${f.id}`}>
      <div className="flex gap-4">
        <ScoreRing score={item.score} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 id={`m-${f.id}`} className="text-lg font-semibold text-navy-800">{f.name}</h3>
          </div>
          <p className="text-sm text-slate-700">{f.type.replace("_", " ")} · {f.address}{item.distanceKm != null ? ` · ${item.distanceKm} km` : ""}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Badge tone={statusTone}>{STATUS_TEXT[item.status]}</Badge>
            {f.accessibility.wheelchair === "full" && <Badge tone="verified">Wheelchair access (OSM)</Badge>}
            {f.accessibility.wheelchair === "unknown" && <Badge tone="inferred">Wheelchair: not confirmed</Badge>}
            {item.priceKind === "verified" ? <Badge tone="verified">Price verified {naira(item.estimateNgn ?? 0)}</Badge> : <Badge tone="inferred">Price not yet verified</Badge>}
          </div>
        </div>
      </div>
      {item.missingEssential.length > 0 && (
        <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-900">
          <p className="font-semibold">Missing or unconfirmed essentials</p>
          <ul className="list-disc pl-5">{item.missingEssential.map((m) => <li key={m}>{m}</li>)}</ul>
        </div>
      )}
      <details className="mt-4 group">
        <summary className="cursor-pointer select-none rounded-lg py-2 font-semibold text-teal-800 hover:underline">Why this score? ({item.factors.reduce((s, x) => s + x.points, 0)} of {item.factors.reduce((s, x) => s + x.max, 0)} points)</summary>
        <ul className="mt-2 space-y-3">
          {item.factors.map((x) => (
            <li key={x.key}>
              <div className="flex justify-between text-sm font-semibold text-navy-800"><span>{x.label}</span><span>{x.points}/{x.max}</span></div>
              <div className="mt-1 h-2 rounded-full bg-navy-50" role="presentation"><div className="h-2 rounded-full bg-teal-600" style={{ width: `${(x.points / x.max) * 100}%` }} /></div>
              <p className="mt-1 text-sm text-slate-700">{x.detail}</p>
            </li>
          ))}
        </ul>
      </details>
      <div className="mt-4 flex flex-wrap gap-2">
        {f.id.startsWith("live-") ? (
          <a href={`https://www.openstreetmap.org/${f.dataSource.osmId ?? ""}`} target="_blank" rel="noopener noreferrer"><Button variant="outline" className="min-h-[44px]">View on OpenStreetMap</Button></a>
        ) : (
          <Link to={`/app/facilities/${encodeURIComponent(f.id)}`}><Button variant="outline" className="min-h-[44px]">View profile</Button></Link>
        )}
        {onToggle && (
          <label className="flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border-2 border-navy-100 px-3 text-sm font-semibold">
            <input type="checkbox" checked={!!selected} onChange={onToggle} className="h-5 w-5 accent-teal-600" />
            Compare
          </label>
        )}
      </div>
    </article>
  );
}
