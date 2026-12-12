-- Missions cochées par l'enfant : 0 = un parent les valide (comportement d'origine), 1 = au bilan, ce qui est coché et pas refusé est compté tout seul
ALTER TABLE families ADD COLUMN auto_claims INTEGER NOT NULL DEFAULT 0;
