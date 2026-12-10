-- Cagnotte commune : un projet de famille que les enfants remplissent ensemble (un seul en cours par famille)
CREATE TABLE pots (
  id TEXT PRIMARY KEY,
  family_id TEXT NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  emoji TEXT NOT NULL,
  target_points INTEGER NOT NULL,
  saved_points INTEGER NOT NULL DEFAULT 0,
  team_bonus INTEGER NOT NULL DEFAULT 0,
  team_points INTEGER NOT NULL DEFAULT 0,
  team_checked_at INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','reached','done','cancelled')),
  created_at INTEGER NOT NULL,
  closed_at INTEGER
);
CREATE UNIQUE INDEX idx_pots_current ON pots(family_id) WHERE status IN ('active','reached');
-- Ce que chaque enfant a versé dans le projet
CREATE TABLE pot_shares (
  pot_id TEXT NOT NULL REFERENCES pots(id) ON DELETE CASCADE,
  child_id TEXT NOT NULL REFERENCES children(id) ON DELETE CASCADE,
  points INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (pot_id, child_id)
);
