// Small HTTP helpers: JSON responses, typed errors, body validation.

export class HttpError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

export const json = (data: unknown, status = 200, headers: Record<string, string> = {}): Response =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers },
  });

export const errorResponse = (e: unknown): Response => {
  if (e instanceof HttpError) return json({ error: { code: e.code, message: e.message } }, e.status);
  console.error("unhandled", e instanceof Error ? e.message : "unknown");
  return json({ error: { code: "internal", message: "Something went wrong. Please try again." } }, 500);
};

export async function readJson<T = Record<string, unknown>>(req: Request, maxBytes = 64_000): Promise<T> {
  const len = Number(req.headers.get("content-length") ?? 0);
  if (len > maxBytes) throw new HttpError(413, "too_large", "Request body is too large.");
  let data: unknown;
  try {
    data = await req.json();
  } catch {
    throw new HttpError(400, "bad_json", "Request body must be valid JSON.");
  }
  if (typeof data !== "object" || data === null || Array.isArray(data)) {
    throw new HttpError(400, "bad_body", "Request body must be a JSON object.");
  }
  return data as T;
}

export const str = (v: unknown, field: string, max = 200, required = true): string => {
  if (v === undefined || v === null || v === "") {
    if (required) throw new HttpError(422, "validation", `${field} is required.`);
    return "";
  }
  if (typeof v !== "string") throw new HttpError(422, "validation", `${field} must be text.`);
  const t = v.trim();
  if (t.length > max) throw new HttpError(422, "validation", `${field} must be ${max} characters or fewer.`);
  return t;
};

export const num = (v: unknown, field: string, min: number, max: number, required = true): number | null => {
  if (v === undefined || v === null || v === "") {
    if (required) throw new HttpError(422, "validation", `${field} is required.`);
    return null;
  }
  const n = Number(v);
  if (!Number.isFinite(n) || n < min || n > max) throw new HttpError(422, "validation", `${field} must be between ${min} and ${max}.`);
  return n;
};

export const oneOf = <T extends string>(v: unknown, field: string, allowed: readonly T[]): T => {
  if (typeof v !== "string" || !allowed.includes(v as T)) throw new HttpError(422, "validation", `${field} must be one of: ${allowed.join(", ")}.`);
  return v as T;
};

export const isoDate = (v: unknown, field: string): string => {
  const s = str(v, field, 40);
  if (Number.isNaN(Date.parse(s))) throw new HttpError(422, "validation", `${field} must be a valid date.`);
  return s;
};
