/** Règles pures des points : aucune horloge, aucun hasard, aucune E/S. */

export interface WeekBudget {
  /** Points de départ de la semaine (ex. 50). */
  readonly base: number;
  /** Plafond que la semaine ne peut pas dépasser (ex. 50). */
  readonly max: number;
}

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

/** Score courant d'une semaine : capital de départ + mouvements, borné entre 0 et le plafond. */
export function weekScore(budget: WeekBudget, deltas: readonly number[]): number {
  let score = clamp(budget.base, 0, budget.max);
  for (const delta of deltas) score = clamp(score + delta, 0, budget.max);
  return score;
}

/**
 * Mouvement réellement appliqué : une pénalité ne retire que ce qui reste,
 * un bonus est rogné pour ne jamais dépasser le plafond hebdomadaire.
 */
export function applyDelta(currentScore: number, requested: number, max: number): number {
  return clamp(currentScore + requested, 0, max) - currentScore;
}

export interface SettlementInput extends WeekBudget {
  readonly wallet: number;
}

export interface Settlement {
  readonly earned: number;
  readonly wallet: number;
}

/** Clôture du vendredi : le score de la semaine rejoint la cagnotte. */
export function settleWeek(input: SettlementInput, deltas: readonly number[]): Settlement {
  const earned = weekScore(input, deltas);
  return { earned, wallet: input.wallet + earned };
}

/** Rouvrir une journée reprend les points versés par son bilan : impossible si l'enfant les a déjà dépensés. */
export function canTakeBack(wallet: number, earned: number): boolean {
  return wallet >= earned;
}

/** Un achat n'est possible que pour un coût positif couvert par la cagnotte. */
export function canBuy(wallet: number, cost: number): boolean {
  return cost > 0 && wallet >= cost;
}
