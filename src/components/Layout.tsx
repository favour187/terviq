import { useState, type ReactNode } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { Accessibility, BarChart3, Baby, ClipboardList, Heart, Home, IdCard, LogOut, Map as MapIcon, MessageSquare, MoreHorizontal, Moon, Search, Settings, ShieldCheck, Stethoscope, Sun, Users, X, type LucideIcon } from "lucide-react";
import { useAuth, ROLE_LABEL } from "../lib/auth";
import { usePrefs } from "../lib/prefs";
import { cx } from "./ui";
import type { Role } from "../lib/types";

interface NavItem { to: string; label: string; icon: LucideIcon; end?: boolean }

const NAV: Record<Role, NavItem[]> = {
  patient: [
    { to: "/app", label: "Overview", icon: Home, end: true },
    { to: "/app/discover", label: "Find Care", icon: Search },
    { to: "/app/body", label: "3D Body Map", icon: Accessibility },
    { to: "/app/maternal", label: "Maternal & Child Health", icon: Baby },
    { to: "/app/prevention", label: "Prevention", icon: ShieldCheck },
    { to: "/app/passport", label: "Health Passport", icon: IdCard },
    { to: "/app/care-plans", label: "My Care Plans", icon: ClipboardList },
    { to: "/app/communicate", label: "Messages", icon: MessageSquare },
    { to: "/app/settings", label: "Settings", icon: Settings },
  ],
  caregiver: [
    { to: "/app/caregiver", label: "My patients", icon: Users, end: true },
    { to: "/app/discover", label: "Find Care", icon: Search },
    { to: "/app/body", label: "3D Body Map", icon: Accessibility },
    { to: "/app/maternal", label: "Maternal & Child Health", icon: Baby },
    { to: "/app/prevention", label: "Prevention", icon: ShieldCheck },
    { to: "/app/care-plans", label: "My Care Plans", icon: ClipboardList },
    { to: "/app/communicate", label: "Messages", icon: MessageSquare },
    { to: "/app/settings", label: "Settings", icon: Settings },
  ],
  provider: [
    { to: "/app/provider", label: "Dashboard", icon: Stethoscope, end: true },
    { to: "/app/equity", label: "Equity", icon: BarChart3 },
  ],
  facility_admin: [
    { to: "/app/provider", label: "Dashboard", icon: Stethoscope, end: true },
    { to: "/app/facility", label: "Facility profile", icon: MapIcon },
    { to: "/app/equity", label: "Equity", icon: BarChart3 },
  ],
  platform_admin: [
    { to: "/app/admin", label: "Overview", icon: Home, end: true },
    { to: "/app/equity", label: "Equity", icon: BarChart3 },
  ],
};

const MOBILE_PRIMARY = 4;

function Logo() {
  return (
    <span className="flex items-center gap-2.5">
      <span aria-hidden="true" className="grid h-9 w-9 place-items-center rounded-xl bg-navy-800 text-white"><Heart size={18} strokeWidth={2.4} /></span>
      <span className="text-lg font-bold tracking-tight text-navy-800">Terviq</span>
    </span>
  );
}

function DisplayControls({ compact = false }: { compact?: boolean }) {
  const { prefs, setPrefs } = usePrefs();
  const btn = "min-h-[40px] min-w-[40px] rounded-lg border border-navy-100 bg-white px-2 text-sm font-semibold text-navy-800 hover:bg-navy-50";
  return (
    <div role="group" aria-label="Display settings" className={cx("flex flex-wrap items-center gap-1.5", compact && "flex-col items-stretch")}>
      <button className={btn} aria-label="Smaller text" onClick={() => setPrefs({ textScale: prefs.textScale === 150 ? 130 : prefs.textScale === 130 ? 115 : 100 })}>A−</button>
      <button className={btn} aria-label="Larger text" onClick={() => setPrefs({ textScale: prefs.textScale === 100 ? 115 : prefs.textScale === 115 ? 130 : 150 })}>A+</button>
      <button className={btn} aria-pressed={prefs.highContrast} onClick={() => setPrefs({ highContrast: !prefs.highContrast })}>Contrast</button>
      <button className={btn} aria-pressed={prefs.reducedMotion} onClick={() => setPrefs({ reducedMotion: !prefs.reducedMotion })}>Less motion</button>
      <button className={btn} aria-pressed={prefs.dark} onClick={() => setPrefs({ dark: !prefs.dark })}>
        <span className="inline-flex items-center gap-1.5">{prefs.dark ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}{prefs.dark ? "Light" : "Dark"}</span>
      </button>
    </div>
  );
}

function NavList({ items, onNavigate }: { items: NavItem[]; onNavigate?: () => void }) {
  return (
    <ul className="space-y-1">
      {items.map((i) => (
        <li key={i.to}>
          <NavLink
            to={i.to}
            end={i.end}
            onClick={onNavigate}
            className={({ isActive }) => cx(
              "flex min-h-[44px] items-center gap-3 rounded-xl px-3 text-sm font-semibold transition-colors duration-200",
              isActive ? "bg-teal-50 text-teal-800 shadow-[inset_3px_0_0_0_#087F78]" : "text-navy-800 hover:bg-navy-50",
            )}
          >
            <i.icon size={20} strokeWidth={2} aria-hidden={true} />
            <span>{i.label}</span>
          </NavLink>
        </li>
      ))}
    </ul>
  );
}

export default function Layout(): ReactNode {
  const { user, signOut } = useAuth();
  const nav = useNavigate();
  const location = useLocation();
  const [sheet, setSheet] = useState(false);
  const items = user ? NAV[user.role] : [];
  const primary = items.slice(0, MOBILE_PRIMARY);
  const overflow = items.slice(MOBILE_PRIMARY);
  const onMoreActive = overflow.some((i) => location.pathname === i.to || location.pathname.startsWith(`${i.to}/`));

  function leave() {
    signOut();
    nav("/");
  }

  return (
    <div className="min-h-screen bg-offwhite text-navy-800">
      <a href="#main" className="skip-link">Skip to main content</a>

      {user && (
        <aside aria-label="Sidebar" className="fixed inset-y-0 left-0 hidden w-64 flex-col border-r border-navy-100 bg-white lg:flex">
          <div className="px-5 pb-4 pt-6"><Link to="/app" aria-label="Terviq home" className="inline-flex min-h-[44px] items-center rounded-lg focus-visible:outline-teal-600"><Logo /></Link></div>
          <div className="px-5 pb-4"><span className="inline-flex rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800">{ROLE_LABEL[user.role]}</span></div>
          <nav aria-label="Main" className="flex-1 overflow-y-auto px-3"><NavList items={items} /></nav>
          <div className="space-y-3 border-t border-navy-100 p-4">
            <p className="truncate px-1 text-sm text-slate-800" title={user.name}>{user.name.replace(/ \(.*\)$/, "")}</p>
            <button onClick={leave} className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border-2 border-navy-800 px-4 text-sm font-semibold text-navy-800 hover:bg-navy-50">
              <LogOut size={18} aria-hidden="true" /> Sign out
            </button>
          </div>
        </aside>
      )}

      <div className={cx("flex min-h-screen flex-col", user && "lg:pl-64")}>
        <header className="sticky top-0 z-30 border-b border-navy-100 bg-white/95 backdrop-blur">
          <div className="flex items-center gap-3 px-4 py-3 md:px-8">
            {!user && <Link to="/" aria-label="Terviq home" className="inline-flex min-h-[44px] items-center rounded-lg focus-visible:outline-teal-600"><Logo /></Link>}
            {user && <Link to="/app" aria-label="Terviq home" className="inline-flex min-h-[44px] items-center rounded-lg focus-visible:outline-teal-600 lg:hidden"><Logo /></Link>}
            <div className="ml-auto flex items-center gap-2">
              {user && <div className="hidden xl:block"><DisplayControls /></div>}
              {user ? (
                <button onClick={leave} className="min-h-[44px] rounded-xl border-2 border-navy-800 px-4 text-sm font-semibold text-navy-800 hover:bg-navy-50 lg:hidden">Sign out</button>
              ) : (
                <Link to="/login" className="inline-flex min-h-[44px] items-center rounded-xl bg-navy-800 px-4 text-sm font-semibold text-white hover:bg-navy-700">Sign in</Link>
              )}
            </div>
          </div>
        </header>

        <main id="main" tabIndex={-1} className={cx("mx-auto w-full max-w-6xl flex-1 px-4 py-6 md:px-8 md:py-8", user && "pb-28 lg:pb-10")}>
          <Outlet />
        </main>

        <footer className="border-t border-navy-100 bg-white">
          <div className={cx("mx-auto max-w-6xl px-4 py-6 text-sm text-slate-800 md:px-8", user && "pb-24 lg:pb-6")}>
            <p>Terviq helps organise information and find care. It does not diagnose or prescribe. Facility names and locations: © OpenStreetMap contributors (ODbL). People, referrals and demand figures are synthetic demonstration data.</p>
          </div>
        </footer>
      </div>

      {user && (
        <nav aria-label="Main mobile" className="fixed inset-x-0 bottom-0 z-40 border-t border-navy-100 bg-white pb-[env(safe-area-inset-bottom)] lg:hidden">
          <ul className="mx-auto grid max-w-lg grid-cols-5">
            {primary.map((i) => (
              <li key={i.to}>
                <NavLink to={i.to} end={i.end} className={({ isActive }) => cx("flex min-h-[60px] flex-col items-center justify-center gap-1 px-1 text-[11px] font-semibold", isActive ? "text-teal-700" : "text-slate-800")}>
                  {({ isActive }) => (<><i.icon size={22} strokeWidth={isActive ? 2.4 : 2} aria-hidden={true} /><span className="max-w-full truncate">{i.label}</span></>)}
                </NavLink>
              </li>
            ))}
            <li>
              <button onClick={() => setSheet(true)} aria-expanded={sheet} className={cx("flex min-h-[60px] w-full flex-col items-center justify-center gap-1 px-1 text-[11px] font-semibold", onMoreActive ? "text-teal-700" : "text-slate-800")}>
                <MoreHorizontal size={22} aria-hidden="true" /><span>More</span>
              </button>
            </li>
          </ul>
        </nav>
      )}

      {user && sheet && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="More pages">
          <button className="absolute inset-0 bg-navy-900/40" aria-label="Close menu" onClick={() => setSheet(false)} />
          <div className="absolute inset-x-0 bottom-0 max-h-[80vh] overflow-y-auto rounded-t-2xl bg-white p-5 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-navy-800">All pages</h2>
              <button onClick={() => setSheet(false)} className="grid h-11 w-11 place-items-center rounded-xl hover:bg-navy-50" aria-label="Close"><X size={20} aria-hidden="true" /></button>
            </div>
            <NavList items={items} onNavigate={() => setSheet(false)} />
            <div className="mt-6 border-t border-navy-100 pt-4"><DisplayControls compact /></div>
            <button onClick={leave} className="mt-4 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border-2 border-navy-800 px-4 font-semibold text-navy-800"><LogOut size={18} aria-hidden="true" /> Sign out</button>
          </div>
        </div>
      )}
    </div>
  );
}
