// Transparent facility matching engine.
// Every point is explained. Essential requirements act as gates: a high
// total score can never hide a missing essential need.
import type { Facility, MatchFactor, MatchResult, PatientNeeds } from "./types";

export const WEIGHTS = { service: 25, distance: 20, accessibility: 20, language: 15, affordability: 10, availability: 5, preferences: 5 } as const;

/** Haversine distance in kilometres. */
export function distanceKm(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(bLat - aLat);
  const dLng = toRad(bLng - aLng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

const round1 = (n: number) => Math.round(n * 10) / 10;

export function matchFacility(f: Facility, needs: PatientNeeds): MatchResult {
  const factors: MatchFactor[] = [];
  const explanations: string[] = [];
  const missingEssential: string[] = [];
  const gates: GateKey[] = [];

  // 1. Service (essential)
  const svc = f.services.find((s) => s.code === needs.serviceCode);
  let servicePts = 0;
  if (svc && svc.available) {
    servicePts = WEIGHTS.service;
    explanations.push(svc.source === "inferred" ? `Service is inferred from the facility's name and type (not yet confirmed).` : `Provides this service (confirmed by facility).`);
  } else {
    missingEssential.push(`Does not list the required service (${needs.serviceCode.replace(/_/g, " ")}).`);
    gates.push("service");
  }
  factors.push({ key: "service", label: "Required service", points: servicePts, max: WEIGHTS.service, detail: svc?.available ? (svc.source === "inferred" ? "Inferred from facility name/type. Unverified." : "Confirmed by facility.") : "Service not listed as available." });

  // 2. Distance
  let distPts = 0;
  let dist: number | null = null;
  if (needs.lat != null && needs.lng != null) {
    dist = round1(distanceKm(needs.lat, needs.lng, f.lat, f.lng));
    const maxD = needs.maxDistanceKm ?? 15;
    if (dist > maxD) {
      distPts = Math.max(0, Math.round(WEIGHTS.distance * (1 - (dist - maxD) / maxD) * 0.3));
      explanations.push(`About ${dist} km away, beyond your ${maxD} km limit.`);
    } else {
      distPts = Math.round(WEIGHTS.distance * (1 - dist / (maxD * 1.5)));
      explanations.push(`About ${dist} km away (${f.district}).`);
    }
    distPts = Math.max(0, Math.min(WEIGHTS.distance, distPts));
    factors.push({ key: "distance", label: "Distance", points: distPts, max: WEIGHTS.distance, detail: `${dist} km straight-line distance from your location.` });
  } else {
    distPts = Math.round(WEIGHTS.distance / 2);
    factors.push({ key: "distance", label: "Distance", points: distPts, max: WEIGHTS.distance, detail: "No location shared; neutral score applied." });
  }

  // 3. Accessibility
  const a = f.accessibility;
  let accPts = 0;
  const accMax = WEIGHTS.accessibility;
  const accNotes: string[] = [];
  if (needs.requireWheelchair) {
    if (a.wheelchair === "full") { accPts += 10; accNotes.push("Fully wheelchair accessible"); }
    else if (a.wheelchair === "partial") { accPts += 4; accNotes.push("Partly wheelchair accessible — confirm routes"); }
    else if (a.wheelchair === "none") { missingEssential.push("Not wheelchair accessible."); gates.push("accessibility"); accNotes.push("Not wheelchair accessible"); }
    else { missingEssential.push("Wheelchair access not yet confirmed. Ask the facility."); gates.push("accessibility"); accNotes.push("Wheelchair access not confirmed"); }
  } else {
    accPts += a.wheelchair === "full" ? 4 : a.wheelchair === "partial" ? 2 : 1;
  }
  if (needs.requireSignLanguage) {
    if (a.signLanguage === true) { accPts += 6; accNotes.push("Sign language support (confirmed)"); }
    else if (a.signLanguage === false) { missingEssential.push("No sign language support."); gates.push("accessibility"); accNotes.push("No sign language support"); }
    else { missingEssential.push("Sign language support not yet confirmed. Ask the facility."); gates.push("accessibility"); accNotes.push("Sign language not confirmed"); }
  } else if (a.signLanguage === true) accPts += 2;
  accPts += a.communicationBoard === true ? 3 : 0;
  accPts += a.hearingLoop === true || a.lowVision === true ? 2 : 0;
  accPts += a.transport === "accessible_transport" ? 3 : a.transport === "public_transport" ? 1.5 : 0;
  accPts = Math.min(accMax, Math.round(accPts));
  if (a.communicationBoard === true) accNotes.push("Picture communication board available");
  factors.push({ key: "accessibility", label: "Accessibility", points: accPts, max: accMax, detail: accNotes.join("; ") || "Limited accessibility information." });

  // 4. Language
  const req = needs.requiredLanguages ?? [];
  let langPts: number = WEIGHTS.language;
  if (req.length) {
    const hit = req.filter((l) => f.languages.includes(l));
    langPts = Math.round((WEIGHTS.language * hit.length) / req.length);
    const miss = req.filter((l) => !f.languages.includes(l));
    if (miss.length === req.length) { missingEssential.push(`No staff language match (${miss.join(", ")}).`); gates.push("language"); }
    explanations.push(hit.length ? `Speaks ${hit.join(", ")}.` : `Does not list ${miss.join(", ")}.`);
  }
  factors.push({ key: "language", label: "Language", points: langPts, max: WEIGHTS.language, detail: `Languages: ${f.languages.join(", ")}.` });

  // 5. Affordability
  const price = f.prices.find((p) => p.serviceCode === needs.serviceCode);
  // No verified or estimated price: score 0, never a neutral guess.
  let affPts = 0;
  let affDetail = "Price not yet verified. Ask the facility before you visit.";
  if (price) {
    affDetail = `${price.kind === "verified" ? "Verified" : "Estimated"} cost ₦${price.amountNgn.toLocaleString()}.`;
    if (needs.maxBudgetNgn != null) {
      affPts = price.amountNgn <= needs.maxBudgetNgn ? WEIGHTS.affordability : Math.max(0, Math.round(WEIGHTS.affordability * (needs.maxBudgetNgn / price.amountNgn) * 0.5));
      explanations.push(price.amountNgn <= needs.maxBudgetNgn ? `Within your budget (${price.kind}).` : `Above your budget of ₦${needs.maxBudgetNgn.toLocaleString()} (${price.kind}).`);
    } else {
      affPts = price.amountNgn < 5000 ? 10 : price.amountNgn < 15000 ? 7 : price.amountNgn < 40000 ? 4 : 2;
    }
    if (price.kind === "estimate") affDetail += " Confirm with the facility.";
  }
  if (f.financialAssistance.length) affDetail += ` Assistance: ${f.financialAssistance[0]}.`;
  factors.push({ key: "affordability", label: "Affordability", points: affPts, max: WEIGHTS.affordability, detail: affDetail });

  // 6. Availability
  let availPts = 0;
  if (svc?.available) {
    const w = svc.waitDays ?? 7;
    availPts = w <= 1 ? 5 : w <= 3 ? 4 : w <= 7 ? 2 : 1;
    explanations.push(w <= 1 ? "Typically seen within a day." : `Typical wait about ${w} days.`);
  }
  factors.push({ key: "availability", label: "Availability", points: availPts, max: WEIGHTS.availability, detail: svc?.waitDays != null ? `Typical wait ${svc.waitDays} day(s).` : "Wait time unknown." });

  // 7. Preferences
  let prefPts = 0;
  if (needs.preferNearest && dist != null) prefPts += dist < 5 ? 3 : 1;
  if (needs.preferFinancialAssistance && f.financialAssistance.length) prefPts += 2;
  prefPts = Math.min(WEIGHTS.preferences, prefPts);
  factors.push({ key: "preferences", label: "Your preferences", points: prefPts, max: WEIGHTS.preferences, detail: "Nearest / financial assistance preferences applied." });

  const raw = factors.reduce((s, x) => s + x.points, 0);
  const total = factors.reduce((s, x) => s + x.max, 0);
  let score = Math.round((raw / total) * 100);

  // Gate: essential requirement missing caps the score so it cannot be hidden.
  const status: MatchResult["status"] = gates.length === 0 ? "eligible" : gates.includes("service") ? "ineligible" : "partial";
  if (status !== "eligible") score = Math.min(score, status === "ineligible" ? 20 : 45);

  const estimateNgn = price ? price.amountNgn : null;
  return { facilityId: f.id, score, status, factors, missingEssential, explanations, distanceKm: dist, estimateNgn, priceKind: price?.kind ?? null };
}

type GateKey = "service" | "accessibility" | "language";

/** Rank facilities. Eligible first, then partial, then ineligible, each by score. */
export function rankFacilities(facilities: Facility[], needs: PatientNeeds): MatchResult[] {
  const order = { eligible: 0, partial: 1, ineligible: 2 } as const;
  return facilities
    .map((f) => matchFacility(f, needs))
    .sort((a, b) => order[a.status] - order[b.status] || b.score - a.score);
}

/** When the best option cannot meet needs, suggest the closest workable alternatives. */
export function alternativesFor(results: MatchResult[], limit = 3): MatchResult[] {
  return results.filter((r) => r.status !== "eligible").slice(0, limit);
}
