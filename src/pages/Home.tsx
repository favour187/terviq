import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import { Alert, Button, Card, Input, PageHeader, Badge } from "../components/ui";
import { dateLagos, dateTimeLagos } from "../lib/format";
import { loadCare, dueLabel, MODULE_LABEL, type CareItem } from "../lib/careData";

interface Journey { events: { id: string; title: string; created_at: string; kind: string }[]; appointments: { id: string; facility_name: string; status: string; requested_for: string | null; scheduled_for: string | null }[]; reminders: { id: string; title: string; due_at: string; status: string }[]; }

const TILES = [
  { to: "/app/communicate", t: "Tell us what's wrong", d: "Picture board, body map and a summary you can share." },
  { to: "/app/discover", t: "Find care that fits", d: "Search by service with access, language and cost filters." },
  { to: "/app/prepare", t: "Prepare for a visit", d: "A checklist, questions to ask and what happens on the day." },
  { to: "/app/journey", t: "Follow your care", d: "Referrals, appointments, reminders and feedback." },
];

export default function Home() {
  const { user } = useAuth();
  const [j, setJ] = useState<Journey | null>(null);
  const [q, setQ] = useState("");
  const [answer, setAnswer] = useState<{ answer: string; go: string } | null>(null);
  const [pending, setPending] = useState(0);
  const [care, setCare] = useState<{ today: string; items: CareItem[] } | null>(null);

  useEffect(() => {
    api<Journey>("/api/journey").then(setJ).catch(() => setJ(null));
    loadCare(null).then((c) => setCare({ today: c.today, items: c.items.filter((i) => i.status === "open").slice(0, 4) })).catch(() => setCare({ today: "", items: [] }));
    api<{ links: { status: string }[] }>("/api/links").then((r) => setPending(r.links.filter((l) => l.status === "pending").length)).catch(() => {});
  }, []);

  async function ask(e: FormEvent) {
    e.preventDefault();
    if (!q.trim()) return;
    setAnswer(await api<{ answer: string; go: string }>("/api/navigate", { body: { question: q } }));
  }

  const upcoming = j?.appointments.filter((a) => a.status !== "cancelled" && a.status !== "completed") ?? [];
  const openReminders = j?.reminders.filter((r) => r.status === "open") ?? [];

  return (
    <>
      <PageHeader eyebrow="Your Terviq" title={`Hello, ${user?.name.replace(/ \(.*\)$/, "")}`} subtitle="Start with what you need. Everything you share is your choice, and you can stop sharing at any time." />
      {pending > 0 && <div className="mb-6"><Alert tone="info">{pending} caregiver request{pending > 1 ? "s are" : " is"} waiting for your approval. <Link className="font-semibold underline" to="/app/passport">Review in your passport</Link>.</Alert></div>}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {TILES.map((t) => (
          <Link key={t.to} to={t.to} className="group rounded-xl2 border border-navy-100 bg-white p-5 shadow-card transition-transform duration-200 hover:-translate-y-0.5 focus-visible:outline-teal-600">
            <h2 className="text-lg font-semibold text-navy-800 group-hover:text-teal-700">{t.t}</h2>
            <p className="mt-2 text-slate-700">{t.d}</p>
          </Link>
        ))}
      </div>

      <div className="mt-8">
        <Card title="Upcoming care">
          {!care ? <p className="text-slate-700">Loading your care plan…</p> : care.items.length === 0 ? (
            <p className="text-slate-700">Nothing scheduled yet. <Link className="font-semibold text-teal-700 underline" to="/app/care-plans">Build a plan</Link> from pregnancy, child or prevention checks.</p>
          ) : (
            <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
              {care.items.map((it) => (
                <li key={it.id} className="rounded-xl border border-navy-100 p-4">
                  <Badge tone="neutral">{MODULE_LABEL[it.module]}</Badge>
                  <p className="mt-2 font-semibold text-navy-800">{it.title}</p>
                  <p className="text-sm text-slate-800">{dueLabel(care.today, it.dueOn)}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-3">
        <Card title="Your next steps" className="lg:col-span-2">
          {!j ? <p className="text-slate-700">Loading your journey…</p> : (
            <div className="space-y-5">
              <div>
                <h3 className="font-semibold text-navy-800">Appointments</h3>
                {upcoming.length ? <ul className="mt-2 space-y-2">{upcoming.map((a) => (
                  <li key={a.id} className="rounded-xl border border-navy-100 p-3"><span className="font-semibold">{a.facility_name}</span> <Badge tone={a.status === "confirmed" ? "ok" : "neutral"}>{a.status}</Badge>
                    <p className="text-sm text-slate-700">{a.scheduled_for ? dateTimeLagos(a.scheduled_for) : a.requested_for ? `Requested for ${dateLagos(a.requested_for)}` : "No date yet"}</p></li>
                ))}</ul> : <p className="text-slate-700">No upcoming appointments. <Link className="font-semibold text-teal-700 underline" to="/app/discover">Find care</Link>.</p>}
              </div>
              <div>
                <h3 className="font-semibold text-navy-800">Reminders</h3>
                {openReminders.length ? <ul className="mt-2 list-disc pl-5">{openReminders.map((r) => <li key={r.id}>{r.title} · {dateLagos(r.due_at)}</li>)}</ul> : <p className="text-slate-700">No open reminders.</p>}
              </div>
              <div>
                <h3 className="font-semibold text-navy-800">Recent activity</h3>
                <ul className="mt-2 space-y-1 text-sm text-slate-800">{j.events.slice(0, 5).map((e) => <li key={e.id}>{e.title} <span className="text-slate-600">· {dateTimeLagos(e.created_at)}</span></li>)}</ul>
              </div>
            </div>
          )}
        </Card>

        <Card title="Ask Terviq where to go">
          <form onSubmit={ask} className="space-y-3" role="search">
            <label htmlFor="nav-q" className="font-semibold text-navy-800">What do you need help with?</label>
            <Input id="nav-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="e.g. wheelchair access, sign language, cost" maxLength={300} />
            <Button type="submit" variant="secondary" className="w-full">Get guidance</Button>
          </form>
          {answer && (
            <div className="mt-4 rounded-xl bg-teal-50 p-4">
              <p className="text-navy-800">{answer.answer}</p>
              <Link to={answer.go} className="mt-3 inline-block font-semibold text-teal-800 underline">Go there</Link>
              <p className="mt-2 text-xs text-slate-700">Rule-based guidance. Not medical advice.</p>
            </div>
          )}
        </Card>
      </div>
    </>
  );
}
