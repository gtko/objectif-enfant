-- Épargne : intérêts hebdomadaires sur la cagnotte (0 = pas d'intérêts) et coup de pouce des parents sur une récompense
ALTER TABLE families ADD COLUMN interest_percent INTEGER NOT NULL DEFAULT 0;
-- Dernière échéance d'intérêts déjà traitée pour l'enfant (versée ou non)
ALTER TABLE children ADD COLUMN interest_paid_at INTEGER NOT NULL DEFAULT 0;
-- Part de la récompense offerte par les parents, en pourcentage
ALTER TABLE rewards ADD COLUMN boost_percent INTEGER NOT NULL DEFAULT 0;
