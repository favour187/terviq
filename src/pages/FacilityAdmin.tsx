import { useEffect, useState } from "react";
import { Building2 } from "lucide-react";
import { api, ApiError } from "../lib/api";
import { SERVICES, LANGUAGE_NAMES } from "../../shared/catalog";
import type { Facility } from "../lib/types";
import { Alert, Badge, Button, Card, Check, Field, Input, PageHeader, Select, Textarea } from "../components/ui";

interface Svc { code: string; available: boolean; waitDays: number | null; }
interface Pr { serviceCode: string; amount: string; kind: "verified" | "estimate"; note: string; }

export default function FacilityAdmin() {
  const [f, setF] = useState<Facility | null>(null);
  const [services, setServices] = useState<Svc[]>([]);
  const [prices, setPrices] = useState<Pr[]>([]);
  const [msg, setMsg] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [canEdit, setCanEdit] = useState(false);

  const load = () => api<{ facility: Facility; canEdit: boolean }>("/api/provider/facility").then((r) => {
    setF(r.facility);
    setCanEdit(r.canEdit);
    setServices(SERVICES.map((s) => {
      const cur = r.facility.services.find((x) => x.code === s.code);
      return { code: s.code, available: !!cur?.available, waitDays: cur?.waitDays ?? null };
    }));
    setPrices(r.facility.prices.map((p) => ({ serviceCode: p.serviceCode, amount: String(p.amountNgn), kind: p.kind, note: p.note })));
  });
  useEffect(() => { load(); }, []);

  if (!f) return <p className="p-6">Loading facility…</p>;

  const flash = (tone: "ok" | "error", text: string) => setMsg({ tone, text });
  const dis = !canEdit;

  async function saveProfile() {
    try {
      await api("/api/provider/facility/profile", { method: "PUT", body: {
        phone: f!.phone, address: f!.address, accessibility: f!.accessibility, languages: f!.languages, financialAssistance: f!.financialAssistance,
      } });
      flash("ok", "Facility profile saved. Accessibility and languages are now marked as facility-confirmed.");
      load();
    } catch (e) { flash("error", e instanceof ApiError ? e.message : "Could not save."); }
  }
  async function saveServices() {
    try {
      await api("/api/provider/facility/services", { method: "PUT", body: { services: services.map((s) => ({ ...s, waitDays: s.waitDays === null || s.waitDays === undefined ? null : Number(s.waitDays) })) } });
      flash("ok", "Services saved and marked as facility-confirmed.");
      load();
    } catch (e) { flash("error", e instanceof ApiError ? e.message : "Could not save services."); }
  }
  async function savePrices() {
    try {
      await api("/api/provider/facility/prices", { method: "PUT", body: { prices: prices.filter((p) => p.amount).map((p) => ({ serviceCode: p.serviceCode, amountNgn: Number(p.amount), kind: p.kind, note: p.note })) } });
      flash("ok", "Prices saved. Verified prices need a note saying who confirmed them and when.");
      load();
    } catch (e) { flash("error", e instanceof ApiError ? e.message : "Could not save prices."); }
  }

  const acc = f.accessibility;
  const setAcc = (patch: Partial<Facility["accessibility"]>) => setF((cur) => (cur ? { ...cur, accessibility: { ...cur.accessibility, ...patch } } : cur));
  const tri = (v: string) => v as "full" | "partial" | "none" | "unknown";

  return (
    <>
      <PageHeader icon={<Building2 size={24} aria-hidden="true" />} eyebrow="Facility administrator" title={f.name} subtitle="Keep services, accessibility and prices accurate. Information you confirm here is marked as facility-confirmed in patient-facing views." />
      {dis && <Alert tone="info">Your role can view this profile. Only facility administrators can change it.</Alert>}
      {msg && <div className="my-4"><Alert tone={msg.tone === "ok" ? "ok" : "error"}>{msg.text}</Alert></div>}

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card title="Accessibility">
          <fieldset disabled={dis} className="space-y-4">
            <Field id="wc" label="Wheelchair access">
              <Select id="wc" value={acc.wheelchair} onChange={(e) => setAcc({ wheelchair: tri(e.target.value) })}>
                <option value="full">Fully accessible</option><option value="partial">Partly accessible</option><option value="none">Not accessible</option><option value="unknown">Not yet confirmed</option>
              </Select>
            </Field>
            <Field id="tr" label="Transport access">
              <Select id="tr" value={acc.transport} onChange={(e) => setAcc({ transport: e.target.value as Facility["accessibility"]["transport"] })}>
                <option value="accessible_transport">Accessible transport nearby</option><option value="public_transport">Public transport nearby</option><option value="limited">Limited</option><option value="unknown">Not yet confirmed</option>
              </Select>
            </Field>
            {([["signLanguage", "Sign language support"], ["communicationBoard", "Picture communication board"], ["hearingLoop", "Hearing loop"], ["lowVision", "Low-vision support"]] as const).map(([k, label]) => (
              <Field key={k} id={k} label={label}>
                <Select id={k} value={acc[k] === true ? "yes" : acc[k] === false ? "no" : "unknown"} onChange={(e) => setAcc({ [k]: e.target.value === "yes" ? true : e.target.value === "no" ? false : null } as Partial<Facility["accessibility"]>)}>
                  <option value="yes">Yes</option><option value="no">No</option><option value="unknown">Not yet confirmed</option>
                </Select>
              </Field>
            ))}
            <Field id="acc" label="Other accommodations (one per line)">
              <Textarea id="acc" value={acc.accommodations.join("\n")} onChange={(e) => setAcc({ accommodations: e.target.value.split("\n").map((x) => x.trim()).filter(Boolean).slice(0, 12) })} />
            </Field>
          </fieldset>
        </Card>

        <Card title="Contact, languages and financial help">
          <fieldset disabled={dis} className="space-y-4">
            <Field id="ph" label="Phone"><Input id="ph" maxLength={40} value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
            <Field id="ad" label="Address"><Input id="ad" maxLength={200} value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} /></Field>
            <fieldset className="space-y-2">
              <legend className="mb-2 font-semibold text-navy-800">Languages staff speak</legend>
              {Object.entries(LANGUAGE_NAMES).map(([c, n]) => <Check key={c} id={`fl-${c}`} label={n} checked={f.languages.includes(c)} onChange={(v) => setF({ ...f, languages: v ? [...f.languages, c] : f.languages.filter((x) => x !== c) })} />)}
            </fieldset>
            <Field id="fa" label="Financial assistance offered (one per line)"><Textarea id="fa" value={f.financialAssistance.join("\n")} onChange={(e) => setF({ ...f, financialAssistance: e.target.value.split("\n").map((x) => x.trim()).filter(Boolean).slice(0, 8) })} /></Field>
          </fieldset>
          {!dis && <div className="mt-5"><Button onClick={saveProfile}>Save profile</Button></div>}
        </Card>
      </div>

      <Card title="Services offered" className="mt-6">
        <p className="mb-4 text-sm text-slate-700">Tick what this facility provides. Saving marks these as facility-confirmed, replacing the inferred listings.</p>
        <fieldset disabled={dis} className="grid gap-3 md:grid-cols-2">
          {SERVICES.map((s) => {
            const row = services.find((x) => x.code === s.code)!;
            return (
              <div key={s.code} className="flex flex-wrap items-center gap-3 rounded-xl border border-navy-100 p-3">
                <input id={`sv-${s.code}`} type="checkbox" className="h-5 w-5 accent-teal-600" checked={row.available} onChange={(e) => setServices((arr) => arr.map((x) => x.code === s.code ? { ...x, available: e.target.checked } : x))} />
                <label htmlFor={`sv-${s.code}`} className="flex-1 font-semibold text-navy-800">{s.name}</label>
                <label className="flex items-center gap-2 text-sm">Typical wait (days)
                  <input aria-label={`${s.name} typical wait in days`} type="number" min={0} max={365} className="w-20 min-h-[40px] rounded-lg border-2 border-navy-100 px-2" value={row.waitDays ?? ""} onChange={(e) => setServices((arr) => arr.map((x) => x.code === s.code ? { ...x, waitDays: e.target.value === "" ? null : Number(e.target.value) } : x))} />
                </label>
              </div>
            );
          })}
        </fieldset>
        {!dis && <div className="mt-5"><Button onClick={saveServices}>Save services</Button></div>}
      </Card>

      <Card title="Prices" className="mt-6">
        <p className="mb-4 text-sm text-slate-700">Only enter what you can stand behind. <Badge tone="verified">Verified</Badge> needs a note saying who confirmed it and when. Otherwise mark it as an estimate. Leave blank if unknown, and Terviq will say the price is not verified.</p>
        <div className="space-y-3">
          {prices.map((p, i) => (
            <div key={`${p.serviceCode}-${i}`} className="grid gap-2 rounded-xl border border-navy-100 p-3 md:grid-cols-[1.2fr_0.8fr_0.8fr_1.6fr_auto]">
              <Select aria-label="Service" disabled={dis} value={p.serviceCode} onChange={(e) => setPrices((arr) => arr.map((x, j) => j === i ? { ...x, serviceCode: e.target.value } : x))}>
                {SERVICES.map((s) => <option key={s.code} value={s.code}>{s.name}</option>)}
              </Select>
              <Input aria-label="Amount in naira" disabled={dis} inputMode="numeric" placeholder="₦ amount" value={p.amount} onChange={(e) => setPrices((arr) => arr.map((x, j) => j === i ? { ...x, amount: e.target.value.replace(/\D/g, "") } : x))} />
              <Select aria-label="Price kind" disabled={dis} value={p.kind} onChange={(e) => setPrices((arr) => arr.map((x, j) => j === i ? { ...x, kind: e.target.value as "verified" | "estimate" } : x))}>
                <option value="verified">Verified</option><option value="estimate">Estimate</option>
              </Select>
              <Input aria-label="Note (source and date)" disabled={dis} maxLength={200} placeholder="Confirmed by billing, 28 Dec 2026" value={p.note} onChange={(e) => setPrices((arr) => arr.map((x, j) => j === i ? { ...x, note: e.target.value } : x))} />
              <Button variant="ghost" disabled={dis} onClick={() => setPrices((arr) => arr.filter((_, j) => j !== i))} aria-label="Remove price">Remove</Button>
            </div>
          ))}
        </div>
        {!dis && (
          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setPrices((arr) => [...arr, { serviceCode: "primary_care", amount: "", kind: "estimate", note: "" }])}>Add price</Button>
            <Button onClick={savePrices}>Save prices</Button>
          </div>
        )}
      </Card>
    </>
  );
}
