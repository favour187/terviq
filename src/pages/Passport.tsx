import { useEffect, useState } from "react";
import { IdCard } from "lucide-react";
import { api, ApiError } from "../lib/api";
import { AREAS } from "../../shared/areas";
import { LANGUAGE_NAMES } from "../../shared/catalog";
import type { Profile } from "../lib/types";
import { Alert, Badge, Button, Card, Check, Field, Input, PageHeader, Select, Textarea } from "../components/ui";
import { dateTimeLagos } from "../lib/format";

interface Consent { id: string; purpose: string; scope: string[]; status: string; createdAt: string; revokedAt: string | null; facilityName: string | null; }
interface Link { id: string; status: string; scopes: string[]; caregiverName: string; patientName: string; }
const COMM = [
  ["picture_board", "Picture board"], ["text_to_speech", "Text to speech"], ["speech", "I speak for myself (may be slow)"], ["write", "Prefers written communication"], ["sign_language", "Uses sign language"],
];
const CAREGIVER_SCOPES = [["journey", "View care journey"], ["reminders", "Manage reminders"], ["prep", "Prepare visits"], ["communication", "Create summaries with me"]];

export default function Passport() {
  const [p, setP] = useState<Profile | null>(null);
  const [msg, setMsg] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [consents, setConsents] = useState<{ consents: Consent[]; shareLinks: { id: string; expires_at: string; revoked_at: string | null; created_at: string }[] } | null>(null);
  const [links, setLinks] = useState<Link[]>([]);
  const [saving, setSaving] = useState(false);

  const load = () => {
    api<{ profile: Profile }>("/api/passport").then((r) => setP(r.profile));
    api<typeof consents>("/api/consents").then(setConsents);
    api<{ links: Link[] }>("/api/links").then((r) => setLinks(r.links));
  };
  useEffect(load, []);

  if (!p) return <p className="p-6">Loading your passport…</p>;

  const set = <K extends keyof Profile>(k: K, v: Profile[K]) => setP((cur) => (cur ? { ...cur, [k]: v } : cur));

  async function save() {
    setSaving(true);
    setMsg(null);
    try {
      const body = { ...p, budgetNgn: p!.budgetNgn ?? null };
      const r = await api<{ profile: Profile }>("/api/passport", { method: "PUT", body });
      setP(r.profile);
      setMsg({ tone: "ok", text: "Passport saved. It will be used the next time you prepare a summary or visit." });
    } catch (e) {
      setMsg({ tone: "error", text: e instanceof ApiError ? e.message : "Could not save." });
    } finally {
      setSaving(false);
    }
  }

  async function revokeConsent(id: string) {
    await api(`/api/consents/${id}`, { method: "DELETE" });
    load();
  }
  async function revokeShare(id: string) {
    await api(`/api/share/${id}`, { method: "DELETE" });
    load();
  }
  async function linkAction(id: string, status: "active" | "revoked") {
    await api(`/api/links/${id}`, { method: "PATCH", body: { status } });
    load();
  }

  const toggleIn = <T extends string>(arr: T[], v: T, on: boolean) => (on ? [...arr.filter((x) => x !== v), v] : arr.filter((x) => x !== v));

  return (
    <>
      <PageHeader icon={<IdCard size={24} aria-hidden="true" />} eyebrow="You control your data" title="My health passport" subtitle="Your preferences and needs, kept under your control. Nothing here is shared unless you choose to share it." />
      {msg && <div className="mb-4"><Alert tone={msg.tone === "ok" ? "ok" : "error"}>{msg.text}</Alert></div>}
      <form className="grid gap-6 lg:grid-cols-2" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <Card title="How I communicate">
          <fieldset className="space-y-2">
            <legend className="sr-only">Communication preferences</legend>
            {COMM.map(([k, label]) => (
              <Check key={k} id={`c-${k}`} label={label} checked={(p.communication.preferred ?? []).includes(k)} onChange={(v) => set("communication", { ...p.communication, preferred: toggleIn(p.communication.preferred ?? [], k, v) })} />
            ))}
          </fieldset>
          <div className="mt-4">
            <Field id="cnotes" label="Notes for staff" hint="For example: please speak slowly, write key instructions.">
              <Textarea id="cnotes" maxLength={500} value={p.communication.notes ?? ""} onChange={(e) => set("communication", { ...p.communication, notes: e.target.value })} />
            </Field>
          </div>
        </Card>

        <Card title="My accessibility needs">
          <fieldset className="space-y-2">
            <legend className="sr-only">Accessibility needs</legend>
            <Check id="a-wc" label="I use a wheelchair (step-free access)" checked={!!p.accessibility.wheelchair} onChange={(v) => set("accessibility", { ...p.accessibility, wheelchair: v })} />
            <Check id="a-sl" label="I use sign language" checked={!!p.accessibility.signLanguage} onChange={(v) => set("accessibility", { ...p.accessibility, signLanguage: v })} />
            <Check id="a-lv" label="I have low vision (large print or verbal instructions)" checked={!!p.accessibility.lowVision} onChange={(v) => set("accessibility", { ...p.accessibility, lowVision: v })} />
            <Check id="a-cp" label="I would like a companion" checked={!!p.accessibility.needsCompanion} onChange={(v) => set("accessibility", { ...p.accessibility, needsCompanion: v })} />
          </fieldset>
          <fieldset className="mt-5 space-y-2">
            <legend className="mb-2 font-semibold text-navy-800">Languages I use</legend>
            {Object.entries(LANGUAGE_NAMES).map(([c, n]) => (
              <Check key={c} id={`l-${c}`} label={n} checked={p.languages.includes(c)} onChange={(v) => set("languages", toggleIn(p.languages, c, v))} />
            ))}
          </fieldset>
        </Card>

        <Card title="Where I usually am and my budget">
          <div className="space-y-4">
            <Field id="area" label="Approximate area" hint="Used for distance only. Choose a general area.">
              <Select id="area" value={p.location ? AREAS.find((a) => a.lat === p.location?.lat)?.name ?? "" : ""} onChange={(e) => { const a = AREAS.find((x) => x.name === e.target.value); set("location", a ? { lat: a.lat, lng: a.lng } : null); }}>
                <option value="">Not shared</option>
                {AREAS.map((a) => <option key={a.name} value={a.name}>{a.name}</option>)}
              </Select>
            </Field>
            <Field id="budget" label="Usual budget for a visit (₦)">
              <Input id="budget" inputMode="numeric" value={p.budgetNgn ?? ""} onChange={(e) => set("budgetNgn", e.target.value ? Number(e.target.value.replace(/\D/g, "")) : null)} />
            </Field>
          </div>
        </Card>

        <Card title="Relevant health information (you decide what to write)">
          <div className="space-y-4">
            <Field id="hs" label="Health information you want staff to know"><Textarea id="hs" maxLength={500} value={p.health.summary ?? ""} onChange={(e) => set("health", { ...p.health, summary: e.target.value })} /></Field>
            <Field id="al" label="Allergies"><Input id="al" maxLength={300} value={p.health.allergies ?? ""} onChange={(e) => set("health", { ...p.health, allergies: e.target.value })} /></Field>
            <Field id="md" label="Medicines I take"><Input id="md" maxLength={300} value={p.health.medications ?? ""} onChange={(e) => set("health", { ...p.health, medications: e.target.value })} /></Field>
          </div>
        </Card>

        <Card title="Emergency contact (kept private)">
          <p className="mb-3 text-sm text-slate-700">Shown only in your passport. It is never included in a handover or share link.</p>
          <div className="space-y-4">
            <Field id="en" label="Name"><Input id="en" maxLength={120} value={p.emergency.name ?? ""} onChange={(e) => set("emergency", { ...p.emergency, name: e.target.value })} /></Field>
            <Field id="ep" label="Phone"><Input id="ep" maxLength={40} value={p.emergency.phone ?? ""} onChange={(e) => set("emergency", { ...p.emergency, phone: e.target.value })} /></Field>
            <Field id="er" label="Relationship"><Input id="er" maxLength={60} value={p.emergency.relationship ?? ""} onChange={(e) => set("emergency", { ...p.emergency, relationship: e.target.value })} /></Field>
          </div>
        </Card>

        <div className="lg:col-span-2 flex justify-end"><Button type="submit" disabled={saving}>{saving ? "Saving…" : "Save passport"}</Button></div>
      </form>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <Card title="Caregivers">
          {links.length === 0 ? <p>No caregiver links yet.</p> : (
            <ul className="space-y-3">
              {links.map((l) => (
                <li key={l.id} className="rounded-xl border border-navy-100 p-4">
                  <div className="flex flex-wrap items-center gap-2"><span className="font-semibold">{l.caregiverName}</span><Badge tone={l.status === "active" ? "ok" : l.status === "pending" ? "estimate" : "neutral"}>{l.status}</Badge></div>
                  <p className="mt-1 text-sm text-slate-700">Permissions: {l.scopes.map((s) => CAREGIVER_SCOPES.find((x) => x[0] === s)?.[1] ?? s).join(", ")}</p>
                  <div className="mt-3 flex gap-2">
                    {l.status !== "active" && <Button variant="secondary" className="min-h-[40px] px-3 py-1 text-sm" onClick={() => linkAction(l.id, "active")}>Approve</Button>}
                    {l.status !== "revoked" && <Button variant="outline" className="min-h-[40px] px-3 py-1 text-sm" onClick={() => linkAction(l.id, "revoked")}>Remove access</Button>}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Sharing and consent">
          <h3 className="font-semibold text-navy-800">Handovers to facilities</h3>
          {!consents?.consents.length ? <p className="mt-1">None yet.</p> : (
            <ul className="mt-2 space-y-2">
              {consents!.consents.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-navy-100 p-3">
                  <span><span className="font-semibold">{c.facilityName ?? "Facility"}</span> <Badge tone={c.status === "active" ? "ok" : "neutral"}>{c.status}</Badge><span className="block text-sm text-slate-700">Shared: {c.scope.join(", ")} · {dateTimeLagos(c.createdAt)}</span></span>
                  {c.status === "active" && <Button variant="outline" className="min-h-[40px] px-3 py-1 text-sm" onClick={() => revokeConsent(c.id)}>Withdraw consent</Button>}
                </li>
              ))}
            </ul>
          )}
          <h3 className="mt-6 font-semibold text-navy-800">Share links</h3>
          {!consents?.shareLinks.length ? <p className="mt-1">None yet.</p> : (
            <ul className="mt-2 space-y-2">
              {consents!.shareLinks.map((s) => {
                const expired = Date.parse(s.expires_at) < Date.now();
                return (
                  <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-navy-100 p-3">
                    <span className="text-sm">Created {dateTimeLagos(s.created_at)} · <Badge tone={s.revoked_at ? "neutral" : expired ? "neutral" : "ok"}>{s.revoked_at ? "revoked" : expired ? "expired" : "active"}</Badge></span>
                    {!s.revoked_at && !expired && <Button variant="outline" className="min-h-[40px] px-3 py-1 text-sm" onClick={() => revokeShare(s.id)}>Revoke</Button>}
                  </li>
                );
              })}
            </ul>
          )}
          <p className="mt-4 text-sm text-slate-700">Audit log records actions and identifiers only, never your health details.</p>
        </Card>
      </div>
    </>
  );
}
