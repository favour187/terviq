import { CONDITIONS, EMERGENCY_FLAGS, URGENT_FLAGS, SYMPTOMS, evaluateGuide, type Condition, type EmergencyFlag, type GuideInput, type UrgentFlag, type Symptom } from "../../../shared/guidance";
import { guideIntro } from "../ai";
import { requireRole, requireUser } from "../auth";
import type { Env } from "../env";
import { HttpError, json, readJson, str } from "../http";

const pick = <T extends string>(v: unknown, allowed: readonly { id: T }[], field: string): T[] => {
  if (v === undefined || v === null) return [];
  if (!Array.isArray(v)) throw new HttpError(422, "validation", `${field} must be a list`);
  const ids = new Set(allowed.map((a) => a.id));
  return v.map((x) => {
    if (typeof x !== "string" || !ids.has(x as T)) throw new HttpError(422, "validation", `${field} has an unknown item`);
    return x as T;
  });
};

const whole = (v: unknown, field: string, min: number, max: number): number => {
  if (typeof v !== "number" || !Number.isInteger(v) || v < min || v > max) throw new HttpError(422, "validation", `${field} must be a whole number from ${min} to ${max}`);
  return v;
};

export async function guide(req: Request, env: Env): Promise<Response> {
  const u = await requireUser(req, env);
  requireRole(u, ["patient", "caregiver"]);
  const b = await readJson(req, 8_000);

  const symptomIds = SYMPTOMS.map((s) => s.id);
  if (typeof b.symptom !== "string" || !symptomIds.includes(b.symptom as Symptom)) throw new HttpError(422, "validation", "symptom is required");

  const ageYears = whole(b.ageYears, "ageYears", 0, 120);
  const ageMonths = ageYears * 12 + whole(b.ageExtraMonths ?? 0, "ageExtraMonths", 0, 11);

  let weightKg: number | undefined;
  if (b.weightKg !== undefined && b.weightKg !== null && b.weightKg !== "") {
    const w = Number(b.weightKg);
    if (!Number.isFinite(w) || w < 1 || w > 300) throw new HttpError(422, "validation", "weightKg must be between 1 and 300");
    weightKg = Math.round(w * 10) / 10;
  }

  const input: GuideInput = {
    ageYears,
    ageMonths,
    weightKg,
    pregnant: b.pregnant === true,
    allergies: typeof b.allergies === "string" ? str(b.allergies, "allergies", 200, false) : undefined,
    conditions: pick<Condition>(b.conditions, CONDITIONS, "conditions"),
    takingBloodThinner: b.takingBloodThinner === true,
    symptom: b.symptom as Symptom,
    bodyPart: typeof b.bodyPart === "string" ? str(b.bodyPart, "bodyPart", 40, false) : undefined,
    durationDays: whole(b.durationDays ?? 0, "durationDays", 0, 365),
    emergencyFlags: pick<EmergencyFlag>(b.emergencyFlags, EMERGENCY_FLAGS, "emergencyFlags"),
    urgentFlags: pick<UrgentFlag>(b.urgentFlags, URGENT_FLAGS, "urgentFlags"),
  };

  const result = evaluateGuide(input);
  const facts = `${result.headline}. ${result.steps.slice(0, 2).join(" ")}`;
  const intro = await guideIntro(env, facts, result.headline);

  return json({ result, intro: intro.text, generatedBy: intro.generatedBy });
}
