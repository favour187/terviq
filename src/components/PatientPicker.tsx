// Caregivers pick which linked patient the page acts for. Patients act for themselves.
import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import { Field, Select } from "./ui";

export interface PickedPatient { id: string | null; name: string; scopes: string[]; }

export function usePatient(scope: string): { patient: PickedPatient | null; ready: boolean; picker: React.ReactNode; patientId: string | null } {
  const { user } = useAuth();
  const [list, setList] = useState<{ id: string; name: string; scopes: string[] }[]>([]);
  const [pid, setPid] = useState<string>("");
  const [ready, setReady] = useState(user?.role === "patient");

  useEffect(() => {
    if (user?.role !== "caregiver") { setReady(true); return; }
    api<{ patients: { id: string; name: string; scopes: string[] }[] }>("/api/caregiver/patients").then((r) => {
      setList(r.patients);
      if (r.patients.length && !pid) setPid(r.patients[0].id);
      setReady(true);
    });
    
  }, [user?.role]);

  if (user?.role === "patient") return { patient: { id: null, name: user.name, scopes: [scope] }, ready: true, picker: null, patientId: null };
  const chosen = list.find((p) => p.id === pid) ?? null;
  const allowed = chosen?.scopes.includes(scope) ?? false;
  const picker = user?.role === "caregiver" ? (
    <div className="max-w-md">
      <Field id="patient-pick" label="Acting for">
        <Select id="patient-pick" value={pid} onChange={(e) => setPid(e.target.value)}>
          {list.length === 0 && <option value="">No active patients</option>}
          {list.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </Select>
      </Field>
      {chosen && !allowed && <p className="mt-2 text-sm font-medium text-amber-900">This patient has not approved this permission ({scope}).</p>}
    </div>
  ) : null;
  return { patient: chosen ? { id: chosen.id, name: chosen.name, scopes: chosen.scopes } : null, ready, picker, patientId: chosen?.id ?? null };
}
