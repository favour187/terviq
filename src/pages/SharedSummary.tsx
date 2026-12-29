import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { api, ApiError } from "../lib/api";
import { Alert, Badge, Card, Spinner } from "../components/ui";
import { dateTimeLagos } from "../lib/format";
import type { CommunicationSummary } from "../lib/types";

interface Shared { patientName: string; expiresAt: string; createdAt: string; generatedBy: string; summary: CommunicationSummary & { aiNarrative?: string; aiLabel?: string }; }

export default function SharedSummary() {
  const { token } = useParams();
  const [data, setData] = useState<Shared | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    api<Shared>(`/api/share/${encodeURIComponent(token ?? "")}`).then(setData).catch((e) => setErr(e instanceof ApiError ? e.message : "Could not load."));
  }, [token]);
  if (err) return <div className="p-6"><Alert tone="error">{err}</Alert></div>;
  if (!data) return <Spinner label="Loading summary" />;
  const s = data.summary;
  return (
    <div className="min-h-screen bg-offwhite">
      <main className="mx-auto max-w-3xl space-y-4 px-4 py-8">
        <h1 className="text-3xl font-bold text-navy-800">Shared health summary</h1>
        <p className="text-slate-700">Shared by {data.patientName} (synthetic demo). Link expires {dateTimeLagos(data.expiresAt)}.</p>
        <Badge tone="synthetic">Synthetic demo data</Badge>
        <SummaryView s={s} />
      </main>
    </div>
  );
}

export function SummaryView({ s }: { s: CommunicationSummary & { aiNarrative?: string; aiLabel?: string } }) {
  return (
    <div className="space-y-4">
      <Card title="Reason for visit"><p className="text-lg">{s.reasonForVisit}</p></Card>
      <Card title="Patient-reported concerns"><ul className="list-disc space-y-1 pl-6">{s.concerns.map((c) => <li key={c}>{c}</li>)}</ul></Card>
      <Card title="Body areas marked">
        {s.bodyAreas.length ? <ul className="list-disc space-y-1 pl-6">{s.bodyAreas.map((b, i) => <li key={i}>{b.region} ({b.side} view) – {b.note}</li>)}</ul> : <p>None marked.</p>}
      </Card>
      <Card title="Communication preferences"><ul className="list-disc space-y-1 pl-6">{s.communicationPreferences.map((c) => <li key={c}>{c}</li>)}</ul></Card>
      <Card title="Accessibility needs"><ul className="list-disc space-y-1 pl-6">{s.accessibilityNeeds.map((c) => <li key={c}>{c}</li>)}</ul></Card>
      <Card title="Languages"><p>{s.languages.join(", ") || "Not recorded"}</p></Card>
      {s.aiNarrative && (
        <Card title="Plain-language summary">
          <Badge tone="ai">✦ AI-assisted rewording</Badge>
          <p className="mt-3 text-lg">{s.aiNarrative}</p>
        </Card>
      )}
      <Alert tone="info">{s.disclaimer}</Alert>
    </div>
  );
}
