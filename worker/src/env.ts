export interface Env {
  DB: D1Database;
  TOKEN_SECRET: string;
  AI?: Ai;
  ENVIRONMENT?: string;
  ASSETS: Fetcher;
}
