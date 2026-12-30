import { useEffect, useState, type FormEvent } from "react";
import { Route } from "lucide-react";
import { api, ApiError } from "../lib/api";
import { Alert, Badge, Button, Card, Field, Input, PageHeader, Select, Textarea, Empty } from "../components/ui";
import { dateLagos, dateTimeLagos } from "../lib/format";
import { usePatient } from "../components/PatientPicker";
import { useAuth } from "../lib/auth";

interface J {
  canEditReminders: boolean;
  events: { id: string; kind: string; title: string; detail: string; actor_role: string; created_at: string }[];
  referrals: { id: string; service_code: string; status: string; facility_name: string; created_at: string }[];
  appointments: { id: string; service_code: string; status: string; requested_for: string | null; scheduled_for: string | null; facility_name: string; facility_phone: string }[];
  reminders: { id: string; title: string; due_at: string; status: string; created_by: string }[];
  feedback: { id: string; rating: number; comment: string; created_at: string }[];
}
const KIND_TONE: Record<string, "ok" | "neutral" | "estimate" | "ai" | "warn" | "inferred"> = { summary: "ai", handover: "ok", referral: "ok", appointment: "neutral", reminder: "estimate", feedback: "neutral", consent: "warn", share: "inferred" };

export default function Journey() {
  const { user } = useAuth();
  const { patient, patientId, picker, ready } = usePatient("journey");
  const [j, setJ] = useState<J | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [due, setDue] = useState("");
  const [rating, setRating] = useState(5);
  const [access, setAccess] = useState(5);
  const [comment, setComment] = useState("");
  const [apptId, setApptId] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  const load = () => {
    if (!ready) return;
    const q = patientId ? `?patientId=${encodeURIComponent(patientId)}` : "";
    api<J>(`/api/journey${q}`).then((r) => { setJ(r); setApptId((cur) => cur || r.appointments[0]?.id || ""); }).catch((e) => setErr(e instanceof ApiError ? e.message : "Could not load."));
  };
  useEffect(load, [ready, patientId]);

  async function addReminder(e: FormEvent) {
    e.preventDefault();
    setMsg(null);
    try {
      await api(`/api/reminders${patientId ? `?patientId=${encodeURIComponent(patientId)}` : ""}`, { body: { title, dueAt: new Date(due).toISOString() } });
      setTitle(""); setDue(""); load();
    } catch (er) { setMsg(er instanceof ApiError ? er.message : "Could not add reminder."); }
  }
  async function markDone(id: string, status: "open" | "done") {
    await api(`/api/reminders/${id}`, { method: "PATCH", body: { status } });
    load();
  }
  async function sendFeedback(e: FormEvent) {
    e.preventDefault();
    setMsg(null);
    try {
      await api("/api/feedback", { body: { appointmentId: apptId || undefined, rating, accessibilityRating: access, comment } });
      setComment(""); setMsg("Thank you. Your feedback helps facilities improve access."); load();
    } catch (er) { setMsg(er instanceof ApiError ? er.message : "Could not send feedback."); }
  }

  const canFeedback = user?.role === "patient" && (j?.appointments.length ?? 0) > 0;

  return (
    <>
      <PageHeader icon={<Route size={24} aria-hidden="true" />} eyebrow="Care navigation" title="My care journey" subtitle="Referrals, appointments, reminders and feedback in one timeline. Each step records who did what." />
      {picker && <div className="mb-4">{picker}</div>}
      {patient && !patient.scopes.includes("journey") && <Alert tone="warn">This patient has not given you access to their journey.</Alert>}
      {err && <Alert tone="error">{err}</Alert>}
      {!j ? <p className="p-4">Loading…</p> : (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <Card title="Timeline">
              {j.events.length === 0 ? <Empty>No activity yet.</Empty> : (
                <ol className="relative space-y-5 border-l-2 border-teal-100 pl-6">
                  {j.events.map((e) => (
                    <li key={e.id} className="relative">
                      <span className="absolute -left-[33px] top-1 h-4 w-4 rounded-full border-2 border-white bg-teal-600" aria-hidden="true" />
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold text-navy-800">{e.title}</p>
                        <Badge tone={KIND_TONE[e.kind] ?? "neutral"}>{e.kind}</Badge>
                      </div>
                      {e.detail && <p className="text-sm text-slate-800">{e.detail}</p>}
                      <p className="text-xs text-slate-600">{dateTimeLagos(e.created_at)} · by {e.actor_role.replace("_", " ")}</p>
                    </li>
                  ))}
                </ol>
              )}
            </Card>
            <div className="grid gap-6 md:grid-cols-2">
              <Card title="Referrals">
                {j.referrals.length === 0 ? <p>No referrals yet.</p> : <ul className="space-y-3">{j.referrals.map((r) => <li key={r.id} className="rounded-xl border border-navy-100 p-3"><p className="font-semibold">{r.facility_name}</p><p className="text-sm text-slate-700">{r.service_code.replace(/_/g, " ")}</p><Badge tone={r.status === "received" || r.status === "scheduled" ? "ok" : "neutral"}>{r.status}</Badge></li>)}</ul>}
              </Card>
              <Card title="Appointments">
                {j.appointments.length === 0 ? <p>No appointments yet.</p> : <ul className="space-y-3">{j.appointments.map((a) => <li key={a.id} className="rounded-xl border border-navy-100 p-3"><p className="font-semibold">{a.facility_name}</p><p className="text-sm text-slate-700">{a.scheduled_for ? dateTimeLagos(a.scheduled_for) : a.requested_for ? `Requested ${dateLagos(a.requested_for)}` : "Date not yet set"}</p><Badge tone={a.status === "confirmed" ? "ok" : "neutral"}>{a.status}</Badge>{a.facility_phone && <p className="mt-1 text-sm">Phone: {a.facility_phone}</p>}</li>)}</ul>}
              </Card>
            </div>
          </div>

          <div className="space-y-6">
            <Card title="Reminders">
              {j.reminders.length === 0 ? <p className="mb-3">No reminders.</p> : (
                <ul className="mb-4 space-y-2">
                  {j.reminders.map((r) => (
                    <li key={r.id} className="flex items-start justify-between gap-2 rounded-xl border border-navy-100 p-3">
                      <span><span className={r.status === "done" ? "line-through text-slate-600" : "font-semibold"}>{r.title}</span><span className="block text-sm text-slate-700">{dateLagos(r.due_at)}</span></span>
                      <Button variant="outline" className="min-h-[40px] px-3 py-1 text-sm" onClick={() => markDone(r.id, r.status === "open" ? "done" : "open")}>{r.status === "open" ? "Mark done" : "Reopen"}</Button>
                    </li>
                  ))}
                </ul>
              )}
              {j.canEditReminders && (
                <form onSubmit={addReminder} className="space-y-3 border-t border-navy-100 pt-4">
                  <Field id="rt" label="New reminder"><Input id="rt" required maxLength={160} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Take water and rest" /></Field>
                  <Field id="rd" label="Due date"><Input id="rd" type="datetime-local" required value={due} onChange={(e) => setDue(e.target.value)} /></Field>
                  <Button type="submit" variant="secondary">Add reminder</Button>
                </form>
              )}
            </Card>

            {canFeedback && (
              <Card title="How was your visit?">
                <form onSubmit={sendFeedback} className="space-y-4">
                  <Field id="ap" label="Appointment"><Select id="ap" value={apptId} onChange={(e) => setApptId(e.target.value)}>{j.appointments.map((a) => <option key={a.id} value={a.id}>{a.facility_name}</option>)}</Select></Field>
                  <Field id="rt2" label="Overall rating (1–5)"><Select id="rt2" value={rating} onChange={(e) => setRating(Number(e.target.value))}>{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n}</option>)}</Select></Field>
                  <Field id="ar" label="Accessibility rating (1–5)" hint="How well did the facility meet your communication and access needs?"><Select id="ar" value={access} onChange={(e) => setAccess(Number(e.target.value))}>{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n}</option>)}</Select></Field>
                  <Field id="cm" label="Comments (optional)"><Textarea id="cm" maxLength={800} value={comment} onChange={(e) => setComment(e.target.value)} /></Field>
                  <Button type="submit">Send feedback</Button>
                </form>
              </Card>
            )}
            {msg && <Alert tone="info">{msg}</Alert>}
            {j.feedback.length > 0 && <Card title="Your feedback"><ul className="space-y-2">{j.feedback.map((f) => <li key={f.id} className="text-sm">Rating {f.rating}/5 · {f.comment || "No comment"} <span className="text-slate-600">({dateLagos(f.created_at)})</span></li>)}</ul></Card>}
          </div>
        </div>
      )}
    </>
  );
}
