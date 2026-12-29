import { useState } from "react";
import Body3D from "./Body3D";
import { Button, Check, Field, Input, Select, Textarea } from "./ui";
import { partLabel } from "../../shared/anatomy";

export const SYMPTOM_OPTIONS = ["Fever or chills", "Nausea or vomiting", "Dizziness", "Shortness of breath", "Swelling", "Rash", "Bleeding", "Numbness or weakness", "Other"] as const;
export type Severity = "mild" | "moderate" | "severe";
export interface BodyArea {
  region: string;
  side: "front" | "back";
  note: string;
  severity?: Severity;
  durationDays?: number | null;
  symptoms?: string[];
}

export default function BodyAreas({ value, onChange, showModel = true }: { value: BodyArea[]; onChange: (v: BodyArea[]) => void; showModel?: boolean }) {
  const [selected, setSelected] = useState<string | null>(null);
  const [inside, setInside] = useState(false);
  const [note, setNote] = useState("");
  const [severity, setSeverity] = useState<Severity>("mild");
  const [duration, setDuration] = useState("");
  const [symptoms, setSymptoms] = useState<string[]>([]);

  function mark() {
    if (!selected) return;
    onChange([
      ...value.filter((v) => v.region !== selected),
      { region: selected, side: "front", note: note.trim(), severity, durationDays: duration ? Number(duration) : null, symptoms },
    ]);
    setNote(""); setSeverity("mild"); setDuration(""); setSymptoms([]); setSelected(null);
  }

  const existing = value.find((v) => v.region === selected);

  return (
    <div className="space-y-6">
      {showModel && <Body3D selected={selected} onSelect={(id) => { setSelected(id); const prev = value.find((v) => v.region === id); if (prev) { setNote(prev.note); setSeverity(prev.severity ?? "mild"); setDuration(prev.durationDays?.toString() ?? ""); setSymptoms(prev.symptoms ?? []); } }} showInside={inside} onShowInsideChange={setInside} />}
      {!showModel && <p className="rounded-xl bg-navy-50 p-4 text-navy-800">Low-bandwidth mode is on, so the 3D model is hidden. Choose areas from the list.</p>}
      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-xl2 border border-navy-100 bg-white p-5 shadow-card">
          {selected ? (
            <div className="space-y-4">
              <h3 className="text-lg font-semibold text-navy-800">{partLabel(selected)}{existing ? " (already marked: update below)" : ""}</h3>
              <Field id="bm-sev" label="How bad is it?">
                <Select id="bm-sev" value={severity} onChange={(e) => setSeverity(e.target.value as Severity)}>
                  <option value="mild">Mild: I can do my usual things</option>
                  <option value="moderate">Moderate: it limits some things</option>
                  <option value="severe">Severe: I cannot do my usual things</option>
                </Select>
              </Field>
              <Field id="bm-dur" label="How many days has it lasted?" hint="Use 0 if it started today.">
                <Input id="bm-dur" type="number" min={0} max={3650} value={duration} onChange={(e) => setDuration(e.target.value)} />
              </Field>
              <fieldset>
                <legend className="mb-2 font-semibold text-navy-800">Other symptoms at the same time</legend>
                <div className="grid gap-2 sm:grid-cols-2">
                  {SYMPTOM_OPTIONS.map((s) => (
                    <Check key={s} id={`sym-${SYMPTOM_OPTIONS.indexOf(s)}`} label={s} checked={symptoms.includes(s)} onChange={(v) => setSymptoms((cur) => (v ? [...cur, s] : cur.filter((x) => x !== s)))} />
                  ))}
                </div>
              </fieldset>
              <Field id="bm-note" label="Describe it in your own words (optional)" hint="For example: sharp pain when walking.">
                <Textarea id="bm-note" value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} />
              </Field>
              <div className="flex flex-wrap gap-2">
                <Button onClick={mark}>Save this area</Button>
                <Button variant="ghost" onClick={() => setSelected(null)}>Cancel</Button>
              </div>
            </div>
          ) : (
            <p className="text-slate-800">Choose one or more parts of the body. You can mark several areas. Each one keeps its own severity, duration and symptoms.</p>
          )}
        </div>
        <div>
          <h3 className="font-semibold text-navy-800">Marked areas ({value.length})</h3>
          {value.length === 0 ? <p className="text-slate-800">None yet.</p> : (
            <ul className="mt-2 space-y-2">
              {value.map((v) => (
                <li key={v.region} className="flex items-start justify-between gap-3 rounded-xl border border-navy-100 bg-white p-3">
                  <span>
                    <span className="font-semibold">{partLabel(v.region)}</span>
                    <span className="block text-sm text-slate-800">{[v.severity && `Severity: ${v.severity}`, v.durationDays != null && `${v.durationDays} day${v.durationDays === 1 ? "" : "s"}`, v.symptoms && v.symptoms.length > 0 && `With: ${v.symptoms.join(", ")}`].filter(Boolean).join(" · ")}</span>
                    {v.note && <span className="block text-sm text-slate-800">{v.note}</span>}
                  </span>
                  <button className="min-h-[40px] rounded-lg px-3 text-sm font-semibold text-red-700 hover:bg-red-50" onClick={() => onChange(value.filter((x) => x !== v))} aria-label={`Remove ${partLabel(v.region)}`}>Remove</button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
