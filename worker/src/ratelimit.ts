import type { Env } from "./env";
import { HttpError } from "./http";

// Fixed-window limit kept in D1. Throws 429 when the key has used up `max` requests in `windowS` seconds.
export async function rateLimit(env: Env, key: string, max: number, windowS: number): Promise<void> {
  const now = Math.floor(Date.now() / 1000);
  const start = now - (now % windowS);
  const row = await env.DB.prepare(
    `INSERT INTO rate_limits (key, count, window_start) VALUES (?, 1, ?)
     ON CONFLICT(key) DO UPDATE SET
       count = CASE WHEN rate_limits.window_start < ? THEN 1 ELSE rate_limits.count + 1 END,
       window_start = CASE WHEN rate_limits.window_start < ? THEN ? ELSE rate_limits.window_start END
     RETURNING count`,
  ).bind(key, start, start, start, start).first<{ count: number }>();
  if ((row?.count ?? 0) > max) {
    throw new HttpError(429, "rate_limited", "Too many attempts. Wait a few minutes and try again.");
  }
}

export function clientIp(req: Request): string {
  return req.headers.get("cf-connecting-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
}
