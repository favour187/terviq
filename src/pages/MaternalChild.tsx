import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Baby } from "lucide-react";
import { Link } from "react-router-dom";
import { ApiError } from "../lib/api";
import { Alert, Button, Card, Field, Input, PageHeader, Spinner } from "../components/ui";
import { usePatient } from "../components/PatientPicker";
import { CareList } from "../components/CareItems";
import { pregnancyStatus } from "../../shared/care";
import { EMERGENCY_NUMBERS, generatePlan, loadCare, saveProfile, setItemStatus, type CareData, type CareItem } from "../lib/careData";
import { usePrefs } from "../lib/prefs";
import { dateLagos } from "../lib/format";

type Tab = "pregnancy" | "child";

export default function MaternalChild() {
  const { patientId, picker, ready } = usePatient("journey");
  const { prefs } = usePrefs();
  const [tab, setTab] = useState<Tab>("pregnancy");
  const [data, setData] = useState<CareData | null>(null);
  const [msg, setMsg] = useState<{ tone: "ok" | "error" | "info"; text: string } | null>(null);
  const [lmp, setLmp] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [childName, setChildName] = useState("");

  async function reload() {
    try {
      const d = await loadCare(patientId);
      setData(d);
      setLmp(d.profile.lmp ?? "");
      setBirthDate(d.profile.birthDate ?? "");
      setChildName(d.profile.childName ?? "");
    } catch (e) { setMsg({ tone: "error", text: e instanceof ApiError ? e.message : "Could not load your records." }); }
  }
  useEffect(() => { if (ready) void reload(); }, [ready, patientId]); // eslint-disable-line react-hooks/exhaustive-deps

  const preg = useMemo(() => (data?.profile.lmp && data.today ? pregnancyStatus(data.profile.lmp, data.today) : null), [data]);
  const maternalItems = (data?.items ?? []).filter((i) => i.module === "maternal");
  const childItems = (data?.items ?? []).filter((i) => i.module === "child");
  const emergency = EMERGENCY_NUMBERS[prefs.country] ?? EMERGENCY_NUMBERS.NG;

  async function saveDates(e: FormEvent) {
    e.preventDefault();
    if (!data) return;
    try {
      await saveProfile({ ...data.profile, lmp: lmp || null, birthDate: birthDate || null, childName: childName || null });
      setMsg({ tone: "ok", text: "Dates saved." });
      await reload();
    } catch (err) { setMsg({ tone: "error", text: err instanceof ApiError ? err.message : "Could not save the dates." }); }
  }

  async function build(module: "maternal" | "child") {
    try {
      const r = await generatePlan(module);
      setMsg({ tone: "ok", text: r.added > 0 ? `${r.added} item${r.added === 1 ? "" : "s"} added to your care plan, each with a reminder.` : "This plan is already in your care plan." });
      await reload();
    } catch (err) { setMsg({ tone: "error", text: err instanceof ApiError ? err.message : "Could not build the plan." }); }
  }

  async function toggle(item: CareItem) {
    try { await setItemStatus(item.id, item.status === "done" ? "open" : "done"); await reload(); } catch (e) { setMsg({ tone: "error", text: e instanceof ApiError ? e.message : "Could not update the item." }); }
  }

  if (!ready) return <Spinner />;
  return (
    <div className="space-y-6">
      <PageHeader icon={<Baby size={24} aria-hidden="true" />} eyebrow="Maternal & child health" title="Pregnancy and child health" subtitle="Plan antenatal and postnatal visits, track your child's vaccinations, and find maternity care. Terviq shows schedules and reminders. It does not diagnose." />
      {picker}
      {msg && <Alert tone={msg.tone === "error" ? "error" : msg.tone === "ok" ? "ok" : "info"}>{msg.text}</Alert>}

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Choose an area">
        {(["pregnancy", "child"] as const).map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`min-h-[44px] rounded-xl px-5 font-semibold ${tab === t ? "bg-navy-800 text-white" : "border-2 border-navy-100 bg-white text-navy-800"}`}>
            {t === "pregnancy" ? "Pregnancy" : "Child immunisation"}
          </button>
        ))}
      </div>

      {!data ? <Spinner label="Loading your records" /> : tab === "pregnancy" ? (
        <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
          <div className="space-y-6">
            <Card title="Pregnancy visits (WHO schedule)">
              {preg ? (
                <p className="text-navy-800"><strong>{preg.weeks} weeks {preg.days} days</strong> pregnant. Estimated due date: <strong>{dateLagos(preg.dueDate)}</strong>. This date is an estimate from your last period. Your clinician may update it with an ultrasound.</p>
              ) : (
                <p className="text-slate-800">Add the first day of your last period to see your visit dates.</p>
              )}
              <div className="mt-4"><CareList items={maternalItems} today={data.today} canEdit={data.canEdit} onToggle={toggle} emptyText="No visits planned yet." /></div>
              {data.canEdit && <div className="mt-4"><Button onClick={() => build("maternal")} disabled={!data.profile.lmp}>Build my pregnancy visit plan</Button></div>}
            </Card>
            <Card title="Emergency maternity care">
              <p className="text-slate-800">Go to a maternity facility straight away for heavy bleeding, a fit, severe headache with blurred vision, fast or difficult breathing, or if the baby moves much less than usual. Do not wait for an appointment.</p>
              <p className="mt-3 text-navy-800"><strong>Emergency number ({prefs.country}):</strong> {emergency.numbers}. <span className="text-slate-800">{emergency.note}</span></p>
              <div className="mt-4 flex flex-wrap gap-3">
                <Link to="/app/discover?service=maternal" className="inline-flex min-h-[44px] items-center rounded-xl bg-teal-600 px-5 font-semibold text-white hover:bg-teal-700">Find maternity facilities</Link>
                <Link to="/app/discover?service=emergency" className="inline-flex min-h-[44px] items-center rounded-xl border-2 border-navy-800 px-5 font-semibold text-navy-800 hover:bg-navy-50">Find emergency care</Link>
              </div>
              <p className="mt-3 text-sm text-slate-800">Facility listings come from OpenStreetMap, and service availability is not verified. Call ahead to confirm maternity services.</p>
            </Card>
          </div>
          <div className="space-y-6">
            <Card title="Dates">
              <form onSubmit={saveDates} className="space-y-4">
                <Field id="lmp2" label="First day of your last period"><Input id="lmp2" type="date" value={lmp} onChange={(e) => setLmp(e.target.value)} disabled={!data.canEdit} /></Field>
                {data.canEdit && <Button type="submit">Save dates</Button>}
              </form>
            </Card>
            <Card title="Education">
              <ul className="space-y-3 text-slate-800">
                <li>Eight antenatal contacts are recommended, starting before 12 weeks. Source: WHO 2016 antenatal care recommendations.</li>
                <li>Postnatal checks are recommended within 24 hours of birth, on day 3, between day 7 and 14, and at 6 weeks. Source: WHO postnatal care guidance.</li>
                <li>Bring your records to every visit. Ask your clinician about birth spacing and family planning.</li>
              </ul>
            </Card>
          </div>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
          <div className="space-y-6">
            <Card title="Immunisation schedule">
              <p className="text-slate-800">Based on the Nigeria routine schedule (NPI, free at government facilities). Your child's card and clinic take priority. Missed doses are caught up, not restarted.</p>
              <div className="mt-4"><CareList items={childItems} today={data.today} canEdit={data.canEdit} onToggle={toggle} emptyText="No immunisation plan yet." /></div>
              {data.canEdit && <div className="mt-4"><Button onClick={() => build("child")} disabled={!data.profile.birthDate}>Build the immunisation plan</Button></div>}
            </Card>
            <Card title="Child health visits">
              <p className="text-slate-800">Book routine child health checks and immunisation visits. Sick children should be seen as soon as possible without waiting for a booking.</p>
              <div className="mt-4"><Link to="/app/discover?service=paediatrics" className="inline-flex min-h-[44px] items-center rounded-xl bg-teal-600 px-5 font-semibold text-white hover:bg-teal-700">Find child health care</Link></div>
            </Card>
          </div>
          <div className="space-y-6">
            <Card title="Child">
              <form onSubmit={saveDates} className="space-y-4">
                <Field id="cname" label="Child's first name (optional)"><Input id="cname" maxLength={80} value={childName} onChange={(e) => setChildName(e.target.value)} disabled={!data.canEdit} /></Field>
                <Field id="dob" label="Date of birth"><Input id="dob" type="date" value={birthDate} onChange={(e) => setBirthDate(e.target.value)} disabled={!data.canEdit} /></Field>
                {data.canEdit && <Button type="submit">Save child details</Button>}
              </form>
            </Card>
            <Card title="Vaccinations recorded">
              {data.vaccinations.length === 0 ? <p className="text-slate-800">None recorded. Add them on My Care Plans.</p> : (
                <ul className="divide-y divide-navy-50">{data.vaccinations.map((v) => <li key={v.id} className="py-2">{v.vaccine}, {dateLagos(v.givenOn)}</li>)}</ul>
              )}
              <div className="mt-4"><Link to="/app/care-plans" className="font-semibold text-teal-700 underline">Record a vaccination</Link></div>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
