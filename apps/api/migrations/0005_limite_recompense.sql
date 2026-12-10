-- Limite d'achat : jours à attendre avant qu'un même enfant puisse reprendre la récompense (0 = sans limite)
ALTER TABLE rewards ADD COLUMN cooldown_days INTEGER NOT NULL DEFAULT 0;
