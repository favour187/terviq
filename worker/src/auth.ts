import { HttpError } from "./http";
import { verifyToken } from "./crypto";
import type { Env } from "./env";
import type { Role } from "../../shared/types";

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: Role;
  facilityId: string | null;
  isDemo: boolean;
}

export async function currentUser(req: Request, env: Env): Promise<AuthUser | null> {
  const h = req.headers.get("authorization") ?? "";
  if (!h.startsWith("Bearer ")) return null;
  const payload = await verifyToken(h.slice(7), env.TOKEN_SECRET);
  if (!payload) return null;
  const row = await env.DB.prepare("SELECT id, email, name, role, facility_id, is_demo, password_changed_at FROM users WHERE id = ?")
    .bind(payload.sub)
    .first<{ id: string; email: string; name: string; role: Role; facility_id: string | null; is_demo: number; password_changed_at: string | null }>();
  if (!row || row.role !== payload.role) return null;
  // Sessions opened before the last password change are signed out.
  if (row.password_changed_at && (payload.iat ?? 0) < Math.floor(Date.parse(row.password_changed_at) / 1000)) return null;
  return { id: row.id, email: row.email, name: row.name, role: row.role, facilityId: row.facility_id, isDemo: row.is_demo === 1 };
}

export async function requireUser(req: Request, env: Env): Promise<AuthUser> {
  const u = await currentUser(req, env);
  if (!u) throw new HttpError(401, "unauthenticated", "Please sign in to continue.");
  return u;
}

export function requireRole(u: AuthUser, roles: Role[]): void {
  if (!roles.includes(u.role)) throw new HttpError(403, "forbidden", "Your role cannot perform this action.");
}

export async function caregiverCanAct(env: Env, caregiverId: string, patientId: string, scope: string): Promise<boolean> {
  const r = await env.DB.prepare("SELECT scopes_json FROM caregiver_links WHERE caregiver_id = ? AND patient_id = ? AND status = 'active'")
    .bind(caregiverId, patientId)
    .first<{ scopes_json: string }>();
  if (!r) return false;
  return (JSON.parse(r.scopes_json) as string[]).includes(scope);
}

export async function resolvePatient(env: Env, u: AuthUser, patientId: string | null, scope: string): Promise<string> {
  if (u.role === "patient") {
    if (patientId && patientId !== u.id) throw new HttpError(403, "forbidden", "Patients can only access their own record.");
    return u.id;
  }
  if (u.role === "caregiver") {
    if (!patientId) throw new HttpError(422, "validation", "patientId is required for caregiver access.");
    if (!(await caregiverCanAct(env, u.id, patientId, scope))) throw new HttpError(403, "forbidden", "You do not have active access for this patient and action.");
    return patientId;
  }
  throw new HttpError(403, "forbidden", "Only patients and their caregivers can access this record.");
}
