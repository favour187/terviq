import { useEffect, useState, type FormEvent } from "react";
import { ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { ApiError } from "../lib/api";
import { Alert, Button, Card, Field, Input, PageHeader, Select, Spinner } from "../components/ui";
import { usePatient } from "../components/PatientPicker";
import { CareList } from "../components/CareItems";
import { generatePlan, loadCare, saveProfile, setItemStatus, type CareData, type CareItem } from "../lib/careData";

export default function Prevention() {
  const { patientId, picker, ready } = usePatient("journey");
  const [data, setData] = useState<CareData | null>(null);
  const [msg, setMsg] = useState<{ tone: "ok" | "error" | "info"; text: string } | null>(null);
  const [age, setAge] = useState("");
  const [sex, setSex] = useState<"female" | "male" | "other" | "">("");

  async function reload() {
    try {
      const d = await loadCare(patientId);
      setData(d);
      setAge(d.profile.ageYears?.toString() ?? "");
      setSex(d.profile.sex ?? "");
    } catch (e) { setMsg({ tone: "error", text: e instanceof ApiError ? e.message : "Could not load your records." }); }
  }
  useEffect(() => { if (ready) void reload(); }, [ready, patientId]); // eslint-disable-line react-hooks/exhaustive-deps

  async function assess(e: FormEvent) {
    e.preventDefault();
    if (!data) return;
    try {
      await saveProfile({ ...data.profile, ageYears: age ? Number(age) : null, sex: sex || null });
      const r = await generatePlan("prevention");
      setMsg({ tone: "ok", text: r.added > 0 ? `${r.added} prevention check${r.added === 1 ? "" : "s"} added to your plan.` : "Your prevention checks are already in your plan." });
      await reload();
    } catch (err) { setMsg({ tone: "error", text: err instanceof ApiError ? err.message : "Could not build the prevention plan." }); }
  }

  async function toggle(item: CareItem) {
    try { await setItemStatus(item.id, item.status === "done" ? "open" : "done"); await reload(); } catch (err) { setMsg({ tone: "error", text: err instanceof ApiError ? err.message : "Could not update the item." }); }
  }

  if (!ready) return <Spinner />;
  return (
    <div className="space-y-6">
      <PageHeader icon={<ShieldCheck size={24} aria-hidden="true" />} eyebrow="Prevention" title="Prevention planner" subtitle="Check which screenings and vaccines are usually recommended for your age and sex, then book them. This is a planner, not a diagnosis. A clinician decides what you need." />
      {picker}
      {msg && <Alert tone={msg.tone === "error" ? "error" : msg.tone === "ok" ? "ok" : "info"}>{msg.text}</Alert>}
      {!data ? <Spinner label="Loading" /> : (
        <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
          <div className="space-y-6">
            <Card title="Your prevention checks">
              <CareList items={(data.items as CareItem[]).filter((i) => i.module === "prevention")} today={data.today} canEdit={data.canEdit} onToggle={toggle} emptyText="No checks yet. Add your age and sex to build your list." />
            </Card>
            <Card title="Find screening">
              <p className="text-slate-800">Start with a primary care visit to discuss screening. Some screenings are offered through specialist or laboratory services.</p>
              <div className="mt-4 flex flex-wrap gap-3">
                <Link to="/app/discover?service=primary_care" className="inline-flex min-h-[44px] items-center rounded-xl bg-teal-600 px-5 font-semibold text-white hover:bg-teal-700">Find a primary care clinic</Link>
                <Link to="/app/discover?service=diagnostics_lab" className="inline-flex min-h-[44px] items-center rounded-xl border-2 border-navy-800 px-5 font-semibold text-navy-800 hover:bg-navy-50">Find a laboratory</Link>
              </div>
            </Card>
            <Card title="Verified health information">
              <p className="text-slate-800">These are official sources. Terviq links to them and does not copy their content.</p>
              <ul className="mt-3 space-y-2">
                {data.preventionSources.map((s) => (
                  <li key={s.url}><a className="font-semibold text-teal-700 underline" href={s.url} target="_blank" rel="noreferrer noopener">{s.name}</a><span className="sr-only"> (opens in a new tab)</span></li>
                ))}
              </ul>
            </Card>
          </div>
          <div className="space-y-6">
            <Card title="Assessment">
              <form onSubmit={assess} className="space-y-4">
                <Field id="age" label="Your age in years"><Input id="age" type="number" min={0} max={120} required value={age} onChange={(e) => setAge(e.target.value)} disabled={!data.canEdit} /></Field>
                <Field id="sex2" label="Sex registered at birth"><Select id="sex2" value={sex} onChange={(e) => setSex(e.target.value as "female" | "male" | "other" | "")} disabled={!data.canEdit}><option value="">Prefer not to say</option><option value="female">Female</option><option value="male">Male</option><option value="other">Other</option></Select></Field>
                {data.canEdit && <Button type="submit" disabled={!age}>Build my prevention plan</Button>}
              </form>
            </Card>
            <Card title="Sources and limits">
              <p className="text-slate-800">The checks follow general WHO recommendations. Your local programme and your clinician take priority. Never stop or start treatment based on this page.</p>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
