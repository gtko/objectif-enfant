/** Les niveaux du héros : de 1 à 10, avec l'expérience gagnée en livrant, en chassant, en récoltant et en pêchant. */

/** Expérience à réunir pour atteindre chaque niveau, à partir du niveau 1. */
export const STEPS: readonly number[] = [0, 60, 160, 320, 560, 900, 1350, 1950, 2700, 3600];
export const TOP = STEPS.length;
export const levelOf = (xp: number): number => STEPS.filter((least) => xp >= least).length;
/** Chemin parcouru vers le niveau suivant, de 0 à 1. */
export function shareOf(xp: number): number {
  const level = levelOf(xp), from = STEPS[level - 1] ?? 0, to = STEPS[level];
  return to === undefined ? 1 : (xp - from) / (to - from);
}
/** Cœurs et force en plus, avec l'âge du héros. */
export const extraHearts = (level: number): number => Math.floor((level - 1) / 2);
export const extraPower = (level: number): number => [4, 7, 10].filter((l) => level >= l).length;
/** Expérience gagnée à chaque réussite. */
export const XP = { parcel: 25, beast: 4, boss: 20, plant: 2, fish: 5 } as const;
