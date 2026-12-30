"""Record a ~3 minute screen tour of the live Terviq site. Output: video/raw/*.webm"""
import os, glob, shutil
from playwright.sync_api import sync_playwright
BASE = os.environ.get("TERVIQ_URL", "https://terviq.favprojects.workers.dev")
PW = "TerviqDemo2026!"
RAW = os.path.join(os.path.dirname(__file__), "raw")
shutil.rmtree(RAW, ignore_errors=True)
def pause(pg, ms): pg.wait_for_timeout(ms)
def smooth(pg, steps=6):
    for _ in range(steps):
        pg.mouse.wheel(0, 260); pg.wait_for_timeout(450)

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={"width": 1280, "height": 720}, record_video_dir=RAW, record_video_size={"width": 1280, "height": 720})
    ctx.add_init_script("localStorage.setItem('terviq.prefs', JSON.stringify({dark:false}))")
    pg = ctx.new_page()
    # 1. Landing page: the problem and the countries
    pg.goto(BASE + "/"); pg.wait_for_load_state("load"); pause(pg, 9000)
    smooth(pg, 5); pause(pg, 6000)
    # 2. Sign up (shows real account creation)
    pg.goto(BASE + "/signup"); pg.wait_for_load_state("load"); pause(pg, 9000)
    # 3. Sign in as the demo patient
    pg.goto(BASE + "/login"); pg.wait_for_load_state("load"); pause(pg, 1500)
    pg.fill("#email", "amina@terviq.demo", ); pause(pg, 600)
    pg.fill("#password", PW); pause(pg, 800)
    pg.click("button[type=submit]"); pg.wait_for_url(lambda u: "/app" in u, timeout=30000); pause(pg, 3500)
    # 4. Overview
    smooth(pg, 4); pause(pg, 8000)
    # 5. Find Care, any country: place search, then a live result
    pg.goto(BASE + "/app/discover"); pg.wait_for_load_state("load"); pause(pg, 3000)
    pg.select_option("#country", "KE"); pause(pg, 1500)
    pg.fill("#place", "Nairobi", ); pause(pg, 800)
    pg.click("button[aria-label='Search place']"); pg.wait_for_selector("ul[aria-label='Place results'] button", timeout=20000); pause(pg, 1800)
    pg.locator("ul[aria-label='Place results'] button").first.click(); pause(pg, 1500)
    pg.get_by_role("button", name="Find matching facilities").click()
    pg.wait_for_selector("text=Live search of OpenStreetMap", timeout=60000); pause(pg, 3000)
    smooth(pg, 6); pause(pg, 6000)
    # 6. Body map (3D)
    pg.goto(BASE + "/app/body"); pg.wait_for_load_state("load"); pause(pg, 14000); smooth(pg, 3); pause(pg, 4000)
    # 7. Care plans and the health passport
    pg.goto(BASE + "/app/care-plans"); pg.wait_for_load_state("load"); pause(pg, 8000); smooth(pg, 3); pause(pg, 3000)
    pg.goto(BASE + "/app/passport"); pg.wait_for_load_state("load"); pause(pg, 9000); smooth(pg, 3); pause(pg, 3000)
    # 7b. Prevention, messages, and the care journey
    pg.goto(BASE + "/app/prevention"); pg.wait_for_load_state("load"); pause(pg, 8000); smooth(pg, 3); pause(pg, 3000)
    pg.goto(BASE + "/app/communicate"); pg.wait_for_load_state("load"); pause(pg, 9000)
    pg.goto(BASE + "/app/journey"); pg.wait_for_load_state("load"); pause(pg, 8000); smooth(pg, 3); pause(pg, 3000)
    # 8. Settings: data and accessibility choices
    pg.goto(BASE + "/app/settings"); pg.wait_for_load_state("load"); pause(pg, 8000)
    # 9. Privacy and terms
    pg.goto(BASE + "/privacy"); pg.wait_for_load_state("load"); pause(pg, 9000); smooth(pg, 3); pause(pg, 3000)
    ctx.close(); b.close()
vids = glob.glob(os.path.join(RAW, "*.webm"))
print("recorded", vids)
