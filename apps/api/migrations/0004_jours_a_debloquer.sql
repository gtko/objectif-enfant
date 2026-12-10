-- Enfant qui n'est pas là tous les jours (garde alternée) : 1 = ses périodes commencent en pause,
-- sans point à gagner, tant qu'un parent ne les débloque pas
ALTER TABLE children ADD COLUMN on_demand INTEGER NOT NULL DEFAULT 0;
