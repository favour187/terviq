import { PageHeader, Card, Check, Field, Select } from "../components/ui";
import { Settings as SettingsIcon } from "lucide-react";
import AccountSettings from "../components/AccountSettings";
import { usePrefs } from "../lib/prefs";
import { COUNTRIES, EMERGENCY_NUMBERS } from "../lib/careData";

const TIME_ZONES = [
  { id: "Africa/Lagos", label: "West Africa (Lagos, Abuja)" },
  { id: "Africa/Nairobi", label: "East Africa (Nairobi)" },
  { id: "Africa/Johannesburg", label: "South Africa" },
  { id: "Europe/London", label: "United Kingdom" },
  { id: "America/New_York", label: "US Eastern" },
  { id: "Asia/Kolkata", label: "India" },
  { id: "UTC", label: "UTC" },
];

export default function Settings() {
  const { prefs, setPrefs } = usePrefs();
  const em = EMERGENCY_NUMBERS[prefs.country] ?? EMERGENCY_NUMBERS.NG;
  return (
    <div className="space-y-6">
      <PageHeader icon={<SettingsIcon size={24} aria-hidden="true" />} eyebrow="Settings" title="Settings" subtitle="Your account, then the choices stored on this device that change how Terviq looks and loads." />
      <AccountSettings />
      <h2 className="text-xl font-bold text-navy-800">Display and accessibility</h2>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Display and access">
          <div className="space-y-4">
            <Field id="ts" label="Text size">
              <Select id="ts" value={prefs.textScale} onChange={(e) => setPrefs({ textScale: Number(e.target.value) as 100 | 115 | 130 | 150 })}>
                <option value={100}>Standard (100%)</option><option value={115}>Large (115%)</option><option value={130}>Larger (130%)</option><option value={150}>Largest (150%)</option>
              </Select>
            </Field>
            <Check id="hc" label="High contrast" checked={prefs.highContrast} onChange={(v) => setPrefs({ highContrast: v })} hint="Stronger borders and text colour." />
            <Check id="dk" label="Dark theme" checked={prefs.dark} onChange={(v) => setPrefs({ dark: v })} hint="Dark backgrounds with light text." />
            <Check id="rm" label="Reduce motion" checked={prefs.reducedMotion} onChange={(v) => setPrefs({ reducedMotion: v })} hint="Turns off animated transitions." />
            <Check id="lb" label="Low-bandwidth mode" checked={prefs.lowBandwidth} onChange={(v) => setPrefs({ lowBandwidth: v })} hint="Skips the 3D body model and its large files. Use the list of body areas instead." />
          </div>
        </Card>
        <Card title="Country, time zone and emergency number">
          <div className="space-y-4">
            <Field id="country" label="Country" hint="Shows the emergency number for your country.">
              <Select id="country" value={prefs.country} onChange={(e) => setPrefs({ country: e.target.value })}>
                {COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
              </Select>
            </Field>
            <Field id="tz" label="Time zone" hint="Used for every date and time in Terviq.">
              <Select id="tz" value={prefs.timeZone} onChange={(e) => setPrefs({ timeZone: e.target.value })}>
                {TIME_ZONES.map((z) => <option key={z.id} value={z.id}>{z.label}</option>)}
              </Select>
            </Field>
            <p className="rounded-xl bg-navy-50 p-4 text-navy-800"><strong>Emergency number: {em.numbers}.</strong> {em.note}</p>
            <p className="text-sm text-slate-800">Emergency numbers are listed from national public information. Confirm them with your local authority before relying on them.</p>
          </div>
        </Card>
      </div>
      <Card title="What Terviq does not change yet">
        <ul className="list-disc space-y-2 pl-5 text-slate-800">
          <li>Prices are in Nigerian naira. Other currencies are not yet supported.</li>
          <li>Height and weight are not collected, so metric and imperial units are not yet needed.</li>
          <li>Find care works in any country. Search a place, or use your location. Facility details come from OpenStreetMap and are marked as inferred until the facility confirms them.</li>
          <li>Screen labels are in English. Communicate offers phrase translations for patient messages; the rest of the interface is not translated yet.</li>
        </ul>
      </Card>
    </div>
  );
}
