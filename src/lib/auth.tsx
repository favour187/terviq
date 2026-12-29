import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api, getToken, setToken } from "./api";
import type { Role, SessionUser } from "./types";

interface AuthCtx {
  user: SessionUser | null;
  ready: boolean;
  signIn: (email: string, password: string) => Promise<SessionUser>;
  signUp: (input: { name: string; email: string; password: string; role: "patient" | "caregiver" }) => Promise<SessionUser>;
  signOut: () => void;
}

const Ctx = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!getToken()) { setReady(true); return; }
    api<{ user: SessionUser }>("/api/auth/me")
      .then((r) => setUser(r.user))
      .catch(() => setToken(null))
      .finally(() => setReady(true));
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const r = await api<{ token: string; user: SessionUser }>("/api/auth/login", { body: { email, password } });
    setToken(r.token);
    setUser(r.user);
    return r.user;
  }, []);

  const signUp = useCallback(async (input: { name: string; email: string; password: string; role: "patient" | "caregiver" }) => {
    const r = await api<{ token: string; user: SessionUser }>("/api/auth/register", { body: { ...input, consent: true } });
    setToken(r.token);
    setUser(r.user);
    return r.user;
  }, []);

  const signOut = useCallback(() => {
    setToken(null);
    setUser(null);
  }, []);

  const value = useMemo(() => ({ user, ready, signIn, signUp, signOut }), [user, ready, signIn, signUp, signOut]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthCtx {
  const c = useContext(Ctx);
  if (!c) throw new Error("useAuth must be used inside AuthProvider");
  return c;
}

export const ROLE_HOME: Record<Role, string> = {
  patient: "/app",
  caregiver: "/app/caregiver",
  provider: "/app/provider",
  facility_admin: "/app/provider",
  platform_admin: "/app/admin",
};

export const ROLE_LABEL: Record<Role, string> = {
  patient: "Patient",
  caregiver: "Caregiver",
  provider: "Healthcare provider",
  facility_admin: "Facility administrator",
  platform_admin: "Platform administrator",
};
