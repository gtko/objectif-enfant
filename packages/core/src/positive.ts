/**
 * Méthode positive : la période part de zéro et ne fait que monter avec les bonnes actions.
 * Une règle oubliée ne retire jamais de point : elle coûte un joker de la période, lié à un privilège du soir.
 */

/** Jokers qu'une famille peut donner par période (0 = pas de joker : une règle oubliée est seulement notée). */
export const MAX_JOKERS = 5;
/** Jokers proposés par défaut quand une famille choisit la méthode positive. */
export const DEFAULT_JOKERS = 3;

/** Capital de départ d'une période : tout le plafond en méthode classique (on le garde), zéro en méthode positive (on le gagne). */
export function periodBase(points: number, positive: boolean): number {
  return positive ? 0 : Math.max(0, points);
}

/** Une période « positive » part de zéro sous un plafond à gagner ; une période en pause (plafond 0) ne l'est pas. */
export function isPositivePeriod(base: number, max: number): boolean {
  return max > 0 && base < max;
}

/** Jokers qui restent après `used` règles oubliées, jamais moins que zéro. */
export function jokersLeft(total: number, used: number): number {
  return Math.max(0, total - Math.max(0, used));
}

/** Le privilège du soir est gardé tant qu'il reste au moins un joker (sans joker réglé, il n'y a pas de privilège en jeu). */
export function privilegeKept(total: number, used: number): boolean {
  return jokersLeft(total, used) > 0;
}
