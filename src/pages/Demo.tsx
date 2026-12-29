// Guided demo: the nine-step hackathon journey. Each step signs in as the right demo role.
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../lib/auth";
import { Alert, Badge, Button, Card } from "../components/ui";

const STEPS = [
  { email: "amina@terviq.demo", path: "/app/communicate", title: "Communicate without words", body: "Amina uses a wheelchair and writes in Hausa or English. She taps the picture board and the body map. Terviq builds a structured summary from her own selections.", check: "Look for the picture board, body map and generated summary (labelled as deterministic or AI-assisted)." },
  { email: "amina@terviq.demo", path: "/app/discover", title: "Find facilities that can meet the need", body: "Search by service, not hospital name. Turn on wheelchair access. Each match shows its score, the factors and any missing essential requirement.", check: "Check the 'Missing essentials' notes and the alternatives panel." },
  { email: "amina@terviq.demo", path: "/app/discover", title: "Compare access and cost", body: "Open a facility profile to see confirmed and unconfirmed accessibility, and verified versus estimated prices. Where a price is unknown, Terviq says so.", check: "Verified prices are labelled. Unknown prices are never guessed." },
  { email: "amina@terviq.demo", path: "/app/prepare", title: "Prepare for the visit", body: "Get a checklist, questions to ask, and a plain-language walk-through of the usual steps at the facility.", check: "Checklist items change with the accessibility needs in the passport." },
  { email: "grace@terviq.demo", path: "/app/journey", title: "Send an authorised handover", body: "Grace's handover was sent with explicit consent. The consent can be withdrawn at any time, and the journey timeline records every step.", check: "Find the handover, referral and appointment entries in the timeline." },
  { email: "provider@terviq.demo", path: "/app/provider", title: "Receive the handover", body: "The facility sees the referral and summary only while the patient's consent is active. Staff update referral and appointment status.", check: "Open a referral, then mark it received or confirm the appointment." },
  { email: "chinedu@terviq.demo", path: "/app/journey", title: "Track the care journey", body: "Chinedu's journey shows a summary created with his caregiver, reminders and next steps. Reminders can be added and marked done.", check: "Add a reminder and mark it done." },
  { email: "caregiver@terviq.demo", path: "/app/caregiver", title: "Support through a caregiver", body: "Ruth supports Chinedu with his consent. She can use the board on his behalf and manage reminders only within the permissions he approved.", check: "Notice that Amina's link is still pending her approval." },
  { email: "platform.admin@terviq.demo", path: "/app/equity", title: "See the broader picture", body: "The equity dashboard highlights service gaps, distance to care, cost and accessibility barriers, using real facility locations and clearly labelled synthetic demand.", check: "Read the disclaimer before drawing any conclusion." },
];

export default function Demo() {
  const { signIn, user, signOut } = useAuth();
  const nav = useNavigate();
  const [i, setI] = useState(0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const step = STEPS[i];

  async function go() {
    setErr(null);
    setBusy(true);
    try {
      if (!user || user.email !== step.email) {
        if (user) signOut();
        await signIn(step.email, "TerviqDemo2026!");
      }
      nav(step.path);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not start the demo step.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-offwhite">
      <div className="mx-auto max-w-4xl px-4 py-8 md:px-6 md:py-12">
        <Link to="/" className="text-sm font-semibold text-teal-700 underline-offset-2 hover:underline">← Terviq home</Link>
        <h1 className="mt-4 text-3xl font-bold text-navy-800 md:text-4xl">Guided demo</h1>
        <p className="mt-2 text-lg text-slate-700">Nine steps across five roles, using real Abuja facilities and synthetic people. Each step signs you in as the right demo account.</p>
        <Alert tone="info"><span className="font-semibold">Demo password:</span> TerviqDemo2026! · Accounts are synthetic. Facilities are real OpenStreetMap records, not endorsed by them.</Alert>

        <ol className="mt-6 flex gap-2 overflow-x-auto pb-2" aria-label="Demo steps">
          {STEPS.map((s, idx) => (
            <li key={s.title}>
              <button
                onClick={() => setI(idx)}
                aria-current={idx === i ? "step" : undefined}
                className={`min-h-[44px] min-w-[44px] rounded-full px-4 text-sm font-bold ${idx === i ? "bg-navy-800 text-white" : idx < i ? "bg-teal-100 text-teal-900" : "bg-white text-navy-800 border border-navy-100"}`}
              >
                {idx + 1}
              </button>
            </li>
          ))}
        </ol>

        <Card className="mt-6">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="synthetic">Step {i + 1} of {STEPS.length}</Badge>
            <Badge tone="neutral">Signs in as {step.email.split("@")[0]}</Badge>
          </div>
          <h2 className="mt-3 text-2xl font-bold text-navy-800">{step.title}</h2>
          <p className="mt-3 text-lg text-slate-800">{step.body}</p>
          <p className="mt-4 rounded-xl bg-teal-50 p-4 text-navy-800"><span className="font-semibold">What to check:</span> {step.check}</p>
          {err && <div className="mt-4"><Alert tone="error">{err}</Alert></div>}
          <div className="mt-6 flex flex-wrap gap-3">
            <Button onClick={go} disabled={busy}>{busy ? "Opening…" : `Open this step as ${step.email.split("@")[0]}`}</Button>
            <Button variant="ghost" onClick={() => setI((x) => Math.max(0, x - 1))} disabled={i === 0}>Previous</Button>
            <Button variant="ghost" onClick={() => setI((x) => Math.min(STEPS.length - 1, x + 1))} disabled={i === STEPS.length - 1}>Next step</Button>
          </div>
        </Card>
        <p className="mt-6 text-sm text-slate-700">Tip: all demo accounts are listed on the sign-in page.</p>
      </div>
    </div>
  );
}
