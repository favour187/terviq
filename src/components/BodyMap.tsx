// Interactive body map. Regions are real buttons: keyboard and screen-reader accessible.
import { useState } from "react";
import { Button, Textarea, Field } from "./ui";

export interface BodyArea { region: string; side: "front" | "back"; note: string; }

const LABEL: Record<string, string> = {
  head: "Head", eyes: "Eyes", ears: "Ears", teeth: "Teeth / mouth", throat: "Throat / neck", chest: "Chest",
  abdomen: "Stomach / abdomen", back: "Back", left_arm: "Left arm", right_arm: "Right arm", left_leg: "Left leg", right_leg: "Right leg",
};

const FRONT: { id: string; shape: "circle" | "ellipse" | "rect" | "path"; attrs: Record<string, number | string> }[] = [
  { id: "head", shape: "circle", attrs: { cx: 100, cy: 42, r: 30 } },
  { id: "ears", shape: "ellipse", attrs: { cx: 68, cy: 44, rx: 7, ry: 10 } },
  { id: "eyes", shape: "rect", attrs: { x: 82, y: 36, width: 36, height: 9, rx: 4 } },
  { id: "teeth", shape: "rect", attrs: { x: 86, y: 54, width: 28, height: 8, rx: 3 } },
  { id: "throat", shape: "rect", attrs: { x: 88, y: 76, width: 24, height: 14, rx: 4 } },
  { id: "chest", shape: "path", attrs: { d: "M60 96 Q100 88 140 96 L146 178 H54 Z" } },
  { id: "abdomen", shape: "path", attrs: { d: "M56 180 H144 L140 232 H60 Z" } },
  { id: "right_arm", shape: "path", attrs: { d: "M52 98 L26 206 L42 212 L66 110 Z" } },
  { id: "left_arm", shape: "path", attrs: { d: "M148 98 L174 206 L158 212 L134 110 Z" } },
  { id: "left_leg", shape: "path", attrs: { d: "M104 236 L140 386 L118 392 L100 246 Z" } },
  { id: "right_leg", shape: "path", attrs: { d: "M96 236 L60 386 L82 392 L100 246 Z" } },
];

const BACK: typeof FRONT = [
  { id: "head", shape: "circle", attrs: { cx: 100, cy: 42, r: 30 } },
  { id: "throat", shape: "rect", attrs: { x: 88, y: 76, width: 24, height: 14, rx: 4 } },
  { id: "back", shape: "path", attrs: { d: "M60 96 Q100 88 140 96 L144 230 H56 Z" } },
  { id: "right_arm", shape: "path", attrs: { d: "M52 98 L26 206 L42 212 L66 110 Z" } },
  { id: "left_arm", shape: "path", attrs: { d: "M148 98 L174 206 L158 212 L134 110 Z" } },
  { id: "left_leg", shape: "path", attrs: { d: "M104 236 L140 386 L118 392 L100 246 Z" } },
  { id: "right_leg", shape: "path", attrs: { d: "M96 236 L60 386 L82 392 L100 246 Z" } },
];

export default function BodyMap({ value, onChange }: { value: BodyArea[]; onChange: (v: BodyArea[]) => void }) {
  const [side, setSide] = useState<"front" | "back">("front");
  const [pending, setPending] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const shapes = side === "front" ? FRONT : BACK;
  const marked = (id: string) => value.some((v) => v.region === id && v.side === side);

  function pick(id: string) {
    setPending(id);
    const existing = value.find((v) => v.region === id && v.side === side);
    setNote(existing?.note ?? "");
  }
  function save() {
    if (!pending) return;
    const rest = value.filter((v) => !(v.region === pending && v.side === side));
    onChange([...rest, { region: pending, side, note: note.trim() }]);
    setPending(null);
    setNote("");
  }
  function remove(v: BodyArea) {
    onChange(value.filter((x) => x !== v));
  }

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <div>
        <div className="mb-3 flex gap-2" role="group" aria-label="Choose body view">
          {(["front", "back"] as const).map((s) => (
            <button key={s} onClick={() => setSide(s)} aria-pressed={side === s} className={`min-h-[44px] rounded-xl px-4 font-semibold capitalize ${side === s ? "bg-navy-800 text-white" : "border-2 border-navy-100 bg-white text-navy-800"}`}>{s} view</button>
          ))}
        </div>
        <svg viewBox="0 0 200 400" className="mx-auto h-[360px] w-full max-w-[300px]" role="group" aria-label={`Body map, ${side} view. Select an area to mark it.`}>
          {shapes.map((s) => {
            const common = {
              key: s.id,
              tabIndex: 0,
              role: "button" as const,
              "aria-label": `${LABEL[s.id] ?? s.id} (${side} view)${marked(s.id) ? ", marked" : ""}`,
              "aria-pressed": marked(s.id),
              onClick: () => pick(s.id),
              onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(s.id); } },
              className: `cursor-pointer transition-colors duration-200 outline-none focus-visible:stroke-[4px] focus-visible:stroke-navy-800 ${marked(s.id) ? "fill-amber-300/90 stroke-amber-700" : "fill-teal-100 stroke-teal-700 hover:fill-teal-300"}`,
              strokeWidth: 2,
            };
            if (s.shape === "circle") return <circle {...common} {...(s.attrs as { cx: number; cy: number; r: number })} />;
            if (s.shape === "ellipse") return <ellipse {...common} {...(s.attrs as { cx: number; cy: number; rx: number; ry: number })} />;
            if (s.shape === "rect") return <rect {...common} {...(s.attrs as { x: number; y: number; width: number; height: number; rx: number })} />;
            return <path {...common} d={String(s.attrs.d)} />;
          })}
        </svg>
        <p className="mt-2 text-center text-sm text-slate-700">Select a highlighted area. Keyboard: Tab to move, Enter to select.</p>
      </div>
      <div className="space-y-4">
        {pending ? (
          <div className="rounded-xl2 border border-navy-100 bg-white p-4 shadow-card">
            <h3 className="text-lg font-semibold text-navy-800">{LABEL[pending] ?? pending} <span className="text-sm font-normal text-slate-600">({side} view)</span></h3>
            <div className="mt-3">
              <Field id="bm-note" label="Describe it in your own words (optional)" hint="For example: sharp pain when walking, started three days ago.">
                <Textarea id="bm-note" value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} />
              </Field>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button onClick={save}>Mark this area</Button>
              <Button variant="ghost" onClick={() => setPending(null)}>Cancel</Button>
            </div>
          </div>
        ) : <p className="rounded-xl bg-navy-50 p-4 text-slate-800">Select an area on the body to mark it. Marked areas are shown in the summary exactly as you chose them.</p>}
        <div>
          <h3 className="font-semibold text-navy-800">Marked areas ({value.length})</h3>
          {value.length === 0 ? <p className="text-slate-700">None yet.</p> : (
            <ul className="mt-2 space-y-2">
              {value.map((v) => (
                <li key={`${v.region}-${v.side}`} className="flex items-start justify-between gap-3 rounded-xl border border-navy-100 bg-white p-3">
                  <span><span className="font-semibold">{LABEL[v.region] ?? v.region}</span> <span className="text-sm text-slate-600">({v.side})</span>{v.note && <span className="block text-sm text-slate-800">{v.note}</span>}</span>
                  <button className="min-h-[40px] rounded-lg px-3 text-sm font-semibold text-red-800 hover:bg-red-50" onClick={() => remove(v)} aria-label={`Remove ${LABEL[v.region] ?? v.region} ${v.side}`}>Remove</button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
