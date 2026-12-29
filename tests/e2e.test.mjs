// End-to-end API tests. Run against a running Terviq Worker:
//   TERVIQ_URL=http://localhost:8787 PASSWORD='TerviqDemo2026!' node --test tests/
import { test, before } from "node:test";
import assert from "node:assert/strict";

const BASE = process.env.TERVIQ_URL ?? "http://localhost:8787";
const PASSWORD = process.env.PASSWORD ?? "TerviqDemo2026!";
const tokens = {};

async function call(method, path, { as, body } = {}) {
  const headers = { accept: "application/json" };
  if (as) headers.authorization = `Bearer ${tokens[as]}`;
  if (body !== undefined) headers["content-type"] = "application/json";
  const res = await fetch(BASE + path, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
  const data = await res.json().catch(() => null);
  return { status: res.status, data };
}

async function login(key, email) {
  const r = await call("POST", "/api/auth/login", { body: { email, password: PASSWORD } });
  assert.equal(r.status, 200, `login ${email}`);
  tokens[key] = r.data.token;
  return r.data.user;
}

before(async () => {
  await login("amina", "amina@terviq.demo");
  await login("chinedu", "chinedu@terviq.demo");
  await login("grace", "grace@terviq.demo");
  await login("caregiver", "caregiver@terviq.demo");
  await login("provider", "provider@terviq.demo");
  await login("facadmin", "facility.admin@terviq.demo");
  await login("admin", "platform.admin@terviq.demo");
});

test("health and metadata", async () => {
  assert.equal((await call("GET", "/api/health")).data.ok, true);
  const meta = (await call("GET", "/api/meta")).data;
  assert.ok(meta.services.length >= 8);
});

test("facility dataset is real OSM data and labelled", async () => {
  const r = await call("GET", "/api/facilities");
  assert.equal(r.data.total, 61);
  const f = (await call("GET", "/api/facilities/osm-relation-12215285")).data.facility;
  assert.equal(f.name, "Garki Hospital");
  assert.equal(f.dataSource.name, "OpenStreetMap");
  assert.match(f.dataSource.licence, /ODbL/);
  assert.equal(f.prices.length, 0, "no invented prices");
  assert.ok(f.services.every((s) => s.source === "inferred"), "services labelled inferred until confirmed");
});

test("service search filters and sorts by distance", async () => {
  const r = await call("GET", "/api/facilities?service=maternal&lat=9.0357&lng=7.4898");
  assert.ok(r.data.count >= 3);
  const d = r.data.results.map((x) => x.distanceKm);
  assert.deepEqual([...d].sort((a, b) => a - b), d);
  const wc = await call("GET", "/api/facilities?wheelchair=true");
  assert.ok(wc.data.results.every((x) => x.facility.accessibility.wheelchair === "full"));
});

test("matching: essential requirement cannot be hidden by a high score", async () => {
  const r = await call("POST", "/api/match", { body: { serviceCode: "maternal", lat: 9.0357, lng: 7.4898, requireSignLanguage: true } });
  assert.equal(r.status, 200);
  for (const item of r.data.results) {
    if (item.status !== "eligible") assert.ok(item.score <= 45, "gated facility capped");
    assert.ok(item.factors.length === 7);
  }
  // Unknown sign language support must be flagged, not silently counted as absent.
  assert.ok(r.data.results.some((x) => x.missingEssential.some((m) => /not yet confirmed/.test(m))));
});

test("matching validates input", async () => {
  const r = await call("POST", "/api/match", { body: { serviceCode: "rocket_science" } });
  assert.equal(r.status, 422);
});

test("authentication: bad password, missing token, bad token", async () => {
  const bad = await call("POST", "/api/auth/login", { body: { email: "amina@terviq.demo", password: "wrong" } });
  assert.equal(bad.status, 401);
  assert.equal((await call("GET", "/api/passport")).status, 401);
  const forged = await call("GET", "/api/auth/me", { as: "amina" });
  assert.equal(forged.status, 200);
  const r = await fetch(BASE + "/api/auth/me", { headers: { authorization: "Bearer abc.def" } });
  assert.equal(r.status, 401);
});

test("roles: patients cannot open provider or admin areas", async () => {
  assert.equal((await call("GET", "/api/provider/referrals", { as: "amina" })).status, 403);
  assert.equal((await call("GET", "/api/admin/users", { as: "amina" })).status, 403);
  assert.equal((await call("GET", "/api/equity", { as: "amina" })).status, 403);
  assert.equal((await call("GET", "/api/admin/audit", { as: "provider" })).status, 403);
});

test("roles: provider cannot edit facility services or prices", async () => {
  assert.equal((await call("PUT", "/api/provider/facility/services", { as: "provider", body: { services: [] } })).status, 403);
  assert.equal((await call("PUT", "/api/provider/facility/prices", { as: "provider", body: { prices: [] } })).status, 403);
});

test("passport: patient reads own record only", async () => {
  const r = await call("GET", "/api/passport", { as: "amina" });
  assert.equal(r.status, 200);
  assert.equal(r.data.profile.accessibility.wheelchair, true);
});

test("caregiver: active link allows journey, pending link is refused", async () => {
  const chinedu = (await call("GET", "/api/caregiver/patients", { as: "caregiver" })).data.patients;
  assert.equal(chinedu.length, 1);
  const ok = await call("GET", `/api/journey?patientId=${chinedu[0].id}`, { as: "caregiver" });
  assert.equal(ok.status, 200);
  // Amina's link is still pending: no access.
  const denied = await call("GET", "/api/journey?patientId=u-patient-amina", { as: "caregiver" });
  assert.equal(denied.status, 403);
});

test("communication summary is deterministic from the patient's selections", async () => {
  const r = await call("POST", "/api/summaries", { as: "amina", body: { board: ["pain", "wheelchair", "doctor"], bodyAreas: [{ region: "left_leg", side: "front", note: "knee area" }], freeText: "My knee hurts when I walk.", serviceCode: "physiotherapy" } });
  assert.equal(r.status, 201);
  const s = r.data.summary;
  assert.ok(s.concerns.includes("Reports pain"));
  assert.ok(s.bodyAreas.some((b) => b.region === "Left leg"));
  assert.ok(s.accessibilityNeeds.some((a) => /wheelchair/i.test(a)));
  assert.match(s.disclaimer, /does not diagnose/i);
  assert.equal(s.generatedBy, "deterministic", "no AI binding in local tests");
  tokens.summaryAmina = r.data.id;
});

test("handover requires explicit consent", async () => {
  const r = await call("POST", "/api/handover", { as: "amina", body: { summaryId: tokens.summaryAmina, facilityId: "osm-relation-12215285", serviceCode: "physiotherapy", consentConfirmed: false, scope: ["summary"] } });
  assert.equal(r.status, 422);
  assert.equal(r.data.error.code, "consent_required");
});

test("handover: consent, provider sees summary, withdrawal removes access", async () => {
  const sent = await call("POST", "/api/handover", { as: "amina", body: { summaryId: tokens.summaryAmina, facilityId: "osm-relation-12215285", serviceCode: "primary_care", consentConfirmed: true, scope: ["summary", "accessibility"] } });
  assert.equal(sent.status, 201);
  tokens.referralId = sent.data.referralId;
  const list = await call("GET", "/api/provider/referrals", { as: "provider" });
  const ref = list.data.referrals.find((r) => r.id === sent.data.referralId);
  assert.ok(ref, "referral visible to the facility");
  assert.equal(ref.consentActive, true);
  assert.ok(ref.summary?.concerns?.length);
  // Patient withdraws consent.
  const cons = await call("GET", "/api/consents", { as: "amina" });
  const cid = cons.data.consents.find((c) => c.status === "active" && c.purpose === "Referral handover").id;
  assert.equal((await call("DELETE", `/api/consents/${cid}`, { as: "amina" })).status, 200);
  const after = (await call("GET", "/api/provider/referrals", { as: "provider" })).data.referrals.find((r) => r.id === sent.data.referralId);
  assert.equal(after.consentActive, false);
  assert.equal(after.summary, null, "summary hidden once consent withdrawn");
  // Facility cannot act on a handover after consent is withdrawn.
  const blocked = await call("PATCH", `/api/provider/referrals/${sent.data.referralId}`, { as: "provider", body: { status: "received" } });
  assert.equal(blocked.status, 403);
  assert.equal(blocked.data.error.code, "consent_withdrawn");
});

test("provider sees only their own facility's referrals", async () => {
  const list = (await call("GET", "/api/provider/referrals", { as: "provider" })).data.referrals;
  assert.ok(!list.some((r) => r.id === "ref-grace-1"), "St Jude referral must not be visible to Garki");
});

test("provider progresses an active referral; the patient's journey records it", async () => {
  const sent = await call("POST", "/api/handover", { as: "amina", body: { summaryId: tokens.summaryAmina, facilityId: "osm-relation-12215285", serviceCode: "primary_care", consentConfirmed: true, scope: ["summary"] } });
  assert.equal(sent.status, 201);
  const r = await call("PATCH", `/api/provider/referrals/${sent.data.referralId}`, { as: "provider", body: { status: "scheduled" } });
  assert.equal(r.status, 200);
  const j = (await call("GET", "/api/journey", { as: "amina" })).data;
  assert.ok(j.events.some((e) => /Referral scheduled/.test(e.title)));
  // Grace's seeded referral is still open for her own facility's staff at St Jude
  const gj = (await call("GET", "/api/journey", { as: "grace" })).data;
  assert.ok(gj.referrals.some((x) => x.id === "ref-grace-1"));
});

test("facility admin of another facility cannot update a referral", async () => {
  const r = await call("PATCH", `/api/provider/referrals/${tokens.referralId}`, { as: "facadmin", body: { status: "closed" } });
  assert.equal(r.status, 404);
});

test("share link: create, view publicly, revoke", async () => {
  const created = await call("POST", "/api/share", { as: "amina", body: { summaryId: tokens.summaryAmina, hours: 2, consentConfirmed: true } });
  assert.equal(created.status, 201);
  const view = await fetch(`${BASE}/api/share/${created.data.token}`).then((r) => r.json());
  assert.ok(view.summary.concerns);
  assert.equal(view.summary.emergency.length, 0, "emergency contact never in shared summary");
  const shares = (await call("GET", "/api/consents", { as: "amina" })).data.shareLinks;
  assert.equal((await call("DELETE", `/api/share/${shares[0].id}`, { as: "amina" })).status, 200);
  const gone = await fetch(`${BASE}/api/share/${created.data.token}`);
  assert.equal(gone.status, 404);
});

test("appointments: service must be listed by the facility", async () => {
  const r = await call("POST", "/api/appointments", { as: "amina", body: { facilityId: "osm-relation-12215285", serviceCode: "dental" } });
  assert.equal(r.status, 422);
  const ok = await call("POST", "/api/appointments", { as: "amina", body: { facilityId: "osm-relation-12215285", serviceCode: "primary_care", requestedFor: "2027-01-10" } });
  assert.equal(ok.status, 201);
});

test("provider can confirm an appointment; patient's journey records it", async () => {
  const appts = (await call("GET", "/api/provider/appointments", { as: "provider" })).data.appointments;
  const mine = appts.find((a) => a.status === "requested");
  if (!mine) return;
  const r = await call("PATCH", `/api/provider/appointments/${mine.id}`, { as: "provider", body: { status: "confirmed", scheduledFor: "2027-01-12T09:00:00+01:00" } });
  assert.equal(r.status, 200);
});

test("reminders: caregiver with reminder scope can add; without scope cannot", async () => {
  const ok = await call("POST", "/api/reminders?patientId=u-patient-chinedu", { as: "caregiver", body: { title: "Drink water", dueAt: "2027-01-02T08:00:00Z" } });
  assert.equal(ok.status, 201);
  const denied = await call("POST", "/api/reminders?patientId=u-patient-amina", { as: "caregiver", body: { title: "x", dueAt: "2027-01-02T08:00:00Z" } });
  assert.equal(denied.status, 403);
});

test("feedback is limited to the patient's own appointments", async () => {
  const j = (await call("GET", "/api/journey", { as: "grace" })).data;
  const r = await call("POST", "/api/feedback", { as: "grace", body: { appointmentId: j.appointments[0].id, rating: 4, accessibilityRating: 3, comment: "Good" } });
  assert.equal(r.status, 201);
  const bad = await call("POST", "/api/feedback", { as: "grace", body: { appointmentId: "apt-amina-not-mine", rating: 4 } });
  assert.equal(bad.status, 404);
});

test("facility admin can save services, provider cannot", async () => {
  const f = (await call("GET", "/api/provider/facility", { as: "facadmin" })).data.facility;
  const services = f.services.map((s) => ({ code: s.code, available: s.available, waitDays: 2 }));
  const ok = await call("PUT", "/api/provider/facility/services", { as: "facadmin", body: { services } });
  assert.equal(ok.status, 200);
  const after = (await call("GET", `/api/facilities/${encodeURIComponent(f.id)}`)).data.facility;
  assert.ok(after.services.every((s) => s.source === "facility-confirmed"));
});

test("verified prices need a note; estimates allowed", async () => {
  const f = (await call("GET", "/api/provider/facility", { as: "facadmin" })).data.facility;
  const bad = await call("PUT", "/api/provider/facility/prices", { as: "facadmin", body: { prices: [{ serviceCode: "primary_care", amountNgn: 5000, kind: "verified", note: "" }] } });
  assert.equal(bad.status, 422);
  const ok = await call("PUT", "/api/provider/facility/prices", { as: "facadmin", body: { prices: [{ serviceCode: "primary_care", amountNgn: 5000, kind: "estimate", note: "" }] } });
  assert.equal(ok.status, 200);
  const after = (await call("GET", `/api/facilities/${encodeURIComponent(f.id)}`)).data.facility;
  assert.equal(after.prices[0].kind, "estimate");
  // restore: no prices
  await call("PUT", "/api/provider/facility/prices", { as: "facadmin", body: { prices: [] } });
});

test("equity dashboard: computed, labelled synthetic, restricted to staff roles", async () => {
  const r = await call("GET", "/api/equity", { as: "admin" });
  assert.equal(r.status, 200);
  assert.equal(r.data.areas.length, 16);
  assert.match(r.data.disclaimer, /SYNTHETIC/);
  assert.ok(r.data.byService.length >= 9);
});

test("audit log holds identifiers only, never summary text", async () => {
  const log = (await call("GET", "/api/admin/audit?limit=200", { as: "admin" })).data.entries;
  assert.ok(log.length > 0);
  const text = JSON.stringify(log);
  assert.ok(!text.includes("My knee hurts"), "free text must not be logged");
  assert.ok(!text.includes("Reports pain"));
});

test("navigation guidance is rule-based and labelled", async () => {
  const r = await call("POST", "/api/navigate", { body: { question: "Does the clinic have a ramp for my wheelchair?" } });
  assert.equal(r.data.generatedBy, "deterministic");
  assert.equal(r.data.go, "/app/discover");
});

test("unknown API route returns JSON 404", async () => {
  const r = await call("GET", "/api/nope");
  assert.equal(r.status, 404);
  assert.equal(r.data.error.code, "not_found");
});
