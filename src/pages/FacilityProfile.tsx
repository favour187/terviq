import { useEffect, useState } from "react";
import { Hospital } from "lucide-react";
import { Link, useParams, useNavigate } from "react-router-dom";
import { api, ApiError } from "../lib/api";
import { useAuth } from "../lib/auth";
import { SERVICES, LANGUAGE_NAMES } from "../../shared/catalog";
import type { Facility } from "../lib/types";
import { Alert, Badge, Button, Card, Field, Input, PageHeader, Select, Textarea } from "../components/ui";
import { naira, labelize } from "../lib/format";
import FacilityMap from "../components/FacilityMap";

const TRI: Record<string, { t: string; tone: "verified" | "inferred" | "warn" | "neutral" }> = {
  full: { t: "Confirmed", tone: "verified" }, partial: { t: "Partly", tone: "neutral" }, none: { t: "Not available", tone: "warn" }, unknown: { t: "Not confirmed", tone: "inferred" },
};
const BOOL: Record<string, { t: string; tone: "verified" | "inferred" | "warn" }> = {
  yes: { t: "Confirmed", tone: "verified" }, no: { t: "Not available", tone: "warn" }, unknown: { t: "Not confirmed", tone: "inferred" },
};

export default function FacilityProfile() {
  const { id } = useParams();
  const { user } = useAuth();
  const nav = useNavigate();
  const [f, setF] = useState<Facility | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [svc, setSvc] = useState("");
  const [date, setDate] = useState("");
  const [notes, setNotes] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    api<{ facility: Facility }>(`/api/facilities/${encodeURIComponent(id ?? "")}`).then((r) => { setF(r.facility); setSvc(r.facility.services.find((s) => s.available)?.code ?? ""); }).catch((e) => setErr(e instanceof ApiError ? e.message : "Could not load."));
  }, [id]);

  if (err) return <Alert tone="error">{err}</Alert>;
  if (!f) return <p className="p-6 text-slate-700">Loading facility…</p>;

  const price = (code: string) => f.prices.find((p) => p.serviceCode === code);
  const avail = f.services.filter((s) => s.available);
  const acc = f.accessibility;
  const sourceNote = f.verification.services === "inferred" ? "Services are inferred from the facility's name and type. The facility has not confirmed them yet." : "Services confirmed by the facility.";

  async function requestAppt() {
    setMsg(null);
    if (user?.role !== "patient") return setMsg("Only patients can request an appointment here.");
    try {
      await api("/api/appointments", { body: { facilityId: f!.id, serviceCode: svc, requestedFor: date || undefined, notes } });
      setMsg("Appointment request sent. The facility will confirm the date. You can follow it in My journey.");
      setNotes("");
    } catch (e) {
      setMsg(e instanceof ApiError ? e.message : "Could not send request.");
    }
  }

  return (
    <>
      <PageHeader icon={<Hospital size={24} aria-hidden="true" />}
        eyebrow={f.type.replace("_", " ")}
        title={f.name}
        subtitle={`${f.address}${f.phone ? ` · ${f.phone}` : ""}`}
        actions={<Button variant="outline" onClick={() => nav(-1)}>Back to results</Button>}
      />
      <div className="mb-6 flex flex-wrap gap-2">
        <Badge tone="verified">Location: OpenStreetMap</Badge>
        <Badge tone={f.verification.services === "inferred" ? "inferred" : "verified"}>Services: {f.verification.services === "inferred" ? "inferred, unverified" : "facility-confirmed"}</Badge>
        <Badge tone={f.verification.prices === "none" ? "inferred" : "verified"}>Prices: {f.verification.prices === "none" ? "not yet collected" : "available"}</Badge>
        <Badge tone="inferred">Languages: {f.languages.length ? f.languages.map((l) => LANGUAGE_NAMES[l] ?? l).join(", ") : "not yet confirmed"}</Badge>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Accessibility profile">
          <p className="mb-4 text-sm text-slate-700">Unconfirmed means no source has established this. It does not mean it is absent.</p>
          <dl className="grid grid-cols-2 gap-3">
            {([
              ["Wheelchair access", TRI[acc.wheelchair]],
              ["Sign language", BOOL[acc.signLanguage === true ? "yes" : acc.signLanguage === false ? "no" : "unknown"]],
              ["Communication board", BOOL[acc.communicationBoard === true ? "yes" : acc.communicationBoard === false ? "no" : "unknown"]],
              ["Hearing loop", BOOL[acc.hearingLoop === true ? "yes" : acc.hearingLoop === false ? "no" : "unknown"]],
              ["Low-vision support", BOOL[acc.lowVision === true ? "yes" : acc.lowVision === false ? "no" : "unknown"]],
              ["Transport access", { t: labelize(acc.transport), tone: acc.transport === "unknown" ? "inferred" : "neutral" } as { t: string; tone: "inferred" | "neutral" }],
            ] as [string, { t: string; tone: "verified" | "inferred" | "warn" | "neutral" }][]).map(([k, v]) => (
              <div key={k} className="rounded-xl border border-navy-100 p-3">
                <dt className="text-sm font-semibold text-slate-800">{k}</dt>
                <dd className="mt-1"><Badge tone={v.tone}>{v.t}</Badge></dd>
              </div>
            ))}
          </dl>
          {acc.accommodations.length > 0 && <ul className="mt-4 list-disc pl-5">{acc.accommodations.map((a) => <li key={a}>{a}</li>)}</ul>}
        </Card>

        <Card title="Services and cost">
          <p className="mb-3 text-sm text-slate-700">{sourceNote}</p>
          <ul className="divide-y divide-navy-100">
            {avail.map((s) => {
              const p = price(s.code);
              const name = SERVICES.find((x) => x.code === s.code)?.name ?? s.code;
              return (
                <li key={s.code} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <span className="font-medium text-navy-800">{name}</span>
                  {p ? (
                    <span className="flex items-center gap-2"><span className="font-semibold">{naira(p.amountNgn)}</span><Badge tone={p.kind === "verified" ? "verified" : "estimate"}>{p.kind === "verified" ? "Verified" : "Estimate"}</Badge></span>
                  ) : (
                    <Badge tone="inferred">Price not yet verified</Badge>
                  )}
                </li>
              );
            })}
          </ul>
          <div className="mt-4 rounded-xl bg-navy-50 p-4 text-sm text-navy-800">
            <p className="font-semibold">Financial assistance</p>
            {f.financialAssistance.length ? <ul className="list-disc pl-5">{f.financialAssistance.map((x) => <li key={x}>{x}</li>)}</ul> : <p>Not yet confirmed by this facility. Ask at the desk about health insurance (NHIA enrolment) and any assistance programmes.</p>}
          </div>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card title="Location">
          <FacilityMap points={[{ id: f.id, name: f.name, lat: f.lat, lng: f.lng, tone: "neutral" }]} height={260} linkBase="/app/facilities/" />
          <p className="mt-2 text-sm text-slate-700">Area: {f.district}. Coordinates from OpenStreetMap.</p>
        </Card>

        {user?.role === "patient" && (
          <Card title="Request an appointment">
            <div className="space-y-4">
              <Field id="svc" label="Service">
                <Select id="svc" value={svc} onChange={(e) => setSvc(e.target.value)}>
                  {avail.map((s) => <option key={s.code} value={s.code}>{SERVICES.find((x) => x.code === s.code)?.name ?? s.code}</option>)}
                </Select>
              </Field>
              <Field id="date" label="Preferred date (optional)">
                <Input id="date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
              </Field>
              <Field id="notes" label="Notes for the clinic (optional)" hint="For example: need an interpreter, step-free entrance needed.">
                <Textarea id="notes" maxLength={300} value={notes} onChange={(e) => setNotes(e.target.value)} />
              </Field>
              <Button onClick={requestAppt} disabled={!svc}>Send request</Button>
              {msg && <Alert tone={msg.startsWith("Appointment") ? "ok" : "error"}>{msg}</Alert>}
              <p className="text-sm text-slate-700">The facility confirms the date. Requesting does not book a clinical slot.</p>
            </div>
          </Card>
        )}
      </div>
      <p className="mt-6 text-sm text-slate-700">Facility data: © OpenStreetMap contributors (ODbL). Terviq has not verified this facility's services, prices or staff languages unless marked as confirmed.</p>
      <p className="mt-2 text-sm"><Link className="font-semibold text-teal-800 underline" to="/app/discover">Back to Find care</Link></p>
    </>
  );
}
