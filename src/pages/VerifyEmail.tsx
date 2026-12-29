import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api, ApiError } from "../lib/api";
import { Alert } from "../components/ui";
import AuthShell from "../components/AuthShell";

export default function VerifyEmail() {
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const [state, setState] = useState<{ ok: boolean; message: string } | null>(null);

  useEffect(() => {
    if (!token) { setState({ ok: false, message: "This link is incomplete. Request a new confirmation email from Settings." }); return; }
    api<{ message: string }>("/api/account/verify-email/confirm", { body: { token } })
      .then((r) => setState({ ok: true, message: r.message }))
      .catch((e) => setState({ ok: false, message: e instanceof ApiError ? e.message : "We could not confirm your email. Please try again." }));
  }, [token]);

  return (
    <AuthShell title="Confirm your email">
      {!state ? <p className="text-slate-800">Confirming…</p> : <Alert tone={state.ok ? "ok" : "error"}>{state.message}</Alert>}
      <Link to="/app" className="font-semibold text-teal-700 underline">Go to Overview</Link>
    </AuthShell>
  );
}
