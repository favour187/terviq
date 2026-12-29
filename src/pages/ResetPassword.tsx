import { useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api, ApiError } from "../lib/api";
import { Alert, Button, Field, Input } from "../components/ui";
import AuthShell from "../components/AuthShell";

export default function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < 10) return setError("Use at least 10 characters for your password.");
    if (password !== confirm) return setError("The two passwords do not match.");
    setBusy(true);
    try {
      const r = await api<{ message: string }>("/api/auth/reset/confirm", { body: { token, password } });
      setDone(r.message);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "We could not change your password. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (!token) return <AuthShell title="Choose a new password"><Alert tone="error">This link is incomplete. Request a new reset link.</Alert><Link to="/forgot-password" className="font-semibold text-teal-700 underline">Request a new link</Link></AuthShell>;

  return (
    <AuthShell title="Choose a new password">
      {done ? <><Alert tone="ok">{done}</Alert><Link to="/login" className="font-semibold text-teal-700 underline">Sign in</Link></> : (
        <form onSubmit={submit} className="space-y-5" noValidate>
          <Field id="password" label="New password" hint="At least 10 characters.">
            <Input id="password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
          <Field id="confirm" label="Type it again">
            <Input id="confirm" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          </Field>
          {error && <Alert tone="error">{error}</Alert>}
          <Button type="submit" disabled={busy} className="w-full">{busy ? "Saving…" : "Save new password"}</Button>
        </form>
      )}
    </AuthShell>
  );
}
