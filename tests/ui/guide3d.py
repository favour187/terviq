import os, sys, json
from playwright.sync_api import sync_playwright

BASE = os.environ.get("TERVIQ_URL", "http://127.0.0.1:8787")
PW = "TerviqDemo2026!"
SHOTS = os.path.join(os.path.dirname(__file__), "..", "..", "screenshots")
os.makedirs(SHOTS, exist_ok=True)
results, problems = [], []

def check(name, ok, detail=""):
    results.append((name, ok))
    if not ok:
        problems.append(f"{name}: {detail}")

with sync_playwright() as p:
    browser = p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    ctx = browser.new_context(viewport={"width": 1280, "height": 1000})
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
    page.on("console", lambda m: errors.append(f"console: {m.text}") if m.type == "error" else None)

    page.goto(f"{BASE}/login")
    page.fill("#email", "amina@terviq.demo"); page.fill("#password", PW); page.click("button[type=submit]")
    page.wait_for_url(lambda u: "/app" in u, timeout=20000)

    page.goto(f"{BASE}/app/guide"); page.wait_for_load_state("load")
    page.wait_for_selector("h1", timeout=30000)
    check("guide page has heading", page.locator("h1").count() > 0)
    page.wait_for_function("() => !document.body.innerText.includes('Loading the body model')", timeout=90000)
    check("body model loaded", True)
    try:
        page.wait_for_selector("canvas", state="attached", timeout=60000)
    except Exception:
        pass
    canvas = page.locator("canvas").first
    check("webgl canvas present", canvas.count() > 0)
    page.wait_for_timeout(1500)
    page.screenshot(path=os.path.join(SHOTS, "guide_body_3d.png"), timeout=120000)

    box = canvas.bounding_box()
    page.mouse.click(box["x"] + box["width"] * 0.5, box["y"] + box["height"] * 0.3)
    page.wait_for_timeout(800)
    chosen = page.locator("text=Chosen:").count()
    check("tap on body picks a region", chosen > 0, "no Chosen text after tap")
    page.screenshot(path=os.path.join(SHOTS, "guide_body_tap.png"), timeout=120000)

    page.get_by_role("button", name="Heart", exact=True).click()
    page.wait_for_timeout(800)
    check("organ picked from list", page.locator("text=Chosen:").locator("..").inner_text().find("Heart") >= 0)
    page.get_by_label("Show inside (organs)").check()
    page.wait_for_timeout(2000)
    # Software WebGL on the test sandbox can stall while capturing the transparent "inside" view.
    # The toggle and organ checks below still verify the feature; the picture is best-effort.
    try:
        page.screenshot(path=os.path.join(SHOTS, "guide_organs_3d.png"), timeout=45000)
    except Exception as e:
        print("note: inside-view screenshot skipped (software WebGL stall):", str(e).splitlines()[0][:80])
    check("inside toggle on", page.get_by_label("Show inside (organs)").is_checked())

    page.get_by_role("button", name="Next: Heart selected").click()
    page.wait_for_timeout(800)
    page.get_by_role("button", name="Fever or feeling hot").click()
    page.get_by_role("button", name="Next", exact=True).click()
    page.fill("#age", "34")
    page.get_by_role("button", name="Next", exact=True).click()
    page.get_by_role("button", name="Show my next steps").click()
    page.wait_for_selector("text=Paracetamol", timeout=20000)
    check("adult fever shows paracetamol dose", page.locator("text=1000 mg per dose").count() > 0)
    page.screenshot(path=os.path.join(SHOTS, "guide_result.png"), full_page=True)

    check("no page errors", not [e for e in errors if "favicon" not in e and "Failed to load resource" not in e], "; ".join(errors[:4]))

    m = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True).new_page()
    m.goto(f"{BASE}/login")
    m.fill("#email", "amina@terviq.demo"); m.fill("#password", PW); m.click("button[type=submit]")
    m.wait_for_url(lambda u: "/app" in u, timeout=20000)
    m.goto(f"{BASE}/app/guide"); m.wait_for_load_state("load")
    overflow = m.evaluate("document.documentElement.scrollWidth > window.innerWidth")
    check("mobile guide no horizontal overflow", not overflow, "page wider than viewport")
    m.screenshot(path=os.path.join(SHOTS, "guide_mobile.png"))
    browser.close()

passed = sum(1 for _, ok in results if ok)
print(json.dumps({"checks": len(results), "passed": passed, "failed": len(results) - passed, "problems": problems}, indent=2))
sys.exit(1 if problems else 0)
