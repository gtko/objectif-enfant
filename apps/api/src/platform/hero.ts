/** Le héros de l'enfant : lecture pour la tablette et écriture de ses jauges et de ses victoires. */
import { heroAt, newHero, sleepLeftMs, type HeroKind, type HeroState } from "@objectif-enfant/core";
import { first, run } from "./db";

export interface HeroRow {
  child_id: string;
  kind: HeroKind;
  name: string;
  victories: number;
  fullness: number;
  energy: number;
  sleeping: number;
  updated_at: number;
}

export const heroState = (r: HeroRow): HeroState =>
  ({ victories: r.victories, fullness: r.fullness, energy: r.energy, sleeping: r.sleeping === 1, updatedAt: r.updated_at });

export const findHero = (db: D1Database, childId: string): Promise<HeroRow | null> =>
  first<HeroRow>(db, "SELECT * FROM heroes WHERE child_id = ?", childId);

/** Le héros tel qu'il est maintenant, ou null si l'enfant n'en a pas encore choisi. */
export async function heroView(db: D1Database, childId: string, now: number) {
  const row = await findHero(db, childId);
  if (!row) return null;
  const s = heroAt(heroState(row), now);
  return {
    kind: row.kind, name: row.name, victories: s.victories, fullness: Math.floor(s.fullness), energy: Math.floor(s.energy),
    sleeping: s.sleeping, sleepLeftMs: sleepLeftMs(s),
  };
}

/** Choisit le héros, ou change son apparence et son nom : ses victoires et ses jauges restent. */
export async function chooseHero(db: D1Database, hero: { childId: string; kind: HeroKind; name: string; now: number }): Promise<void> {
  const s = newHero(hero.now);
  await run(db, `INSERT INTO heroes (child_id, kind, name, victories, fullness, energy, updated_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT (child_id) DO UPDATE SET kind = excluded.kind, name = excluded.name`,
    hero.childId, hero.kind, hero.name, s.victories, s.fullness, s.energy, hero.now, hero.now);
}

/** Écrit le nouvel état seulement si personne ne l'a changé entre-temps (deux appuis au même moment). */
export async function saveHero(db: D1Database, before: HeroRow, after: HeroState): Promise<boolean> {
  const changed = await run(db, `UPDATE heroes SET victories = ?, fullness = ?, energy = ?, sleeping = ?, updated_at = ?
    WHERE child_id = ? AND victories = ? AND fullness = ? AND energy = ? AND sleeping = ? AND updated_at = ?`,
    after.victories, after.fullness, after.energy, Number(after.sleeping), after.updatedAt,
    before.child_id, before.victories, before.fullness, before.energy, before.sleeping, before.updated_at);
  return changed === 1;
}
