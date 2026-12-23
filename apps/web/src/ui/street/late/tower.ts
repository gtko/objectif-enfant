/** La tour des nuages : après l'histoire, la terrasse du roi s'élève d'un étage à chaque victoire, sans fin. Règles pures. */
import { type Arena, type Beast, chance, spawnBoss, spawnHerd } from "../bestiaire/rules";
import { type Boss, BOSSES, IDS, type SpeciesId, speciesOf } from "../bestiaire/species";
import type { Save } from "../quest";
import { QUESTS } from "../tale/chapters";

/** Tous les cinq étages, un grand monstre attend, seul. */
export const GRAND = 5;
/** La tour s'ouvre quand l'histoire est finie. */
export const towerOpen = (save: Save): boolean => save.tale >= QUESTS.length;
export const climbs = (save: Save): boolean => save.track === "tower" && towerOpen(save);
/** Étage à gravir, à partir de 1. */
export const floorNow = (save: Save): number => save.tower + 1;

export interface Floor { boss: Boss | null; /** Bêtes d'un étage ordinaire. */ herd: readonly SpeciesId[]; /** Vie du grand monstre, ou force des autres. */ hp: number }
const FIERCE = IDS.filter((id) => !speciesOf(id).animal && speciesOf(id).level >= 3);
/** Toujours le même contenu pour le même étage : on peut se le raconter. */
export function floorOf(n: number): Floor {
  if (n % GRAND === 0) return { boss: BOSSES[(n / GRAND - 1) % BOSSES.length] ?? null, herd: [], hp: Math.round(70 + 25 * Math.sqrt(n)) };
  const count = 3 + Math.min(3, Math.floor(n / 8)), reach = Math.min(FIERCE.length, 6 + n);
  return { boss: null, hp: 1 + 0.12 * Math.sqrt(n), herd: Array.from({ length: count }, (_, i) => FIERCE[Math.floor(chance(n, i + 3) * reach)] ?? "boar") };
}
/** Les bêtes d'un étage, prêtes à jouer, en rond sur la terrasse. */
export function guardsOf(n: number, arena: Arena): Beast[] {
  const { boss, herd, hp } = floorOf(n);
  if (boss) return [{ ...spawnBoss(arena, boss, n), hp, most: hp }];
  return spawnHerd(arena, herd[0] ?? "boar", herd.length, n).map((b, i) => { const id = herd[i] ?? b.id, most = Math.round(speciesOf(id).hp * hp); return { ...b, id, hp: most, most }; });
}
export const PRIZE = { coins: 10, more: 2, top: 60, xp: 40 } as const;
export const prizeOf = (n: number): number => Math.min(PRIZE.top, PRIZE.coins + PRIZE.more * n) * (n % GRAND === 0 ? 2 : 1);
export const climbed = (save: Save): Save => ({ ...save, tower: save.tower + 1, coins: save.coins + prizeOf(floorNow(save)), xp: save.xp + PRIZE.xp * (floorNow(save) % GRAND === 0 ? 3 : 1) });
