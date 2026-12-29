import os, sys, json
from playwright.sync_api import sync_playwright

BASE = os.environ.get("TERVIQ_URL", "http://127.0.0.1:8787")
PW = "TerviqDemo2026!"
SHOTS = os.path.join(os.path.dirname(__file__), "..", "..", "screenshots")
os.makedirs(SHOTS, exist_ok=True)
results, problems = [], []

def check(name, ok, detail=""):
    results.append(name)
    if not ok:
        problems.append(f"{name}: {detail}")

def go(page, path):
    page.goto(f"{BASE}{path}", wait_until="domcontentloaded", timeout=90000)
    page.wait_for_timeout(2500)

def login(page):
    page.goto(f"{BASE}/login")
    page.fill("#email", "amina@terviq.demo")
    page.fill("#password", PW)
    page.click("button[type=submit]")
    page.wait_for_url(lambda u: "/app" in u, timeout=30000)
    page.wait_for_load_state("load")

with sync_playwright() as p:
    browser = p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    ctx = browser.new_context(viewport={"width": 1280, "height": 900})
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
    page.on("console", lambda m: errors.append(f"console: {m.text}") if m.type == "error" and "Failed to load resource" not in m.text else None)
    login(page)

    nav = page.evaluate("() => [...document.querySelectorAll('nav a, aside a, header a')].map(a => a.textContent.trim())")
    for label in ["Overview", "Find Care", "3D Body Map", "Maternal & Child Health", "Prevention", "Health Passport", "My Care Plans", "Messages", "Settings"]:
        check(f"nav has {label}", label in nav, f"nav: {nav[:12]}")

    page.goto(f"{BASE}/app")
    page.wait_for_load_state("load")
    page.wait_for_selector("text=Upcoming care", timeout=30000)
    check("overview shows upcoming care", page.get_by_role("heading", name="Upcoming care").count() > 0)

    go(page, "/app/maternal")
    page.fill("#lmp2", "2026-03-01")
    page.get_by_role("button", name="Save dates").click()
    page.wait_for_timeout(1500)
    page.get_by_role("button", name="Build my pregnancy visit plan").click()
    page.wait_for_timeout(2000)
    check("pregnancy plan lists contact 1", page.locator("text=Antenatal contact 1").count() > 0)
    check("pregnancy plan shows due date", page.locator("text=Estimated due date").count() > 0)
    page.screenshot(path=os.path.join(SHOTS, "journey_maternal.png"), full_page=False)

    page.get_by_role("tab", name="Child immunisation").click()
    page.fill("#dob", "2026-02-01")
    page.get_by_role("button", name="Save child details").click()
    page.wait_for_timeout(1500)
    page.get_by_role("button", name="Build the immunisation plan").click()
    page.wait_for_timeout(2000)
    check("immunisation plan shows birth vaccines", page.locator("text=Immunisation at birth").count() > 0)
    check("immunisation source is labelled reference", page.locator("text=Reference only").count() > 0)

    go(page, "/app/prevention")
    page.fill("#age", "35")
    page.select_option("#sex2", "female")
    page.get_by_role("button", name="Build my prevention plan").click()
    page.wait_for_timeout(2000)
    check("prevention plan includes cervical screening", page.locator("text=Cervical cancer screening").count() > 0)
    check("prevention has official source links", page.locator("a[href^='https://www.who.int']").count() > 0)

    go(page, "/app/care-plans")
    check("care plan lists items", page.locator("text=Antenatal contact 1").count() > 0 or page.locator("text=Immunisation at birth").count() > 0)
    first_toggle = page.get_by_role("button", name="Mark as done").first
    if first_toggle.count():
        first_toggle.click(); page.wait_for_timeout(1200)
        check("marking an item done moves it to Done", page.get_by_role("heading", name="Done (").count() > 0 or page.locator("text=Mark as not done").count() > 0)
        page.get_by_role("button", name="Mark as not done").first.click(); page.wait_for_timeout(1000)
    check("record vaccination form present", page.get_by_label("Vaccine name").count() > 0)

    go(page, "/app/body")
    page.wait_for_function("() => !document.body.innerText.includes('Loading the body model')", timeout=120000)
    page.get_by_role("button", name="Head", exact=True).click()
    page.wait_for_timeout(600)
    page.select_option("#bm-sev", "moderate")
    page.fill("#bm-dur", "3")
    page.get_by_label("Fever or chills").check()
    page.get_by_role("button", name="Save this area").click()
    page.wait_for_timeout(800)
    check("body map summary records severity and duration", page.locator("text=severity moderate").count() > 0, "no summary line")
    check("body map records symptom", page.locator("text=fever or chills").count() > 0)
    page.screenshot(path=os.path.join(SHOTS, "journey_body_map.png"), full_page=False)

    go(page, "/app/settings")
    page.get_by_label("Low-bandwidth mode").check()
    page.wait_for_timeout(500)
    go(page, "/app/body")
    check("low-bandwidth hides 3D model", page.locator("text=Low-bandwidth mode is on").count() > 0)
    go(page, "/app/settings")
    page.get_by_label("Low-bandwidth mode").uncheck()

    go(page, "/app/discover?service=maternal")
    check("find care takes service from URL", page.locator("#service").input_value() == "maternal", page.locator("#service").input_value())
    check("find care offers use my location", page.get_by_role("button", name="Use my location").count() > 0)

    m = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True).new_page()
    login(m)
    for path in ["/app/maternal", "/app/body", "/app/care-plans", "/app/prevention", "/app/settings"]:
        go(m, path)
        overflow = m.evaluate("document.documentElement.scrollWidth > window.innerWidth")
        check(f"mobile no horizontal overflow {path}", not overflow, "page wider than viewport")
    m.screenshot(path=os.path.join(SHOTS, "journey_mobile_maternal.png"), full_page=False)

    check("no page errors", not [e for e in errors if "favicon" not in e], "; ".join(errors[:4]))
    browser.close()

print(json.dumps({"checks": len(results), "passed": len(results) - len(problems), "failed": len(problems), "problems": problems}, indent=2))
sys.exit(1 if problems else 0)
