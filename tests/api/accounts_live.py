"""Live API checks for account flows and nearby search. Creates and deletes its own @example.com accounts."""
import json, os, time, urllib.request, urllib.error
BASE = os.environ.get("TERVIQ_URL", "https://terviq.favprojects.workers.dev")
results, problems = [], []

def call(method, path, body=None, token=None):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(BASE + path, data=data, method=method, headers={"content-type": "application/json", "user-agent": "Mozilla/5.0 (X11; Linux x86_64) TerviqTests/1.0", **({"authorization": f"Bearer {token}"} if token else {})})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return r.status, json.loads(r.read() or b"{}")
    except urllib.error.HTTPError as e:
        try: return e.code, json.loads(e.read() or b"{}")
        except Exception: return e.code, {}

def check(name, ok, detail=""):
    results.append(name)
    if not ok: problems.append(f"{name}: {str(detail)[:200]}")

ts = int(time.time())
email = f"qa.api.{ts}@example.com"
PW1, PW2 = "FirstPassw0rd!", "SecondPassw0rd!"

s, r = call("POST", "/api/auth/register", {"name": "QA API", "email": email, "password": PW1, "role": "patient", "consent": True})
check("register creates account (201)", s == 201, (s, r))
tok1 = r.get("token")
check("register without email setup says verificationSent=false", r.get("verificationSent") is False, r)
s, r = call("POST", "/api/auth/register", {"name": "QA API", "email": email, "password": PW1, "role": "patient", "consent": True})
check("duplicate email refused (409)", s == 409, (s, r))
s, r = call("GET", "/api/account", token=tok1)
check("account status reports unverified", s == 200 and r.get("emailVerified") is False, r)
s, r = call("POST", "/api/account/verify-email/request", {}, token=tok1)
check("verification email honest 503 when not configured", s == 503 and r["error"]["code"] == "email_not_configured", (s, r))
s, r = call("POST", "/api/auth/reset/request", {"email": email})
check("password reset honest 503 when not configured", s == 503 and r["error"]["code"] == "email_not_configured", (s, r))

s, r = call("POST", "/api/account/password", {"currentPassword": "wrong-one-1", "newPassword": PW2}, token=tok1)
check("change password refuses wrong current password", s == 401, (s, r))
s, r = call("POST", "/api/account/password", {"currentPassword": PW1, "newPassword": PW2}, token=tok1)
check("change password works", s == 200 and r.get("token"), (s, r))
tok2 = r.get("token")
s, r = call("GET", "/api/auth/me", token=tok1)
check("old session revoked after password change", s == 401, (s, r))
s, r = call("GET", "/api/auth/me", token=tok2)
check("new session works", s == 200, (s, r))
s, r = call("POST", "/api/auth/login", {"email": email, "password": PW1})
check("old password no longer signs in", s == 401, (s, r))
s, r = call("POST", "/api/auth/login", {"email": email, "password": PW2})
check("new password signs in", s == 200, (s, r))
tok3 = r.get("token")

s, r = call("GET", "/api/nearby?lat=5.6037&lng=-0.187&type=pharmacy&radiusM=3000", token=tok3)
check("nearby pharmacies from OpenStreetMap (Accra)", s == 200 and r.get("source") == "OpenStreetMap" and len(r.get("results", [])) > 0, (s, str(r)[:200]))
if r.get("results"):
    d = r["results"]
    check("nearby results sorted by distance", all(d[i]["distanceKm"] <= d[i + 1]["distanceKm"] for i in range(len(d) - 1)), "")
s, r = call("GET", "/api/nearby?lat=9.0357&lng=7.4898&type=hospital&radiusM=5000", token=tok3)
check("nearby hospitals from OpenStreetMap (Abuja)", s == 200 and len(r.get("results", [])) > 0, (s, str(r)[:200]))
s, r = call("GET", "/api/nearby?lat=5.6&lng=-0.19&type=pharmacy")
check("nearby needs sign-in (401)", s == 401, (s, r))
s, r = call("GET", "/api/nearby?lat=5.6&lng=-0.19&type=pharmacy&source=google", token=tok3)
check("google source honest 503 without key", s == 503 and r["error"]["code"] == "not_configured", (s, r))

s, r = call("POST", "/api/account/delete", {"password": "not-the-password"}, token=tok3)
check("delete refuses wrong password", s == 401, (s, r))
s, r = call("POST", "/api/account/delete", {"password": PW2}, token=tok3)
check("delete account works", s == 200, (s, r))
s, r = call("POST", "/api/auth/login", {"email": email, "password": PW2})
check("deleted account cannot sign in", s == 401, (s, r))

# Rate limit: repeated wrong passwords for one fake address
hit429 = False
for i in range(30):
    s, r = call("POST", "/api/auth/login", {"email": f"limit.{ts}@example.com", "password": "guess-guess-1"})
    if s == 429: hit429 = True; break
check("sign-in rate limit kicks in (429)", hit429, "no 429 after 30 wrong guesses")

print(json.dumps({"passed": len(results) - len(problems), "total": len(results), "problems": problems}, indent=1))
