-- Objectif Enfant : schéma initial
CREATE TABLE families (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  timezone TEXT NOT NULL DEFAULT 'Europe/Paris',
  weekly_points INTEGER NOT NULL DEFAULT 50,
  cents_per_point INTEGER NOT NULL DEFAULT 5,
  currency TEXT NOT NULL DEFAULT 'EUR',
  settle_dow INTEGER NOT NULL DEFAULT 5,      -- 0 = dimanche ... 5 = vendredi
  settle_hour INTEGER NOT NULL DEFAULT 18,
  created_at INTEGER NOT NULL
);

CREATE TABLE parents (
  id TEXT PRIMARY KEY,
  family_id TEXT NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  salt TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE children (
  id TEXT PRIMARY KEY,
  family_id TEXT NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  emoji TEXT NOT NULL DEFAULT '🦊',
  color TEXT NOT NULL DEFAULT '#ff8a3d',
  avatar_key TEXT,
  wallet INTEGER NOT NULL DEFAULT 0,
  target_reward_id TEXT,
  archived INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE INDEX idx_children_family ON children(family_id);

CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  family_id TEXT NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  parent_id TEXT REFERENCES parents(id) ON DELETE CASCADE,
  child_id TEXT REFERENCES children(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('parent','child')),
  device_name TEXT,
  created_at INTEGER NOT NULL,
  last_seen INTEGER NOT NULL
);

CREATE TABLE pairing_codes (
  code TEXT PRIMARY KEY,
  family_id TEXT NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  child_id TEXT NOT NULL REFERENCES children(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);

-- Règles (kind = 'rule', retire des points) et bonnes actions (kind = 'bonus', en ajoute)
CREATE TABLE behaviors (
  id TEXT PRIMARY KEY,
  family_id TEXT NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('rule','bonus')),
  title TEXT NOT NULL,
  emoji TEXT NOT NULL DEFAULT '⭐',
  points INTEGER NOT NULL DEFAULT 1,
  active INTEGER NOT NULL DEFAULT 1,
  sort INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE INDEX idx_behaviors_family ON behaviors(family_id);

CREATE TABLE weeks (
  id TEXT PRIMARY KEY,
  child_id TEXT NOT NULL REFERENCES children(id) ON DELETE CASCADE,
  family_id TEXT NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  start_at INTEGER NOT NULL,
  end_at INTEGER NOT NULL,
  base_points INTEGER NOT NULL,
  max_points INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','settled')),
  settled_points INTEGER,
  settled_at INTEGER
);
CREATE INDEX idx_weeks_child ON weeks(child_id, status);
CREATE INDEX idx_weeks_due ON weeks(status, end_at);

-- Journal : tout ce qui bouge les points
CREATE TABLE events (
  id TEXT PRIMARY KEY,
  family_id TEXT NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  child_id TEXT NOT NULL REFERENCES children(id) ON DELETE CASCADE,
  week_id TEXT REFERENCES weeks(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('penalty','bonus','settlement','purchase','refund','adjust')),
  behavior_id TEXT,
  label TEXT NOT NULL,
  emoji TEXT NOT NULL DEFAULT '⭐',
  delta INTEGER NOT NULL,
  note TEXT,
  created_by TEXT,
  created_at INTEGER NOT NULL,
  undone_at INTEGER
);
CREATE INDEX idx_events_child ON events(child_id, created_at DESC);
CREATE INDEX idx_events_week ON events(week_id);

CREATE TABLE rewards (
  id TEXT PRIMARY KEY,
  family_id TEXT NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  emoji TEXT NOT NULL DEFAULT '🎁',
  image_key TEXT,
  cost_points INTEGER NOT NULL,
  real_cents INTEGER,            -- valeur réelle (ex. 999 pour 9,99 €), affichage seulement
  active INTEGER NOT NULL DEFAULT 1,
  sort INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE INDEX idx_rewards_family ON rewards(family_id);

CREATE TABLE redemptions (
  id TEXT PRIMARY KEY,
  family_id TEXT NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  child_id TEXT NOT NULL REFERENCES children(id) ON DELETE CASCADE,
  reward_id TEXT,
  title TEXT NOT NULL,
  emoji TEXT NOT NULL,
  cost_points INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','delivered','cancelled')),
  created_at INTEGER NOT NULL,
  resolved_at INTEGER
);
CREATE INDEX idx_redemptions_family ON redemptions(family_id, status);
