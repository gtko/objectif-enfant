-- Méthode positive : la période part de zéro et monte avec les bonnes actions ; une règle oubliée coûte un joker, jamais un point
ALTER TABLE families ADD COLUMN positive INTEGER NOT NULL DEFAULT 0;
ALTER TABLE families ADD COLUMN jokers INTEGER NOT NULL DEFAULT 3;
ALTER TABLE families ADD COLUMN joker_privilege TEXT NOT NULL DEFAULT '';
