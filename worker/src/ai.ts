// Optional Cloudflare Workers AI. Every use has a deterministic fallback, and every
// AI output is labelled as AI-assisted. Output is checked before it is accepted.
import type { Env } from "./env";
import { SUMMARY_GUARDRAIL } from "../../shared/summary";

const MODEL = "@cf/meta/llama-3.1-8b-instruct";
const FORBIDDEN = /\b(diagnos|prescri|dosage|mg\b|treatment plan|you have|likely cause|cancer|infection|tablet)/i;

export interface AiResult { text: string; generatedBy: "ai-assisted" | "deterministic"; }

/** Ask the model for a plain-language rewrite of supplied facts. Falls back on any problem. */
export async function plainLanguageNarrative(env: Env, facts: string, fallback: string): Promise<AiResult> {
  if (!env.AI) return { text: fallback, generatedBy: "deterministic" };
  try {
    const res = (await env.AI.run(MODEL, {
      messages: [
        { role: "system", content: SUMMARY_GUARDRAIL },
        { role: "user", content: `Facts (rewrite only these): ${facts}` },
      ],
      max_tokens: 160,
    })) as { response?: string };
    const text = (res.response ?? "").trim();
    if (text.length < 20 || text.length > 900 || FORBIDDEN.test(text)) return { text: fallback, generatedBy: "deterministic" };
    return { text, generatedBy: "ai-assisted" };
  } catch {
    return { text: fallback, generatedBy: "deterministic" };
  }
}
