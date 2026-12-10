/**
 * Progression qui ne baisse jamais : l'expérience (XP) grandit avec chaque point gagné, même une fois la cagnotte dépensée.
 * Elle donne un niveau, et les compteurs de l'enfant débloquent des badges qu'il garde pour toujours.
 */

/** XP à atteindre pour chaque niveau : l'indice 0 est le niveau 1. Au-delà, un niveau tous les `LEVEL_STEP` XP. */
export const LEVEL_XP: readonly number[] = [0, 25, 60, 120, 200, 300, 450, 650, 900, 1200];
export const LEVEL_STEP = 400;

export interface Level {
  /** Niveau atteint, à partir de 1. */
  readonly level: number;
  /** XP où ce niveau commence. */
  readonly floor: number;
  /** XP où commence le niveau suivant. */
  readonly next: number;
}

/** XP de départ d'un niveau (niveau 1 = 0). */
export function levelFloor(level: number): number {
  const index = Math.max(1, Math.floor(level)) - 1;
  const last = LEVEL_XP.length - 1;
  return index <= last ? (LEVEL_XP[index] as number) : (LEVEL_XP[last] as number) + (index - last) * LEVEL_STEP;
}

/** Niveau correspondant à une expérience : il ne redescend jamais puisque l'XP ne baisse pas. */
export function levelFor(xp: number): Level {
  const points = Math.max(0, xp);
  let level = 1;
  while (levelFloor(level + 1) <= points) level += 1;
  return { level, floor: levelFloor(level), next: levelFloor(level + 1) };
}

/** XP gagnée par des points reçus : un point = une XP, jamais négative. */
export function xpGain(points: number): number {
  return Math.max(0, Math.floor(points));
}

/** Une période est « en or » quand l'enfant a gardé tous ses points (une période en pause ne compte pas). */
export function isPerfect(earned: number, max: number): boolean {
  return max > 0 && earned >= max;
}

/** Compteurs de l'enfant, qui ne font que monter. */
export interface Progress {
  readonly xp: number;
  /** Nombre de périodes en or. */
  readonly perfectPeriods: number;
  /** Nombre de coups de cœur reçus. */
  readonly hearts: number;
  /** Nombre de séries de la semaine réussies. */
  readonly streaks: number;
}

export interface BadgeRule {
  readonly key: string;
  readonly stat: keyof Progress;
  readonly goal: number;
}

/** Badges dans l'ordre d'affichage : chacun se débloque quand un compteur atteint son objectif. */
export const BADGES: readonly BadgeRule[] = [
  { key: "xp-1", stat: "xp", goal: 1 },
  { key: "gold-1", stat: "perfectPeriods", goal: 1 },
  { key: "heart-1", stat: "hearts", goal: 1 },
  { key: "xp-100", stat: "xp", goal: 100 },
  { key: "gold-5", stat: "perfectPeriods", goal: 5 },
  { key: "heart-5", stat: "hearts", goal: 5 },
  { key: "streak-1", stat: "streaks", goal: 1 },
  { key: "xp-500", stat: "xp", goal: 500 },
  { key: "gold-20", stat: "perfectPeriods", goal: 20 },
  { key: "streak-4", stat: "streaks", goal: 4 },
  { key: "xp-1000", stat: "xp", goal: 1000 },
];

export interface BadgeState extends BadgeRule {
  /** Valeur du compteur, bornée à l'objectif. */
  readonly value: number;
  readonly earned: boolean;
}

/** État de chaque badge pour un enfant. */
export function badgesFor(progress: Progress): BadgeState[] {
  return BADGES.map((rule) => {
    const value = Math.min(rule.goal, Math.max(0, progress[rule.stat]));
    return { ...rule, value, earned: value >= rule.goal };
  });
}
