/** Rythme de la famille : combien de points par période, et quels jours de la semaine la période se valide. */
import { weeksToAfford } from "./money";

export interface Rhythm {
  /** Points donnés au début de chaque période, qui sont aussi son plafond (ex. 10 par jour, 50 par semaine). */
  readonly periodPoints: number;
  /** Jours de validation, 0 = dimanche … 6 = samedi. Un seul jour : rythme hebdomadaire. */
  readonly settleDays: readonly number[];
}

export const ALL_DAYS: readonly number[] = [0, 1, 2, 3, 4, 5, 6];

/** Jours valides (entiers de 0 à 6), triés et sans doublon. */
export function normalizeDays(days: readonly number[]): number[] {
  return ALL_DAYS.filter((d) => days.includes(d));
}

/** Jours de validation → masque de bits (bit n = jour n), pour le stockage. */
export function daysToMask(days: readonly number[]): number {
  return normalizeDays(days).reduce((mask, d) => mask | (1 << d), 0);
}

/** Masque de bits → jours de validation triés. */
export function maskToDays(mask: number): number[] {
  return ALL_DAYS.filter((d) => (mask & (1 << d)) !== 0);
}

/** Rythme quotidien dès qu'il y a plusieurs validations par semaine. */
export function isDaily(settleDays: readonly number[]): boolean {
  return normalizeDays(settleDays).length > 1;
}

/** Points qu'une semaine parfaite rapporte. */
export function pointsPerWeek(rhythm: Rhythm): number {
  return rhythm.periodPoints * normalizeDays(rhythm.settleDays).length;
}

export interface Wait {
  readonly count: number;
  readonly unit: "day" | "week";
}

/** Au-delà de deux semaines, une attente en jours se lit mieux en semaines. */
export const MAX_DAYS_SHOWN = 14;

/** Attente avant de pouvoir s'offrir une récompense, en jours ou en semaines parfaites selon le rythme. */
export function timeToAfford(cost: number, wallet: number, rhythm: Rhythm): Wait {
  const periods = weeksToAfford(cost, wallet, rhythm.periodPoints);
  if (!isDaily(rhythm.settleDays)) return { count: periods, unit: "week" };
  if (periods <= MAX_DAYS_SHOWN) return { count: periods, unit: "day" };
  return { count: weeksToAfford(cost, wallet, pointsPerWeek(rhythm)), unit: "week" };
}
