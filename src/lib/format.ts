export const naira = (n: number) => `₦${n.toLocaleString("en-NG")}`;
export const dateLagos = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString("en-GB", { timeZone: "Africa/Lagos", day: "numeric", month: "short", year: "numeric" }) : "Not set");
export const dateTimeLagos = (iso?: string | null) => (iso ? new Date(iso).toLocaleString("en-GB", { timeZone: "Africa/Lagos", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "");
export const labelize = (s: string) => s.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
