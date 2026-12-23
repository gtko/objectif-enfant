-- Le héros de l'enfant : un par enfant. Son niveau vient de children.xp ; ici, son apparence, ses victoires et ses jauges à l'instant updated_at
CREATE TABLE heroes (
  child_id TEXT PRIMARY KEY REFERENCES children(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('ninja','knight','wizard','fairy')),
  name TEXT NOT NULL,
  victories INTEGER NOT NULL DEFAULT 0,
  fullness REAL NOT NULL,
  energy REAL NOT NULL,
  sleeping INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
