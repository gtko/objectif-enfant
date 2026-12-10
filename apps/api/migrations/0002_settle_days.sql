-- Jours de validation : masque de bits (bit n = jour n, 0 = dimanche … 6 = samedi).
-- Un seul jour = rythme hebdomadaire (32 = vendredi), 127 = tous les soirs. Remplace settle_dow, gardé mais plus lu.
ALTER TABLE families ADD COLUMN settle_days INTEGER NOT NULL DEFAULT 32;
UPDATE families SET settle_days = (1 << settle_dow);
