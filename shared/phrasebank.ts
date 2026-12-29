// Multilingual picture-board phrases. English is authoritative.
// Nigerian Pidgin phrases are drafted and need native-speaker review before clinical use.
export const PHRASES: Record<string, Record<string, string>> = {
  en: {},
  pcm: {
    pain: "Di pain dey do me.",
    dizzy: "Head dey turn me.",
    tired: "I di feel tire well well.",
    fever: "Body dey hot, I fit get fever.",
    scared: "I di fear or I di worry.",
    sad: "I don dey feel sad.",
    doctor: "I need make doctor see me.",
    medicine: "I need help with my medicine.",
    test: "Dem fit need do test for me.",
    toilet: "I need toilet.",
    water: "I need water.",
    sign: "I di use sign language. Abeg call interpreter or write for me.",
    write: "Abeg write for me. I no fit talk well now.",
    wheelchair: "I di use wheelchair. I need place wey no get step.",
    help: "I need help now. Abeg call person make e help me.",
    yes: "Yes.",
    no: "No.",
  },
};

export const LANG_OPTIONS = [
  { code: "en", label: "English" },
  { code: "pcm", label: "Nigerian Pidgin (draft, needs review)" },
] as const;

export function phraseFor(tileId: string, phrase: string, lang: string): string {
  return PHRASES[lang]?.[tileId] ?? phrase;
}
