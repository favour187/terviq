import { useState } from "react";
import Body3D from "./Body3D";
import { Button, Field, Textarea } from "./ui";
import { partLabel } from "../../shared/anatomy";

export interface BodyArea { region: string; side: "front" | "back"; note: string; }

export default function BodyAreas({ value, onChange }: { value: BodyArea[]; onChange: (v: BodyArea[]) => void }) {
  const [selected, setSelected] = useState<string | null>(null);
  const [inside, setInside] = useState(false);
  const [note, setNote] = useState("");

  function mark() {
    if (!selected) return;
    onChange([...value.filter((v) => v.region !== selected), { region: selected, side: "front", note: note.trim() }]);
    setNote("");
    setSelected(null);
  }

  return (
    <div className="space-y-6">
      <Body3D selected={selected} onSelect={setSelected} showInside={inside} onShowInsideChange={setInside} />
      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-xl2 border border-navy-100 bg-white p-5 shadow-card">
          {selected ? (
            <>
              <h3 className="text-lg font-semibold text-navy-800">{partLabel(selected)}</h3>
              <div className="mt-3">
                <Field id="bm-note" label="Describe it in your own words (optional)" hint="For example: sharp pain when walking, started three days ago.">
                  <Textarea id="bm-note" value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} />
                </Field>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button onClick={mark}>Mark this area</Button>
                <Button variant="ghost" onClick={() => setSelected(null)}>Cancel</Button>
              </div>
            </>
          ) : (
            <p className="text-slate-800">Choose a part of the body. Marked areas are shown in the summary exactly as you chose them.</p>
          )}
        </div>
        <div>
          <h3 className="font-semibold text-navy-800">Marked areas ({value.length})</h3>
          {value.length === 0 ? <p className="text-slate-700">None yet.</p> : (
            <ul className="mt-2 space-y-2">
              {value.map((v) => (
                <li key={v.region} className="flex items-start justify-between gap-3 rounded-xl border border-navy-100 bg-white p-3">
                  <span><span className="font-semibold">{partLabel(v.region)}</span>{v.note && <span className="block text-sm text-slate-800">{v.note}</span>}</span>
                  <button className="min-h-[40px] rounded-lg px-3 text-sm font-semibold text-red-800 hover:bg-red-50" onClick={() => onChange(value.filter((x) => x !== v))} aria-label={`Remove ${partLabel(v.region)}`}>Remove</button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
