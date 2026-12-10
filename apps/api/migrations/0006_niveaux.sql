-- Progression qui ne baisse jamais : expérience (un point gagné = une XP), périodes en or et coups de cœur reçus
ALTER TABLE children ADD COLUMN xp INTEGER NOT NULL DEFAULT 0;
ALTER TABLE children ADD COLUMN perfect_periods INTEGER NOT NULL DEFAULT 0;
ALTER TABLE children ADD COLUMN hearts INTEGER NOT NULL DEFAULT 0;
