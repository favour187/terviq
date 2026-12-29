import { api } from "./api";

export type CareModule = "maternal" | "child" | "prevention" | "custom";
export interface CareProfile { lmp: string | null; birthDate: string | null; childName: string | null; ageYears: number | null; sex: "female" | "male" | "other" | null; country: string; }
export interface CareItem { id: string; module: CareModule; key: string; title: string; detail: string; source: string; dueOn: string; status: "open" | "done"; }
export interface Vaccination { id: string; vaccine: string; givenOn: string; note: string; }
export interface CareData {
  canEdit: boolean;
  today: string;
  profile: CareProfile;
  items: CareItem[];
  vaccinations: Vaccination[];
  preventionSources: { name: string; url: string }[];
}

export const loadCare = (patientId: string | null) => api<CareData>(`/api/care${patientId ? `?patientId=${encodeURIComponent(patientId)}` : ""}`);

export const MODULE_LABEL: Record<CareModule, string> = { maternal: "Pregnancy", child: "Child", prevention: "Prevention", custom: "My reminder" };

export function daysFrom(today: string, iso: string): number {
  return Math.round((Date.parse(`${iso}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);
}

export function dueLabel(today: string, iso: string): string {
  const d = daysFrom(today, iso);
  if (d < 0) return `${Math.abs(d)} day${Math.abs(d) === 1 ? "" : "s"} overdue`;
  if (d === 0) return "Due today";
  if (d === 1) return "Due tomorrow";
  return `Due in ${d} days`;
}

export const COUNTRIES: { code: string; name: string }[] = [
  { code: "NG", name: "Nigeria" },
  { code: "GB", name: "United Kingdom" },
  { code: "US", name: "United States" },
  { code: "GH", name: "Ghana" },
  { code: "KE", name: "Kenya" },
  { code: "ZA", name: "South Africa" },
  { code: "IN", name: "India" },
];

export const EMERGENCY_NUMBERS: Record<string, { numbers: string; note: string }> = {
  NG: { numbers: "112", note: "National emergency number. Confirm local ambulance and state numbers before relying on them." },
  GB: { numbers: "999 or 112", note: "Ambulance, police and fire. NHS 111 is for urgent non-emergency advice." },
  US: { numbers: "911", note: "Emergency services. Use 988 for suicide and crisis support." },
  KE: { numbers: "999 or 112", note: "Emergency services. Confirm local ambulance numbers before relying on them." },
  ZA: { numbers: "10111 or 112", note: "Police and ambulance. Confirm local ambulance services before relying on them." },
  IN: { numbers: "112", note: "Single emergency number for police, fire and ambulance." },
};

export const saveProfile = (p: CareProfile) => api("/api/care/profile", { method: "PUT", body: p });
export const generatePlan = (module: "maternal" | "child" | "prevention") => api<{ added: number; total: number }>("/api/care/generate", { method: "POST", body: { module } });
export const setItemStatus = (id: string, status: "open" | "done") => api(`/api/care/items/${encodeURIComponent(id)}`, { method: "PATCH", body: { status } });
