import { useEffect, useState, type FormEvent } from "react";
import { Users } from "lucide-react";
import { Link } from "react-router-dom";
import { api, ApiError } from "../lib/api";
import { useAuth } from "../lib/auth";
import { Alert, Badge, Button, Card, Check, Field, Input, PageHeader, Empty } from "../components/ui";

interface CgLink { id: string; status: string; scopes: string[]; caregiverName: string; patientName: string; patientId: string; }
const SCOPES = [["journey", "View care journey"], ["reminders", "Manage reminders"], ["prep", "Prepare visits"], ["communication", "Create summaries with them"]];

export default function Caregiver() {
  const { user } = useAuth();
  const [links, setLinks] = useState<CgLink[]>([]);
  const [email, setEmail] = useState("");
  const [scopes, setScopes] = useState<string[]>(["journey", "reminders"]);
  const [msg, setMsg] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const isCaregiver = user?.role === "caregiver";

  const load = () => api<{ links: CgLink[] }>("/api/links").then((r) => setLinks(r.links));
  useEffect(() => { load(); }, []);

  async function request(e: FormEvent) {
    e.preventDefault();
    setMsg(null);
    try {
      await api("/api/links", { body: { patientEmail: email, scopes } });
      setEmail("");
      setMsg({ tone: "ok", text: "Request sent. Access starts only when the patient approves it." });
      load();
    } catch (er) {
      setMsg({ tone: "error", text: er instanceof ApiError ? er.message : "Could not send request." });
    }
  }

  if (!isCaregiver) {
    return (
      <>
        <PageHeader icon={<Users size={24} aria-hidden="true" />} title="Caregiver access" subtitle="Caregivers see only what you approve in your passport." />
        <Alert tone="info">Manage caregiver access in <Link to="/app/passport" className="font-semibold underline">My passport</Link>.</Alert>
      </>
    );
  }

  const active = links.filter((l) => l.status === "active");
  const pending = links.filter((l) => l.status === "pending");

  return (
    <>
      <PageHeader eyebrow="Caregiver workspace" title="Supporting the people you care for" subtitle="You can only act for patients who have approved you, and only within the permissions they gave." />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card title="Patients I support">
            {active.length === 0 ? <Empty>No active patients yet. Ask a patient to approve your request.</Empty> : (
              <ul className="grid gap-4 md:grid-cols-2">
                {active.map((l) => (
                  <li key={l.id} className="rounded-xl2 border border-navy-100 p-5">
                    <p className="text-lg font-semibold text-navy-800">{l.patientName}</p>
                    <div className="mt-2 flex flex-wrap gap-1">{l.scopes.map((s) => <Badge key={s} tone="ok">{SCOPES.find((x) => x[0] === s)?.[1] ?? s}</Badge>)}</div>
                    <div className="mt-4 flex flex-wrap gap-2">
                      {l.scopes.includes("journey") && <Link to={`/app/journey`} className="inline-flex min-h-[44px] items-center rounded-xl bg-navy-800 px-4 text-sm font-semibold text-white">View journey</Link>}
                      {l.scopes.includes("communication") && <Link to={`/app/communicate`} className="inline-flex min-h-[44px] items-center rounded-xl border-2 border-navy-800 px-4 text-sm font-semibold text-navy-800">Help communicate</Link>}
                      {l.scopes.includes("prep") && <Link to={`/app/prepare`} className="inline-flex min-h-[44px] items-center rounded-xl border-2 border-navy-800 px-4 text-sm font-semibold text-navy-800">Prepare a visit</Link>}
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-4 text-sm text-slate-700">Choose the patient on each page. Pages show only the actions you are allowed to take.</p>
          </Card>
          {pending.length > 0 && (
            <Card title="Waiting for approval">
              <ul className="list-disc space-y-1 pl-6">{pending.map((l) => <li key={l.id}>{l.patientName} · awaiting approval</li>)}</ul>
            </Card>
          )}
        </div>

        <Card title="Request access to a patient">
          <form onSubmit={request} className="space-y-4">
            <Field id="pe" label="Patient's email" hint="The patient must approve before you can see anything.">
              <Input id="pe" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </Field>
            <fieldset className="space-y-2">
              <legend className="mb-2 font-semibold text-navy-800">Permissions to ask for</legend>
              {SCOPES.map(([k, label]) => (
                <Check key={k} id={`s-${k}`} label={label} checked={scopes.includes(k)} onChange={(v) => setScopes((s) => (v ? [...s, k] : s.filter((x) => x !== k)))} />
              ))}
            </fieldset>
            <Button type="submit" disabled={!email || scopes.length === 0} className="w-full">Send request</Button>
            {msg && <Alert tone={msg.tone === "ok" ? "ok" : "error"}>{msg.text}</Alert>}
          </form>
        </Card>
      </div>
    </>
  );
}
