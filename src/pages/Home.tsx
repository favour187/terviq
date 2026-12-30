import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, CalendarCheck, HeartPulse, MapPin, MessageSquare, Search, ShieldCheck, Sparkles, UserCheck, Accessibility, Home as HomeIcon } from "lucide-react";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import { Badge, Button, Card, Input, PageHeader } from "../components/ui";
import { dateLagos, dateTimeLagos } from "../lib/format";
import { loadCare, dueLabel, MODULE_LABEL, type CareItem } from "../lib/careData";

interface Journey { events: { id: string; title: string; created_at: string; kind: string }[]; appointments: { id: string; facility_name: string; status: string; requested_for: string | null; scheduled_for: string | null }[]; reminders: { id: string; title: string; due_at: string; status: string }[]; }

const QUICK = [
  { to: "/app/body", t: "Show where it hurts", d: "Tap the 3D body map and describe it.", icon: Accessibility },
  { to: "/app/discover", t: "Find care that fits", d: "Filter by service, access, language and cost.", icon: Search },
  { to: "/app/prepare", t: "Prepare for a visit", d: "A checklist and questions to ask.", icon: CalendarCheck },
  { to: "/app/communicate", t: "Talk with your clinic", d: "Picture board, phrases and a shareable summary.", icon: MessageSquare },
];

export default function Home() {
  const { user } = useAuth();
  const [j, setJ] = useState<Journey | null>(null);
  const [q, setQ] = useState("");
  const [answer, setAnswer] = useState<{ answer: string; go: string } | null>(null);
  const [pending, setPending] = useState(0);
  const [care, setCare] = useState<{ today: string; items: CareItem[] } | null>(null);
  const [acct, setAcct] = useState<{ emailVerified: boolean; emailConfigured: boolean; isDemo: boolean } | null>(null);

  useEffect(() => {
    api<Journey>("/api/journey").then(setJ).catch(() => setJ(null));
    loadCare(null).then((c) => setCare({ today: c.today, items: c.items.filter((i) => i.status === "open").slice(0, 6) })).catch(() => setCare({ today: "", items: [] }));
    api<{ emailVerified: boolean; emailConfigured: boolean; isDemo: boolean }>("/api/account").then(setAcct).catch(() => {});
    api<{ links: { status: string }[] }>("/api/links").then((r) => setPending(r.links.filter((l) => l.status === "pending").length)).catch(() => {});
  }, []);

  const upcoming = useMemo(() => j?.appointments.filter((a) => a.status !== "completed" && a.status !== "cancelled").slice(0, 3) ?? [], [j]);
  const openReminders = j?.reminders.filter((r) => r.status === "open") ?? [];
  const firstCare = care?.items[0];
  const firstName = user?.name.replace(/ \(.*\)$/, "").split(" ")[0] ?? "";

  async function ask(e: FormEvent) {
    e.preventDefault();
    if (!q.trim()) return;
    setAnswer(await api<{ answer: string; go: string }>("/api/navigate", { body: { question: q } }));
  }

  return (
    <div className="space-y-8">
      <PageHeader icon={<HomeIcon size={24} aria-hidden="true" />} eyebrow="Overview" title={`Hello, ${firstName}`} subtitle="Here is what matters now. Everything you share is your choice, and you can stop sharing at any time." />

      {acct && !acct.isDemo && !acct.emailVerified && acct.emailConfigured && (
        <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-xl2 border border-amber-200 bg-amber-50 p-4 text-navy-800">
          <span>Confirm your email so we can reach you about reminders and sharing requests.</span>
          <Link className="inline-flex min-h-[44px] items-center font-semibold underline" to="/app/settings">Confirm in Settings</Link>
        </div>
      )}

      {pending > 0 && (
        <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-xl2 border border-amber-200 bg-amber-50 p-4 text-navy-800">
          <span>{pending} caregiver request{pending > 1 ? "s are" : " is"} waiting for your approval.</span>
          <Link className="inline-flex min-h-[44px] items-center font-semibold underline" to="/app/passport">Review in your passport</Link>
        </div>
      )}

      <section aria-labelledby="next-up" className="grid gap-4 rounded-xl2 bg-navy-800 p-6 text-white md:grid-cols-[1fr_auto] md:items-center md:p-8">
        <div className="min-w-0">
          <p className="text-sm font-semibold uppercase tracking-wider text-teal-300">Next up</p>
          <h2 id="next-up" className="mt-2 text-2xl font-bold leading-snug md:text-3xl">
            {firstCare ? firstCare.title : upcoming[0] ? `Visit at ${upcoming[0].facility_name}` : "Nothing is due. Start by finding care."}
          </h2>
          <p className="mt-2 text-white/90">
            {firstCare ? `${dueLabel(care?.today ?? "", firstCare.dueOn)} · ${MODULE_LABEL[firstCare.module]}` : upcoming[0] ? (upcoming[0].scheduled_for ? dateTimeLagos(upcoming[0].scheduled_for) : "Date to be confirmed") : "Tell Terviq what you need, and it will show suitable facilities and a plan."}
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link to={firstCare ? "/app/care-plans" : "/app/discover"} className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-white px-5 font-semibold text-navy-800 hover:bg-teal-50">
            {firstCare ? "Open my care plan" : "Find care"} <ArrowRight size={18} aria-hidden="true" />
          </Link>
        </div>
      </section>

      <section aria-labelledby="quick">
        <h2 id="quick" className="mb-4 text-lg font-bold text-navy-800">Quick actions</h2>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {QUICK.map((t) => (
            <Link key={t.to} to={t.to} className="group flex flex-col gap-3 rounded-xl2 border border-navy-100 bg-white p-5 shadow-card transition-transform duration-200 hover:-translate-y-0.5 focus-visible:outline-teal-600">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-teal-50 text-teal-700"><t.icon size={22} aria-hidden="true" /></span>
              <span>
                <span className="block text-lg font-semibold text-navy-800 group-hover:text-teal-700">{t.t}</span>
                <span className="mt-1 block text-sm text-slate-800">{t.d}</span>
              </span>
            </Link>
          ))}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="Upcoming care" className="lg:col-span-2">
          {!care ? <p className="text-slate-800">Loading your care plan…</p> : care.items.length === 0 ? (
            <div className="rounded-xl bg-navy-50 p-5">
              <p className="text-navy-800">No care items yet. Build a plan from pregnancy, child or prevention checks, and each date gets a reminder.</p>
              <Link className="mt-3 inline-flex min-h-[44px] items-center gap-2 font-semibold text-teal-700 underline" to="/app/care-plans">Build my care plan <ArrowRight size={16} aria-hidden="true" /></Link>
            </div>
          ) : (
            <ul className="grid gap-3 md:grid-cols-2">
              {care.items.map((it) => (
                <li key={it.id} className="rounded-xl border border-navy-100 p-4">
                  <div className="flex items-center gap-2"><Badge tone="neutral">{MODULE_LABEL[it.module]}</Badge></div>
                  <p className="mt-2 font-semibold text-navy-800">{it.title}</p>
                  <p className="text-sm text-slate-800">{dateLagos(it.dueOn)} · {dueLabel(care.today, it.dueOn)}</p>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-4"><Link to="/app/care-plans" className="inline-flex min-h-[44px] items-center font-semibold text-teal-700 underline">See all care plans</Link></div>
        </Card>

        <Card title="Ask Terviq where to go">
          <form onSubmit={ask} className="space-y-3" role="search">
            <label htmlFor="nav-q" className="font-semibold text-navy-800">What do you need help with?</label>
            <Input id="nav-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="e.g. wheelchair access, sign language, cost" maxLength={300} />
            <Button type="submit" variant="secondary" className="w-full"><Sparkles size={16} aria-hidden="true" /> Get guidance</Button>
          </form>
          {answer && (
            <div className="mt-4 rounded-xl bg-teal-50 p-4">
              <p className="text-navy-800">{answer.answer}</p>
              <Link to={answer.go} className="mt-3 inline-block font-semibold text-teal-800 underline">Go there</Link>
              <p className="mt-2 text-xs text-slate-800">Rule-based guidance. Not medical advice.</p>
            </div>
          )}
        </Card>

        <Card title="Appointments">
          {!j ? <p className="text-slate-800">Loading…</p> : upcoming.length ? (
            <ul className="space-y-3">
              {upcoming.map((a) => (
                <li key={a.id} className="flex items-start gap-3">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-teal-50 text-teal-700"><MapPin size={18} aria-hidden="true" /></span>
                  <span><span className="block font-semibold text-navy-800">{a.facility_name}</span><span className="text-sm text-slate-800">{a.scheduled_for ? dateTimeLagos(a.scheduled_for) : a.requested_for ? `Requested for ${dateLagos(a.requested_for)}` : "No date yet"} · {a.status}</span></span>
                </li>
              ))}
            </ul>
          ) : <p className="text-slate-800">No upcoming appointments. <Link className="inline-flex min-h-[44px] items-center font-semibold text-teal-700 underline" to="/app/discover">Find care</Link>.</p>}
        </Card>

        <Card title="Reminders">
          {openReminders.length ? (
            <ul className="space-y-3">
              {openReminders.slice(0, 5).map((r) => (
                <li key={r.id} className="flex items-start gap-3"><HeartPulse size={18} className="mt-0.5 shrink-0 text-teal-700" aria-hidden="true" /><span><span className="block font-semibold text-navy-800">{r.title}</span><span className="text-sm text-slate-800">{dateLagos(r.due_at)}</span></span></li>
              ))}
            </ul>
          ) : <p className="text-slate-800">No open reminders.</p>}
        </Card>

        <Card title="Recent activity">
          {!j ? <p className="text-slate-800">Loading…</p> : (
            <ul className="space-y-2 text-sm text-slate-800">
              {j.events.slice(0, 5).map((e) => <li key={e.id} className="flex gap-2"><ShieldCheck size={16} className="mt-0.5 shrink-0 text-teal-700" aria-hidden="true" /><span>{e.title} <span className="text-slate-700">· {dateTimeLagos(e.created_at)}</span></span></li>)}
            </ul>
          )}
          <div className="mt-4 flex items-center gap-2 text-sm text-slate-800"><UserCheck size={16} aria-hidden="true" /> <Link to="/app/passport" className="inline-flex min-h-[44px] items-center font-semibold text-teal-700 underline">Review sharing and consent</Link></div>
        </Card>
      </div>
      
    </div>
  );
}
