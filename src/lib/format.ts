export const naira = (n: number) => `₦${n.toLocaleString("en-NG")}`;

const TZ_KEY = "terviq.prefs";
export function currentTimeZone(): string {
  try {
    const p = JSON.parse(localStorage.getItem(TZ_KEY) ?? "{}") as { timeZone?: string };
    return p.timeZone ?? "Africa/Lagos";
  } catch {
    return "Africa/Lagos";
  }
}

export const dateLagos = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString("en-GB", { timeZone: currentTimeZone(), day: "numeric", month: "short", year: "numeric" }) : "Not set");
export const dateTimeLagos = (iso?: string | null) => (iso ? new Date(iso).toLocaleString("en-GB", { timeZone: currentTimeZone(), day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "");
export const labelize = (s: string) => s.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
