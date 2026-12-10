-- Séries souples : bonus de fin de semaine pour 5 bonnes journées sur 7 (0 = pas de bonus)
ALTER TABLE families ADD COLUMN streak_bonus INTEGER NOT NULL DEFAULT 0;
-- Dernière échéance de série déjà traitée pour l'enfant (bonus versé ou non), et nombre de séries réussies
ALTER TABLE children ADD COLUMN streak_paid_at INTEGER NOT NULL DEFAULT 0;
ALTER TABLE children ADD COLUMN streaks INTEGER NOT NULL DEFAULT 0;
