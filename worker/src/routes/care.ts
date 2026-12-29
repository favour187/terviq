import { ancSchedule, immunisationSchedule, postnatalSchedule, preventionPlan, PREVENTION_SOURCES, validIso, type PlannedItem } from "../../../shared/care";
import { randomId } from "../crypto";
import { audit, journey, nowIso } from "../db";
import { HttpError, json, num, oneOf, readJson, str } from "../http";
import { requireRole, requireUser, resolvePatient } from "../auth";
import type { Env } from "../env";

const todayIso = () => new Date(Date.now() + 60 * 60 * 1000).toISOString().slice(0, 10);

interface ProfileRow { lmp: string | null; birth_date: string | null; child_name: string | null; age_years: number | null; sex: string | null; country: string }

async function profileFor(env: Env, patientId: string): Promise<ProfileRow> {
  const row = await env.DB.prepare("SELECT lmp, birth_date, child_name, age_years, sex, country FROM care_profiles WHERE patient_id = ?").bind(patientId).first<ProfileRow>();
  return row ?? { lmp: null, birth_date: null, child_name: null, age_years: null, sex: null, country: "NG" };
}

export async function getCare(req: Request, url: URL, env: Env): Promise<Response> {
  const u = await requireUser(req, env);
  const patientId = await resolvePatient(env, u, url.searchParams.get("patientId"), "journey");
  const profile = await profileFor(env, patientId);
  const items = await env.DB.prepare("SELECT id, module, item_key, title, detail, source, due_on, status FROM care_items WHERE patient_id = ? ORDER BY due_on, title")
    .bind(patientId).all<Record<string, string>>();
  const vaccines = await env.DB.prepare("SELECT id, vaccine, given_on, note FROM vaccinations WHERE patient_id = ? ORDER BY given_on DESC")
    .bind(patientId).all<Record<string, string>>();
  return json({
    canEdit: u.role === "patient",
    today: todayIso(),
    profile: {
      lmp: profile.lmp,
      birthDate: profile.birth_date,
      childName: profile.child_name,
      ageYears: profile.age_years,
      sex: profile.sex,
      country: profile.country,
    },
    items: items.results.map((r) => ({ id: r.id, module: r.module, key: r.item_key, title: r.title, detail: r.detail, source: r.source, dueOn: r.due_on, status: r.status })),
    vaccinations: vaccines.results.map((r) => ({ id: r.id, vaccine: r.vaccine, givenOn: r.given_on, note: r.note })),
    preventionSources: PREVENTION_SOURCES,
  });
}

export async function putProfile(req: Request, env: Env): Promise<Response> {
  const u = await requireUser(req, env);
  requireRole(u, ["patient"]);
  const b = await readJson(req, 4_000);
  const lmp = b.lmp ? b.lmp : null;
  const birthDate = b.birthDate ? b.birthDate : null;
  if (lmp !== null && !validIso(lmp)) throw new HttpError(422, "validation", "lmp must be a date in YYYY-MM-DD form.");
  if (birthDate !== null && !validIso(birthDate)) throw new HttpError(422, "validation", "birthDate must be a date in YYYY-MM-DD form.");
  const childName = b.childName ? str(b.childName, "childName", 80, false) || null : null;
  const ageYears = b.ageYears !== undefined && b.ageYears !== null && b.ageYears !== "" ? num(b.ageYears, "ageYears", 0, 120, false) : null;
  const sex = b.sex ? oneOf(b.sex, "sex", ["female", "male", "other"] as const) : null;
  const country = b.country ? str(b.country, "country", 2, false) || "NG" : "NG";
  await env.DB.prepare(`INSERT INTO care_profiles (patient_id, lmp, birth_date, child_name, age_years, sex, country, updated_at)
      VALUES (?,?,?,?,?,?,?,?)
      ON CONFLICT(patient_id) DO UPDATE SET lmp = excluded.lmp, birth_date = excluded.birth_date, child_name = excluded.child_name,
        age_years = excluded.age_years, sex = excluded.sex, country = excluded.country, updated_at = excluded.updated_at`)
    .bind(u.id, lmp, birthDate, childName, ageYears, sex, country, nowIso()).run();
  await audit(env, u, "update_care_profile", "care_profile", u.id);
  return json({ ok: true });
}

function plannedFor(module: string, profile: ProfileRow): PlannedItem[] {
  if (module === "maternal") {
    if (!profile.lmp) throw new HttpError(422, "validation", "Add the first day of your last period to build the pregnancy plan.");
    const items = ancSchedule(profile.lmp);
    if (profile.birth_date) items.push(...postnatalSchedule(profile.birth_date));
    return items;
  }
  if (module === "child") {
    if (!profile.birth_date) throw new HttpError(422, "validation", "Add the child's date of birth to build the immunisation plan.");
    return immunisationSchedule(profile.birth_date);
  }
  if (module === "prevention") {
    if (profile.age_years === null || !profile.sex) throw new HttpError(422, "validation", "Add your age and sex to build the prevention plan.");
    return preventionPlan({ age: profile.age_years, sex: profile.sex as "female" | "male" | "other" }, todayIso());
  }
  throw new HttpError(422, "validation", "Unknown care module.");
}

export async function generatePlan(req: Request, env: Env): Promise<Response> {
  const u = await requireUser(req, env);
  requireRole(u, ["patient"]);
  const b = await readJson(req, 2_000);
  const module = oneOf(b.module, "module", ["maternal", "child", "prevention"] as const);
  const profile = await profileFor(env, u.id);
  const items = plannedFor(module, profile);
  let added = 0;
  for (const it of items) {
    const itemModule = it.module;
    const result = await env.DB.prepare(`INSERT OR IGNORE INTO care_items (id, patient_id, module, item_key, title, detail, source, due_on, status, created_at, updated_at)
        VALUES (?,?,?,?,?,?,?,?,?,?,?)`)
      .bind(randomId("ci"), u.id, itemModule, it.key, it.title, it.detail, it.source, it.dueOn, "open", nowIso(), nowIso()).run();
    if (result.meta.changes > 0) {
      added += 1;
      await env.DB.prepare("INSERT INTO reminders (id, patient_id, title, due_at, created_by, status, created_at) VALUES (?,?,?,?,?,?,?)")
        .bind(randomId("rem"), u.id, it.title, `${it.dueOn}T08:00:00+01:00`, u.id, "open", nowIso()).run();
    }
  }
  if (added > 0) await journey(env, u.id, "reminder", "Care plan added", `${added} ${module} item(s) added to your plan`, u.role);
  await audit(env, u, "generate_care_plan", "care_items", module);
  return json({ added, total: items.length }, 201);
}

export async function updateItem(req: Request, id: string, env: Env): Promise<Response> {
  const u = await requireUser(req, env);
  const row = await env.DB.prepare("SELECT patient_id FROM care_items WHERE id = ?").bind(id).first<{ patient_id: string }>();
  if (!row) throw new HttpError(404, "not_found", "Care item not found.");
  await resolvePatient(env, u, row.patient_id, "reminders");
  const b = await readJson(req, 2_000);
  const status = oneOf(b.status, "status", ["open", "done"] as const);
  await env.DB.prepare("UPDATE care_items SET status = ?, updated_at = ? WHERE id = ?").bind(status, nowIso(), id).run();
  await audit(env, u, "update_care_item", "care_item", id);
  return json({ ok: true });
}

export async function addCustomItem(req: Request, env: Env): Promise<Response> {
  const u = await requireUser(req, env);
  requireRole(u, ["patient"]);
  const b = await readJson(req, 4_000);
  const title = str(b.title, "title", 160);
  const dueOn = b.dueOn;
  if (!validIso(dueOn)) throw new HttpError(422, "validation", "dueOn must be a date in YYYY-MM-DD form.");
  const id = randomId("ci");
  await env.DB.prepare(`INSERT INTO care_items (id, patient_id, module, item_key, title, detail, source, due_on, status, created_at, updated_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?)`)
    .bind(id, u.id, "custom", id, title, "Added by you.", "Added by you. Not a clinical recommendation.", dueOn, "open", nowIso(), nowIso()).run();
  await env.DB.prepare("INSERT INTO reminders (id, patient_id, title, due_at, created_by, status, created_at) VALUES (?,?,?,?,?,?,?)")
    .bind(randomId("rem"), u.id, title, `${dueOn}T08:00:00+01:00`, u.id, "open", nowIso()).run();
  await audit(env, u, "add_care_item", "care_item", id);
  return json({ id }, 201);
}

export async function addVaccination(req: Request, env: Env): Promise<Response> {
  const u = await requireUser(req, env);
  requireRole(u, ["patient"]);
  const b = await readJson(req, 4_000);
  const vaccine = str(b.vaccine, "vaccine", 120);
  const givenOn = b.givenOn;
  if (!validIso(givenOn)) throw new HttpError(422, "validation", "givenOn must be a date in YYYY-MM-DD form.");
  const note = str(b.note, "note", 200, false);
  const id = randomId("vac");
  await env.DB.prepare("INSERT INTO vaccinations (id, patient_id, vaccine, given_on, note, created_at) VALUES (?,?,?,?,?,?)")
    .bind(id, u.id, vaccine, givenOn, note, nowIso()).run();
  await audit(env, u, "add_vaccination", "vaccination", id);
  return json({ id }, 201);
}
