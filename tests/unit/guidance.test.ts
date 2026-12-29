import { describe, expect, it } from "vitest";
import { evaluateGuide, type GuideInput } from "../../shared/guidance";

const base: GuideInput = {
  ageYears: 34,
  ageMonths: 34 * 12,
  conditions: [],
  symptom: "fever",
  durationDays: 1,
  emergencyFlags: [],
  urgentFlags: [],
};

describe("emergency signs", () => {
  it("sends to emergency care and gives no medicine", () => {
    const r = evaluateGuide({ ...base, emergencyFlags: ["chest_pain"] });
    expect(r.level).toBe("emergency");
    expect(r.medicine).toBeNull();
    expect(r.steps.join(" ")).toContain("112");
  });
});

describe("adult fever", () => {
  it("offers paracetamol with the adult limit", () => {
    const r = evaluateGuide(base);
    expect(r.level).toBe("start_here");
    expect(r.medicine?.name).toBe("Paracetamol");
    expect(r.medicine?.dose).toContain("1000 mg");
    expect(r.medicine?.dailyLimit).toContain("4000 mg");
  });
});

describe("child dosing by weight", () => {
  it("works out paracetamol from 15 mg/kg with a liquid measure", () => {
    const r = evaluateGuide({ ...base, ageYears: 4, ageMonths: 50, weightKg: 16 });
    expect(r.medicine?.dose).toBe("240 mg per dose");
    expect(r.medicine?.measure).toContain("10 mL");
    expect(r.medicine?.dailyLimit).toContain("960 mg");
  });

  it("asks for weight instead of guessing", () => {
    const r = evaluateGuide({ ...base, ageYears: 4, ageMonths: 50 });
    expect(r.missing).toEqual(["weightKg"]);
    expect(r.medicine).toBeNull();
  });

  it("gives ibuprofen as a weight range for a toddler when paracetamol is not allowed", () => {
    const r = evaluateGuide({ ...base, ageYears: 2, ageMonths: 26, weightKg: 12, allergies: "paracetamol" });
    expect(r.medicine?.name).toBe("Ibuprofen");
    expect(r.medicine?.dose).toBe("60 to 120 mg per dose");
    expect(r.medicine?.dailyLimit).toContain("3 doses");
  });
});

describe("babies and very young children", () => {
  it("sends a feverish baby under 3 months to a doctor without medicine", () => {
    const r = evaluateGuide({ ...base, ageYears: 0, ageMonths: 2, weightKg: 4 });
    expect(r.level).toBe("see_doctor_today");
    expect(r.medicine).toBeNull();
  });

  it("sends diarrhoea under 12 months to a doctor today", () => {
    const r = evaluateGuide({ ...base, symptom: "diarrhoea", ageYears: 0, ageMonths: 6, weightKg: 7 });
    expect(r.level).toBe("see_doctor_today");
  });
});

describe("safety blocks", () => {
  it("blocks ibuprofen with asthma and gives no medicine if paracetamol is also out", () => {
    const r = evaluateGuide({ ...base, conditions: ["asthma"], allergies: "acetaminophen" });
    expect(r.medicine).toBeNull();
    expect(r.noMedicineReason).toContain("asthma");
  });

  it("does not offer ibuprofen in pregnancy", () => {
    const r = evaluateGuide({ ...base, symptom: "pain", pregnant: true, allergies: "paracetamol" });
    expect(r.medicine).toBeNull();
  });

  it("blocks ibuprofen with a blood thinner and keeps paracetamol for pain", () => {
    const r = evaluateGuide({ ...base, symptom: "pain", takingBloodThinner: true });
    expect(r.medicine?.name).toBe("Paracetamol");
  });

  it("sends a fever lasting 3 days or more to a doctor today", () => {
    const r = evaluateGuide({ ...base, durationDays: 3 });
    expect(r.level).toBe("see_doctor_today");
  });
});

describe("non-medicine symptoms", () => {
  it("gives rehydration advice for diarrhoea in an adult, with no medicine", () => {
    const r = evaluateGuide({ ...base, symptom: "diarrhoea" });
    expect(r.medicine).toBeNull();
    expect(r.steps.join(" ")).toContain("oral rehydration");
  });

  it("never returns a prescription-only drug name", () => {
    const allowed = ["Paracetamol", "Ibuprofen", "Antacid (liquid or chewable)", null];
    for (const symptom of ["fever", "headache", "pain", "minor_injury", "diarrhoea", "heartburn", "cough", "other"] as const) {
      const r = evaluateGuide({ ...base, symptom, ageYears: 30, ageMonths: 360 });
      expect(allowed).toContain(r.medicine?.name ?? null);
      expect(JSON.stringify(r).toLowerCase()).not.toContain("amoxicillin");
    }
  });
});
