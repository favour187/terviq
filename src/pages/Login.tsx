import { useEffect, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth, ROLE_HOME, ROLE_LABEL } from "../lib/auth";
import { api, ApiError } from "../lib/api";
import { Alert, Button, Field, Input, Badge } from "../components/ui";

interface Demo { email: string; role: string; name: string; note: string; }

export default function Login() {
  const { signIn, user } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [demos, setDemos] = useState<Demo[]>([]);
  const from = (loc.state as { from?: string } | null)?.from;

  useEffect(() => {
    api<{ accounts: Demo[] }>("/api/demo/accounts").then((r) => setDemos(r.accounts)).catch(() => setDemos([]));
  }, []);
  useEffect(() => { if (user) nav(from ?? ROLE_HOME[user.role], { replace: true }); }, [user, from, nav]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!email.includes("@")) return setError("Enter the email address on your account.");
    if (!password) return setError("Enter your password.");
    setBusy(true);
    try {
      const u = await signIn(email, password);
      nav(from ?? ROLE_HOME[u.role], { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Sign-in failed. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-offwhite">
      <div className="mx-auto grid max-w-5xl gap-8 px-4 py-10 md:grid-cols-2 md:px-6 md:py-16">
        <div>
          <Link to="/" className="text-sm font-semibold text-teal-700 underline-offset-2 hover:underline">← Back to Terviq</Link>
          <h1 className="mt-4 text-3xl font-bold text-navy-800">Sign in</h1>
          <p className="mt-2 text-lg text-slate-700">New to Terviq? <Link to="/signup" className="font-semibold text-teal-700 underline">Create an account</Link>.</p>
          <form onSubmit={submit} className="mt-6 space-y-5 rounded-xl2 border border-navy-100 bg-white p-6 shadow-card" noValidate>
            <Field id="email" label="Email" error={null}>
              <Input id="email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} aria-describedby="email-hint" />
            </Field>
            <p id="email-hint" className="sr-only">Use the email shown on a demo account.</p>
            <Field id="password" label="Password">
              <Input id="password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
            </Field>
            <p className="-mt-3 text-sm"><Link to="/forgot-password" className="inline-flex min-h-[44px] items-center font-semibold text-teal-700 underline">Forgot your password?</Link></p>
            {error && <Alert tone="error">{error}</Alert>}
            <Button type="submit" disabled={busy} className="w-full">{busy ? "Signing in…" : "Sign in"}</Button>
          </form>
        </div>
        <section aria-labelledby="demo-h">
          <h2 id="demo-h" className="text-xl font-semibold text-navy-800">Try a demo account</h2>
          <p className="mt-1 text-slate-700">Demo accounts use made-up people to show each role. Password for all demo accounts: <code className="rounded bg-navy-50 px-2 py-0.5 font-mono text-navy-800">TerviqDemo2026!</code></p>
          <ul className="mt-4 space-y-3">
            {demos.map((d) => (
              <li key={d.email} className="rounded-xl2 border border-navy-100 bg-white p-4 shadow-card">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-navy-800">{d.name}</span>
                  <Badge tone="synthetic">{ROLE_LABEL[d.role as keyof typeof ROLE_LABEL]}</Badge>
                </div>
                <p className="mt-1 text-sm text-slate-700">{d.note}</p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <code className="text-sm text-navy-800">{d.email}</code>
                  <Button variant="outline" className="min-h-[40px] px-3 py-1 text-sm" onClick={() => { setEmail(d.email); setPassword("TerviqDemo2026!"); }}>Use this account</Button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
