-- Terviq D1 schema (migration 0001). All patient data is SYNTHETIC in the demo.
PRAGMA foreign_keys = ON;

CREATE TABLE facilities (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('hospital','clinic','health_centre','specialist')),
  district TEXT NOT NULL,
  city TEXT NOT NULL,
  country TEXT NOT NULL,
  lat REAL NOT NULL,
  lng REAL NOT NULL,
  address TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  languages_json TEXT NOT NULL DEFAULT '[]',
  accessibility_json TEXT NOT NULL,
  financial_json TEXT NOT NULL DEFAULT '[]',
  verification_json TEXT NOT NULL,
  data_source_json TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE facility_services (
  facility_id TEXT NOT NULL REFERENCES facilities(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  available INTEGER NOT NULL DEFAULT 1,
  wait_days INTEGER,
  source TEXT NOT NULL DEFAULT 'inferred',
  PRIMARY KEY (facility_id, code)
);

CREATE TABLE facility_prices (
  facility_id TEXT NOT NULL REFERENCES facilities(id) ON DELETE CASCADE,
  service_code TEXT NOT NULL,
  amount_ngn INTEGER NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('verified','estimate')),
  note TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL,
  PRIMARY KEY (facility_id, service_code)
);

CREATE TABLE users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('patient','caregiver','provider','facility_admin','platform_admin')),
  password_hash TEXT NOT NULL,
  facility_id TEXT REFERENCES facilities(id),
  is_demo INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE patient_profiles (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  communication_json TEXT NOT NULL DEFAULT '{}',
  accessibility_json TEXT NOT NULL DEFAULT '{}',
  health_json TEXT NOT NULL DEFAULT '{}',
  emergency_json TEXT NOT NULL DEFAULT '{}',
  languages_json TEXT NOT NULL DEFAULT '[]',
  budget_ngn INTEGER,
  location_lat REAL,
  location_lng REAL,
  updated_at TEXT NOT NULL
);

CREATE TABLE caregiver_links (
  id TEXT PRIMARY KEY,
  caregiver_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  patient_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('pending','active','revoked')),
  scopes_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (caregiver_id, patient_id)
);

CREATE TABLE summaries (
  id TEXT PRIMARY KEY,
  patient_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_by TEXT NOT NULL,
  data_json TEXT NOT NULL,
  generated_by TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE consents (
  id TEXT PRIMARY KEY,
  patient_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  facility_id TEXT REFERENCES facilities(id),
  purpose TEXT NOT NULL,
  scope_json TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('active','revoked')),
  created_at TEXT NOT NULL,
  revoked_at TEXT
);

CREATE TABLE referrals (
  id TEXT PRIMARY KEY,
  patient_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  facility_id TEXT NOT NULL REFERENCES facilities(id),
  service_code TEXT NOT NULL,
  summary_id TEXT REFERENCES summaries(id),
  consent_id TEXT REFERENCES consents(id),
  status TEXT NOT NULL CHECK (status IN ('sent','received','scheduled','completed','declined','closed')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE appointments (
  id TEXT PRIMARY KEY,
  patient_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  facility_id TEXT NOT NULL REFERENCES facilities(id),
  service_code TEXT NOT NULL,
  referral_id TEXT REFERENCES referrals(id),
  status TEXT NOT NULL CHECK (status IN ('requested','confirmed','rescheduled','completed','cancelled')),
  requested_for TEXT,
  scheduled_for TEXT,
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE journey_events (
  id TEXT PRIMARY KEY,
  patient_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  title TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT '',
  actor_role TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE feedback (
  id TEXT PRIMARY KEY,
  patient_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  appointment_id TEXT REFERENCES appointments(id),
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  accessibility_rating INTEGER CHECK (accessibility_rating BETWEEN 1 AND 5),
  comment TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE TABLE reminders (
  id TEXT PRIMARY KEY,
  patient_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  due_at TEXT NOT NULL,
  created_by TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('open','done')),
  created_at TEXT NOT NULL
);

CREATE TABLE share_links (
  id TEXT PRIMARY KEY,
  patient_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  summary_id TEXT NOT NULL REFERENCES summaries(id),
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  revoked_at TEXT,
  created_at TEXT NOT NULL
);

-- Audit log stores identifiers and actions only, never patient content.
CREATE TABLE audit_log (
  id TEXT PRIMARY KEY,
  actor_id TEXT,
  actor_role TEXT,
  action TEXT NOT NULL,
  entity TEXT NOT NULL,
  entity_id TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX idx_services_code ON facility_services(code, available);
CREATE INDEX idx_referrals_facility ON referrals(facility_id, status);
CREATE INDEX idx_appointments_facility ON appointments(facility_id, status);
CREATE INDEX idx_events_patient ON journey_events(patient_id, created_at);
CREATE INDEX idx_audit_created ON audit_log(created_at);

-- Demonstration demand signals for the equity dashboard. synthetic = 1 always in the demo.
CREATE TABLE demand_signals (
  id TEXT PRIMARY KEY,
  area TEXT NOT NULL,
  service_code TEXT NOT NULL,
  wheelchair_need INTEGER NOT NULL DEFAULT 0,
  language_need TEXT,
  cost_barrier INTEGER NOT NULL DEFAULT 0,
  no_match INTEGER NOT NULL DEFAULT 0,
  synthetic INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);
CREATE INDEX idx_demand_area ON demand_signals(area, service_code);
