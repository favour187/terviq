export type Symptom = "fever" | "headache" | "pain" | "minor_injury" | "diarrhoea" | "heartburn" | "cough" | "other";

export const SYMPTOMS: { id: Symptom; label: string; plain: string }[] = [
  { id: "fever", label: "Fever or feeling hot", plain: "Temperature of 38 °C or more, or chills" },
  { id: "headache", label: "Headache", plain: "A headache that is not sudden or severe" },
  { id: "pain", label: "Body or muscle pain", plain: "Aches in the back, joints, belly or legs" },
  { id: "minor_injury", label: "Cut, bruise or sprain", plain: "A small wound, bruise, or twisted joint" },
  { id: "diarrhoea", label: "Loose stools (diarrhoea)", plain: "Watery stools, several times a day" },
  { id: "heartburn", label: "Heartburn or indigestion", plain: "Burning chest or stomach after eating" },
  { id: "cough", label: "Cough or sore throat", plain: "A cough or sore throat without breathing trouble" },
  { id: "other", label: "Something else", plain: "Anything not on this list" },
];

export const CONDITIONS = [
  { id: "asthma", label: "Asthma" },
  { id: "stomach_ulcer", label: "Stomach ulcer or bleeding in the stomach" },
  { id: "kidney", label: "Kidney problems" },
  { id: "liver", label: "Liver problems" },
  { id: "heart", label: "Heart problems or high blood pressure" },
  { id: "bleeding_disorder", label: "A bleeding or clotting problem" },
] as const;

export type Condition = (typeof CONDITIONS)[number]["id"];

export const EMERGENCY_FLAGS = [
  { id: "chest_pain", label: "Chest pain, pressure or tightness" },
  { id: "breathing", label: "Hard to breathe, or lips or face turning blue or grey" },
  { id: "unconscious", label: "Very drowsy, hard to wake, or passed out" },
  { id: "fit", label: "A fit (seizure), or shaking that will not stop" },
  { id: "confused", label: "New confusion or not making sense" },
  { id: "stroke", label: "Face drooping, weakness in an arm or leg, or slurred speech" },
  { id: "worst_headache", label: "A sudden, very severe headache" },
  { id: "stiff_neck", label: "Stiff neck with fever" },
  { id: "rash", label: "A rash that does not fade when pressed with a glass" },
  { id: "bleeding", label: "Heavy bleeding that has not stopped after 10 minutes of pressure" },
  { id: "vomit_blood", label: "Vomiting blood, or black or bloody stools" },
  { id: "allergy", label: "Swelling of the face, lips or throat after a medicine or food" },
  { id: "pregnancy_bleed", label: "Pregnant and bleeding heavily, or severe belly pain" },
  { id: "poison", label: "Swallowed poison, or too many tablets" },
  { id: "self_harm", label: "Thoughts of harming yourself or someone else" },
] as const;

export const URGENT_FLAGS = [
  { id: "dehydration", label: "Very dry mouth, no wee for 8 hours or more, or dizzy when standing" },
  { id: "worse_fast", label: "Getting worse quickly" },
  { id: "deep_wound", label: "A deep, dirty wound, or a bite from a person or animal" },
  { id: "pain_severe", label: "Pain so strong that the usual medicine does not help" },
] as const;

export type EmergencyFlag = (typeof EMERGENCY_FLAGS)[number]["id"];
export type UrgentFlag = (typeof URGENT_FLAGS)[number]["id"];

export interface GuideInput {
  ageYears: number;
  ageMonths: number;
  weightKg?: number;
  pregnant?: boolean;
  allergies?: string;
  conditions: Condition[];
  takingBloodThinner?: boolean;
  symptom: Symptom;
  bodyPart?: string;
  durationDays: number;
  emergencyFlags: EmergencyFlag[];
  urgentFlags: UrgentFlag[];
}

export interface MedicineAdvice {
  name: string;
  dose: string;
  measure: string;
  frequency: string;
  dailyLimit: string;
  note: string;
}

export type GuideLevel = "emergency" | "see_doctor_today" | "start_here";

export interface GuideResult {
  level: GuideLevel;
  headline: string;
  steps: string[];
  medicine: MedicineAdvice | null;
  noMedicineReason: string | null;
  avoid: string[];
  seeDoctorIf: string[];
  missing: ("weightKg")[];
  bodyPartLabel: string | null;
  disclaimer: string;
}

export const DISCLAIMER =
  "This is general guidance from standard over-the-counter labels. It is not a diagnosis and not a prescription. Prescription medicines, including antibiotics, need a doctor or pharmacist.";

const EMERGENCY_TEXT =
  "Call 112 now, or go to the nearest emergency room. Do not wait for a doctor's appointment. Tell them what you have noticed and when it started.";

const round = (n: number, step: number) => Math.round(n / step) * step;

function hasAllergy(input: GuideInput, words: RegExp) {
  return words.test((input.allergies ?? "").toLowerCase());
}

function paracetamolAdvice(i: GuideInput): { advice?: MedicineAdvice; block?: string; needWeight?: boolean } {
  if (i.ageMonths < 3) return { block: "Babies under 3 months need a doctor before any medicine for fever." };
  if (i.conditions.includes("liver")) return { block: "Liver problems mean paracetamol needs a doctor's dose." };
  if (hasAllergy(i, /paracetamol|acetaminophen/)) return { block: "You told us you react to paracetamol." };
  const under12 = i.ageYears < 12;
  if (under12 || (i.weightKg !== undefined && i.weightKg < 50)) {
    if (i.weightKg === undefined) return { needWeight: true };
    const w = i.weightKg;
    const mg = Math.min(round(15 * w, 10), 1000);
    const ml = Math.round((mg / 24) * 2) / 2;
    const daily = Math.min(Math.floor(60 * w), 4000);
    return {
      advice: {
        name: "Paracetamol",
        dose: `${mg} mg per dose`,
        measure: `${ml} mL of 120 mg per 5 mL liquid (check the pack; strengths differ)`,
        frequency: "Every 4 to 6 hours if needed. At least 4 hours between doses.",
        dailyLimit: `No more than 4 doses and ${daily} mg in 24 hours.`,
        note: "Dose is worked out from the weight you gave. Use a syringe or the cup on the pack.",
      },
    };
  }
  return {
    advice: {
      name: "Paracetamol",
      dose: "1000 mg per dose (two 500 mg tablets)",
      measure: "Adult tablets, or the adult syrup as the pack says",
      frequency: "Every 4 to 6 hours if needed.",
      dailyLimit: "No more than 4000 mg in 24 hours.",
      note: "Do not take any other product that contains paracetamol, including many cold and flu medicines.",
    },
  };
}

function ibuprofenAdvice(i: GuideInput): { advice?: MedicineAdvice; block?: string; needWeight?: boolean } {
  if (i.ageMonths < 3) return { block: "Ibuprofen is not for babies under 3 months." };
  if (i.pregnant) return { block: "Ibuprofen is not used in pregnancy unless a doctor says so." };
  const blocked: string[] = [];
  if (i.conditions.includes("asthma")) blocked.push("asthma");
  if (i.conditions.includes("stomach_ulcer")) blocked.push("stomach ulcer or bleeding");
  if (i.conditions.includes("kidney")) blocked.push("kidney problems");
  if (i.conditions.includes("heart")) blocked.push("heart problems");
  if (i.conditions.includes("liver")) blocked.push("liver problems");
  if (i.conditions.includes("bleeding_disorder")) blocked.push("a bleeding problem");
  if (i.takingBloodThinner) blocked.push("a blood thinner");
  if (i.urgentFlags.includes("dehydration")) blocked.push("dehydration");
  if (hasAllergy(i, /ibuprofen|aspirin|nsaid|naproxen|diclofenac/)) blocked.push("a reaction to pain medicines like this");
  if (blocked.length) return { block: `Ibuprofen is not safe with: ${blocked.join(", ")}.` };
  if (i.ageYears < 12) {
    if (i.weightKg === undefined) return { needWeight: true };
    if (i.weightKg < 5) return { block: "Ibuprofen is not for babies under 5 kg." };
    const lo = round(5 * i.weightKg, 10);
    const hi = round(10 * i.weightKg, 10);
    return {
      advice: {
        name: "Ibuprofen",
        dose: `${lo} to ${hi} mg per dose`,
        measure: `${Math.round((lo / 20) * 2) / 2} to ${Math.round((hi / 20) * 2) / 2} mL of 100 mg per 5 mL liquid`,
        frequency: "Every 6 to 8 hours if needed, with food.",
        dailyLimit: "No more than 3 doses in 24 hours.",
        note: "Use only one ibuprofen product at a time. Stop and see a doctor if the fever or pain lasts more than 3 days.",
      },
    };
  }
  return {
    advice: {
      name: "Ibuprofen",
      dose: "200 to 400 mg per dose",
      measure: "Adult 200 mg tablets: one to two tablets",
      frequency: "Every 4 to 6 hours if needed, with food.",
      dailyLimit: "No more than 1200 mg in 24 hours without a doctor's direction.",
      note: "Stop after 3 days for fever or 10 days for pain, unless a doctor tells you otherwise.",
    },
  };
}

function firstAidSteps(i: GuideInput): string[] {
  switch (i.symptom) {
    case "fever":
      return ["Rest and drink water or oral rehydration salts often.", "Wear light clothing and keep the room cool.", "Check the temperature every 4 hours and write it down."];
    case "headache":
      return ["Rest in a quiet, dim room.", "Drink water, and eat something small if you have not eaten.", "Limit screens until it eases."];
    case "pain":
      return ["Rest the sore area and avoid heavy work.", "A cold or warm pack wrapped in cloth for 15 to 20 minutes can help.", "Keep moving gently when it feels comfortable."];
    case "minor_injury":
      return ["For a cut: wash with clean water, press with a clean cloth for 10 minutes, then cover.", "For a sprain: rest, cool with a wrapped pack for 15 to 20 minutes, raise the joint, and support it.", "For a bruise: cool with a wrapped pack and rest the area."];
    case "diarrhoea":
      return ["Take oral rehydration salts (ORS) as the sachet says, after each loose stool.", "Sip small amounts often. Keep eating normal food if you can.", "Wash hands with soap and water after using the toilet."];
    case "heartburn":
      return ["Eat smaller meals, and avoid lying down within 2 to 3 hours of eating.", "Raise the head of your bed if the burning is often at night.", "Avoid very spicy, fatty or fizzy foods for now."];
    case "cough":
      return ["Drink plenty of warm fluids.", "Rest your voice if your throat is sore.", "Honey in warm water helps a cough for children over 1 year and adults."];
    case "other":
      return ["Rest and keep drinking water.", "Write down what you feel and when it started so you can tell the doctor."];
  }
}

function seeDoctorList(i: GuideInput): string[] {
  const list = [
    "The fever lasts more than 3 days, or the pain is not better after 2 to 3 days.",
    "You get a new rash, a stiff neck, confusion, or you are much sleepier than usual.",
    "You have signs of dehydration: a very dry mouth, very little wee, or dizziness.",
    "You are not sure what to do, or you feel worried about your health.",
  ];
  if (i.symptom === "diarrhoea") list.unshift("Loose stools last more than 2 days, or there is blood in them.");
  if (i.symptom === "heartburn") list.unshift("The burning comes on with activity, sweating, or pain spreading to the arm or jaw. Get emergency help.");
  if (i.symptom === "minor_injury") list.unshift("The wound is deep, dirty, or will not stop bleeding, or the joint cannot take any weight.");
  return list;
}

function avoidList(i: GuideInput, med: MedicineAdvice | null): string[] {
  const list: string[] = [];
  if (med?.name === "Paracetamol") list.push("Do not take any other paracetamol or acetaminophen product at the same time.");
  if (med?.name === "Ibuprofen") {
    list.push("Take with food. Do not take aspirin, naproxen or another ibuprofen product too.");
    list.push("Stop and see a doctor if you notice black stools, vomiting blood, or swelling of the legs.");
  }
  if (i.symptom === "diarrhoea") list.push("Do not take anti-diarrhoea medicine without asking a pharmacist first.");
  if (i.symptom === "cough") list.push("Honey is not for babies under 1 year.");
  return list;
}

export function evaluateGuide(i: GuideInput): GuideResult {
  const bodyPartLabel = i.bodyPart ?? null;

  if (i.emergencyFlags.length > 0) {
    return {
      level: "emergency",
      headline: "Get emergency help now",
      steps: [EMERGENCY_TEXT],
      medicine: null,
      noMedicineReason: "Medicine is not the next step when there are emergency signs.",
      avoid: [],
      seeDoctorIf: [],
      missing: [],
      bodyPartLabel,
      disclaimer: DISCLAIMER,
    };
  }

  const urgent =
    (i.symptom === "fever" && i.ageMonths < 3) ||
    (i.symptom === "fever" && i.durationDays >= 3) ||
    (i.symptom === "diarrhoea" && i.ageMonths < 12) ||
    (i.symptom === "fever" && i.pregnant === true) ||
    (i.symptom === "minor_injury" && i.urgentFlags.includes("deep_wound")) ||
    (i.symptom === "minor_injury" && i.takingBloodThinner === true) ||
    (i.symptom === "other") ||
    i.urgentFlags.length > 0 ||
    i.ageMonths < 1;

  let medicine: MedicineAdvice | null = null;
  let noMedicineReason: string | null = null;
  let missing: GuideResult["missing"] = [];

  const needsPainReliever = i.symptom === "fever" || i.symptom === "headache" || i.symptom === "pain" || i.symptom === "minor_injury";

  if (needsPainReliever) {
    const p = paracetamolAdvice(i);
    if (p.needWeight) {
      missing = ["weightKg"];
    } else if (p.advice) {
      medicine = p.advice;
    } else {
      const ib = ibuprofenAdvice(i);
      if (ib.needWeight) {
        missing = ["weightKg"];
      } else if (ib.advice) {
        medicine = ib.advice;
      } else {
        noMedicineReason = `${p.block ?? "Paracetamol is not right for you."} ${ib.block ?? "Ibuprofen is not right for you either."} Please ask a pharmacist or doctor.`;
      }
    }
  } else if (i.symptom === "heartburn") {
    if (i.ageYears < 12) noMedicineReason = "Antacids are for adults and children 12 and over. Ask a pharmacist for a child.";
    else if (i.conditions.includes("kidney")) noMedicineReason = "Some antacids are not safe with kidney problems. Ask a pharmacist.";
    else medicine = {
      name: "Antacid (liquid or chewable)",
      dose: "As the pack says",
      measure: "Use the measure on the pack",
      frequency: "Only when needed, and not on an empty stomach.",
      dailyLimit: "Do not go over the pack's daily limit.",
      note: "Do not take it within 2 hours of other medicines unless a pharmacist says it is fine.",
    };
  } else if (i.symptom === "diarrhoea") {
    noMedicineReason = "Rehydration salts are the main treatment for loose stools, and they do not need a prescription.";
  } else {
    noMedicineReason = "For this, rest and self-care come first. Medicine is not needed in this app for it.";
  }

  if (missing.length) {
    return {
      level: urgent ? "see_doctor_today" : "start_here",
      headline: "We need your weight to work out a safe dose",
      steps: firstAidSteps(i),
      medicine: null,
      noMedicineReason: "Children's doses are worked out from weight. Add the weight to see the dose.",
      avoid: avoidList(i, null),
      seeDoctorIf: seeDoctorList(i),
      missing,
      bodyPartLabel,
      disclaimer: DISCLAIMER,
    };
  }

  const level: GuideLevel = urgent ? "see_doctor_today" : "start_here";
  const headline =
    level === "see_doctor_today"
      ? "See a doctor today. Start the first step below while you arrange it."
      : medicine
        ? "Start with this now. See a doctor if it does not get better."
        : "Start with these steps. See a doctor if it does not get better.";

  return {
    level,
    headline,
    steps: firstAidSteps(i),
    medicine,
    noMedicineReason,
    avoid: avoidList(i, medicine),
    seeDoctorIf: seeDoctorList(i),
    missing,
    bodyPartLabel,
    disclaimer: DISCLAIMER,
  };
}
