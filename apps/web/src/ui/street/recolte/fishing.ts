/** Une partie de pêche : patienter, ferrer quand le flotteur plonge, puis ramener le poisson calcul après calcul. Règles pures. */
import type { Level } from "../missions";
import { type Biome, FISH, type Fish, fishOf, foundIn } from "./catalogue";
import { type Roll, type Sum, sumFor } from "./sums";

export type Stage = "wait" | "nibble" | "bite" | "pull" | "won";
/** Ce qui vient de se passer, pour le mot affiché. */
export type Note = "early" | "late" | "small" | "big" | "right" | null;
export interface Catch {
  fish: string; stage: Stage; /** Temps passé dans cette étape. */ t: number; /** Durée de l'attente en cours. */ until: number;
  /** Fausses touches avant la vraie. */ teases: number; note: Note;
  sum: Sum | null; done: number; total: number;
  /** Erreurs sur ce calcul, et depuis le début. */ tries: number; errors: number;
  /** Calculs trouvés vite et du premier coup. */ quick: number;
  cm: number; stars: number;
}
/** Temps pour ferrer : large, pour les petites mains. */
export const HOOK = 2.8;
const NIBBLE = 0.8;
/** Secondes pour un calcul « rapide ». La lenteur ne fait rien perdre. */
export const QUICK: Readonly<Record<Level, number>> = { cp: 20, ce1: 25, college: 30 };

/** Un poisson de ce biome, à la portée du héros ; les forts sont plus rares. `null` si tous sont trop forts. */
export function fishFor(biome: Biome, level: number, roll: Roll): Fish | null {
  const list = foundIn(FISH, biome).filter((f) => f.level <= level), weigh = (f: Fish): number => 12 - f.level;
  let left = roll() * list.reduce((sum, f) => sum + weigh(f), 0);
  return list.find((f) => (left -= weigh(f)) < 0) ?? list[0] ?? null;
}
/** Niveau du poisson le plus facile du biome. */
export const easiest = (biome: Biome): number => Math.min(...foundIn(FISH, biome).map((f) => f.level));
export const roundsFor = (strength: number): number => (strength <= 3 ? 2 : strength <= 7 ? 3 : 4);

export function castLine(biome: Biome, level: number, roll: Roll): Catch | null {
  const fish = fishFor(biome, level, roll);
  return fish && { fish: fish.id, stage: "wait", t: 0, until: 2 + roll() * 2.5, teases: Math.floor(roll() * 3), note: null, sum: null, done: 0, total: roundsFor(fish.level), tries: 0, errors: 0, quick: 0, cm: 0, stars: 0 };
}
/** Retour à l'attente : le même poisson revient. */
const wait = (c: Catch, until: number, note: Note = c.note): Catch => ({ ...c, stage: "wait", t: 0, until, note });

export function tickLine(c: Catch, dt: number, roll: Roll): Catch {
  const t = c.t + dt;
  if (c.stage === "wait" && t >= c.until) return c.teases > 0 ? { ...c, stage: "nibble", t: 0, teases: c.teases - 1 } : { ...c, stage: "bite", t: 0, note: null };
  if (c.stage === "nibble" && t >= NIBBLE) return wait(c, 1 + roll() * 1.6);
  if (c.stage === "bite" && t >= HOOK) return wait({ ...c, teases: 1 }, 1.5 + roll() * 1.5, "late");
  return { ...c, t };
}
const next = (c: Catch, grade: Level, roll: Roll): Catch => ({ ...c, stage: "pull", t: 0, tries: 0, sum: sumFor(grade, fishOf(c.fish)?.level ?? 1, roll) });

/** Tirer sur la canne : trop tôt, le poisson s'écarte et revient ; au bon moment, il est ferré. */
export function hook(c: Catch, grade: Level, roll: Roll): Catch {
  if (c.stage === "bite") return next({ ...c, note: null }, grade, roll);
  return c.stage === "pull" || c.stage === "won" ? c : wait(c, 2 + roll() * 1.5, "early");
}

/** Le poisson pris : sa taille dépend du hasard et de la vitesse de calcul. */
function land(c: Catch, roll: Roll): Catch {
  const [low, high] = fishOf(c.fish)?.size ?? [10, 20], share = 0.45 * roll() + 0.55 * (c.quick / c.total);
  return { ...c, stage: "won", t: 0, sum: null, cm: Math.round(low + (high - low) * share), stars: 1 + (c.errors === 0 ? 1 : 0) + (c.quick === c.total ? 1 : 0) };
}
/** Le nombre posé sur le boulier. Une erreur ne fait jamais perdre le poisson. */
export function reel(c: Catch, value: number, grade: Level, roll: Roll): Catch {
  if (c.stage !== "pull" || !c.sum) return c;
  if (value !== c.sum.answer) return { ...c, tries: c.tries + 1, errors: c.errors + 1, note: value < c.sum.answer ? "small" : "big" };
  const pulled: Catch = { ...c, done: c.done + 1, quick: c.quick + (c.tries === 0 && c.t <= QUICK[grade] ? 1 : 0), note: "right" };
  return pulled.done >= c.total ? land(pulled, roll) : next(pulled, grade, roll);
}
