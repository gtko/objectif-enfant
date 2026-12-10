/**
 * Cagnotte commune : un projet de famille (une sortie, une soirée) que les enfants remplissent ensemble,
 * en y versant des points de leur cagnotte ou grâce au bonus d'équipe quand tout le monde réussit sa période.
 */
import { isGoodPeriod } from "./streaks";

/** Objectif minimal et maximal d'un projet de famille, en points. */
export const MIN_POT_TARGET = 10;
export const MAX_POT_TARGET = 5000;
/** Bonus d'équipe maximal par période réussie par tous, en points. */
export const MAX_TEAM_BONUS = 20;

/** Ce qu'il reste à remplir avant d'atteindre l'objectif. */
export function potLeft(saved: number, target: number): number {
  return Math.max(0, target - saved);
}

/** La cagnotte commune est pleine. */
export function potFull(saved: number, target: number): boolean {
  return target > 0 && saved >= target;
}

/** Ce que l'enfant verse vraiment : jamais plus que sa cagnotte ni que ce qui manque, jamais moins que zéro. */
export function giftAmount(asked: number, wallet: number, left: number): number {
  return Math.max(0, Math.min(Math.trunc(asked), wallet, left));
}

export interface TeamPeriod {
  /** Échéance de la période : les enfants d'une famille partagent la même. */
  readonly endAt: number;
  readonly earned: number;
  readonly max: number;
}

/**
 * Défis d'équipe réussis : une échéance compte quand tous les enfants présents ont réussi leur période (au moins 80 % des points gardés).
 * Un enfant en pause (plafond 0) n'empêche pas les autres ; une échéance où tout le monde est en pause ne compte pas.
 */
export function teamWins(periods: readonly TeamPeriod[]): number {
  const byEnd = new Map<number, boolean>();
  for (const p of periods) {
    if (p.max > 0) byEnd.set(p.endAt, (byEnd.get(p.endAt) ?? true) && isGoodPeriod(p.earned, p.max));
  }
  return [...byEnd.values()].filter(Boolean).length;
}

/** Points d'équipe à ajouter pour ces défis réussis, sans dépasser l'objectif. */
export function teamGain(wins: number, bonus: number, left: number): number {
  return Math.max(0, Math.min(wins * bonus, left));
}
