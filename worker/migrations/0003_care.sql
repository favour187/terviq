CREATE TABLE care_profiles (
  patient_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  lmp TEXT,
  birth_date TEXT,
  child_name TEXT,
  age_years INTEGER,
  sex TEXT CHECK (sex IN ('female','male','other')),
  country TEXT NOT NULL DEFAULT 'NG',
  updated_at TEXT NOT NULL
);

CREATE TABLE care_items (
  id TEXT PRIMARY KEY,
  patient_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  module TEXT NOT NULL CHECK (module IN ('maternal','child','prevention','custom')),
  item_key TEXT NOT NULL,
  title TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL DEFAULT '',
  due_on TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('open','done')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (patient_id, module, item_key)
);

CREATE TABLE vaccinations (
  id TEXT PRIMARY KEY,
  patient_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  vaccine TEXT NOT NULL,
  given_on TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);
