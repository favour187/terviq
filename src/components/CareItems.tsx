import { Badge } from "./ui";
import { dueLabel, MODULE_LABEL, type CareItem } from "../lib/careData";

export function CareList({ items, today, canEdit, onToggle, emptyText }: { items: CareItem[]; today: string; canEdit: boolean; onToggle: (item: CareItem) => void; emptyText: string }) {
  if (items.length === 0) return <p className="text-slate-800">{emptyText}</p>;
  return (
    <ul className="space-y-3">
      {items.map((it) => {
        const done = it.status === "done";
        return (
          <li key={it.id} className={`rounded-xl2 border p-4 ${done ? "border-navy-100 bg-navy-50" : "border-navy-100 bg-white"}`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={done ? "ok" : "neutral"}>{MODULE_LABEL[it.module]}</Badge>
                  <span className="text-sm font-semibold text-slate-800">{it.dueOn}</span>
                  <span className={`text-sm ${!done && it.dueOn < today ? "font-semibold text-red-700" : "text-slate-800"}`}>{done ? "Done" : dueLabel(today, it.dueOn)}</span>
                </div>
                <h3 className={`mt-1 font-semibold text-navy-800 ${done ? "line-through decoration-slate-500" : ""}`}>{it.title}</h3>
                {it.detail && <p className="mt-1 text-sm text-slate-800">{it.detail}</p>}
                {it.source && <p className="mt-1 text-xs text-slate-800">Source: {it.source}</p>}
              </div>
              {canEdit && (
                <button onClick={() => onToggle(it)} className="min-h-[44px] rounded-xl border-2 border-navy-100 bg-white px-4 font-semibold text-navy-800 hover:border-teal-600">
                  {done ? "Mark as not done" : "Mark as done"}
                </button>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
