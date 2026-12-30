import { useEffect, useMemo, useState, type FormEvent } from "react";
import { CalendarCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { api, ApiError } from "../lib/api";
import { Alert, Button, Card, Empty, Field, Input, PageHeader, Select, Spinner } from "../components/ui";
import { usePatient } from "../components/PatientPicker";
import { CareList } from "../components/CareItems";
import { COUNTRIES, generatePlan, loadCare, saveProfile, setItemStatus, type CareData, type CareItem } from "../lib/careData";
import { dateLagos } from "../lib/format";

export default function CarePlans() {
  const { patientId, picker, ready } = usePatient("journey");
  const [data, setData] = useState<CareData | null>(null);
  const [msg, setMsg] = useState<{ tone: "ok" | "error" | "info"; text: string } | null>(null);
  const [vaccine, setVaccine] = useState("");
  const [givenOn, setGivenOn] = useState("");
  const [customTitle, setCustomTitle] = useState("");
  const [customDate, setCustomDate] = useState("");
  const [filter, setFilter] = useState<"all" | "maternal" | "child" | "prevention" | "custom">("all");

  async function reload() {
    try { setData(await loadCare(patientId)); } catch (e) { setMsg({ tone: "error", text: e instanceof ApiError ? e.message : "Could not load your care plan." }); }
  }
  useEffect(() => { if (ready) void reload(); }, [ready, patientId]); // eslint-disable-line react-hooks/exhaustive-deps

  const open = useMemo(() => (data?.items ?? []).filter((i) => i.status === "open").filter((i) => filter === "all" || i.module === filter), [data, filter]);
  const done = useMemo(() => (data?.items ?? []).filter((i) => i.status === "done").filter((i) => filter === "all" || i.module === filter), [data, filter]);

  async function toggle(item: CareItem) {
    try { await setItemStatus(item.id, item.status === "done" ? "open" : "done"); await reload(); } catch (e) { setMsg({ tone: "error", text: e instanceof ApiError ? e.message : "Could not update the item." }); }
  }

  async function saveDetails(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!data) return;
    const f = new FormData(e.currentTarget);
    const str = (k: string) => (f.get(k) as string) || "";
    try {
      await saveProfile({
        lmp: str("lmp") || null,
        birthDate: str("birthDate") || null,
        childName: str("childName") || null,
        ageYears: str("ageYears") ? Number(str("ageYears")) : null,
        sex: (str("sex") as "female" | "male" | "other") || null,
        country: str("country") || "NG",
      });
      setMsg({ tone: "ok", text: "Your details are saved. Use the plan buttons on Maternal & Child Health or Prevention to build schedules from them." });
      await reload();
    } catch (err) { setMsg({ tone: "error", text: err instanceof ApiError ? err.message : "Could not save your details." }); }
  }

  async function build(module: "maternal" | "child" | "prevention") {
    try {
      const r = await generatePlan(module);
      setMsg({ tone: "ok", text: r.added > 0 ? `${r.added} new item${r.added === 1 ? "" : "s"} added. Reminders were created for each date.` : "Your plan already has these items." });
      await reload();
    } catch (err) { setMsg({ tone: "error", text: err instanceof ApiError ? err.message : "Could not build the plan." }); }
  }

  async function addVaccine(e: FormEvent) {
    e.preventDefault();
    try {
      await api("/api/care/vaccinations", { method: "POST", body: { vaccine, givenOn, note: "" } });
      setVaccine(""); setGivenOn("");
      setMsg({ tone: "ok", text: "Vaccination recorded." });
      await reload();
    } catch (err) { setMsg({ tone: "error", text: err instanceof ApiError ? err.message : "Could not record the vaccination." }); }
  }

  async function addCustom(e: FormEvent) {
    e.preventDefault();
    try {
      await api("/api/care/items", { method: "POST", body: { title: customTitle, dueOn: customDate } });
      setCustomTitle(""); setCustomDate("");
      setMsg({ tone: "ok", text: "Reminder added." });
      await reload();
    } catch (err) { setMsg({ tone: "error", text: err instanceof ApiError ? err.message : "Could not add the reminder." }); }
  }

  if (!ready) return <Spinner />;
  return (
    <div className="space-y-6">
      <PageHeader icon={<CalendarCheck size={24} aria-hidden="true" />} eyebrow="Care plans" title="My care plans" subtitle="Your upcoming visits, vaccinations and reminders in one place. Dates come from the schedules named on each item." />
      {picker}
      {msg && <Alert tone={msg.tone === "error" ? "error" : msg.tone === "ok" ? "ok" : "info"}>{msg.text}</Alert>}
      {!data ? <Spinner label="Loading your plan" /> : (
        <>
          <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
            <div className="space-y-6">
              <Card title={`Upcoming (${open.length})`}>
                <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Filter by care area">
                  {(["all", "maternal", "child", "prevention", "custom"] as const).map((f) => (
                    <button key={f} aria-pressed={filter === f} onClick={() => setFilter(f)} className={`min-h-[40px] rounded-full px-4 text-sm font-semibold ${filter === f ? "bg-navy-800 text-white" : "border border-navy-100 bg-white text-navy-800"}`}>
                      {f === "all" ? "All" : f === "maternal" ? "Pregnancy" : f === "child" ? "Child" : f === "prevention" ? "Prevention" : "My reminders"}
                    </button>
                  ))}
                </div>
                <CareList items={open} today={data.today} canEdit={data.canEdit} onToggle={toggle} emptyText="Nothing is due in this area. Build a plan from Maternal & Child Health or Prevention." />
              </Card>
              {done.length > 0 && (
                <Card title={`Done (${done.length})`}>
                  <CareList items={done} today={data.today} canEdit={data.canEdit} onToggle={toggle} emptyText="" />
                </Card>
              )}
              <Card title="Vaccination record">
                {data.vaccinations.length === 0 ? <Empty>No vaccinations recorded yet. Add one below, and keep the paper card as the official record.</Empty> : (
                  <ul className="divide-y divide-navy-50">
                    {data.vaccinations.map((v) => <li key={v.id} className="py-2"><span className="font-semibold text-navy-800">{v.vaccine}</span> <span className="text-slate-800">given {dateLagos(v.givenOn)}</span></li>)}
                  </ul>
                )}
                {data.canEdit && (
                  <form onSubmit={addVaccine} className="mt-4 grid gap-3 sm:grid-cols-[1fr_200px_auto] sm:items-end">
                    <Field id="vac" label="Vaccine name"><Input id="vac" required maxLength={120} value={vaccine} onChange={(e) => setVaccine(e.target.value)} /></Field>
                    <Field id="vacdate" label="Date given"><Input id="vacdate" type="date" required value={givenOn} onChange={(e) => setGivenOn(e.target.value)} /></Field>
                    <Button type="submit" disabled={!vaccine || !givenOn}>Record</Button>
                  </form>
                )}
              </Card>
            </div>
            <div className="space-y-6">
              <Card title="Your details">
                <form onSubmit={saveDetails} className="space-y-4" aria-label="Your details">
                  <Field id="lmp" label="First day of your last period" hint="Used for the pregnancy plan. Leave blank if not pregnant."><Input id="lmp" name="lmp" type="date" defaultValue={data.profile.lmp ?? ""} disabled={!data.canEdit} /></Field>
                  <Field id="birthDate" label="Child's date of birth" hint="Used for the immunisation plan."><Input id="birthDate" name="birthDate" type="date" defaultValue={data.profile.birthDate ?? ""} disabled={!data.canEdit} /></Field>
                  <Field id="childName" label="Child's first name (optional)"><Input id="childName" name="childName" maxLength={80} defaultValue={data.profile.childName ?? ""} disabled={!data.canEdit} /></Field>
                  <Field id="ageYears" label="Your age in years" hint="Used for the prevention plan."><Input id="ageYears" name="ageYears" type="number" min={0} max={120} defaultValue={data.profile.ageYears ?? ""} disabled={!data.canEdit} /></Field>
                  <Field id="sex" label="Sex registered at birth"><Select id="sex" name="sex" defaultValue={data.profile.sex ?? ""} disabled={!data.canEdit}><option value="">Prefer not to say</option><option value="female">Female</option><option value="male">Male</option><option value="other">Other</option></Select></Field>
                  <Field id="country" label="Country"><Select id="country" name="country" defaultValue={data.profile.country} disabled={!data.canEdit}>{COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}</Select></Field>
                  {data.canEdit && <Button type="submit">Save details</Button>}
                </form>
                {!data.canEdit && <p className="mt-3 text-sm text-slate-800">Caregivers can view these details but cannot change them.</p>}
              </Card>
              {data.canEdit && (
                <Card title="Build a plan">
                  <div className="grid gap-2">
                    <Button variant="secondary" onClick={() => build("maternal")}>Pregnancy visits and postnatal checks</Button>
                    <Button variant="secondary" onClick={() => build("child")}>Child immunisation schedule</Button>
                    <Button variant="secondary" onClick={() => build("prevention")}>Prevention checks</Button>
                  </div>
                </Card>
              )}
              {data.canEdit && (
                <Card title="Add my own reminder">
                  <form onSubmit={addCustom} className="space-y-3">
                    <Field id="ct" label="What is it?"><Input id="ct" required maxLength={160} value={customTitle} onChange={(e) => setCustomTitle(e.target.value)} /></Field>
                    <Field id="cd" label="Date"><Input id="cd" type="date" required value={customDate} onChange={(e) => setCustomDate(e.target.value)} /></Field>
                    <Button type="submit" disabled={!customTitle || !customDate}>Add reminder</Button>
                  </form>
                </Card>
              )}
              <p className="text-sm text-slate-800">Related: <Link className="font-semibold text-teal-700 underline" to="/app/journey">My journey</Link>, <Link className="font-semibold text-teal-700 underline" to="/app/prepare">Prepare for a visit</Link>.</p>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
