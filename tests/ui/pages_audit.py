"""Screenshot every reachable page for each role, light and dark, and flag errors, overflow and empty pages.
Usage: TERVIQ_URL=... python3 tests/ui/pages_audit.py [--only light|dark]"""
import os, sys, json, re
from playwright.sync_api import sync_playwright
BASE = os.environ.get("TERVIQ_URL", "https://terviq.favprojects.workers.dev")
PW = "TerviqDemo2026!"
OUT = os.path.join(os.path.dirname(__file__), "..", "..", "screenshots", "pages")
os.makedirs(OUT, exist_ok=True)
PLAN = {
    "amina@terviq.demo": ["/app", "/app/discover", "/app/body", "/app/guide", "/app/communicate", "/app/passport", "/app/maternal", "/app/prevention", "/app/care-plans", "/app/settings", "/app/prepare", "/app/journey", "/app/facilities/osm-way-1087447522"],
    "caregiver@terviq.demo": ["/app/caregiver", "/app/discover", "/app/communicate"],
    "provider@terviq.demo": ["/app/provider", "/app/prepare"],
    "facility.admin@terviq.demo": ["/app/facility"],
    "platform.admin@terviq.demo": ["/app/admin", "/app/equity"],
}
PUBLIC = ["/", "/login", "/signup", "/forgot-password", "/privacy", "/terms", "/demo"]
results = []
def shot_name(email, path, theme):
    return re.sub(r"[^a-z0-9]+", "_", f"{email.split('@')[0]}{path}_{theme}".lower()).strip("_") + ".png"

def visit(ctx, path, email, theme, errors):
    pg = ctx.new_page()
    pg.on("pageerror", lambda e: errors.append(f"pageerror: {str(e)[:160]}"))
    pg.on("console", lambda m: errors.append(f"console: {m.text[:160]}") if m.type == "error" and "Failed to load resource" not in m.text else None)
    pg.goto(BASE + path); pg.wait_for_load_state("load"); pg.wait_for_timeout(1200)
    overflow = pg.evaluate("document.documentElement.scrollWidth - window.innerWidth")
    text = pg.inner_text("body")[:4000]
    empty = len(text.strip()) < 40
    h1 = pg.locator("h1").first.inner_text() if pg.locator("h1").count() else ""
    pg.screenshot(path=os.path.join(OUT, shot_name(email or "public", path, theme)), full_page=False)
    pg.close()
    return {"path": path, "theme": theme, "h1": h1[:80], "overflow": overflow, "empty": empty, "abuja_only": "Abuja only" in text}

def run(theme):
    with sync_playwright() as p:
        b = p.chromium.launch()
        for email, paths in PLAN.items():
            ctx = b.new_context(viewport={"width": 1280, "height": 860})
            pg = ctx.new_page()
            pg.goto(BASE + "/login"); pg.fill("#email", email); pg.fill("#password", PW); pg.click("button[type=submit]")
            pg.wait_for_url(lambda u: "/app" in u, timeout=30000)
            if theme == "dark":
                ctx.add_init_script("localStorage.setItem('terviq.prefs', JSON.stringify({dark:true}))")
            else:
                ctx.add_init_script("localStorage.setItem('terviq.prefs', JSON.stringify({dark:false}))")
            pg.close()
            for path in paths:
                errs = []
                r = visit(ctx, path, email, theme, errs); r["email"] = email; r["errors"] = errs[:3]
                results.append(r)
            ctx.close()
        ctx = b.new_context(viewport={"width": 1280, "height": 860})
        ctx.add_init_script(f"localStorage.setItem('terviq.prefs', JSON.stringify({{dark:{'true' if theme=='dark' else 'false'}}}))")
        for path in PUBLIC:
            errs = []
            r = visit(ctx, path, None, theme, errs); r["email"] = "public"; r["errors"] = errs[:3]
            results.append(r)
        b.close()

only = sys.argv[sys.argv.index("--only") + 1] if "--only" in sys.argv else None
for theme in (["light", "dark"] if only is None else [only]):
    run(theme)
bad = [r for r in results if r["errors"] or r["overflow"] > 1 or r["empty"] or r["abuja_only"]]
print(json.dumps({"pages": len(results), "problems": len(bad), "details": bad}, indent=1, ensure_ascii=False))
