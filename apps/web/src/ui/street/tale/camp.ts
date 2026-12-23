/** Le camp : quand l'enfant ne joue pas, son héros travaille seul et remplit un coffre. On peut l'aider en tapotant. Règles pures. */
import { chance } from "../bestiaire/rules";
import { living, LOOTS, type LootId, speciesOf } from "../bestiaire/species";
import type { Save } from "../quest";
import { type Biome, foundIn, RESOURCES, thingOf } from "../recolte/catalogue";
import { fishFor } from "../recolte/fishing";
import { TOWNS } from "../region/atlas";
import { land, reap } from "./gains";
import { levelOf, XP } from "./ranks";

export const JOBS = ["recolte", "peche", "chasse"] as const;
export type Job = (typeof JOBS)[number];
export interface Camp { job: Job; /** Depuis quand le héros travaille, en millisecondes ; 0 : il n'est jamais parti. */ since: number; /** Coups de main donnés. */ taps: number; /** Énergie à l'instant `at`. */ pep: number; at: number }

/** Une trouvaille toutes les vingt minutes, et le coffre est plein au bout de huit heures : inutile de revenir la nuit. */
export const FIND_MS = 20 * 60_000, CHEST = 24;
/** Dix coups de main font une trouvaille ; l'énergie revient en une heure. */
export const TAPS = 10, PEP = 60, PEP_MS = 60_000;
export const NEW_CAMP: Camp = { job: "recolte", since: 0, taps: 0, pep: PEP, at: 0 };

export const pepAt = ({ pep, at }: Camp, now: number): number => Math.min(PEP, Math.floor(pep + Math.max(0, now - at) / PEP_MS));
export const findsAt = ({ since, taps }: Camp, now: number): number => Math.min(CHEST, (since > 0 ? Math.floor(Math.max(0, now - since) / FIND_MS) : 0) + Math.floor(taps / TAPS));
/** Un coup de main. Sans énergie, rien ne se passe. */
export function help(camp: Camp, now: number): Camp {
  const pep = pepAt(camp, now);
  return pep < 1 || findsAt(camp, now) >= CHEST ? camp : { ...camp, pep: pep - 1, at: pep === PEP ? now : camp.at + (pep - Math.floor(camp.pep)) * PEP_MS, taps: camp.taps + 1 };
}
/** Le héros repart au travail à partir de maintenant. */
export const leaveCamp = (save: Save, now: number): Save => ({ ...save, camp: { ...save.camp, since: now, taps: save.camp.taps % TAPS } });

/** Une trouvaille, dans une région déjà visitée et à la force du héros. */
function find(save: Save, seed: number): Save {
  const biomes: readonly Biome[] = TOWNS.filter((t) => save.seen.includes(t.id)).map((t) => t.biome), biome = biomes[Math.floor(chance(seed, 1) * biomes.length)] ?? "prairie", level = levelOf(save.xp), draw = <T>(list: readonly T[]): T | undefined => list[Math.floor(chance(seed, 2) * list.length)];
  if (save.camp.job === "peche") {
    const fish = fishFor(biome, level, () => chance(seed, 3));
    return fish ? land(save, { fish: fish.id, cm: Math.round(fish.size[0] + (fish.size[1] - fish.size[0]) * chance(seed, 4) * 0.6) }) : save;
  }
  if (save.camp.job === "recolte") {
    const plant = draw(foundIn(RESOURCES, biome).filter((r) => r.level <= level));
    return plant ? reap(save, plant.id, 1) : save;
  }
  const beast = speciesOf(draw(living(biome, false).filter((id) => speciesOf(id).level <= level)) ?? "slime"), loot = beast.drops[0]?.[0];
  return { ...save, coins: save.coins + beast.coins, xp: save.xp + XP.beast, loots: loot ? { ...save.loots, [loot]: (save.loots[loot] ?? 0) + 1 } : save.loots };
}

export interface Prize { id: string; name: string; count: number; /** A une vignette. */ image: boolean }
const gained = (before: Readonly<Record<string, number>>, after: Readonly<Record<string, number>>): [string, number][] => Object.entries(after).map(([id, n]): [string, number] => [id, n - (before[id] ?? 0)]).filter(([, n]) => n > 0);
/** Vide le coffre : ce qui entre dans le sac, le butin et les écus. */
export function openChest(save: Save, now: number): { save: Save; prizes: Prize[]; coins: number } {
  const seed = Math.floor(save.camp.since / 1000) % 100_000;
  let full = save;
  for (let i = 0; i < findsAt(save.camp, now); i++) full = find(full, seed + i * 17);
  const things = gained(save.bag, full.bag).map(([id, count]) => ({ id, count, name: thingOf(id)?.name ?? id, image: true })), loots = gained(save.loots, full.loots).map(([id, count]) => ({ id, count, name: LOOTS[id as LootId], image: false }));
  return { save: leaveCamp(full, now), prizes: [...things, ...loots], coins: full.coins - save.coins };
}
/** Camp relu depuis l'appareil ; abîmé, il repart à neuf. */
export function campIn(raw: unknown): Camp {
  const camp = { ...NEW_CAMP, ...(typeof raw === "object" ? raw : {}) };
  return JOBS.includes(camp.job) && [camp.since, camp.taps, camp.pep, camp.at].every((n) => Number.isFinite(n) && n >= 0) ? camp : NEW_CAMP;
}
