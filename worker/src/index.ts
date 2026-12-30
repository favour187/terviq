import type { Env } from "./env";
import { errorResponse, HttpError, json } from "./http";
import * as pub from "./routes/public";
import * as pat from "./routes/patient";
import * as prov from "./routes/provider";
import * as adm from "./routes/admin";
import { guide } from "./routes/guide";
import * as care from "./routes/care";
import * as account from "./routes/account";

type Handler = (req: Request, url: URL, env: Env, p: string[]) => Promise<Response>;
interface Route { method: string; re: RegExp; h: Handler; }

const r = (method: string, path: string, h: Handler): Route => ({
  method,
  re: new RegExp("^" + path.replace(/:[a-zA-Z]+/g, "([^/]+)") + "$"),
  h,
});

const routes: Route[] = [
  r("GET", "/api/health", async () => pub.health()),
  r("GET", "/api/meta", async () => pub.meta()),
  r("GET", "/api/demo/accounts", async () => pub.demoAccounts()),
  r("POST", "/api/auth/login", async (req, _u, env) => pub.login(req, env)),
  r("POST", "/api/auth/register", async (req, _u, env) => account.register(req, env)),
  r("GET", "/api/nearby", async (req, url, env) => account.nearby(req, url, env)),
  r("GET", "/api/account", async (req, _u, env) => account.accountStatus(req, env)),
  r("POST", "/api/account/verify-email/request", async (req, _u, env) => account.requestVerification(req, env)),
  r("POST", "/api/account/verify-email/confirm", async (req, _u, env) => account.confirmVerification(req, env)),
  r("POST", "/api/auth/reset/request", async (req, _u, env) => account.requestReset(req, env)),
  r("POST", "/api/auth/reset/confirm", async (req, _u, env) => account.confirmReset(req, env)),
  r("POST", "/api/account/password", async (req, _u, env) => account.changePassword(req, env)),
  r("POST", "/api/account/delete", async (req, _u, env) => account.deleteAccount(req, env)),
  r("GET", "/api/auth/me", async (req, _u, env) => pub.me(req, env)),
  r("GET", "/api/facilities", async (_q, url, env) => pub.facilities(url, env)),
  r("GET", "/api/facilities/:id", async (_q, _u, env, p) => pub.facilityDetail(decodeURIComponent(p[0]), env)),
  r("POST", "/api/match", async (req, _u, env) => pub.matchRoute(req, env)),
  r("POST", "/api/navigate", async (req, _u, env) => pub.navigate(req, env)),
  r("GET", "/api/places/search", async (req, url, env) => pub.placeSearch(req, url, env)),
  r("GET", "/api/share/:token", async (_q, _u, env, p) => pub.sharedSummary(p[0], env)),

  r("GET", "/api/passport", async (req, _u, env) => pat.getPassport(req, env)),
  r("PUT", "/api/passport", async (req, _u, env) => pat.putPassport(req, env)),
  r("POST", "/api/summaries", async (req, _u, env) => pat.createSummary(req, env)),
  r("GET", "/api/summaries", async (req, url, env) => pat.listSummaries(req, url, env)),
  r("POST", "/api/handover", async (req, _u, env) => pat.createHandover(req, env)),
  r("POST", "/api/guide", async (req, _u, env) => guide(req, env)),
  r("GET", "/api/consents", async (req, _u, env) => pat.listConsents(req, env)),
  r("DELETE", "/api/consents/:id", async (req, _u, env, p) => pat.revokeConsent(req, p[0], env)),
  r("POST", "/api/share", async (req, _u, env) => pat.createShare(req, env)),
  r("DELETE", "/api/share/:id", async (req, _u, env, p) => pat.revokeShare(req, p[0], env)),
  r("GET", "/api/prepare", async (req, url, env) => pat.prepare(req, url, env)),
  r("POST", "/api/appointments", async (req, _u, env) => pat.requestAppointment(req, env)),
  r("GET", "/api/journey", async (req, url, env) => pat.journeyFor(req, url, env)),
  r("POST", "/api/reminders", async (req, url, env) => pat.createReminder(req, url, env)),
  r("PATCH", "/api/reminders/:id", async (req, _u, env, p) => pat.updateReminder(req, p[0], env)),
  r("POST", "/api/feedback", async (req, _u, env) => pat.submitFeedback(req, env)),
  r("GET", "/api/links", async (req, _u, env) => pat.listLinks(req, env)),
  r("POST", "/api/links", async (req, _u, env) => pat.requestLink(req, env)),
  r("PATCH", "/api/links/:id", async (req, _u, env, p) => pat.updateLink(req, p[0], env)),
  r("GET", "/api/care", async (req, url, env) => care.getCare(req, url, env)),
  r("PUT", "/api/care/profile", async (req, _u, env) => care.putProfile(req, env)),
  r("POST", "/api/care/generate", async (req, _u, env) => care.generatePlan(req, env)),
  r("POST", "/api/care/items", async (req, _u, env) => care.addCustomItem(req, env)),
  r("PATCH", "/api/care/items/:id", async (req, _u, env, p) => care.updateItem(req, p[0], env)),
  r("POST", "/api/care/vaccinations", async (req, _u, env) => care.addVaccination(req, env)),
  r("GET", "/api/caregiver/patients", async (req, _u, env) => pat.caregiverPatients(req, env)),

  r("GET", "/api/provider/referrals", async (req, _u, env) => prov.listReferrals(req, env)),
  r("PATCH", "/api/provider/referrals/:id", async (req, _u, env, p) => prov.updateReferral(req, p[0], env)),
  r("GET", "/api/provider/appointments", async (req, _u, env) => prov.listAppointments(req, env)),
  r("PATCH", "/api/provider/appointments/:id", async (req, _u, env, p) => prov.updateAppointment(req, p[0], env)),
  r("GET", "/api/provider/facility", async (req, _u, env) => prov.myFacility(req, env)),
  r("PUT", "/api/provider/facility/services", async (req, _u, env) => prov.putServices(req, env)),
  r("PUT", "/api/provider/facility/prices", async (req, _u, env) => prov.putPrices(req, env)),
  r("PUT", "/api/provider/facility/profile", async (req, _u, env) => prov.putProfile(req, env)),

  r("GET", "/api/admin/overview", async (req, _u, env) => adm.overview(req, env)),
  r("GET", "/api/admin/users", async (req, _u, env) => adm.users(req, env)),
  r("GET", "/api/admin/audit", async (req, url, env) => adm.auditLog(req, url, env)),
  r("GET", "/api/equity", async (req, _u, env) => adm.equity(req, env)),
];

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (!url.pathname.startsWith("/api/")) {
      return env.ASSETS.fetch(req);
    }
    try {
      const match = routes.find((rt) => rt.re.test(url.pathname) && rt.method === req.method);
      if (!match) {
        const pathExists = routes.some((rt) => rt.re.test(url.pathname));
        if (pathExists) throw new HttpError(405, "method_not_allowed", "Method not allowed.");
        throw new HttpError(404, "not_found", "No such API route.");
      }
      const params = (url.pathname.match(match.re) ?? []).slice(1);
      const res = await match.h(req, url, env, params);
      const headers = new Headers(res.headers);
      headers.set("x-content-type-options", "nosniff");
      return new Response(res.body, { status: res.status, headers });
    } catch (e) {
      return errorResponse(e);
    }
  },
};

export { json };
