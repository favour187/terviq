"""Real sign-up flow in the browser: create a patient account, reach Overview, check Find Care nearby panel.
Creates one account per run with an @example.com address. Clean up with: DELETE FROM users WHERE email LIKE 'qa.ui.%@example.com'."""
import os, time, json
from playwright.sync_api import sync_playwright
BASE = os.environ.get("TERVIQ_URL", "http://127.0.0.1:8787")
email = f"qa.ui.{int(time.time())}@example.com"
checks = []
def check(n, ok, d=""):
    checks.append((n, bool(ok), d[:200]))
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={"width": 1280, "height": 900})
    pg.goto(f"{BASE}/login"); pg.wait_for_selector("text=Create an account", timeout=30000)
    pg.click("text=Create an account"); pg.wait_for_url(lambda u: "/signup" in u, timeout=15000)
    check("signup page reached", "/signup" in pg.url)
    pg.fill("#name", "QA Patient"); pg.fill("#email", email); pg.fill("#password", "short")
    pg.fill("#confirm", "short"); pg.check("input[type=checkbox]")
    pg.click("button[type=submit]"); pg.wait_for_timeout(800)
    check("short password blocked", "at least 10" in pg.inner_text("body"))
    pg.fill("#password", "LongPassw0rd!"); pg.fill("#confirm", "LongPassw0rd!")
    pg.click("button[type=submit]"); pg.wait_for_url(lambda u: "/app" in u and "/signup" not in u, timeout=20000)
    pg.wait_for_selector("text=Upcoming care", timeout=30000)
    check("signed up lands on Overview", "/app" in pg.url)
    pg.goto(f"{BASE}/app/discover"); pg.wait_for_selector("text=Nearby pharmacies and hospitals", timeout=30000)
    pg.click("button:has-text('Search nearby')"); pg.wait_for_timeout(2500)
    body = pg.inner_text("body")
    check("nearby panel explains it is not connected or shows results", "not connected" in body or "Powered by Google" in body or "Open in Google Maps" in body, body[body.find("Nearby"):][:200])
    pg.screenshot(path="/home/user/terviq/screenshots/nearby-panel.png")
    pg.goto(f"{BASE}/login")
    b.close()
fails = [c for c in checks if not c[1]]
print(json.dumps({"email": email, "passed": len(checks) - len(fails), "total": len(checks), "problems": [f"{n}: {d}" for n, _, d in fails]}, indent=1))
