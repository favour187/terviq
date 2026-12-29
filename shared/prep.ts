// Visit preparation: checklist, questions and plain-language process notes.
// Generic guidance only. It does not give medical advice.
import { SERVICES } from "./catalog";
import type { PatientProfileLike } from "./summary";

export interface PrepPlan {
  service: string;
  checklist: { id: string; text: string }[];
  questions: string[];
  process: { step: string; plain: string }[];
  disclaimer: string;
}

const QUESTIONS: Record<string, string[]> = {
  primary_care: ["What should I bring to my visit?", "How long will I usually wait?", "What happens if my symptoms get worse before the visit?"],
  maternal: ["Which antenatal tests are normally done at this visit?", "Can I bring a companion?", "Who do I contact between visits?"],
  paediatrics: ["What should I bring for my child?", "Is there a place for children to wait comfortably?", "Who should I call if my child gets worse?"],
  eye_care: ["Do I need to bring glasses or a previous prescription?", "Will my eyes be dilated, and will I need someone to travel home with me?", "What does the follow-up plan look like?"],
  dental: ["What will the first visit involve?", "What are the costs for the first visit?", "Is the surgery accessible for a wheelchair?"],
  mental_health: ["Who will I talk to, and how long is a session?", "Can I have an interpreter or written notes?", "How can I contact the service between sessions?"],
  diagnostics_lab: ["Do I need to fast or prepare before the test?", "When and how will I receive results?", "Is the test cost confirmed before I start?"],
  physiotherapy: ["How many sessions are usually needed?", "Is the clinic step-free?", "What exercises should I avoid until I am seen?"],
  ent: ["What should I bring to the visit?", "Is an interpreter available?", "What is the plan if I need a follow-up?"],
  emergency: ["Where is the entrance for emergency arrivals?", "Who can accompany me?", "What information should I give at the desk?"],
};

export function buildPrep(serviceCode: string, profile: PatientProfileLike | null, facilityName: string, budgetNgn?: number | null): PrepPlan {
  const svc = SERVICES.find((s) => s.code === serviceCode);
  const service = svc?.name ?? "Health service";
  const checklist: { id: string; text: string }[] = [
    { id: "id", text: "Bring a form of identification and any health card you have." },
    { id: "summary", text: "Show the Terviq health summary (or print it) to the reception and clinician." },
    { id: "phone", text: `Charge your phone and keep the facility number handy (${facilityName}).` },
    { id: "meds", text: "Bring a list of any medicines you take." },
  ];
  if (profile?.accessibility.wheelchair) checklist.push({ id: "step", text: "Ask whether the entrance and toilets are step-free. Plan transport with drop-off at the entrance." });
  if (profile?.accessibility.signLanguage) checklist.push({ id: "interp", text: "Request a sign language interpreter in advance, or bring written questions." });
  if (profile?.accessibility.needsCompanion || profile?.communication.preferred?.includes("picture_board")) checklist.push({ id: "board", text: "Bring the picture board or saved phrases on your phone." });
  if (profile?.accessibility.lowVision) checklist.push({ id: "large", text: "Ask for large-print forms or verbal instructions." });
  if (budgetNgn != null) checklist.push({ id: "cost", text: `Ask for the confirmed cost before you pay. Your budget is ₦${budgetNgn.toLocaleString()}.` });
  checklist.push({ id: "cost2", text: "Ask whether financial assistance or health insurance is accepted for this service." });

  return {
    service,
    checklist,
    questions: QUESTIONS[serviceCode] ?? ["What should I bring?", "How long will the visit take?"],
    process: [
      { step: "Arrival and registration", plain: "You tell the desk your name and reason for visit. Show your ID and this summary." },
      { step: "Triage or check-in", plain: "A nurse or assistant may ask some questions and check basic information." },
      { step: "See the clinician", plain: "You talk with the clinician. You can ask for an interpreter or written notes." },
      { step: "Tests or treatment plan", plain: "If tests are needed, staff explain what they are for and how results will be shared." },
      { step: "Payment and follow-up", plain: "Ask the cost, the follow-up date and what to do if symptoms change." },
    ],
    disclaimer: "General guidance from Terviq. It is not medical advice. Ask the facility about its own process.",
  };
}
