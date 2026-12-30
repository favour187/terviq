import type { ButtonHTMLAttributes, ReactNode, InputHTMLAttributes, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

type BtnVariant = "primary" | "secondary" | "ghost" | "danger" | "ai" | "outline";
export function Button({ variant = "primary", className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant }) {
  const v: Record<BtnVariant, string> = {
    primary: "bg-teal-600 text-white hover:bg-teal-700 focus-visible:outline-teal-800",
    secondary: "bg-navy-800 text-white hover:bg-navy-700",
    outline: "border-2 border-navy-800 text-navy-800 bg-white hover:bg-navy-50",
    ghost: "text-navy-800 hover:bg-navy-50",
    danger: "bg-red-700 text-white hover:bg-red-800",
    ai: "bg-ai-600 text-white hover:bg-ai-700 focus-visible:outline-ai-600",
  };
  return (
    <button
      {...p}
      className={cx(
        "inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-base font-semibold transition-colors duration-200 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
        v[variant],
        className,
      )}
    />
  );
}

export function Card({ children, className, title, id, icon }: { children: ReactNode; className?: string; title?: string; id?: string; icon?: ReactNode }) {
  return (
    <section id={id} aria-labelledby={title ? `${id ?? title}-h` : undefined} className={cx("rounded-2xl border border-navy-100 bg-white p-5 shadow-card md:p-6", className)}>
      {title && <h2 id={`${id ?? title}-h`} className="mb-4 flex items-center gap-2 text-lg font-semibold text-navy-800">{icon && <span className="text-teal-700">{icon}</span>}{title}</h2>}
      {children}
    </section>
  );
}

export function Badge({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "verified" | "estimate" | "inferred" | "ai" | "warn" | "ok" | "synthetic" }) {
  const t: Record<string, string> = {
    neutral: "bg-navy-50 text-navy-800 border-navy-100",
    verified: "bg-emerald-50 text-emerald-900 border-emerald-200",
    estimate: "bg-amber-50 text-amber-900 border-amber-200",
    inferred: "bg-slate-100 text-slate-800 border-slate-300 border-dashed",
    ai: "bg-ai-50 text-ai-600 border-ai-100",
    warn: "bg-red-50 text-red-900 border-red-200",
    ok: "bg-teal-50 text-teal-800 border-teal-200",
    synthetic: "bg-fuchsia-50 text-fuchsia-900 border-fuchsia-200",
  };
  return <span className={cx("inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold", t[tone])}>{children}</span>;
}

export function Field({ label, hint, error, children, id }: { label: string; hint?: string; error?: string | null; children: ReactNode; id: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold text-navy-800">{label}</label>
      {children}
      {hint && <p id={`${id}-hint`} className="text-sm text-slate-600">{hint}</p>}
      {error && <p id={`${id}-err`} role="alert" className="text-sm font-medium text-red-800">{error}</p>}
    </div>
  );
}

const inputCls = "min-h-[48px] w-full rounded-xl border-2 border-navy-100 bg-white px-4 py-2.5 text-base text-navy-800 placeholder:text-slate-500 focus:border-teal-600 focus:outline-none focus-visible:outline-[3px] focus-visible:outline-teal-600/40";
export const Input = (p: InputHTMLAttributes<HTMLInputElement>) => <input {...p} className={cx(inputCls, p.className)} />;
export const Select = (p: SelectHTMLAttributes<HTMLSelectElement>) => <select {...p} className={cx(inputCls, p.className)} />;
export const Textarea = (p: TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea {...p} className={cx(inputCls, "min-h-[96px]", p.className)} />;

export function Check({ id, label, checked, onChange, hint }: { id: string; label: string; checked: boolean; onChange: (v: boolean) => void; hint?: string }) {
  return (
    <label htmlFor={id} className="flex min-h-[48px] cursor-pointer items-start gap-3 rounded-xl border-2 border-navy-100 bg-white p-3 hover:border-teal-300">
      <input id={id} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-1 h-5 w-5 accent-teal-600" />
      <span>
        <span className="block font-semibold text-navy-800">{label}</span>
        {hint && <span className="block text-sm text-slate-600">{hint}</span>}
      </span>
    </label>
  );
}

export function Alert({ tone = "info", children }: { tone?: "info" | "warn" | "ok" | "error"; children: ReactNode }) {
  const t = { info: "bg-navy-50 border-navy-100 text-navy-800", warn: "bg-amber-50 border-amber-200 text-amber-950", ok: "bg-teal-50 border-teal-200 text-teal-900", error: "bg-red-50 border-red-200 text-red-900" }[tone];
  return <div role={tone === "error" ? "alert" : "status"} className={cx("rounded-xl border p-4 text-base", t)}>{children}</div>;
}

export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return (
    <div className="rounded-xl2 border border-navy-100 bg-white p-4 shadow-card">
      <p className="text-sm font-semibold text-slate-700">{label}</p>
      <p className="mt-1 text-3xl font-bold text-navy-800">{value}</p>
      {hint && <p className="mt-1 text-sm text-slate-600">{hint}</p>}
    </div>
  );
}

export function PageHeader({ title, subtitle, actions, eyebrow, icon }: { title: string; subtitle?: string; actions?: ReactNode; eyebrow?: string; icon?: ReactNode }) {
  return (
    <header className="mb-8 flex flex-col gap-4 rounded-2xl border border-navy-100 border-l-4 border-l-teal-600 bg-white p-5 shadow-card md:flex-row md:items-center md:justify-between md:p-6">
      <div className="flex min-w-0 items-start gap-4">
        {icon && <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-teal-50 text-teal-700">{icon}</span>}
        <div className="min-w-0">
          {eyebrow && <p className="text-xs font-bold uppercase tracking-wider text-teal-700">{eyebrow}</p>}
          <h1 className="mt-0.5 text-2xl font-bold leading-tight text-navy-800 md:text-3xl">{title}</h1>
          {subtitle && <p className="mt-2 max-w-3xl text-base text-slate-800 md:text-lg">{subtitle}</p>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-xl border border-dashed border-navy-100 bg-white p-6 text-center text-slate-700">{children}</p>;
}

export function Spinner({ label = "Loading" }: { label?: string }) {
  return <p role="status" className="p-6 text-slate-700"><span className="motion-safe:animate-pulse">{label}…</span></p>;
}

export function AiLabel({ children }: { children?: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-ai-50 px-3 py-1 text-xs font-semibold text-ai-600">
      <span aria-hidden="true">✦</span> {children ?? "AI-assisted suggestion. Not verified clinical information."}
    </span>
  );
}
