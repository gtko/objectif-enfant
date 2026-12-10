-- Missions cochées par l'enfant sur sa tablette, en attente de la validation d'un parent (une par mission et par période)
CREATE TABLE claims (
  id TEXT PRIMARY KEY,
  family_id TEXT NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  child_id TEXT NOT NULL REFERENCES children(id) ON DELETE CASCADE,
  week_id TEXT NOT NULL REFERENCES weeks(id) ON DELETE CASCADE,
  behavior_id TEXT NOT NULL,
  title TEXT NOT NULL,
  emoji TEXT NOT NULL,
  points INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','refused')),
  created_at INTEGER NOT NULL,
  resolved_at INTEGER,
  resolved_by TEXT
);
CREATE UNIQUE INDEX idx_claims_once ON claims(child_id, week_id, behavior_id);
CREATE INDEX idx_claims_family ON claims(family_id, status);
