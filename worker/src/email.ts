import type { Env } from "./env";
import { HttpError } from "./http";

// Transactional email through Resend. Needs RESEND_API_KEY and EMAIL_FROM secrets.
export const emailConfigured = (env: Env): boolean => Boolean(env.RESEND_API_KEY && env.EMAIL_FROM);

export async function sendEmail(env: Env, to: string, subject: string, text: string): Promise<void> {
  if (!emailConfigured(env)) {
    throw new HttpError(503, "email_not_configured", "Email is not set up for this site yet, so this step cannot be completed by email.");
  }
  let res: Response;
  try {
    res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${env.RESEND_API_KEY}` },
      body: JSON.stringify({ from: env.EMAIL_FROM, to: [to], subject, text }),
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    throw new HttpError(502, "email_unreachable", "We could not send the email right now. Try again in a moment.");
  }
  if (!res.ok) throw new HttpError(502, "email_failed", "We could not send the email right now. Try again later.");
}

export const appUrl = (env: Env): string => env.PUBLIC_APP_URL ?? "https://terviq.favprojects.workers.dev";
