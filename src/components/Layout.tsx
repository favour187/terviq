import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth, ROLE_LABEL } from "../lib/auth";
import { usePrefs } from "../lib/prefs";
import { cx } from "./ui";
import type { Role } from "../lib/types";
import type { ReactNode } from "react";

const NAV: Record<Role, { to: string; label: string }[]> = {
  patient: [
    { to: "/app", label: "Overview" },
    { to: "/app/discover", label: "Find Care" },
    { to: "/app/body", label: "3D Body Map" },
    { to: "/app/maternal", label: "Maternal & Child Health" },
    { to: "/app/prevention", label: "Prevention" },
    { to: "/app/passport", label: "Health Passport" },
    { to: "/app/care-plans", label: "My Care Plans" },
    { to: "/app/communicate", label: "Messages" },
    { to: "/app/settings", label: "Settings" },
  ],
  caregiver: [
    { to: "/app/caregiver", label: "My patients" },
    { to: "/app/discover", label: "Find Care" },
    { to: "/app/body", label: "3D Body Map" },
    { to: "/app/maternal", label: "Maternal & Child Health" },
    { to: "/app/prevention", label: "Prevention" },
    { to: "/app/care-plans", label: "My Care Plans" },
    { to: "/app/communicate", label: "Messages" },
    { to: "/app/settings", label: "Settings" },
  ],
  provider: [
    { to: "/app/provider", label: "Dashboard" },
    { to: "/app/equity", label: "Equity" },
  ],
  facility_admin: [
    { to: "/app/provider", label: "Dashboard" },
    { to: "/app/facility", label: "Facility profile" },
    { to: "/app/equity", label: "Equity" },
  ],
  platform_admin: [
    { to: "/app/admin", label: "Overview" },
    { to: "/app/equity", label: "Equity" },
  ],
};

function Logo({ small }: { small?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2 font-bold tracking-tight">
      <svg width={small ? 26 : 32} height={small ? 26 : 32} viewBox="0 0 64 64" aria-hidden="true">
        <rect width="64" height="64" rx="16" fill="#102A43" />
        <path d="M14 20h36v6H36v22h-8V26H14z" fill="#2A9D8F" />
      </svg>
      <span className="text-navy-800">Terviq</span>
    </span>
  );
}

function A11yBar() {
  const { prefs, setPrefs } = usePrefs();
  const btn = "min-h-[40px] min-w-[40px] rounded-lg border border-navy-100 bg-white px-2 text-sm font-semibold text-navy-800 hover:bg-navy-50";
  return (
    <div role="group" aria-label="Display settings" className="flex flex-wrap items-center gap-1.5">
      <button className={btn} aria-label="Smaller text" onClick={() => setPrefs({ textScale: prefs.textScale === 150 ? 130 : prefs.textScale === 130 ? 115 : 100 })}>A−</button>
      <button className={btn} aria-label="Larger text" onClick={() => setPrefs({ textScale: prefs.textScale === 100 ? 115 : prefs.textScale === 115 ? 130 : 150 })}>A+</button>
      <button className={btn} aria-pressed={prefs.highContrast} onClick={() => setPrefs({ highContrast: !prefs.highContrast })}>Contrast</button>
      <button className={btn} aria-pressed={prefs.reducedMotion} onClick={() => setPrefs({ reducedMotion: !prefs.reducedMotion })}>Less motion</button>
    </div>
  );
}

export default function Layout(): ReactNode {
  const { user, signOut } = useAuth();
  const nav = useNavigate();
  const items = user ? NAV[user.role] : [];
  return (
    <div className="min-h-screen bg-offwhite">
      <a href="#main" className="skip-link">Skip to main content</a>
      <header className="sticky top-0 z-40 border-b border-navy-100 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-3 md:px-6">
          <Link to={user ? "/app" : "/"} aria-label="Terviq home" className="rounded-lg focus-visible:outline-teal-600"><Logo /></Link>
          {user && (
            <span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800">{ROLE_LABEL[user.role]}</span>
          )}
          <div className="ml-auto hidden lg:block"><A11yBar /></div>
          {user ? (
            <button
              className="min-h-[44px] rounded-xl border-2 border-navy-800 px-4 text-sm font-semibold text-navy-800 hover:bg-navy-50"
              onClick={() => { signOut(); nav("/"); }}
            >
              Sign out
            </button>
          ) : (
            <Link to="/login" className="min-h-[44px] inline-flex items-center rounded-xl bg-navy-800 px-4 text-sm font-semibold text-white hover:bg-navy-700">Sign in</Link>
          )}
        </div>
        {user && (
          <nav aria-label="Main" className="border-t border-navy-100">
            <div className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4 md:px-6">
              {items.map((i) => (
                <NavLink
                  key={i.to}
                  to={i.to}
                  end={i.to === "/app" || i.to === "/app/provider" || i.to === "/app/admin" || i.to === "/app/caregiver"}
                  className={({ isActive }) => cx("whitespace-nowrap border-b-[3px] px-3 py-3 text-sm font-semibold transition-colors", isActive ? "border-teal-600 text-navy-800" : "border-transparent text-slate-700 hover:text-navy-800")}
                >
                  {i.label}
                </NavLink>
              ))}
            </div>
          </nav>
        )}
        <div className="border-b border-navy-100 bg-white px-4 py-2 lg:hidden"><A11yBar /></div>
      </header>
      <main id="main" tabIndex={-1} className="mx-auto max-w-7xl px-4 py-6 md:px-6 md:py-8">
        <Outlet />
      </main>
      <footer className="mt-12 border-t border-navy-100 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-6 text-sm text-slate-700 md:px-6">
          <p>Terviq helps organise information and find care. It does not diagnose or prescribe. Facility names and locations: © OpenStreetMap contributors (ODbL). People, referrals and demand figures are synthetic demonstration data.</p>
        </div>
      </footer>
    </div>
  );
}
