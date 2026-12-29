"""Generate worker/migrations/0002_seed.sql.

Facilities are REAL (OpenStreetMap, ODbL). Patients, caregivers, providers and
referral/demand records are SYNTHETIC and labelled as such. No prices or
facility-specific financial assistance are invented; those tables stay empty
until a facility confirms them.
"""
import base64, hashlib, json, os, random, datetime

ROOT = os.path.join(os.path.dirname(__file__), "..", "..")
DATA = json.load(open(os.path.join(ROOT, "shared/data/abuja-facilities.json")))
FACS = DATA["facilities"]
NOW = "2026-12-28T08:00:00+01:00"
DEMO_PASSWORD = "TerviqDemo2026!"
ITER = 100000

def hash_pw(pw: str) -> str:
    salt = os.urandom(16)
    dk = hashlib.pbkdf2_hmac("sha256", pw.encode(), salt, ITER, dklen=32)
    b = lambda x: base64.urlsafe_b64encode(x).rstrip(b"=").decode()
    return f"pbkdf2_sha256${ITER}${b(salt)}${b(dk)}"

def q(v):
    if v is None: return "NULL"
    if isinstance(v, bool): return "1" if v else "0"
    if isinstance(v, (int, float)): return str(v)
    return "'" + str(v).replace("'", "''") + "'"

def ins(table, row):
    cols = ", ".join(row.keys())
    vals = ", ".join(q(v) for v in row.values())
    return f"INSERT INTO {table} ({cols}) VALUES ({vals});"

out = ["-- Terviq seed (migration 0002). Real facilities; synthetic people and demand data.", "PRAGMA foreign_keys = ON;"]

# --- Facilities -------------------------------------------------------------
for f in FACS:
    out.append(ins("facilities", {
        "id": f["id"], "name": f["name"], "type": f["type"], "district": f["district"],
        "city": f["city"], "country": f["country"], "lat": f["lat"], "lng": f["lng"],
        "address": f["address"], "phone": f["phone"],
        "languages_json": json.dumps(f["languages"]),
        "accessibility_json": json.dumps(f["accessibility"]),
        "financial_json": json.dumps(f["financialAssistance"]),
        "verification_json": json.dumps(f["verification"]),
        "data_source_json": json.dumps(f["dataSource"]),
        "updated_at": NOW,
    }))
    for s in f["services"]:
        out.append(ins("facility_services", {"facility_id": f["id"], "code": s["code"], "available": 1, "wait_days": None, "source": s["source"]}))

# Facility id shortcuts for demo accounts (all real facilities)
GARKI = "osm-relation-12215285"       # Garki Hospital
WUSE = "osm-way-299202483"           # Wuse General Hospital
ST_JUDE = "osm-way-1327982776"       # St Jude Women's Clinic
LIMI = "osm-way-780665713"           # Limi Children's Hospital
NEW_HOPE = "osm-13978285032"         # New Hope Hospital & Maternity
EYE = "osm-9280067081"               # Eye Foundation Hospital
ids = {f["id"] for f in FACS}
for x in [GARKI, WUSE, ST_JUDE, LIMI, NEW_HOPE, EYE]:
    assert x in ids, x

# --- Users (SYNTHETIC) ------------------------------------------------------
pw = hash_pw(DEMO_PASSWORD)
USERS = [
    ("u-platform-admin", "platform.admin@terviq.demo", "Platform Admin (demo)", "platform_admin", None),
    ("u-facility-admin", "facility.admin@terviq.demo", "Facility Admin (demo, Wuse General)", "facility_admin", WUSE),
    ("u-provider", "provider@terviq.demo", "Provider (demo, Garki Hospital)", "provider", GARKI),
    ("u-patient-amina", "amina@terviq.demo", "Amina Bello (SYNTHETIC)", "patient", None),
    ("u-patient-chinedu", "chinedu@terviq.demo", "Chinedu Okafor (SYNTHETIC)", "patient", None),
    ("u-patient-grace", "grace@terviq.demo", "Grace Adeyemi (SYNTHETIC)", "patient", None),
    ("u-caregiver-ruth", "caregiver@terviq.demo", "Ruth Eze (SYNTHETIC caregiver)", "caregiver", None),
]
for uid, email, name, role, fac in USERS:
    out.append(ins("users", {"id": uid, "email": email, "name": name, "role": role, "password_hash": pw,
                             "facility_id": fac, "is_demo": 1, "created_at": NOW}))

# --- Patient profiles (SYNTHETIC) ------------------------------------------
PROFILES = {
    "u-patient-amina": dict(
        communication={"preferred": ["write", "speech"], "notes": "Prefers clear written instructions in English or Hausa.", "speechRate": "slow"},
        accessibility={"wheelchair": True, "lowVision": False, "signLanguage": False, "needsCompanion": False},
        health={"summary": "Synthetic record. Reports knee pain when walking.", "allergies": "None recorded (synthetic)", "medications": "None recorded (synthetic)"},
        emergency={"name": "Hadiza Bello (synthetic)", "phone": "+234 000 000 0000", "relationship": "Sister"},
        languages=["en", "ha"], budget=20000, lat=9.0357, lng=7.4898),
    "u-patient-chinedu": dict(
        communication={"preferred": ["picture_board", "text_to_speech"], "notes": "Uses picture board. Does not speak at times. Pidgin is preferred.", "speechRate": "normal"},
        accessibility={"wheelchair": False, "lowVision": False, "signLanguage": False, "needsCompanion": True},
        health={"summary": "Synthetic record. Reports dizziness and tiredness.", "allergies": "None recorded (synthetic)", "medications": "None recorded (synthetic)"},
        emergency={"name": "Ruth Eze (synthetic)", "phone": "+234 000 000 0001", "relationship": "Caregiver"},
        languages=["en", "pcm"], budget=10000, lat=9.0765, lng=7.4721),
    "u-patient-grace": dict(
        communication={"preferred": ["sign_language", "write"], "notes": "Deaf. Uses Nigerian Sign Language. Please write notes or use an interpreter.", "speechRate": "n/a"},
        accessibility={"wheelchair": False, "lowVision": False, "signLanguage": True, "needsCompanion": False},
        health={"summary": "Synthetic record. Seeking antenatal follow-up.", "allergies": "None recorded (synthetic)", "medications": "None recorded (synthetic)"},
        emergency={"name": "Tope Adeyemi (synthetic)", "phone": "+234 000 000 0002", "relationship": "Partner"},
        languages=["en", "nsl"], budget=30000, lat=9.0650, lng=7.4150),
}
for uid, p in PROFILES.items():
    out.append(ins("patient_profiles", {"user_id": uid, "communication_json": json.dumps(p["communication"]),
        "accessibility_json": json.dumps(p["accessibility"]), "health_json": json.dumps(p["health"]),
        "emergency_json": json.dumps(p["emergency"]), "languages_json": json.dumps(p["languages"]),
        "budget_ngn": p["budget"], "location_lat": p["lat"], "location_lng": p["lng"], "updated_at": NOW}))

# --- Caregiver link (Ruth -> Chinedu, active; Ruth -> Amina, pending) ------
out.append(ins("caregiver_links", {"id": "cl-1", "caregiver_id": "u-caregiver-ruth", "patient_id": "u-patient-chinedu",
    "status": "active", "scopes_json": json.dumps(["journey", "reminders", "prep", "communication"]), "created_at": NOW, "updated_at": NOW}))
out.append(ins("caregiver_links", {"id": "cl-2", "caregiver_id": "u-caregiver-ruth", "patient_id": "u-patient-amina",
    "status": "pending", "scopes_json": json.dumps(["journey", "reminders"]), "created_at": NOW, "updated_at": NOW}))

# --- Summaries, consents, referrals, appointments (SYNTHETIC) --------------
SUMMARY_GRACE = {
    "reasonForVisit": "Antenatal follow-up (synthetic scenario)",
    "concerns": ["Requests antenatal follow-up", "Deaf; uses Nigerian Sign Language"],
    "bodyAreas": [], "communicationPreferences": ["Sign language or written notes", "Please write key instructions"],
    "accessibilityNeeds": ["Sign language interpreter or written communication"], "languages": ["English", "Nigerian Sign Language"],
    "emergency": ["Tope Adeyemi (synthetic), partner"], "generatedBy": "deterministic",
    "disclaimer": "Terviq organises what the patient has shared. It does not diagnose or prescribe. A healthcare professional must review all information.",
}
out.append(ins("summaries", {"id": "sum-grace-1", "patient_id": "u-patient-grace", "created_by": "u-patient-grace",
    "data_json": json.dumps(SUMMARY_GRACE), "generated_by": "deterministic", "created_at": "2026-12-20T10:00:00+01:00"}))
out.append(ins("consents", {"id": "con-grace-1", "patient_id": "u-patient-grace", "facility_id": ST_JUDE,
    "purpose": "Referral handover for antenatal follow-up", "scope_json": json.dumps(["summary", "communication", "accessibility"]),
    "status": "active", "created_at": "2026-12-20T10:05:00+01:00", "revoked_at": None}))
out.append(ins("referrals", {"id": "ref-grace-1", "patient_id": "u-patient-grace", "facility_id": ST_JUDE, "service_code": "maternal",
    "summary_id": "sum-grace-1", "consent_id": "con-grace-1", "status": "received", "created_at": "2026-12-20T10:06:00+01:00", "updated_at": "2026-12-21T09:00:00+01:00"}))
out.append(ins("appointments", {"id": "apt-grace-1", "patient_id": "u-patient-grace", "facility_id": ST_JUDE, "service_code": "maternal",
    "referral_id": "ref-grace-1", "status": "confirmed", "requested_for": "2027-01-06", "scheduled_for": "2027-01-06T09:30:00+01:00",
    "notes": "Interpreter requested (synthetic).", "created_at": "2026-12-21T09:10:00+01:00", "updated_at": "2026-12-21T09:10:00+01:00"}))

out.append(ins("summaries", {"id": "sum-chinedu-1", "patient_id": "u-patient-chinedu", "created_by": "u-caregiver-ruth",
    "data_json": json.dumps({"reasonForVisit": "Dizziness and tiredness (synthetic scenario)", "concerns": ["Reports dizziness", "Reports fatigue", "Needs water"],
        "bodyAreas": [{"region": "head", "side": "front", "note": "Pointed to the head"}], "communicationPreferences": ["Picture board", "Text to speech", "Pidgin preferred"],
        "accessibilityNeeds": ["Companion recommended"], "languages": ["English", "Nigerian Pidgin"], "emergency": ["Ruth Eze (synthetic), caregiver"],
        "generatedBy": "deterministic", "disclaimer": "Terviq organises what the patient has shared. It does not diagnose or prescribe. A healthcare professional must review all information."}),
    "generated_by": "deterministic", "created_at": "2026-12-27T15:00:00+01:00"}))

REMINDERS = [
    ("rem-1", "u-patient-grace", "Antenatal appointment at St Jude Women's Clinic (synthetic)", "2027-01-05T08:00:00+01:00", "u-patient-grace", "open"),
    ("rem-2", "u-patient-chinedu", "Take water and rest (synthetic)", "2026-12-29T08:00:00+01:00", "u-caregiver-ruth", "open"),
]
for r in REMINDERS:
    out.append(ins("reminders", {"id": r[0], "patient_id": r[1], "title": r[2], "due_at": r[3], "created_by": r[4], "status": r[5], "created_at": NOW}))

EVENTS = [
    ("ev-1", "u-patient-grace", "summary", "Health summary created", "Structured summary generated from the patient's own words.", "patient", "2026-12-20T10:00:00+01:00"),
    ("ev-2", "u-patient-grace", "handover", "Handover sent to St Jude Women's Clinic", "With explicit consent. Scope: summary, communication, accessibility.", "patient", "2026-12-20T10:06:00+01:00"),
    ("ev-3", "u-patient-grace", "referral", "Referral received", "Facility confirmed receipt.", "provider", "2026-12-21T09:00:00+01:00"),
    ("ev-4", "u-patient-grace", "appointment", "Appointment confirmed", "Scheduled for 6 January 2027. Interpreter requested.", "provider", "2026-12-21T09:10:00+01:00"),
    ("ev-5", "u-patient-chinedu", "summary", "Summary created with caregiver", "Caregiver used the picture board on the patient's behalf.", "caregiver", "2026-12-27T15:00:00+01:00"),
]
for e in EVENTS:
    out.append(ins("journey_events", {"id": e[0], "patient_id": e[1], "kind": e[2], "title": e[3], "detail": e[4], "actor_role": e[5], "created_at": e[6]}))

out.append(ins("feedback", {"id": "fb-1", "patient_id": "u-patient-grace", "appointment_id": "apt-grace-1", "rating": 4, "accessibility_rating": 3,
    "comment": "Written notes were helpful. Ask for a ramp at the entrance (synthetic feedback).", "created_at": "2026-12-22T12:00:00+01:00"}))

# --- Demand signals (SYNTHETIC, for equity demo) ---------------------------
AREAS_DEMO = ["Garki", "Wuse", "Maitama", "Asokoro", "Gwarinpa", "Kubwa", "Jabi", "Utako", "Dutse", "Nyanya", "Lugbe", "Galadimawa", "Gwagwalada", "Kuje", "Bwari", "Karshi"]
SERV = ["primary_care", "maternal", "paediatrics", "eye_care", "dental", "mental_health", "diagnostics_lab", "physiotherapy", "emergency"]
rng = random.Random(2026)
# Weights make far-out areas and specialist services look more constrained, so gaps show.
far = {"Kuje", "Bwari", "Karshi", "Gwagwalada", "Lugbe", "Dutse", "Kubwa"}
sid = 0
for area in AREAS_DEMO:
    for _ in range(rng.randint(10, 18)):
        sid += 1
        svc = rng.choices(SERV, weights=[5, 3, 2, 2, 2, 1, 3, 1, 2])[0]
        wc = 1 if rng.random() < (0.22 if area in far else 0.12) else 0
        lang = rng.choice(["ha", "ig", "yo", "pcm"]) if rng.random() < (0.3 if area in far else 0.15) else None
        cost = 1 if rng.random() < (0.45 if area in far else 0.25) else 0
        nomatch = 1 if (area in far and svc in ("eye_care", "dental", "mental_health", "physiotherapy")) and rng.random() < 0.5 else 0
        day = rng.randint(1, 28)
        out.append(ins("demand_signals", {"id": f"ds-{sid:04d}", "area": area, "service_code": svc, "wheelchair_need": wc,
            "language_need": lang, "cost_barrier": cost, "no_match": nomatch, "synthetic": 1,
            "created_at": f"2026-12-{day:02d}T12:00:00+01:00"}))

open(os.path.join(ROOT, "worker/migrations/0002_seed.sql"), "w").write("\n".join(out) + "\n")
print("facilities", len(FACS), "statements", len(out), "demand", sid)
