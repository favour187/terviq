import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth, ROLE_HOME } from "../lib/auth";
import { ApiError } from "../lib/api";
import { Alert, Button, Field, Input } from "../components/ui";

type Role = "patient" | "caregiver";

export default function SignUp() {
  const { signUp } = useAuth();
  const nav = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [role, setRole] = useState<Role>("patient");
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (name.trim().length < 2) return setError("Enter your name.");
    if (!email.includes("@")) return setError("Enter a valid email address.");
    if (password.length < 10) return setError("Use at least 10 characters for your password.");
    if (password !== confirm) return setError("The two passwords do not match.");
    if (!consent) return setError("Please accept the privacy notice to create an account.");
    setBusy(true);
    try {
      const u = await signUp({ name: name.trim(), email: email.trim(), password, role });
      nav(ROLE_HOME[u.role], { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "We could not create your account. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-offwhite">
      <div className="mx-auto max-w-xl px-4 py-10 md:px-6 md:py-16">
        <Link to="/login" className="inline-flex min-h-[44px] items-center text-sm font-semibold text-teal-700 underline-offset-2 hover:underline">← Back to sign in</Link>
        <h1 className="mt-4 text-3xl font-bold text-navy-800">Create your Terviq account</h1>
        <p className="mt-2 text-lg text-slate-700">You choose what to share, and Terviq only shares health information when you approve it.</p>

        <form onSubmit={submit} className="mt-6 space-y-5 rounded-xl2 border border-navy-100 bg-white p-6 shadow-card" noValidate>
          <fieldset className="space-y-2">
            <legend className="mb-2 font-semibold text-navy-800">I am signing up as</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              {([["patient", "A patient", "I need care for myself."], ["caregiver", "A caregiver", "I help someone else with care, with their permission."]] as const).map(([value, label, hint]) => (
                <label key={value} className={`flex min-h-[64px] cursor-pointer items-start gap-3 rounded-xl border-2 p-3 ${role === value ? "border-teal-600 bg-teal-50" : "border-navy-100 bg-white"}`}>
                  <input type="radio" name="role" value={value} checked={role === value} onChange={() => setRole(value)} className="mt-1 h-5 w-5 accent-teal-600" />
                  <span><span className="block font-semibold text-navy-800">{label}</span><span className="block text-sm text-slate-700">{hint}</span></span>
                </label>
              ))}
            </div>
          </fieldset>

          <Field id="name" label="Your full name">
            <Input id="name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
          </Field>
          <Field id="email" label="Email">
            <Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          <Field id="password" label="Password" hint="At least 10 characters.">
            <Input id="password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
          <Field id="confirm" label="Type your password again">
            <Input id="confirm" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          </Field>

          <label className="flex min-h-[48px] cursor-pointer items-start gap-3 rounded-xl border-2 border-navy-100 bg-white p-3">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1 h-5 w-5 accent-teal-600" />
            <span className="text-sm text-navy-800">I agree that Terviq stores my account details and any health information I choose to add, so the app can work for me.</span>
          </label>

          {error && <Alert tone="error">{error}</Alert>}
          <Button type="submit" disabled={busy} className="w-full">{busy ? "Creating your account…" : "Create account"}</Button>
          <p className="text-sm text-slate-700">Already have an account? <Link to="/login" className="font-semibold text-teal-700 underline">Sign in</Link>.</p>
        </form>
        <p className="mt-6 text-sm text-slate-700">By creating an account you agree to our <Link to="/terms" className="font-semibold text-teal-700 underline">Terms</Link> and <Link to="/privacy" className="font-semibold text-teal-700 underline">Privacy notice</Link>.</p>
      </div>
    </div>
  );
}
