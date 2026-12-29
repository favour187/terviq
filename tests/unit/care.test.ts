import { describe, expect, it } from "vitest";
import { ancSchedule, immunisationSchedule, postnatalSchedule, preventionPlan, pregnancyStatus, validIso } from "../../shared/care";

describe("pregnancy status", () => {
  it("counts completed weeks from the last menstrual period", () => {
    const s = pregnancyStatus("2026-01-01", "2026-02-05");
    expect(s.weeks).toBe(5);
    expect(s.days).toBe(0);
  });
  it("sets the estimated due date 280 days after the last period", () => {
    expect(pregnancyStatus("2026-01-01", "2026-01-02").dueDate).toBe("2026-10-08");
  });
});

describe("antenatal schedule", () => {
  const items = ancSchedule("2026-01-01");
  it("has the eight WHO contacts", () => {
    expect(items).toHaveLength(8);
    expect(items.map((i) => i.key)).toEqual(["anc-12", "anc-20", "anc-26", "anc-30", "anc-34", "anc-36", "anc-38", "anc-40"]);
  });
  it("dates each contact at its gestational week", () => {
    expect(items[0].dueOn).toBe("2026-03-26");
    expect(items[7].dueOn).toBe("2026-10-08");
  });
});

describe("postnatal schedule", () => {
  it("schedules checks at 24 hours, day 3, day 7 and 6 weeks", () => {
    const items = postnatalSchedule("2026-05-01");
    expect(items.map((i) => i.dueOn)).toEqual(["2026-05-01", "2026-05-04", "2026-05-08", "2026-06-12"]);
  });
});

describe("immunisation schedule", () => {
  const items = immunisationSchedule("2026-01-10");
  it("starts with birth vaccines and ends with the 15-month measles dose", () => {
    expect(items[0].title).toContain("BCG");
    expect(items[items.length - 1].title).toContain("Measles-containing vaccine, dose 2");
  });
  it("uses six-week steps for the primary series", () => {
    expect(items.find((i) => i.key === "imm-w6")?.dueOn).toBe("2026-02-21");
    expect(items.find((i) => i.key === "imm-w14")?.dueOn).toBe("2026-04-18");
  });
  it("uses calendar months for 9 and 15 months", () => {
    expect(items.find((i) => i.key === "imm-m9")?.dueOn).toBe("2026-10-10");
    expect(items.find((i) => i.key === "imm-m15")?.dueOn).toBe("2027-04-10");
  });
  it("labels every item as reference, not a clinical instruction", () => {
    expect(items.every((i) => i.source.includes("Reference only"))).toBe(true);
  });
});

describe("prevention plan", () => {
  it("adds cervical screening only for women aged 30 to 49", () => {
    expect(preventionPlan({ age: 35, sex: "female" }, "2026-12-28").some((i) => i.key === "prev-cervical")).toBe(true);
    expect(preventionPlan({ age: 52, sex: "female" }, "2026-12-28").some((i) => i.key === "prev-cervical")).toBe(false);
    expect(preventionPlan({ age: 35, sex: "male" }, "2026-12-28").some((i) => i.key === "prev-cervical")).toBe(false);
  });
  it("adds breast screening for women aged 50 to 69", () => {
    expect(preventionPlan({ age: 55, sex: "female" }, "2026-12-28").some((i) => i.key === "prev-breast")).toBe(true);
  });
  it("does not add HIV testing for children", () => {
    expect(preventionPlan({ age: 12, sex: "male" }, "2026-12-28").some((i) => i.key === "prev-hiv")).toBe(false);
  });
});

describe("date validation", () => {
  it("accepts ISO dates only", () => {
    expect(validIso("2026-02-30x")).toBe(false);
    expect(validIso("2026-02-14")).toBe(true);
    expect(validIso(null)).toBe(false);
  });
});
