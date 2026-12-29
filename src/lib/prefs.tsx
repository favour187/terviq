import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export interface Prefs { textScale: 100 | 115 | 130 | 150; highContrast: boolean; reducedMotion: boolean; speechRate: number; lowBandwidth: boolean; country: string; dark: boolean; timeZone: string; }
const KEY = "terviq.prefs";
const DEFAULTS: Prefs = { textScale: 100, highContrast: false, reducedMotion: false, speechRate: 0.95, lowBandwidth: false, country: "NG", dark: false, timeZone: "Africa/Lagos" };

const Ctx = createContext<{ prefs: Prefs; setPrefs: (p: Partial<Prefs>) => void }>({ prefs: DEFAULTS, setPrefs: () => {} });

export function PrefsProvider({ children }: { children: ReactNode }) {
  const [prefs, setAll] = useState<Prefs>(() => {
    try { return { ...DEFAULTS, ...(JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<Prefs>) }; } catch { return DEFAULTS; }
  });
  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(prefs));
    const root = document.documentElement;
    root.style.fontSize = `${prefs.textScale}%`;
    root.classList.toggle("high-contrast", prefs.highContrast);
    root.classList.toggle("theme-dark", prefs.dark);
    root.style.colorScheme = prefs.dark ? "dark" : "light";
    root.classList.toggle("reduce-motion", prefs.reducedMotion || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
  }, [prefs]);
  return <Ctx.Provider value={{ prefs, setPrefs: (p) => setAll((cur) => ({ ...cur, ...p })) }}>{children}</Ctx.Provider>;
}

export const usePrefs = () => useContext(Ctx);
