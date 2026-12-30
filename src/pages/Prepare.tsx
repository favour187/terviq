import { useEffect, useState } from "react";
import { ClipboardList } from "lucide-react";
import { api } from "../lib/api";
import { SERVICES } from "../../shared/catalog";
import type { Facility } from "../lib/types";
import type { PrepPlan } from "../../shared/prep";
import { Alert, Button, Card, Check, Field, PageHeader, Select } from "../components/ui";
import { usePatient } from "../components/PatientPicker";
import { canSpeak, speak } from "../lib/speech";

export default function Prepare() {
  const { patient, patientId, picker, ready } = usePatient("prep");
  const [serviceCode, setServiceCode] = useState("primary_care");
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [facilityId, setFacilityId] = useState("");
  const [plan, setPlan] = useState<PrepPlan | null>(null);
  const [done, setDone] = useState<Record<string, boolean>>({});
  const [err, setErr] = useState<string | null>(null);
  const [facName, setFacName] = useState<string>("");

  useEffect(() => {
    api<{ results: { facility: Facility }[] }>(`/api/facilities?service=${serviceCode}`).then((r) => {
      setFacilities(r.results.map((x) => x.facility));
      setFacilityId((cur) => (r.results.some((x) => x.facility.id === cur) ? cur : r.results[0]?.facility.id ?? ""));
    });
  }, [serviceCode]);

  useEffect(() => {
    if (!ready) return;
    const q = new URLSearchParams({ serviceCode, ...(facilityId ? { facilityId } : {}), ...(patientId ? { patientId } : {}) });
    api<{ plan: PrepPlan; facility: { name: string } | null }>(`/api/prepare?${q}`)
      .then((r) => { setPlan(r.plan); setFacName(r.facility?.name ?? ""); setDone({}); })
      .catch((e) => setErr(e instanceof Error ? e.message : "Could not prepare."));
  }, [serviceCode, facilityId, patientId, ready]);

  const completed = plan ? plan.checklist.filter((c) => done[c.id]).length : 0;
  const total = plan?.checklist.length ?? 0;

  return (
    <>
      <PageHeader icon={<ClipboardList size={24} aria-hidden="true" />} eyebrow="Before your visit" title="Prepare for your visit" subtitle="A checklist, questions to ask, and a plain-language walk-through of the usual steps. General guidance, not medical advice."
        actions={<Button variant="outline" onClick={() => window.print()}>Print checklist</Button>} />
      {picker && <div className="mb-4">{picker}</div>}
      {patient && !patient.scopes.includes("prep") && <Alert tone="warn">This patient has not approved visit preparation for you.</Alert>}
      <div className="mb-6 grid gap-4 md:grid-cols-2">
        <Field id="svc" label="Service">
          <Select id="svc" value={serviceCode} onChange={(e) => setServiceCode(e.target.value)}>
            {SERVICES.map((s) => <option key={s.code} value={s.code}>{s.name}</option>)}
          </Select>
        </Field>
        <Field id="fac" label="Facility (optional, for phone and name)">
          <Select id="fac" value={facilityId} onChange={(e) => setFacilityId(e.target.value)}>
            {facilities.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
          </Select>
        </Field>
      </div>
      {err && <Alert tone="error">{err}</Alert>}
      {plan && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card title={`Checklist for ${plan.service}${facName ? ` at ${facName}` : ""}`}>
            <p className="mb-3 text-sm font-semibold text-navy-800" aria-live="polite">{completed} of {total} done</p>
            <div className="mb-3 h-2 rounded-full bg-navy-50" role="presentation"><div className="h-2 rounded-full bg-teal-600 transition-all duration-300" style={{ width: `${total ? (completed / total) * 100 : 0}%` }} /></div>
            <fieldset className="space-y-2">
              <legend className="sr-only">Checklist</legend>
              {plan.checklist.map((c) => <Check key={c.id} id={`ck-${c.id}`} label={c.text} checked={!!done[c.id]} onChange={(v) => setDone((d) => ({ ...d, [c.id]: v }))} />)}
            </fieldset>
          </Card>
          <div className="space-y-6">
            <Card title="Questions to ask">
              <ul className="list-disc space-y-2 pl-6">{plan.questions.map((q) => <li key={q}>{q} <button className="ml-2 text-sm font-semibold text-teal-800 underline disabled:opacity-40" onClick={() => speak(q)} disabled={!canSpeak()}>Listen</button></li>)}</ul>
            </Card>
            <Card title="What usually happens">
              <ol className="space-y-4">
                {plan.process.map((s, i) => (
                  <li key={s.step} className="flex gap-3">
                    <span className="flex h-8 w-8 flex-none items-center justify-center rounded-full bg-navy-800 font-bold text-white" aria-hidden="true">{i + 1}</span>
                    <div><p className="font-semibold text-navy-800">{s.step}</p><p className="text-slate-800">{s.plain}</p></div>
                  </li>
                ))}
              </ol>
            </Card>
            <Alert tone="info">{plan.disclaimer} Check details with the facility, as processes vary.</Alert>
          </div>
        </div>
      )}
    </>
  );
}
