"""Browser smoke test. Signs in as each demo role and visits every page.

Run against a running server:  TERVIQ_URL=http://127.0.0.1:8787 python3 tests/ui/smoke.py
"""
import os, sys, json
from playwright.sync_api import sync_playwright

BASE = os.environ.get("TERVIQ_URL", "http://127.0.0.1:8787")
PW = "TerviqDemo2026!"
SHOTS = os.path.join(os.path.dirname(__file__), "..", "..", "screenshots")
os.makedirs(SHOTS, exist_ok=True)

ROUTES = {
    "amina@terviq.demo": ["/app", "/app/discover", "/app/communicate", "/app/prepare", "/app/journey", "/app/passport", "/app/caregiver", "/app/facilities/osm-relation-12215285"],
    "chinedu@terviq.demo": ["/app/journey", "/app/communicate"],
    "caregiver@terviq.demo": ["/app/caregiver", "/app/journey", "/app/communicate", "/app/prepare", "/app/discover"],
    "provider@terviq.demo": ["/app/provider", "/app/equity"],
    "facility.admin@terviq.demo": ["/app/provider", "/app/facility", "/app/equity"],
    "platform.admin@terviq.demo": ["/app/admin", "/app/equity"],
}
IGNORE = ("tile.openstreetmap.org", "favicon", "ERR_NAME_NOT_RESOLVED", "Failed to load resource")

results = []
problems = []

def check(name, ok, detail=""):
    results.append((name, ok, detail))
    if not ok:
        problems.append(f"{name}: {detail}")

with sync_playwright() as p:
    browser = p.chromium.launch()
    for email, paths in ROUTES.items():
        ctx = browser.new_context(viewport={"width": 1280, "height": 900})
        page = ctx.new_page()
        errors = []
        page.on("pageerror", lambda e, errors=errors: errors.append(f"pageerror: {e}"))
        page.on("console", lambda m, errors=errors: errors.append(f"console: {m.text}") if m.type == "error" and not any(s in m.text for s in IGNORE) else None)
        page.goto(f"{BASE}/login")
        page.fill("#email", email)
        page.fill("#password", PW)
        page.click("button[type=submit]")
        page.wait_for_url(lambda u: "/app" in u, timeout=15000)
        check(f"login {email}", True)
        for path in paths:
            page.goto(f"{BASE}{path}")
            page.wait_for_load_state("networkidle")
            page.wait_for_timeout(600)
            body = page.inner_text("body")
            check(f"{email} renders {path}", "Page not found" not in body or path.endswith("facilities/osm-relation-12215285") is False and False, body[:120])
            check(f"{email} no crash {path}", "Something went wrong" not in body, "error text on page")
            has_h1 = page.locator("h1").count() > 0
            check(f"{email} has heading {path}", has_h1, "no h1")
            fname = f"{email.split('@')[0]}_{path.strip('/').replace('/', '_') or 'root'}.png"
            if email in ("amina@terviq.demo", "provider@terviq.demo") and path in ("/app", "/app/discover", "/app/provider", "/app/equity", "/app/communicate"):
                page.screenshot(path=os.path.join(SHOTS, fname), full_page=False)
        real_errors = [e for e in errors if not any(s in e for s in IGNORE)]
        check(f"{email} no JS errors", not real_errors, "; ".join(real_errors[:3]))
        ctx.close()

    # Public pages
    ctx = browser.new_context(viewport={"width": 1280, "height": 900})
    page = ctx.new_page()
    page.goto(BASE + "/")
    check("landing renders", "Healthcare access that works for everyone" in page.inner_text("body"))
    page.goto(BASE + "/demo")
    check("demo renders", "Guided demo" in page.inner_text("body"))
    page.click("text=Next step")
    check("demo step navigation", "Step 2 of 9" in page.inner_text("body"))
    page.screenshot(path=os.path.join(SHOTS, "landing_or_demo_desktop.png"))
    ctx.close()

    # Mobile viewport check: patient communicate page
    m = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
    mp = m.new_page()
    mp.goto(f"{BASE}/login")
    mp.fill("#email", "amina@terviq.demo"); mp.fill("#password", PW); mp.click("button[type=submit]")
    mp.wait_for_url(lambda u: "/app" in u, timeout=15000)
    mp.goto(f"{BASE}/app/communicate"); mp.wait_for_load_state("networkidle")
    overflow = mp.evaluate("document.documentElement.scrollWidth > window.innerWidth")
    check("mobile communicate no horizontal overflow", not overflow, "page wider than viewport")
    mp.screenshot(path=os.path.join(SHOTS, "mobile_communicate.png"), full_page=False)
    mp.goto(f"{BASE}/app/discover"); mp.wait_for_load_state("networkidle")
    overflow = mp.evaluate("document.documentElement.scrollWidth > window.innerWidth")
    check("mobile discover no horizontal overflow", not overflow, "page wider than viewport")
    mp.screenshot(path=os.path.join(SHOTS, "mobile_discover.png"), full_page=False)
    m.close()
    browser.close()

passed = sum(1 for _, ok, _ in results if ok)
print(json.dumps({"checks": len(results), "passed": passed, "failed": len(results) - passed, "problems": problems[:40]}, indent=2))
sys.exit(1 if problems else 0)
