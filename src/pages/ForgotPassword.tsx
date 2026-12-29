import { useState, type FormEvent } from "react";
import { api, ApiError } from "../lib/api";
import { Alert, Button, Field, Input } from "../components/ui";
import AuthShell from "../components/AuthShell";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!email.includes("@")) return setError("Enter the email address on your account.");
    setBusy(true);
    try {
      const r = await api<{ message: string }>("/api/auth/reset/request", { body: { email: email.trim() } });
      setDone(r.message);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell title="Reset your password">
      {done ? <Alert tone="ok">{done} The link works for one hour. Check your spam folder too.</Alert> : (
        <form onSubmit={submit} className="space-y-5" noValidate>
          <p className="text-slate-800">Enter your email and we will send a link to choose a new password.</p>
          <Field id="email" label="Email">
            <Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          {error && <Alert tone="error">{error}</Alert>}
          <Button type="submit" disabled={busy} className="w-full">{busy ? "Sending…" : "Send reset link"}</Button>
        </form>
      )}
    </AuthShell>
  );
}
