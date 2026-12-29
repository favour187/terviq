"""Build Greater Accra facilities from OpenStreetMap (ODbL) and write worker/migrations/0004_ghana.sql.

Only care facilities are kept (pharmacies excluded). Services are INFERRED from names and tags,
recorded as source 'inferred', and must be confirmed by each facility. No prices are invented.
Source: overpass.openstreetmap.fr (fetched 2026-12-28). Re-run with the saved JSON in /tmp.
"""
import json, os, re, sys

ROOT = os.path.join(os.path.dirname(__file__), "..", "..")
RAW = sys.argv[1] if len(sys.argv) > 1 else "/tmp/gh.json"
RETRIEVED = "2026-12-28"
NOW = "2026-12-28T08:00:00+00:00"

def kind(t):
    a = t.get("amenity") or t.get("healthcare") or ""
    return a

def ftype(t):
    k = kind(t)
    if k == "hospital": return "hospital"
    if k == "dentist": return "specialist"
    if k == "centre" or "health" in (t.get("name") or "").lower() and "centre" in (t.get("name") or "").lower(): return "health_centre"
    return "clinic"

def services(name, t):
    n = (name or "").lower()
    out = []
    k = kind(t)
    if k in ("hospital", "clinic", "doctors", "centre"): out.append("primary_care")
    if k == "dentist": out.append("dental")
    if k == "hospital": out.append("emergency")
    if re.search(r"matern|women|obstet|antenatal|gynae|gynec", n): out.append("maternal")
    if re.search(r"child|paed|pediat|children", n): out.append("paediatrics")
    if re.search(r"\beye\b|optical|ophthal", n): out.append("eye_care")
    if re.search(r"mental|psych", n): out.append("mental_health")
    if re.search(r"lab|diagnos|scan|imaging|radiolog", n): out.append("diagnostics_lab")
    if re.search(r"physio|rehab", n): out.append("physiotherapy")
    if re.search(r"\bent\b|ear, nose|ear nose", n): out.append("ent")
    return sorted(set(out))

def q(v):
    if v is None: return "NULL"
    if isinstance(v, (int, float)): return str(v)
    return "'" + str(v).replace("'", "''") + "'"

d = json.load(open(RAW))
facs = []
seen = set()
for e in d["elements"]:
    t = e.get("tags", {})
    name = t.get("name")
    if not name or kind(t) not in ("hospital", "clinic", "doctors", "dentist", "centre"):
        continue
    if kind(t) == "centre" and "health" not in name.lower() and "medical" not in name.lower():
        continue
    lat = e.get("lat") or e.get("center", {}).get("lat")
    lng = e.get("lon") or e.get("center", {}).get("lon")
    if lat is None or lng is None: continue
    key = name.lower().strip()
    if key in seen: continue
    seen.add(key)
    fid = f"osm-{e['type']}-{e['id']}"
    phone = t.get("phone") or t.get("contact:phone") or ""
    addr = t.get("addr:full") or ", ".join(x for x in [t.get("addr:housenumber"), t.get("addr:street"), t.get("addr:suburb") or t.get("addr:neighbourhood")] if x) or "Accra, Ghana"
    svc = services(name, t)
    facs.append({
        "id": fid, "name": name, "type": ftype(t), "district": t.get("addr:suburb") or "Greater Accra",
        "city": t.get("addr:city") or "Accra", "country": "GH", "lat": round(lat, 6), "lng": round(lng, 6),
        "address": addr, "phone": phone,
        "dataSource": {"name": "OpenStreetMap", "osmId": f"{e['type']}/{e['id']}", "licence": "ODbL © OpenStreetMap contributors", "retrieved": RETRIEVED},
        "verification": {"location": "osm", "contact": "osm" if phone else "none", "services": "inferred", "prices": "none", "languages": "none", "accessibility": "unknown"},
        "services": [{"code": c, "available": True, "source": "inferred"} for c in svc],
        "accessibility": {"wheelchair": "unknown", "signLanguage": None, "communicationBoard": None, "hearingLoop": None, "lowVision": None, "transport": "unknown", "accommodations": []},
        "languages": [], "financialAssistance": [], "prices": [],
    })

facs.sort(key=lambda f: f["name"])
json.dump({"meta": {"country": "GH", "area": "Greater Accra", "source": "OpenStreetMap via overpass.openstreetmap.fr", "licence": "ODbL © OpenStreetMap contributors", "retrieved": RETRIEVED, "count": len(facs)}, "facilities": facs},
          open(os.path.join(ROOT, "shared/data/accra-facilities.json"), "w"), indent=1, ensure_ascii=False)

out = ["-- Greater Accra facilities (migration 0004). Real facilities from OpenStreetMap (ODbL). Services are inferred from names and tags."]
for f in facs:
    cols = {
        "id": f["id"], "name": f["name"], "type": f["type"], "district": f["district"], "city": f["city"], "country": "GH",
        "lat": f["lat"], "lng": f["lng"], "address": f["address"], "phone": f["phone"],
        "languages_json": "[]", "accessibility_json": json.dumps(f["accessibility"]), "financial_json": "[]",
        "verification_json": json.dumps(f["verification"]), "data_source_json": json.dumps(f["dataSource"]), "updated_at": NOW,
    }
    out.append(f"INSERT INTO facilities ({', '.join(cols)}) VALUES ({', '.join(q(v) for v in cols.values())});")
    for s in f["services"]:
        out.append(f"INSERT INTO facility_services (facility_id, code, available, wait_days, source) VALUES ({q(f['id'])}, {q(s['code'])}, 1, NULL, 'inferred');")
open(os.path.join(ROOT, "worker/migrations/0004_ghana.sql"), "w").write("\n".join(out) + "\n")
print("facilities", len(facs), "services", sum(len(f["services"]) for f in facs))
