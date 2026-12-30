export const SERVICES: { code: string; name: string; category: string; plain: string }[] = [
  { code: "primary_care", name: "General / primary care", category: "Primary care", plain: "Check-up or sick visit" },
  { code: "maternal", name: "Maternal & antenatal care", category: "Women's health", plain: "Pregnancy care" },
  { code: "paediatrics", name: "Child health (paediatrics)", category: "Children", plain: "Child is unwell" },
  { code: "eye_care", name: "Eye care", category: "Specialist", plain: "Eyes or vision" },
  { code: "dental", name: "Dental care", category: "Specialist", plain: "Teeth or mouth" },
  { code: "mental_health", name: "Mental health", category: "Mental health", plain: "Feeling stressed or sad" },
  { code: "diagnostics_lab", name: "Laboratory & diagnostics", category: "Diagnostics", plain: "Blood test or scan" },
  { code: "physiotherapy", name: "Physiotherapy & rehabilitation", category: "Rehabilitation", plain: "Pain, movement, exercise" },
  { code: "ent", name: "Ear, nose & throat", category: "Specialist", plain: "Ears, nose or throat" },
  { code: "emergency", name: "Emergency care", category: "Emergency", plain: "Urgent help now" },
];

export const LANGUAGE_NAMES: Record<string, string> = {
  en: "English",
  pcm: "Nigerian Pidgin",
  ha: "Hausa",
  ig: "Igbo",
  yo: "Yoruba",
  fr: "French",
  nsl: "Nigerian Sign Language",
};

export const BODY_REGIONS: { id: string; label: string }[] = [
  { id: "head", label: "Head" },
  { id: "eyes", label: "Eyes" },
  { id: "ears", label: "Ears" },
  { id: "throat", label: "Throat / neck" },
  { id: "chest", label: "Chest" },
  { id: "abdomen", label: "Stomach / abdomen" },
  { id: "back", label: "Back" },
  { id: "left_arm", label: "Left arm" },
  { id: "right_arm", label: "Right arm" },
  { id: "pelvis", label: "Hips / groin" },
  { id: "left_hand", label: "Left hand" },
  { id: "right_hand", label: "Right hand" },
  { id: "left_leg", label: "Left leg" },
  { id: "right_leg", label: "Right leg" },
  { id: "left_foot", label: "Left foot" },
  { id: "right_foot", label: "Right foot" },
  { id: "teeth", label: "Teeth / mouth" },
  { id: "brain", label: "Brain" },
  { id: "heart", label: "Heart" },
  { id: "lungs", label: "Lungs" },
  { id: "liver", label: "Liver" },
  { id: "stomach", label: "Stomach" },
  { id: "kidneys", label: "Kidneys" },
  { id: "intestines", label: "Intestines" },
];

export const PICTURE_BOARD: { id: string; label: string; emoji: string; phrase: string; group: "need" | "feel" | "help" }[] = [
  { id: "pain", label: "Pain", emoji: "😣", phrase: "I am in pain.", group: "feel" },
  { id: "dizzy", label: "Dizzy", emoji: "😵", phrase: "I feel dizzy.", group: "feel" },
  { id: "tired", label: "Tired", emoji: "😴", phrase: "I feel very tired.", group: "feel" },
  { id: "fever", label: "Hot / fever", emoji: "🤒", phrase: "I feel hot and I may have a fever.", group: "feel" },
  { id: "scared", label: "Scared", emoji: "😰", phrase: "I feel scared or anxious.", group: "feel" },
  { id: "sad", label: "Sad", emoji: "😔", phrase: "I have been feeling sad.", group: "feel" },
  { id: "doctor", label: "Doctor", emoji: "🩺", phrase: "I need to see a doctor.", group: "need" },
  { id: "medicine", label: "Medicine", emoji: "💊", phrase: "I need help with my medicine.", group: "need" },
  { id: "test", label: "Blood test", emoji: "🧪", phrase: "I may need a test.", group: "need" },
  { id: "toilet", label: "Toilet", emoji: "🚻", phrase: "I need the toilet.", group: "need" },
  { id: "water", label: "Water", emoji: "💧", phrase: "I need water.", group: "need" },
  { id: "sign", label: "Sign language", emoji: "🤟", phrase: "I use sign language. Please call my interpreter or write to me.", group: "help" },
  { id: "write", label: "Write it", emoji: "✍️", phrase: "Please write to me. I cannot speak clearly right now.", group: "help" },
  { id: "wheelchair", label: "Wheelchair", emoji: "♿", phrase: "I use a wheelchair. I need step-free access.", group: "help" },
  { id: "help", label: "Help", emoji: "🆘", phrase: "I need help now. Please call someone to assist me.", group: "help" },
  { id: "yes", label: "Yes", emoji: "👍", phrase: "Yes.", group: "help" },
  { id: "no", label: "No", emoji: "👎", phrase: "No.", group: "help" },
];

export const CONCERN_FOR_TILE: Record<string, string> = {
  pain: "Reports pain", dizzy: "Reports dizziness", tired: "Reports fatigue", fever: "Reports feeling hot / possible fever",
  scared: "Reports anxiety", sad: "Reports low mood", doctor: "Requests a doctor's review", medicine: "Requests help with medicine",
  test: "Anticipates a test", toilet: "Needs toilet access", water: "Needs water", sign: "Uses sign language",
  write: "Prefers written communication", wheelchair: "Uses a wheelchair", help: "Requests immediate help", yes: "", no: "",
};

export const DISCLAIMER =
  "Terviq organises what the patient has shared. It does not diagnose or prescribe. A healthcare professional must review all information.";
