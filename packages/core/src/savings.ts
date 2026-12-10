/** Épargne : intérêts sur la cagnotte gardée sans dépense, et coup de pouce des parents sur une récompense. */
import { normalizeDays } from "./rhythm";

/** Taux d'intérêt hebdomadaire maximal qu'une famille peut régler, en pourcentage. */
export const MAX_INTEREST = 20;
/** Part maximale d'une récompense que les parents peuvent prendre à leur charge, en pourcentage. */
export const MAX_BOOST = 90;

const DIMANCHE = 0;

/**
 * Intérêts d'une semaine sans achat : `percent` % de la cagnotte, arrondis au point le plus proche,
 * sans jamais dépasser `cap` (une semaine parfaite), pour qu'une grosse cagnotte ne s'emballe pas.
 */
export function weeklyInterest(wallet: number, percent: number, cap: number): number {
  if (wallet <= 0 || percent <= 0 || cap <= 0) return 0;
  return Math.min(cap, Math.round((wallet * Math.min(percent, MAX_INTEREST)) / 100));
}

/**
 * Jour où les intérêts sont versés (0 = dimanche … 6 = samedi) : le jour du bilan pour un rythme hebdomadaire,
 * sinon le dimanche s'il fait partie des jours de validation, sinon le dernier jour de validation de la semaine.
 */
export function interestDay(settleDays: readonly number[]): number {
  const days = normalizeDays(settleDays);
  if (days.length === 0 || days.includes(DIMANCHE)) return DIMANCHE;
  return days[days.length - 1] as number;
}

/**
 * Prix payé par l'enfant quand les parents offrent `boostPercent` % d'une récompense de `cost` points.
 * La part offerte est arrondie au point le plus proche et l'enfant paie toujours au moins 1 point.
 */
export function boostedCost(cost: number, boostPercent: number): number {
  const share = Math.min(MAX_BOOST, Math.max(0, boostPercent));
  return Math.max(1, cost - Math.round((cost * share) / 100));
}
