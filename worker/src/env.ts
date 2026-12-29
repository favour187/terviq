export interface Env {
  DB: D1Database;
  /** HMAC secret for session tokens. Set with `wrangler secret put TOKEN_SECRET`. */
  TOKEN_SECRET: string;
  /** Optional Cloudflare Workers AI binding. When absent, deterministic fallbacks are used. */
  AI?: Ai;
  ENVIRONMENT?: string;
  ASSETS: Fetcher;
}
