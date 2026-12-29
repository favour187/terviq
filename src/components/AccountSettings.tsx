import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { api, ApiError, setToken } from "../lib/api";
import { useAuth } from "../lib/auth";
import { Alert, Button, Card, Check, Field, Input } from "./ui";

interface Status { emailVerified: boolean; emailConfigured: boolean; isDemo: boolean }

export default function AccountSettings() {
  const { signOut } = useAuth();
  const nav = useNavigate();
  const [status, setStatus] = useState<Status | null>(null);
  const [msg, setMsg] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  // Password change
  const [cur, setCur] = useState(""); const [next, setNext] = useState(""); const [next2, setNext2] = useState("");
  // Deletion
  const [delPw, setDelPw] = useState(""); const [understood, setUnderstood] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => { api<Status>("/api/account").then(setStatus).catch(() => setStatus(null)); }, []);

  async function resend() {
    setMsg(null); setBusy(true);
    try { const r = await api<{ message: string }>("/api/account/verify-email/request", { body: {} }); setMsg({ tone: "ok", text: r.message }); }
    catch (e) { setMsg({ tone: "error", text: e instanceof ApiError ? e.message : "Could not send the email." }); }
    finally { setBusy(false); }
  }

  async function changePw(e: FormEvent) {
    e.preventDefault(); setMsg(null);
    if (next.length < 10) return setMsg({ tone: "error", text: "Use at least 10 characters for the new password." });
    if (next !== next2) return setMsg({ tone: "error", text: "The two new passwords do not match." });
    setBusy(true);
    try {
      const r = await api<{ token: string; message: string }>("/api/account/password", { body: { currentPassword: cur, newPassword: next } });
      setToken(r.token); setCur(""); setNext(""); setNext2("");
      setMsg({ tone: "ok", text: r.message });
    } catch (err) { setMsg({ tone: "error", text: err instanceof ApiError ? err.message : "Could not change the password." }); }
    finally { setBusy(false); }
  }

  async function deleteAccount(e: FormEvent) {
    e.preventDefault(); setMsg(null);
    if (!understood) return setMsg({ tone: "error", text: "Tick the box to confirm you understand this cannot be undone." });
    setBusy(true);
    try {
      await api("/api/account/delete", { body: { password: delPw } });
      signOut();
      nav("/", { replace: true });
    } catch (err) { setMsg({ tone: "error", text: err instanceof ApiError ? err.message : "Could not delete the account." }); }
    finally { setBusy(false); }
  }

  if (!status) return <Card title="Your account"><p className="text-slate-800">Loading your account…</p></Card>;

  return (
    <div className="space-y-6">
      {msg && <Alert tone={msg.tone === "ok" ? "ok" : "error"}>{msg.text}</Alert>}
      <Card title="Your account">
        {status.isDemo ? (
          <p className="text-slate-800">This is a demo account with made-up details. Create your own account from the sign-in page to use Terviq for real.</p>
        ) : (
          <div className="space-y-5">
            <div>
              <p className="font-semibold text-navy-800">Email {status.emailVerified ? "confirmed" : "not confirmed yet"}</p>
              {!status.emailVerified && (
                status.emailConfigured
                  ? <Button variant="outline" className="mt-2" onClick={resend} disabled={busy}>Send confirmation email</Button>
                  : <p className="mt-1 text-sm text-slate-800">Email confirmation is not switched on for this site yet.</p>
              )}
            </div>
            <form onSubmit={changePw} className="space-y-4" noValidate>
              <h3 className="font-semibold text-navy-800">Change password</h3>
              <Field id="cur-pw" label="Current password"><Input id="cur-pw" type="password" autoComplete="current-password" value={cur} onChange={(e) => setCur(e.target.value)} /></Field>
              <Field id="new-pw" label="New password" hint="At least 10 characters."><Input id="new-pw" type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} /></Field>
              <Field id="new-pw2" label="Type the new password again"><Input id="new-pw2" type="password" autoComplete="new-password" value={next2} onChange={(e) => setNext2(e.target.value)} /></Field>
              <Button type="submit" disabled={busy}>Change password</Button>
            </form>
          </div>
        )}
      </Card>

      {!status.isDemo && (
        <Card title="Delete your account">
          <form onSubmit={deleteAccount} className="space-y-4" noValidate>
            <p className="text-slate-800">This removes your profile, care plan, reminders, links and records. It cannot be undone.</p>
            <Check id="del-understood" label="I understand this cannot be undone" checked={understood} onChange={setUnderstood} />
            <Field id="del-pw" label="Your password to confirm"><Input id="del-pw" type="password" autoComplete="current-password" value={delPw} onChange={(e) => setDelPw(e.target.value)} /></Field>
            <Button type="submit" variant="danger" disabled={busy}>Delete my account</Button>
          </form>
        </Card>
      )}
    </div>
  );
}
