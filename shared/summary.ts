// Deterministic structuring of patient-provided information.
// Only the patient's own selections and words are used. Nothing is diagnosed or inferred medically.
import { BODY_REGIONS, CONCERN_FOR_TILE, DISCLAIMER, LANGUAGE_NAMES, PICTURE_BOARD } from "./catalog";
import type { CommunicationSummary } from "./types";

export interface SummaryInput {
  board: string[];
  bodyAreas: { region: string; side: "front" | "back"; note?: string }[];
  freeText?: string;
  reasonForVisit?: string;
  serviceLabel?: string;
}

export interface PatientProfileLike {
  communication: { preferred?: string[]; notes?: string };
  accessibility: { wheelchair?: boolean; signLanguage?: boolean; lowVision?: boolean; needsCompanion?: boolean };
  languages: string[];
}

const PREF_LABEL: Record<string, string> = {
  picture_board: "Picture board",
  text_to_speech: "Text to speech",
  speech: "Speaks for self (may be slow)",
  write: "Prefers written communication",
  sign_language: "Uses sign language",
};

export function buildSummary(input: SummaryInput, profile: PatientProfileLike | null): CommunicationSummary {
  const tiles = PICTURE_BOARD.filter((t) => input.board.includes(t.id));
  const concerns = tiles.map((t) => CONCERN_FOR_TILE[t.id]).filter(Boolean);
  if (input.freeText?.trim()) concerns.push(`Patient's own words: "${input.freeText.trim().slice(0, 500)}"`);

  const bodyAreas = input.bodyAreas.slice(0, 20).map((b) => ({
    region: BODY_REGIONS.find((r) => r.id === b.region)?.label ?? b.region,
    side: b.side,
    note: (b.note ?? "").slice(0, 200) || "Marked by the patient on the body map",
  }));

  const prefs = (profile?.communication.preferred ?? []).map((p) => PREF_LABEL[p] ?? p);
  if (profile?.communication.notes) prefs.push(profile.communication.notes);

  const access: string[] = [];
  if (profile?.accessibility.wheelchair) access.push("Uses a wheelchair; step-free access needed");
  if (profile?.accessibility.signLanguage) access.push("Uses sign language; interpreter or written notes needed");
  if (profile?.accessibility.lowVision) access.push("Low vision; large print or verbal instructions needed");
  if (profile?.accessibility.needsCompanion) access.push("Companion recommended");
  if (tiles.some((t) => t.id === "wheelchair") && !access.some((a) => a.includes("wheelchair"))) access.push("Uses a wheelchair; step-free access needed");
  if (tiles.some((t) => t.id === "sign") && !access.some((a) => a.includes("sign"))) access.push("Uses sign language; interpreter or written notes needed");

  const reason = input.reasonForVisit?.trim()
    || (input.serviceLabel ? `Visit for: ${input.serviceLabel}` : concerns[0] ? `Patient reports: ${concerns[0].toLowerCase()}` : "Reason for visit not yet stated by the patient");

  return {
    reasonForVisit: reason.slice(0, 300),
    concerns: concerns.length ? concerns : ["No concerns selected yet"],
    bodyAreas,
    communicationPreferences: prefs.length ? prefs : ["No preferences recorded"],
    accessibilityNeeds: access.length ? access : ["No accessibility needs recorded"],
    languages: (profile?.languages ?? []).map((l) => LANGUAGE_NAMES[l] ?? l),
    emergency: [],
    generatedBy: "deterministic",
    disclaimer: DISCLAIMER,
  };
}

/** Plain-language facts sentence used as the fallback narrative and the AI grounding text. */
export function narrativeFacts(s: CommunicationSummary): string {
  const parts = [
    `Reason for visit: ${s.reasonForVisit}.`,
    `Patient-reported concerns: ${s.concerns.join("; ")}.`,
    s.bodyAreas.length ? `Areas marked on body map: ${s.bodyAreas.map((b) => b.region).join(", ")}.` : "No body areas marked.",
    `Communication: ${s.communicationPreferences.join("; ")}.`,
    `Accessibility: ${s.accessibilityNeeds.join("; ")}.`,
  ];
  return parts.join(" ");
}

export const SUMMARY_GUARDRAIL =
  "You are a plain-language assistant. Rewrite ONLY the facts supplied. Do not add diagnoses, causes, treatments, medicines, prognoses or any medical information. Do not guess. Keep it under 90 words. Write for a healthcare worker.";
