"""Builds the four 3D figures with Cloud Sentient Forge from the reference photos in forge/input/.
Reads FORGE_TOKEN from the environment (never stored in files). Saves job records to forge/jobs/ and GLB files to forge/out/.
Run: FORGE_TOKEN=... python3 scripts/forge/build_bodies.py"""
import base64, json, os, sys, time, urllib.request

ROOT = os.path.join(os.path.dirname(__file__), "..", "..")
IN = os.path.join(ROOT, "forge", "input")
JOBS = os.path.join(ROOT, "forge", "jobs")
OUT = os.path.join(ROOT, "forge", "out")
API = "https://forge.cloudsentient.xyz/v1"
NAMES = ["male_fair", "male_dark", "female_fair", "female_dark"]
UA = {"User-Agent": "terviq-body-builder/1.0"}

def call(method, url, token, body=None):
    headers = {"Authorization": "Bearer " + token, "Content-Type": "application/json", **UA}
    req = urllib.request.Request(url, method=method, headers=headers, data=None if body is None else json.dumps(body).encode())
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.loads(r.read())

def submit(token, name):
    img = base64.b64encode(open(os.path.join(IN, name + ".jpg"), "rb").read()).decode()
    spec = {"wait": 0, "spec": {"name": name, "units": "mm", "parts": [{"name": "figure", "ops": [
        {"op": "reconstruct", "image": "data:image/jpeg;base64," + img, "height": 1700, "texture": True}]}],
        "exports": ["glb"], "inspection": {"views": ["front", "iso"]}}}
    return call("POST", API + "/jobs", token, spec)

def poll(token, job_id, limit_s=1500):
    t0 = time.time()
    while time.time() - t0 < limit_s:
        j = call("GET", f"{API}/jobs/{job_id}?wait=20", token)
        if j.get("status") in ("succeeded", "failed", "error"):
            return j
        time.sleep(5)
    return {"status": "timeout", "id": job_id}

def main():
    token = os.environ.get("FORGE_TOKEN", "")
    if not token:
        sys.exit("Set FORGE_TOKEN in the environment.")
    os.makedirs(JOBS, exist_ok=True); os.makedirs(OUT, exist_ok=True)
    jobs = {}
    for n in NAMES:
        existing = os.path.join(JOBS, n + ".json")
        if os.path.exists(existing):
            jobs[n] = json.load(open(existing))
        else:
            jobs[n] = submit(token, n)
            if not jobs[n].get("id"):
                sys.exit(f"{n}: submission failed: {str(jobs[n])[:200]}")
            json.dump(jobs[n], open(existing, "w"), indent=1)
        print(n, "submitted", jobs[n].get("id"), flush=True)
    for n in NAMES:
        job_id = jobs[n]["id"]
        j = poll(token, job_id)
        json.dump(j, open(os.path.join(JOBS, n + ".result.json"), "w"), indent=1)
        print(n, "status", j.get("status"), flush=True)
        if j.get("status") != "succeeded":
            continue
        links = j.get("links") or {}
        glb_url = links.get("glb") or next((a.get("url") for a in j.get("assets", []) if str(a.get("name", "")).endswith(".glb")), None)
        if not glb_url:
            print(n, "no glb link in result", list(links.keys()), flush=True); continue
        req = urllib.request.Request(glb_url, headers=UA)
        with urllib.request.urlopen(req, timeout=120) as r:
            open(os.path.join(OUT, n + ".glb"), "wb").write(r.read())
        print(n, "saved", os.path.join(OUT, n + ".glb"), flush=True)

if __name__ == "__main__":
    main()
