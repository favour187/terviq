export interface Env {
  DB: D1Database;
  TOKEN_SECRET: string;
  GEMINI_API_KEY?: string;
  GOOGLE_PLACES_API_KEY?: string;
  RESEND_API_KEY?: string;
  EMAIL_FROM?: string;
  PUBLIC_APP_URL?: string;
  GEMINI_MODEL?: string;
  ENVIRONMENT?: string;
  ASSETS: Fetcher;
}
