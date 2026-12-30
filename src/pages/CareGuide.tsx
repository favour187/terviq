import { useState } from "react";
import { Stethoscope } from "lucide-react";
import { Link } from "react-router-dom";
import Body3D from "../components/Body3D";
import { Alert, AiLabel, Badge, Button, Card, Check, Field, Input, PageHeader, Select, Spinner } from "../components/ui";
import { api, ApiError } from "../lib/api";
import { CONDITIONS, EMERGENCY_FLAGS, SYMPTOMS, URGENT_FLAGS, type Condition, type EmergencyFlag, type GuideResult, type Symptom, type UrgentFlag } from "../../shared/guidance";
import { partLabel } from "../../shared/anatomy";

interface Form {
  bodyPart: string | null;
  symptom: Symptom | null;
  durationDays: string;
  ageYears: string;
  ageExtraMonths: string;
  weightKg: string;
  pregnant: boolean;
  conditions: Condition[];
  takingBloodThinner: boolean;
  allergies: string;
  emergencyFlags: EmergencyFlag[];
  urgentFlags: UrgentFlag[];
}

const EMPTY: Form = {
  bodyPart: null,
  symptom: null,
  durationDays: "1",
  ageYears: "",
  ageExtraMonths: "0",
  weightKg: "",
  pregnant: false,
  conditions: [],
  takingBloodThinner: false,
  allergies: "",
  emergencyFlags: [],
  urgentFlags: [],
};

const STEPS = ["Where is it?", "What is happening?", "About you", "Quick safety check", "Your next steps"];

interface GuideResponse { result: GuideResult; intro: string; generatedBy: "ai-assisted" | "deterministic" }

function toggle<T>(list: T[], v: T): T[] {
  return list.includes(v) ? list.filter((x) => x !== v) : [...list, v];
}

export default function CareGuide() {
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<Form>(EMPTY);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [data, setData] = useState<GuideResponse | null>(null);
  const [inside, setInside] = useState(false);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }));
  const ageOk = /^\d{1,3}$/.test(form.ageYears) && Number(form.ageYears) <= 120;

  function next() {
    setError(null);
    if (step === 1 && !form.symptom) return setError("Choose what is happening, or pick Something else.");
    if (step === 2 && !ageOk) return setError("Enter the age in whole years. Use 0 for a baby under one year.");
    if (step === 2 && form.weightKg && (Number(form.weightKg) < 1 || Number(form.weightKg) > 300)) return setError("Weight should be between 1 and 300 kg.");
    setStep((s) => s + 1);
  }

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      const res = await api<GuideResponse>("/api/guide", {
        body: {
          symptom: form.symptom,
          bodyPart: form.bodyPart ?? undefined,
          durationDays: Number(form.durationDays) || 0,
          ageYears: Number(form.ageYears),
          ageExtraMonths: Number(form.ageExtraMonths) || 0,
          weightKg: form.weightKg ? Number(form.weightKg) : undefined,
          pregnant: form.pregnant,
          conditions: form.conditions,
          takingBloodThinner: form.takingBloodThinner,
          allergies: form.allergies.trim() || undefined,
          emergencyFlags: form.emergencyFlags,
          urgentFlags: form.urgentFlags,
        },
      });
      setData(res);
      setStep(4);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  function restart() {
    setForm(EMPTY);
    setData(null);
    setError(null);
    setStep(0);
  }

  const r = data?.result;

  return (
    <div>
      <PageHeader icon={<Stethoscope size={24} aria-hidden="true" />}
        eyebrow="Care guide"
        title="What do I do now?"
        subtitle="Answer a few questions. We give standard first steps and, where it is safe, the usual over-the-counter dose from the label. If it is serious, we tell you to get help first."
      />

      <ol className="mb-6 grid gap-2 md:grid-cols-5" aria-label="Progress">
        {STEPS.map((label, i) => (
          <li key={label} aria-current={i === step ? "step" : undefined} className={`rounded-xl px-3 py-2 text-sm font-semibold ${i === step ? "bg-navy-800 text-white" : i < step ? "bg-teal-50 text-navy-800" : "bg-white text-slate-700 ring-1 ring-navy-100"}`}>
            {i + 1}. {label}
          </li>
        ))}
      </ol>

      {error && <div className="mb-4"><Alert tone="error">{error}</Alert></div>}

      {step === 0 && (
        <Card title="Where is the problem?">
          <p className="mb-4 text-slate-800">Tap a part of the body, or choose from the list. You can skip this if you are not sure.</p>
          <Body3D
            selected={form.bodyPart}
            onSelect={(id) => set("bodyPart", id)}
            showInside={inside}
            onShowInsideChange={setInside}
          />
          <div className="mt-6 flex flex-wrap gap-3">
            <Button onClick={() => setStep(1)}>{form.bodyPart ? `Next: ${partLabel(form.bodyPart)} selected` : "Next"}</Button>
            <Button variant="ghost" onClick={() => { set("bodyPart", null); setStep(1); }}>I am not sure</Button>
          </div>
        </Card>
      )}

      {step === 1 && (
        <Card title="What is happening?">
          <fieldset>
            <legend className="mb-3 font-semibold text-navy-800">Choose the closest one</legend>
            <div className="grid gap-3 md:grid-cols-2">
              {SYMPTOMS.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  aria-pressed={form.symptom === s.id}
                  onClick={() => set("symptom", s.id)}
                  className={`min-h-[64px] rounded-xl2 p-4 text-left ${form.symptom === s.id ? "bg-navy-800 text-white" : "border-2 border-navy-100 bg-white text-navy-800 hover:border-teal-600"}`}
                >
                  <span className="block font-semibold">{s.label}</span>
                  <span className={`block text-sm ${form.symptom === s.id ? "text-white/85" : "text-slate-700"}`}>{s.plain}</span>
                </button>
              ))}
            </div>
          </fieldset>
          <div className="mt-6">
            <Field id="duration" label="How many days has this lasted?" hint="Use 0 if it started today.">
              <Input id="duration" type="number" min={0} max={365} inputMode="numeric" value={form.durationDays} onChange={(e) => set("durationDays", e.target.value)} className="max-w-[160px]" />
            </Field>
          </div>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button variant="ghost" onClick={() => setStep(0)}>Back</Button>
            <Button onClick={next}>Next</Button>
          </div>
        </Card>
      )}

      {step === 2 && (
        <Card title="About you">
          <div className="grid gap-5 md:grid-cols-2">
            <Field id="age" label="Age in years" hint="Needed to choose a safe dose. Use 0 for a baby under one year.">
              <Input id="age" type="number" min={0} max={120} inputMode="numeric" value={form.ageYears} onChange={(e) => set("ageYears", e.target.value)} />
            </Field>
            <Field id="months" label="Extra months (if under 2 years)" hint="For example, 7 for a baby who is 7 months old.">
              <Select id="months" value={form.ageExtraMonths} onChange={(e) => set("ageExtraMonths", e.target.value)}>
                {Array.from({ length: 12 }, (_, m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </Select>
            </Field>
            <Field id="weight" label="Weight in kg" hint="Required for children under 12. Helps adults with a small body weight.">
              <Input id="weight" type="number" min={1} max={300} step="0.1" inputMode="decimal" value={form.weightKg} onChange={(e) => set("weightKg", e.target.value)} />
            </Field>
            <Field id="allergies" label="Any medicine allergies?" hint="For example: paracetamol, ibuprofen, aspirin. Write none if you have none.">
              <Input id="allergies" value={form.allergies} maxLength={200} onChange={(e) => set("allergies", e.target.value)} />
            </Field>
          </div>
          <fieldset className="mt-6">
            <legend className="mb-2 font-semibold text-navy-800">Do any of these apply?</legend>
            <div className="grid gap-2 md:grid-cols-2">
              {CONDITIONS.map((c) => (
                <Check key={c.id} id={`cond-${c.id}`} label={c.label} checked={form.conditions.includes(c.id)} onChange={() => set("conditions", toggle(form.conditions, c.id))} />
              ))}
              <Check id="thinner" label="I take a blood thinner" checked={form.takingBloodThinner} onChange={(v) => set("takingBloodThinner", v)} />
              <Check id="pregnant" label="I am pregnant or may be pregnant" checked={form.pregnant} onChange={(v) => set("pregnant", v)} />
            </div>
          </fieldset>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button variant="ghost" onClick={() => setStep(1)}>Back</Button>
            <Button onClick={next}>Next</Button>
          </div>
        </Card>
      )}

      {step === 3 && (
        <Card title="Quick safety check">
          <p className="mb-4 text-slate-800">Tick anything that is happening now. If you tick something in the first list, you will see what to do first, not a medicine.</p>
          <fieldset>
            <legend className="mb-2 font-semibold text-red-900">Emergency signs</legend>
            <div className="grid gap-2 md:grid-cols-2">
              {EMERGENCY_FLAGS.map((f) => (
                <Check key={f.id} id={`em-${f.id}`} label={f.label} checked={form.emergencyFlags.includes(f.id)} onChange={() => set("emergencyFlags", toggle(form.emergencyFlags, f.id))} />
              ))}
            </div>
          </fieldset>
          <fieldset className="mt-6">
            <legend className="mb-2 font-semibold text-navy-800">Other warning signs</legend>
            <div className="grid gap-2 md:grid-cols-2">
              {URGENT_FLAGS.map((f) => (
                <Check key={f.id} id={`ur-${f.id}`} label={f.label} checked={form.urgentFlags.includes(f.id)} onChange={() => set("urgentFlags", toggle(form.urgentFlags, f.id))} />
              ))}
            </div>
          </fieldset>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button variant="ghost" onClick={() => setStep(2)}>Back</Button>
            <Button onClick={submit} disabled={busy}>{busy ? "Working out your next steps…" : "Show my next steps"}</Button>
          </div>
          {busy && <div className="mt-3"><Spinner label="Checking your answers" /></div>}
        </Card>
      )}

      {step === 4 && r && data && (
        <div className="space-y-5">
          <div role="status" className={`rounded-xl2 p-5 ${r.level === "emergency" ? "bg-red-700 text-white" : r.level === "see_doctor_today" ? "bg-amber-100 text-navy-800" : "bg-teal-50 text-navy-800"}`}>
            <p className="text-sm font-semibold uppercase tracking-wide">{r.level === "emergency" ? "Emergency" : r.level === "see_doctor_today" ? "See a doctor today" : "Start here"}</p>
            <h2 className="mt-1 text-2xl font-bold">{r.headline}</h2>
            <p className="mt-2">{data.intro}</p>
            {data.generatedBy === "ai-assisted" && <div className="mt-2"><AiLabel>Wording by AI. The steps and doses come from fixed rules.</AiLabel></div>}
            {r.level === "emergency" && (
              <a href="tel:112" className="mt-4 inline-flex min-h-[52px] items-center rounded-xl bg-white px-6 text-xl font-bold text-red-800">Call 112</a>
            )}
          </div>

          <Card title="What to do now">
            <ol className="list-decimal space-y-2 pl-6 text-navy-800">
              {r.steps.map((s) => <li key={s}>{s}</li>)}
            </ol>
          </Card>

          {r.medicine && (
            <Card title={`${r.medicine.name} (standard label dose)`}>
              <dl className="grid gap-3 md:grid-cols-2">
                <div><dt className="text-sm font-semibold text-slate-700">Dose</dt><dd className="text-lg font-semibold text-navy-800">{r.medicine.dose}</dd></div>
                <div><dt className="text-sm font-semibold text-slate-700">How much to measure</dt><dd className="text-navy-800">{r.medicine.measure}</dd></div>
                <div><dt className="text-sm font-semibold text-slate-700">How often</dt><dd className="text-navy-800">{r.medicine.frequency}</dd></div>
                <div><dt className="text-sm font-semibold text-slate-700">Daily limit</dt><dd className="text-navy-800">{r.medicine.dailyLimit}</dd></div>
              </dl>
              <p className="mt-4 text-navy-800">{r.medicine.note}</p>
              <p className="mt-3 text-sm text-slate-700">Check the pack before you give it. Use only one product with this medicine at a time.</p>
            </Card>
          )}

          {!r.medicine && r.noMedicineReason && (
            <Alert tone="info">{r.noMedicineReason}</Alert>
          )}

          {r.missing.includes("weightKg") && (
            <Alert tone="warn">
              <span>We need the weight to work out a safe dose. </span>
              <button className="font-semibold underline" onClick={() => setStep(2)}>Add the weight</button>
            </Alert>
          )}

          {r.avoid.length > 0 && (
            <Card title="Be careful with">
              <ul className="list-disc space-y-2 pl-6 text-navy-800">{r.avoid.map((a) => <li key={a}>{a}</li>)}</ul>
            </Card>
          )}

          {r.level !== "emergency" && (
            <Card title="See a doctor if">
              <ul className="list-disc space-y-2 pl-6 text-navy-800">{r.seeDoctorIf.map((a) => <li key={a}>{a}</li>)}</ul>
              <p className="mt-4 text-navy-800">When you see a doctor, show them this page. Say what you took, the dose, and the time.</p>
            </Card>
          )}

          <p className="text-sm text-slate-700">{r.disclaimer}</p>

          <div className="flex flex-wrap gap-3">
            <Link to="/app/communicate"><Button variant="outline">Add this to my summary</Button></Link>
            <Link to="/app/discover"><Button variant="outline">Find a clinic nearby</Button></Link>
            <Button variant="ghost" onClick={restart}>Start again</Button>
          </div>
          <div><Badge tone="neutral">Nothing you enter here is saved.</Badge></div>
        </div>
      )}

      {step < 4 && step !== 0 && step !== 3 && (
        <p className="mt-6 text-sm text-slate-700">Nothing you enter here is saved.</p>
      )}
    </div>
  );
}
