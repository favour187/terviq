import { useEffect, useState } from "react";
import { Gauge } from "lucide-react";
import { api, ApiError } from "../lib/api";
import { useAuth } from "../lib/auth";
import { Alert, Badge, Button, Card, Field, Input, PageHeader, Select, Stat, Empty } from "../components/ui";
import { SummaryView } from "./SharedSummary";
import { dateTimeLagos } from "../lib/format";
import { SERVICES } from "../../shared/catalog";
import type { CommunicationSummary } from "../lib/types";

interface Ref { id: string; serviceCode: string; status: string; createdAt: string; patientName: string; consentActive: boolean; scope: string[]; summary: (CommunicationSummary & { aiNarrative?: string; generatedBy?: string }) | null; }
interface Appt { id: string; service_code: string; status: string; requested_for: string | null; scheduled_for: string | null; notes: string; created_at: string; patient_name: string; }

const REF_STATUS = ["sent", "received", "scheduled", "completed", "declined", "closed"];
const APPT_ACTIONS: { status: string; label: string }[] = [
  { status: "confirmed", label: "Confirm" }, { status: "rescheduled", label: "Reschedule" }, { status: "completed", label: "Mark completed" }, { status: "cancelled", label: "Cancel" },
];

export default function ProviderDashboard() {
  const { user } = useAuth();
  const [tab, setTab] = useState<"referrals" | "appointments">("referrals");
  const [refs, setRefs] = useState<Ref[] | null>(null);
  const [appts, setAppts] = useState<Appt[] | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [when, setWhen] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<string | null>(null);
  const [facility, setFacility] = useState<{ name: string; type: string; address: string; phone: string } | null>(null);

  const load = () => {
    api<{ referrals: Ref[] }>("/api/provider/referrals").then((r) => setRefs(r.referrals)).catch((e) => setMsg(e instanceof ApiError ? e.message : "Could not load"));
    api<{ appointments: Appt[] }>("/api/provider/appointments").then((r) => setAppts(r.appointments)).catch(() => {});
    api<{ facility: { name: string; type: string; address: string; phone: string } }>("/api/provider/facility").then((r) => setFacility(r.facility)).catch(() => {});
  };
  useEffect(load, []);

  async function setRefStatus(id: string, status: string) {
    await api(`/api/provider/referrals/${id}`, { method: "PATCH", body: { status } });
    load();
  }
  async function apptAction(id: string, status: string) {
    setMsg(null);
    const scheduledFor = when[id] ? new Date(when[id]).toISOString() : undefined;
    try {
      await api(`/api/provider/appointments/${id}`, { method: "PATCH", body: { status, scheduledFor } });
      setMsg(`Appointment updated: ${status}. The patient sees this in their journey.`);
      load();
    } catch (e) {
      setMsg(e instanceof ApiError ? e.message : "Could not update.");
    }
  }

  const newCount = refs?.filter((r) => r.status === "sent").length ?? 0;
  const pendingAppt = appts?.filter((a) => a.status === "requested").length ?? 0;

  return (
    <>
      <PageHeader icon={<Gauge size={24} aria-hidden="true" />} eyebrow={user?.role === "facility_admin" ? "Facility administrator" : "Provider"} title={facility?.name ?? "Provider dashboard"} subtitle="Authorised handovers, referrals and appointment requests. Summaries open only while the patient's consent is active." />
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="New referrals" value={newCount} />
        <Stat label="Total referrals" value={refs?.length ?? 0} />
        <Stat label="Appointment requests" value={pendingAppt} />
        <Stat label="Facility" value={facility?.type.replace("_", " ") ?? "—"} hint={facility?.address} />
      </div>
      <Alert tone="info">Demo account. Not affiliated with this facility. Demo patients are synthetic.</Alert>
      {msg && <div className="mt-4"><Alert tone="ok">{msg}</Alert></div>}
      <div role="tablist" aria-label="Dashboard sections" className="mb-4 mt-6 flex gap-2">
        {(["referrals", "appointments"] as const).map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`min-h-[48px] rounded-xl px-5 font-semibold capitalize ${tab === t ? "bg-navy-800 text-white" : "border-2 border-navy-100 bg-white text-navy-800"}`}>{t}</button>
        ))}
      </div>

      {tab === "referrals" && (
        <div className="space-y-4" role="tabpanel">
          {refs && refs.length === 0 && <Empty>No referrals yet. Patients send handovers from their Communicate page.</Empty>}
          {refs?.map((r) => (
            <Card key={r.id} id={`ref-${r.id}`}>
              <div className="flex flex-wrap items-center gap-3">
                <h3 className="text-lg font-semibold text-navy-800">{r.patientName}</h3>
                <Badge tone={r.status === "sent" ? "estimate" : "ok"}>{r.status}</Badge>
                <span className="text-sm text-slate-700">{SERVICES.find((s) => s.code === r.serviceCode)?.name} · {dateTimeLagos(r.createdAt)}</span>
              </div>
              {!r.consentActive ? (
                <Alert tone="warn">The patient has withdrawn consent. The summary is no longer available.</Alert>
              ) : (
                <div className="mt-4 space-y-4">
                  <p className="text-sm text-slate-700">Shared with consent: {r.scope.join(", ")}.</p>
                  {r.summary && <SummaryView s={r.summary} />}
                  {r.summary?.generatedBy === "ai-assisted" && <Badge tone="ai">AI-assisted wording. Verify against structured fields.</Badge>}
                </div>
              )}
              <div className="mt-4 flex flex-wrap items-end gap-3">
                <Field id={`st-${r.id}`} label="Referral status">
                  <Select id={`st-${r.id}`} value={r.status} onChange={(e) => setRefStatus(r.id, e.target.value)} className="min-w-[200px]">
                    {REF_STATUS.map((s) => <option key={s} value={s}>{s}</option>)}
                  </Select>
                </Field>
                <Button variant="outline" onClick={() => setOpen(open === r.id ? null : r.id)} aria-expanded={open === r.id}>{open === r.id ? "Hide details" : "Details"}</Button>
              </div>
              {open === r.id && <p className="mt-3 text-sm text-slate-700">Viewing this handover is recorded in the audit log by identifier only.</p>}
            </Card>
          ))}
        </div>
      )}

      {tab === "appointments" && (
        <div className="space-y-4" role="tabpanel">
          {appts && appts.length === 0 && <Empty>No appointment requests.</Empty>}
          {appts?.map((a) => (
            <Card key={a.id}>
              <div className="flex flex-wrap items-center gap-3">
                <h3 className="font-semibold text-navy-800">{a.patient_name}</h3>
                <Badge tone={a.status === "confirmed" ? "ok" : "neutral"}>{a.status}</Badge>
                <span className="text-sm text-slate-700">{SERVICES.find((s) => s.code === a.service_code)?.name}</span>
              </div>
              <p className="mt-2 text-sm text-slate-800">{a.scheduled_for ? `Scheduled ${dateTimeLagos(a.scheduled_for)}` : a.requested_for ? `Requested ${a.requested_for}` : "No date requested"}{a.notes ? ` · Notes: ${a.notes}` : ""}</p>
              <div className="mt-4 flex flex-wrap items-end gap-3">
                <Field id={`when-${a.id}`} label="Date and time (optional)"><Input id={`when-${a.id}`} type="datetime-local" value={when[a.id] ?? ""} onChange={(e) => setWhen((w) => ({ ...w, [a.id]: e.target.value }))} /></Field>
                {APPT_ACTIONS.map((x) => <Button key={x.status} variant={x.status === "cancelled" ? "danger" : "outline"} onClick={() => apptAction(a.id, x.status)} className="min-h-[48px]">{x.label}</Button>)}
              </div>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
