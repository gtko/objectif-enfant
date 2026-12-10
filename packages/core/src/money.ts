/** Barème points ↔ argent réel, pour que les enfants sentent la valeur d'un point. */

/** Valeur en centimes d'un nombre de points. */
export function pointsToCents(points: number, centsPerPoint: number): number {
  return points * centsPerPoint;
}

/** Coût conseillé en points d'une récompense qui vaut `realCents` centimes (arrondi au point supérieur). */
export function suggestCost(realCents: number, centsPerPoint: number): number {
  if (centsPerPoint <= 0) return 0;
  return Math.ceil(realCents / centsPerPoint);
}

/** Montant lisible, à la française. */
export function formatMoney(cents: number, currency: string): string {
  return new Intl.NumberFormat("fr-FR", { style: "currency", currency }).format(cents / 100);
}

/** Nombre de semaines parfaites encore nécessaires pour s'offrir une récompense. */
export function weeksToAfford(cost: number, wallet: number, weeklyPoints: number): number {
  const missing = cost - wallet;
  if (missing <= 0) return 0;
  if (weeklyPoints <= 0) return Number.POSITIVE_INFINITY;
  return Math.ceil(missing / weeklyPoints);
}
