import { describe, expect, it } from "vitest";
import { buildSummary, narrativeFacts } from "../../shared/summary";
import { buildPrep } from "../../shared/prep";
import { PICTURE_BOARD } from "../../shared/catalog";
import { PHRASES, phraseFor } from "../../shared/phrasebank";
import { nearestArea } from "../../shared/areas";

const profile = { communication: { preferred: ["picture_board"], notes: "Speak slowly." }, accessibility: { wheelchair: true }, languages: ["en", "pcm"] };

describe("patient summary", () => {
  it("is built only from the patient's selections", () => {
    const s = buildSummary({ board: ["pain"], bodyAreas: [{ region: "head", side: "front" }], freeText: "Head hurts" }, profile);
    expect(s.concerns).toContain("Reports pain");
    expect(s.concerns.some((c) => c.includes("Head hurts"))).toBe(true);
    expect(s.bodyAreas[0].region).toBe("Head");
    expect(s.emergency).toEqual([]);
  });

  it("never adds diagnoses or treatment statements", () => {
    const s = buildSummary({ board: PICTURE_BOARD.map((t) => t.id), bodyAreas: [] }, profile);
    const text = narrativeFacts(s);
    expect(text).not.toMatch(/diagnos|prescri|dosage|treatment plan/i);
  });

  it("states missing information instead of inventing it", () => {
    const s = buildSummary({ board: [], bodyAreas: [] }, null);
    expect(s.concerns).toEqual(["No concerns selected yet"]);
    expect(s.reasonForVisit).toMatch(/not yet stated/);
    expect(s.accessibilityNeeds).toEqual(["No accessibility needs recorded"]);
  });

  it("carries the disclaimer", () => {
    expect(buildSummary({ board: [], bodyAreas: [] }, null).disclaimer).toMatch(/does not diagnose/i);
  });

  it("truncates very long free text", () => {
    const s = buildSummary({ board: [], bodyAreas: [], freeText: "a".repeat(2000) }, null);
    expect(s.concerns[0].length).toBeLessThan(600);
  });
});

describe("visit preparation", () => {
  it("adds accessibility checklist items from the passport", () => {
    const p = buildPrep("primary_care", profile, "Garki Hospital", 15000);
    expect(p.checklist.some((c) => /step-free/i.test(c.text))).toBe(true);
    expect(p.checklist.some((c) => /15,000/.test(c.text))).toBe(true);
    expect(p.disclaimer).toMatch(/not medical advice/i);
  });

  it("falls back to generic questions for an unknown service", () => {
    const p = buildPrep("primary_care", null, "X");
    expect(p.questions.length).toBeGreaterThan(0);
  });
});

describe("multilingual phrases", () => {
  it("uses a translation where one exists, English otherwise", () => {
    expect(phraseFor("pain", "I am in pain.", "pcm")).toBe(PHRASES.pcm.pain);
    expect(phraseFor("pain", "I am in pain.", "en")).toBe("I am in pain.");
    expect(phraseFor("unknown", "fallback", "pcm")).toBe("fallback");
  });
});

describe("areas", () => {
  it("assigns a point to its nearest reference area", () => {
    expect(nearestArea(9.0357, 7.4898)).toBe("Garki");
    expect(nearestArea(8.88, 7.23)).toBe("Kuje");
  });
});
