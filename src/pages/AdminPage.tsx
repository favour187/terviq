import { useEffect, useState } from "react";
import { LayoutDashboard } from "lucide-react";
import { api } from "../lib/api";
import { Alert, Badge, Card, PageHeader, Stat, Spinner } from "../components/ui";
import { dateTimeLagos } from "../lib/format";

interface Overview { facilities: number; users: number; patients: number; referrals: number; appointments: number; activeConsents: number; auditEntries: number; verifiedPrices: number; }
interface U { id: string; email: string; name: string; role: string; facility_id: string | null; is_demo: number; }
interface A { id: string; actor_role: string | null; action: string; entity: string; entity_id: string | null; created_at: string; actor_email: string | null; }

export default function AdminPage() {
  const [o, setO] = useState<Overview | null>(null);
  const [users, setUsers] = useState<U[]>([]);
  const [audit, setAudit] = useState<A[]>([]);
  useEffect(() => {
    api<Overview>("/api/admin/overview").then(setO);
    api<{ users: U[] }>("/api/admin/users").then((r) => setUsers(r.users));
    api<{ entries: A[] }>("/api/admin/audit?limit=60").then((r) => setAudit(r.entries));
  }, []);
  if (!o) return <Spinner label="Loading platform overview" />;
  return (
    <>
      <PageHeader icon={<LayoutDashboard size={24} aria-hidden="true" />} eyebrow="Platform administrator" title="Platform overview" subtitle="Users, activity and the audit trail. The audit log records actions and identifiers, never patient content." />
      <Alert tone="info">Demo data: all patients, caregivers, referrals and demand signals are synthetic. Facility records are real OpenStreetMap entries.</Alert>
      <div className="my-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Facilities" value={o.facilities} />
        <Stat label="Users" value={o.users} hint={`${o.patients} patients (synthetic)`} />
        <Stat label="Referrals" value={o.referrals} />
        <Stat label="Appointments" value={o.appointments} />
        <Stat label="Active consents" value={o.activeConsents} />
        <Stat label="Audit entries" value={o.auditEntries} />
        <Stat label="Verified prices" value={o.verifiedPrices} />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Users">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[480px] text-left text-sm">
              <caption className="sr-only">User accounts</caption>
              <thead><tr className="border-b border-navy-100"><th scope="col" className="p-2">Name</th><th scope="col" className="p-2">Role</th><th scope="col" className="p-2">Facility</th></tr></thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} className="border-b border-navy-50">
                    <td className="p-2"><span className="font-semibold">{u.name}</span><span className="block text-xs text-slate-600">{u.email}</span></td>
                    <td className="p-2"><Badge tone="neutral">{u.role.replace("_", " ")}</Badge></td>
                    <td className="p-2 text-slate-800">{u.facility_id ? u.facility_id.replace("osm-", "") : "—"}{u.is_demo ? <Badge tone="synthetic">demo</Badge> : null}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
        <Card title="Audit log (latest 60)">
          <div className="max-h-[520px] overflow-auto">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Audit log entries</caption>
              <thead><tr className="border-b border-navy-100"><th scope="col" className="p-2">When</th><th scope="col" className="p-2">Actor role</th><th scope="col" className="p-2">Action</th><th scope="col" className="p-2">Entity</th></tr></thead>
              <tbody>
                {audit.map((a) => (
                  <tr key={a.id} className="border-b border-navy-50">
                    <td className="p-2 whitespace-nowrap text-xs">{dateTimeLagos(a.created_at)}</td>
                    <td className="p-2">{a.actor_role ?? "anonymous"}</td>
                    <td className="p-2 font-mono text-xs">{a.action}</td>
                    <td className="p-2 text-xs">{a.entity}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </>
  );
}
