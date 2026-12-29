import type { Env } from "./env";
import { SUMMARY_GUARDRAIL } from "../../shared/summary";

const FORBIDDEN = /\b(diagnos|prescri|dosage|dose\b|\bmg\b|treatment plan|you have|likely cause|cancer|infection|tablet|antibiotic)/i;

export interface AiResult { text: string; generatedBy: "ai-assisted" | "deterministic"; }

export async function geminiText(env: Env, system: string, user: string, maxTokens = 400): Promise<string | null> {
  if (!env.GEMINI_API_KEY) return null;
  const model = env.GEMINI_MODEL || "gemini-2.5-flash";
  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: "user", parts: [{ text: user }] }],
        generationConfig: { maxOutputTokens: maxTokens, temperature: 0.2 },
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
    const text = (data.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? "").join("").trim();
    return text || null;
  } catch {
    return null;
  }
}

export async function plainLanguageNarrative(env: Env, facts: string, fallback: string): Promise<AiResult> {
  const text = await geminiText(env, SUMMARY_GUARDRAIL, `Facts (rewrite only these): ${facts}`, 300);
  if (!text || text.length < 20 || text.length > 900 || FORBIDDEN.test(text)) return { text: fallback, generatedBy: "deterministic" };
  return { text, generatedBy: "ai-assisted" };
}

export async function guideIntro(env: Env, facts: string, fallback: string): Promise<AiResult> {
  const system =
    "You are a warm, plain-language assistant for a health access app in Nigeria. Write two short sentences, at about a 9-year-old reading level, that encourage the person to follow the steps shown. Do not use any numbers or digits. Do not name any medicine. Do not diagnose. Do not suggest doses or anything not in the facts.";
  const text = await geminiText(env, system, `Facts: ${facts}`, 200);
  if (!text || text.length < 20 || text.length > 300 || /\d/.test(text) || FORBIDDEN.test(text)) return { text: fallback, generatedBy: "deterministic" };
  return { text, generatedBy: "ai-assisted" };
}
