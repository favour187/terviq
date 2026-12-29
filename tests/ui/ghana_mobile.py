"""Checks: Ghana search returns Accra facilities; Find Care map renders; phone viewport touch targets and overflow; dark 3D stage."""
import os, json
from playwright.sync_api import sync_playwright
BASE = os.environ.get("TERVIQ_URL", "http://127.0.0.1:8787")
PW = os.environ.get("TERVIQ_PW", "TerviqDemo2026!")
out = {"checks": [], "problems": []}
def check(name, ok, detail=""):
    out["checks"].append({"name": name, "ok": bool(ok), "detail": detail[:200]})
    if not ok: out["problems"].append(f"{name}: {detail[:200]}")

with sync_playwright() as p:
    b = p.chromium.launch()
    # Desktop: Ghana search
    ctx = b.new_context(viewport={"width": 1280, "height": 900})
    page = ctx.new_page()
    page.goto(f"{BASE}/login"); page.fill("#email", "amina@terviq.demo"); page.fill("#password", PW)
    page.click("button[type=submit]"); page.wait_for_url(lambda u: "/app" in u, timeout=20000)
    page.goto(f"{BASE}/app/discover"); page.wait_for_load_state("networkidle"); page.wait_for_timeout(800)
    page.select_option("#country", "GH"); page.wait_for_timeout(300)
    page.click("button[type=submit]"); page.wait_for_timeout(4000)
    body = page.inner_text("body")
    check("Ghana: results show Accra facility", "Accra" in body or "Greater Accra" in body, body[:200])
    check("Ghana: no Abuja-only notice shown", "not available yet" not in body or "Ghana" not in body)
    page.screenshot(path="/home/user/terviq/screenshots/find-care-ghana.png", full_page=False)
    check("Find Care map canvas present", page.locator("canvas, .maplibregl-canvas").count() > 0, "no canvas")
    ctx.close()

    # Nigeria control and no-data state
    ctx = b.new_context(viewport={"width": 1280, "height": 900})
    page = ctx.new_page()
    page.goto(f"{BASE}/login"); page.fill("#email", "amina@terviq.demo"); page.fill("#password", PW)
    page.click("button[type=submit]"); page.wait_for_url(lambda u: "/app" in u, timeout=20000)
    page.goto(f"{BASE}/app/discover"); page.wait_for_load_state("networkidle")
    page.select_option("#country", "KE"); page.wait_for_timeout(400)
    body = page.inner_text("body")
    check("No-data country: honest notice shown", "not available yet" in body, body[:200])
    check("No-data country: search disabled", page.is_disabled("button[type=submit]"))
    ctx.close()

    # Phone viewport: overflow and touch targets on Overview
    ctx = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True, device_scale_factor=2)
    page = ctx.new_page()
    page.goto(f"{BASE}/login"); page.fill("#email", "amina@terviq.demo"); page.fill("#password", PW)
    page.click("button[type=submit]"); page.wait_for_url(lambda u: "/app" in u, timeout=20000)
    page.wait_for_load_state("networkidle"); page.wait_for_timeout(800)
    overflow = page.evaluate("document.documentElement.scrollWidth - window.innerWidth")
    check("Phone: no horizontal overflow on Overview", overflow <= 1, f"overflow {overflow}px")
    small = page.evaluate("""() => Array.from(document.querySelectorAll('a[href],button,input,select,textarea'))
        .filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && (r.height < 44 || r.width < 44) })
        .map(e => (e.getAttribute('aria-label') || e.textContent || e.id || e.tagName).trim().slice(0, 40))""")
    check("Phone: all visible controls at least 44px", len(small) == 0, f"{len(small)} small: {small[:6]}")
    page.screenshot(path="/home/user/terviq/screenshots/overview-phone.png", full_page=False)
    page.goto(f"{BASE}/app/body"); page.wait_for_load_state("networkidle"); page.wait_for_timeout(2500)
    page.screenshot(path="/home/user/terviq/screenshots/body-phone.png", full_page=False)
    check("Phone: body map page renders", "Body" in page.inner_text("body") or "body" in page.inner_text("body").lower())
    ctx.close()

    # Dark theme: body viewer stage
    ctx = b.new_context(viewport={"width": 1280, "height": 900})
    page = ctx.new_page()
    page.goto(f"{BASE}/login"); page.fill("#email", "amina@terviq.demo"); page.fill("#password", PW)
    page.click("button[type=submit]"); page.wait_for_url(lambda u: "/app" in u, timeout=20000)
    page.goto(f"{BASE}/app/settings"); page.wait_for_load_state("networkidle")
    dark_btn = page.get_by_role("button", name="Dark", exact=False)
    if dark_btn.count(): dark_btn.first.click(); page.wait_for_timeout(400)
    page.goto(f"{BASE}/app/body"); page.wait_for_load_state("networkidle"); page.wait_for_timeout(2500)
    has_dark = page.evaluate("document.documentElement.classList.contains('theme-dark') || document.body.classList.contains('theme-dark')")
    check("Dark theme applied", has_dark, "theme-dark class missing")
    page.screenshot(path="/home/user/terviq/screenshots/body-dark.png", full_page=False)
    ctx.close()
    b.close()

print(json.dumps({"passed": sum(c["ok"] for c in out["checks"]), "total": len(out["checks"]), "problems": out["problems"]}, indent=1))
