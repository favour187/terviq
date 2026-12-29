"""Build the Abuja facility dataset from OpenStreetMap (ODbL) records.

Only facts present in OSM are copied (name, type, coordinates, phone, wheelchair tag).
Services are INFERRED from the facility name/type and are always flagged unverified.
Prices, languages and financial assistance are NOT invented: they are left empty
and shown to users as 'not yet verified'.
"""
import json, re, hashlib

raw = json.load(open("data/osm_abuja_raw.json"))["elements"]
EXCLUDE = re.compile(r"pharmacy|pharmaceutical|supermarket|medicine shop|medicine & stores|stores|symbols", re.I)

def infer_services(name: str, kind: str):
    n = name.lower()
    s = set()
    if kind == "hospital" or kind == "clinic":
        s.add("primary_care")
    if re.search(r"matern|maternity|women|birth|antenatal|st jude", n): s.add("maternal")
    if re.search(r"child|paed|limi", n): s.add("paediatrics")
    if re.search(r"eye", n): s.add("eye_care")
    if re.search(r"dental|dentist|maxillo|smile", n): s.add("dental")
    if kind == "laboratory" or re.search(r"lab|diagnos|scan|ultrasound|echolab|synlab|medix", n): s.add("diagnostics_lab")
    if re.search(r"physio|rehab", n): s.add("physiotherapy")
    if kind == "hospital" and re.search(r"hospital|medical centre|medical center|general|teaching|federal medical", n): s.add("emergency")
    return sorted(s)

def district_of(tags):
    for k in ("addr:suburb", "addr:district", "addr:city", "addr:place"):
        if tags.get(k):
            return tags[k]
    return "Abuja (FCT)"

facilities, seen = [], set()
for e in raw:
    t = e.get("tags", {})
    name = t.get("name", "").strip()
    kind_raw = t.get("amenity") or t.get("healthcare") or ""
    if not name or EXCLUDE.search(name) or kind_raw in ("pharmacy", "doctors", ""):
        continue
    lat = e.get("lat") or (e.get("center") or {}).get("lat")
    lng = e.get("lon") or (e.get("center") or {}).get("lon")
    if lat is None or lng is None:
        continue
    key = name.lower()
    if key in seen:
        continue
    seen.add(key)
    if kind_raw == "hospital": ftype = "hospital"
    elif kind_raw == "laboratory": ftype = "specialist"
    elif kind_raw in ("dentist",): ftype = "specialist"
    elif kind_raw == "centre": ftype = "health_centre"
    else: ftype = "clinic"
    if re.search(r"primary health|phc|health centre|health center|primary healthcare", name, re.I): ftype = "health_centre"
    fid = "osm-" + str(e["id"]) if e["type"] == "node" else f"osm-{e['type']}-{e['id']}"
    services = infer_services(name, kind_raw)
    wc = t.get("wheelchair")
    facilities.append({
        "id": fid,
        "name": name,
        "type": ftype,
        "district": district_of(t),
        "city": "Abuja",
        "country": "NG",
        "lat": round(float(lat), 5),
        "lng": round(float(lng), 5),
        "address": ", ".join(x for x in [t.get("addr:housenumber"), t.get("addr:street"), district_of(t)] if x) or "Abuja, FCT",
        "phone": (t.get("phone") or t.get("contact:phone") or "").split(";")[0].strip(),
        "dataSource": {"name": "OpenStreetMap", "osmId": f"{e['type']}/{e['id']}", "licence": "ODbL © OpenStreetMap contributors", "retrieved": "2026-12-28"},
        "wheelchairTag": wc or "unknown",
        "servicesInferred": services,
    })

facilities.sort(key=lambda f: f["name"])
json.dump(facilities, open("data/abuja_facilities_osm.json", "w"), indent=2, ensure_ascii=False)
print(len(facilities), "facilities")
for f in facilities:
    print(f["name"], "|", f["type"], "|", f["servicesInferred"], "|", f["wheelchairTag"], "|", f["phone"])
