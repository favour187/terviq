export type CareModule = "maternal" | "child" | "prevention";

export interface PlannedItem {
  key: string;
  module: CareModule;
  title: string;
  dueOn: string;
  detail: string;
  source: string;
}

const DAY = 86_400_000;
const WHO_ANC = "WHO 2016 antenatal care model: eight contacts";
const WHO_PNC = "WHO postnatal care guidance";
const NPI = "Nigeria routine schedule (NPI / NPHCDA). Reference only; your vaccination card and clinic decide.";
const WHO_PREV = "WHO general recommendations. Confirm with a clinician and your local programme.";

const toIso = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const addDays = (iso: string, days: number) => toIso(Date.parse(`${iso}T00:00:00Z`) + days * DAY);
const daysBetween = (fromIso: string, toIsoDate: string) =>
  Math.floor((Date.parse(`${toIsoDate}T00:00:00Z`) - Date.parse(`${fromIso}T00:00:00Z`)) / DAY);

export function validIso(s: unknown): s is string {
  return typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`));
}

export function pregnancyStatus(lmp: string, today: string) {
  const days = daysBetween(lmp, today);
  const weeks = Math.floor(days / 7);
  return {
    weeks: Math.max(0, weeks),
    days: Math.max(0, days % 7),
    dueDate: addDays(lmp, 280),
    beyondTerm: weeks > 42,
  };
}

export function ancSchedule(lmp: string): PlannedItem[] {
  const contacts: [number, string][] = [
    [12, "Antenatal contact 1 (by week 12)"],
    [20, "Antenatal contact 2 (week 20)"],
    [26, "Antenatal contact 3 (week 26)"],
    [30, "Antenatal contact 4 (week 30)"],
    [34, "Antenatal contact 5 (week 34)"],
    [36, "Antenatal contact 6 (week 36)"],
    [38, "Antenatal contact 7 (week 38)"],
    [40, "Antenatal contact 8 (week 40)"],
  ];
  return contacts.map(([week, title]) => ({
    key: `anc-${week}`,
    module: "maternal",
    title,
    dueOn: addDays(lmp, week * 7),
    detail: "Blood pressure, weight, baby's growth and heartbeat, blood tests, and questions about birth planning.",
    source: WHO_ANC,
  }));
}

export function postnatalSchedule(birthIso: string): PlannedItem[] {
  return [
    { key: "pnc-day1", module: "maternal", title: "Postnatal check within 24 hours", dueOn: birthIso, detail: "Check bleeding, blood pressure, and the baby's breathing and feeding.", source: WHO_PNC },
    { key: "pnc-day3", module: "maternal", title: "Postnatal check on day 3", dueOn: addDays(birthIso, 3), detail: "Check the baby's weight and feeding, and the mother's wound and mood.", source: WHO_PNC },
    { key: "pnc-week2", module: "maternal", title: "Postnatal check between day 7 and 14", dueOn: addDays(birthIso, 7), detail: "Check on recovery, feeding, family planning options, and emotional wellbeing.", source: WHO_PNC },
    { key: "pnc-week6", module: "maternal", title: "Postnatal check at 6 weeks", dueOn: addDays(birthIso, 42), detail: "Full recovery check and family planning advice.", source: WHO_PNC },
  ];
}

const IMMUNISATION: { weeks: number; months?: number; vaccines: string[] }[] = [
  { weeks: 0, vaccines: ["BCG", "OPV 0 (oral polio)", "Hepatitis B birth dose"] },
  { weeks: 6, vaccines: ["Penta 1", "OPV 1", "PCV 1", "Rota 1", "IPV 1"] },
  { weeks: 10, vaccines: ["Penta 2", "OPV 2", "PCV 2", "Rota 2"] },
  { weeks: 14, vaccines: ["Penta 3", "OPV 3", "PCV 3", "Rota 3", "IPV 2"] },
  { weeks: 0, months: 6, vaccines: ["Vitamin A (first dose)"] },
  { weeks: 0, months: 9, vaccines: ["Measles-containing vaccine, dose 1", "Yellow fever"] },
  { weeks: 0, months: 15, vaccines: ["Measles-containing vaccine, dose 2"] },
];

export function immunisationSchedule(dobIso: string): PlannedItem[] {
  return IMMUNISATION.map((row) => {
    const due = row.months !== undefined ? addMonths(dobIso, row.months) : addDays(dobIso, row.weeks * 7);
    const label = row.months !== undefined ? `${row.months} months` : row.weeks === 0 ? "birth" : `${row.weeks} weeks`;
    return {
      key: `imm-${row.months !== undefined ? `m${row.months}` : `w${row.weeks}`}`,
      module: "child" as const,
      title: `Immunisation at ${label}: ${row.vaccines.join(", ")}`,
      dueOn: due,
      detail: "Free at government primary health centres. Bring the immunisation card to every visit.",
      source: NPI,
    };
  });
}

function addMonths(iso: string, months: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + months);
  return toIso(d.getTime());
}

export interface PreventionInput { age: number; sex: "female" | "male" | "other"; }

export function preventionPlan(input: PreventionInput, today: string): PlannedItem[] {
  const items: PlannedItem[] = [];
  const add = (key: string, title: string, dueOn: string, detail: string) =>
    items.push({ key, module: "prevention", title, dueOn, detail, source: WHO_PREV });
  add("prev-bp", "Blood pressure check", today, input.age >= 18 ? "Check at least once a year. Ask your clinician how often you need it." : "Not due yet. Ask your clinician at your next check-up.");
  if (input.age >= 18) add("prev-hiv", "HIV test (once, then as advised)", today, "Testing is free at many public facilities. Results are confidential.");
  if (input.sex === "female" && input.age >= 30 && input.age <= 49) add("prev-cervical", "Cervical cancer screening (every 5 years, or as advised)", today, "Screening is recommended for women aged 30 to 49.");
  if (input.sex === "female" && input.age >= 50 && input.age <= 69) add("prev-breast", "Breast cancer screening (mammogram, as advised)", today, "Screening is recommended for women aged 50 to 69 where a programme exists.");
  add("prev-tetanus", "Tetanus booster (every 10 years)", today, "Check your vaccination record for the date of your last tetanus dose.");
  return items;
}

export const PREVENTION_SOURCES = [
  { name: "WHO fact sheets and guidelines", url: "https://www.who.int/publications" },
  { name: "Nigeria Centre for Disease Control (NCDC)", url: "https://ncdc.gov.ng" },
  { name: "NPHCDA immunisation programme", url: "https://nphcda.gov.ng" },
  { name: "CDC Adult and Child Immunisation Schedules", url: "https://www.cdc.gov/vaccines/schedules" },
];
