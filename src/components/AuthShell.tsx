import type { ReactNode } from "react";
import { Link } from "react-router-dom";

export default function AuthShell({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="min-h-screen bg-offwhite">
      <div className="mx-auto max-w-xl px-4 py-10 md:px-6 md:py-16">
        <Link to="/login" className="inline-flex min-h-[44px] items-center text-sm font-semibold text-teal-700 underline-offset-2 hover:underline">← Back to sign in</Link>
        <h1 className="mt-4 text-3xl font-bold text-navy-800">{title}</h1>
        <div className="mt-6 space-y-5 rounded-xl2 border border-navy-100 bg-white p-6 shadow-card">{children}</div>
        <p className="mt-6 text-sm text-slate-700"><Link to="/privacy" className="font-semibold text-teal-700 underline">Privacy</Link> · <Link to="/terms" className="font-semibold text-teal-700 underline">Terms</Link></p>
      </div>
    </div>
  );
}
