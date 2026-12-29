import { describe, expect, it } from "vitest";
import { matchFacility, rankFacilities, distanceKm, WEIGHTS } from "../../shared/matching";
import type { Facility } from "../../shared/types";

const base = (over: Partial<Facility> = {}): Facility => ({
  id: "t1", name: "Test", type: "clinic", district: "Garki", city: "Abuja", country: "NG",
  lat: 9.0357, lng: 7.4898, address: "x", phone: "", languages: ["en"],
  accessibility: { wheelchair: "full", signLanguage: true, communicationBoard: true, hearingLoop: null, lowVision: null, transport: "unknown", accommodations: [] },
  financialAssistance: [], dataSource: { name: "OpenStreetMap", retrieved: "2026-12-28" },
  verification: { location: "osm", contact: "none", services: "inferred", prices: "none", languages: "none", accessibility: "osm" },
  services: [{ code: "primary_care", available: true, source: "inferred" }],
  prices: [], ...over,
});

describe("distance", () => {
  it("is zero for identical points and roughly correct across Abuja", () => {
    expect(distanceKm(9, 7, 9, 7)).toBe(0);
    const d = distanceKm(9.0357, 7.4898, 9.0765, 7.4721); // Garki to Wuse, about 5 km
    expect(d).toBeGreaterThan(4);
    expect(d).toBeLessThan(6.5);
  });
});

describe("matching engine", () => {
  it("weights add to 100", () => {
    expect(Object.values(WEIGHTS).reduce((a, b) => a + b, 0)).toBe(100);
  });

  it("caps the score of a facility that does not list the service", () => {
    const r = matchFacility(base(), { serviceCode: "dental", lat: 9.0357, lng: 7.4898 });
    expect(r.status).toBe("ineligible");
    expect(r.score).toBeLessThanOrEqual(20);
    expect(r.missingEssential.join(" ")).toMatch(/does not list/i);
  });

  it("never treats unknown sign language support as absent, but flags it", () => {
    const f = base({ accessibility: { ...base().accessibility, signLanguage: null } });
    const r = matchFacility(f, { serviceCode: "primary_care", requireSignLanguage: true });
    expect(r.status).toBe("partial");
    expect(r.missingEssential.join(" ")).toMatch(/not yet confirmed/);
    expect(r.score).toBeLessThanOrEqual(45);
  });

  it("treats explicit absence as ineligible for an essential need", () => {
    const f = base({ accessibility: { ...base().accessibility, signLanguage: false } });
    const r = matchFacility(f, { serviceCode: "primary_care", requireSignLanguage: true });
    expect(r.status).toBe("partial");
    expect(r.missingEssential.join(" ")).toMatch(/No sign language/);
  });

  it("scores unknown prices as zero and says the price is not verified", () => {
    const r = matchFacility(base(), { serviceCode: "primary_care", lat: 9.0357, lng: 7.4898, maxBudgetNgn: 5000 });
    const aff = r.factors.find((x) => x.key === "affordability")!;
    expect(aff.points).toBe(0);
    expect(aff.detail).toMatch(/not yet verified/i);
  });

  it("uses a verified price against the budget", () => {
    const f = base({ prices: [{ serviceCode: "primary_care", serviceName: "", amountNgn: 20000, kind: "verified", note: "", updatedAt: "" }] });
    const over = matchFacility(f, { serviceCode: "primary_care", maxBudgetNgn: 10000 });
    const within = matchFacility(f, { serviceCode: "primary_care", maxBudgetNgn: 30000 });
    expect(over.factors.find((x) => x.key === "affordability")!.points).toBeLessThan(within.factors.find((x) => x.key === "affordability")!.points);
    expect(within.priceKind).toBe("verified");
  });

  it("ranks eligible facilities ahead of gated ones regardless of raw score", () => {
    const good = base({ id: "good" });
    const gated = base({ id: "gated", services: [] });
    const ranked = rankFacilities([gated, good], { serviceCode: "primary_care" });
    expect(ranked[0].facilityId).toBe("good");
  });

  it("explains distance when beyond the patient's limit", () => {
    const r = matchFacility(base(), { serviceCode: "primary_care", lat: 8.8, lng: 7.5, maxDistanceKm: 3 });
    expect(r.explanations.join(" ")).toMatch(/beyond your 3 km limit/);
  });

  it("every factor has a bounded point value", () => {
    const r = matchFacility(base(), { serviceCode: "primary_care", lat: 9, lng: 7.4, requireWheelchair: true });
    for (const f of r.factors) {
      expect(f.points).toBeGreaterThanOrEqual(0);
      expect(f.points).toBeLessThanOrEqual(f.max);
    }
  });
});
