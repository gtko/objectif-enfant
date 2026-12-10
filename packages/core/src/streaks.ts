/**
 * Séries souples : un bonus de fin de semaine pour l'enfant qui a réussi la plupart de ses journées,
 * avec le droit à l'erreur. Rater un jour ne remet pas tout à zéro : 5 bonnes journées sur 7 suffisent.
 */
import { normalizeDays } from "./rhythm";

/** Bonus de série maximal qu'une famille peut régler, en points. */
export const MAX_STREAK_BONUS = 50;
/** Il faut au moins ce nombre de périodes par semaine pour parler de série (une validation par semaine n'en fait pas une). */
export const MIN_STREAK_DAYS = 5;
/** Un enfant présent moins de 3 périodes dans la semaine n'a pas de série à réussir. */
export const MIN_PRESENT = 3;

/** Les séries n'existent que si les points se valident au moins 5 jours par semaine. */
export function streakAvailable(settleDays: readonly number[]): boolean {
  return normalizeDays(settleDays).length >= MIN_STREAK_DAYS;
}

/** Une bonne période : au moins 80 % des points gardés (8 sur 10). Une période en pause ne compte pas. */
export function isGoodPeriod(earned: number, max: number): boolean {
  return max > 0 && earned >= Math.ceil(max * 0.8);
}

/** Jokers : périodes que l'enfant peut rater sans perdre sa série, 2 pour 7 périodes (au prorata s'il est là moins souvent). */
export function jokers(present: number): number {
  return Math.floor((Math.max(0, present) * 2) / 7);
}

export interface PeriodResult {
  readonly earned: number;
  readonly max: number;
}

export interface StreakCount {
  /** Périodes où l'enfant était là (hors pause). */
  readonly present: number;
  readonly good: number;
  readonly missed: number;
}

export function countStreak(periods: readonly PeriodResult[]): StreakCount {
  const played = periods.filter((p) => p.max > 0);
  const good = played.filter((p) => isGoodPeriod(p.earned, p.max)).length;
  return { present: played.length, good, missed: played.length - good };
}

/** La série de la semaine est réussie si l'enfant a raté au plus ses jokers, en étant là au moins 3 périodes. */
export function streakEarned(periods: readonly PeriodResult[]): boolean {
  const count = countStreak(periods);
  return count.present >= MIN_PRESENT && count.missed <= jokers(count.present);
}

/** En cours de semaine : la série est encore jouable tant que les ratés ne dépassent pas les jokers d'une semaine complète. */
export function streakAlive(periods: readonly PeriodResult[], periodsPerWeek: number): boolean {
  return countStreak(periods).missed <= jokers(periodsPerWeek);
}
