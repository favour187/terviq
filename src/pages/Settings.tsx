import { PageHeader, Card, Check, Field, Select } from "../components/ui";
import { usePrefs } from "../lib/prefs";
import { COUNTRIES, EMERGENCY_NUMBERS } from "../lib/careData";

export default function Settings() {
  const { prefs, setPrefs } = usePrefs();
  const em = EMERGENCY_NUMBERS[prefs.country] ?? EMERGENCY_NUMBERS.NG;
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Settings" title="Settings" subtitle="These choices are stored on this device. They change how Terviq looks and loads." />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Display and access">
          <div className="space-y-4">
            <Field id="ts" label="Text size">
              <Select id="ts" value={prefs.textScale} onChange={(e) => setPrefs({ textScale: Number(e.target.value) as 100 | 115 | 130 | 150 })}>
                <option value={100}>Standard (100%)</option><option value={115}>Large (115%)</option><option value={130}>Larger (130%)</option><option value={150}>Largest (150%)</option>
              </Select>
            </Field>
            <Check id="hc" label="High contrast" checked={prefs.highContrast} onChange={(v) => setPrefs({ highContrast: v })} hint="Stronger borders and text colour." />
            <Check id="rm" label="Reduce motion" checked={prefs.reducedMotion} onChange={(v) => setPrefs({ reducedMotion: v })} hint="Turns off animated transitions." />
            <Check id="lb" label="Low-bandwidth mode" checked={prefs.lowBandwidth} onChange={(v) => setPrefs({ lowBandwidth: v })} hint="Skips the 3D body model and its large files. Use the list of body areas instead." />
          </div>
        </Card>
        <Card title="Country and emergency number">
          <div className="space-y-4">
            <Field id="country" label="Country" hint="Shows the emergency number for your country.">
              <Select id="country" value={prefs.country} onChange={(e) => setPrefs({ country: e.target.value })}>
                {COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
              </Select>
            </Field>
            <p className="rounded-xl bg-navy-50 p-4 text-navy-800"><strong>Emergency number: {em.numbers}.</strong> {em.note}</p>
            <p className="text-sm text-slate-800">Emergency numbers are listed from national public information. Confirm them with your local authority before relying on them.</p>
          </div>
        </Card>
      </div>
      <Card title="What Terviq does not change yet">
        <ul className="list-disc space-y-2 pl-5 text-slate-800">
          <li>Dates use the Africa/Lagos time zone. Other time zones are not yet supported.</li>
          <li>Prices are in Nigerian naira. Other currencies are not yet supported.</li>
          <li>Height and weight are not collected, so metric and imperial units are not yet needed.</li>
          <li>Facility data covers Abuja only. Other countries need their own facility data before Find Care can list them.</li>
          <li>Screen labels are in English. Communicate offers phrase translations for patient messages; the rest of the interface is not translated yet.</li>
        </ul>
      </Card>
    </div>
  );
}
