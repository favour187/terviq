import { useState } from "react";
import { Accessibility } from "lucide-react";
import { Link } from "react-router-dom";
import BodyAreas, { type BodyArea } from "../components/BodyAreas";
import { Card, PageHeader } from "../components/ui";
import { partLabel } from "../../shared/anatomy";
import { usePrefs } from "../lib/prefs";

export default function BodyMapPage() {
  const [areas, setAreas] = useState<BodyArea[]>([]);
  const { prefs } = usePrefs();
  const summaryLines = areas.map((a) => {
    const parts = [a.severity && `severity ${a.severity}`, a.durationDays != null && `${a.durationDays} day${a.durationDays === 1 ? "" : "s"}`, a.symptoms && a.symptoms.length > 0 && `with ${a.symptoms.join(", ").toLowerCase()}`].filter(Boolean);
    return `${partLabel(a.region)}${parts.length ? `: ${parts.join("; ")}` : ""}${a.note ? `. ${a.note}` : ""}`;
  });
  return (
    <div className="space-y-6">
      <PageHeader icon={<Accessibility size={24} aria-hidden="true" />} eyebrow="3D body map" title="Show where it hurts" subtitle="Turn the model, tap a part, and add how long it has lasted and what else you feel. This helps you explain your problem to a clinician. It is not a diagnosis." />
      <BodyAreas value={areas} onChange={setAreas} showModel={!prefs.lowBandwidth} />
      <Card title="Summary for your visit">
        {areas.length === 0 ? (
          <p className="text-slate-800">No areas marked yet.</p>
        ) : (
          <>
            <ul className="list-disc space-y-1 pl-5 text-navy-800">{summaryLines.map((l) => <li key={l}>{l}</li>)}</ul>
            <p className="mt-3 text-sm text-slate-800">Show this list to the clinician, or add it to a handover from Communicate.</p>
          </>
        )}
        <div className="mt-4 flex flex-wrap gap-3">
          <Link to="/app/discover?service=primary_care" className="inline-flex min-h-[44px] items-center rounded-xl bg-teal-600 px-5 font-semibold text-white hover:bg-teal-700">Find care for these areas</Link>
          <Link to="/app/guide" className="inline-flex min-h-[44px] items-center rounded-xl border-2 border-navy-800 px-5 font-semibold text-navy-800 hover:bg-navy-50">Open the care guide</Link>
        </div>
      </Card>
    </div>
  );
}
