/** Boutique : limite d'achat d'une récompense (« 1 fois par semaine »), pour qu'elle reste un plaisir rare. */

const DAY_MS = 86_400_000;

/** Délai maximal qu'un parent peut imposer entre deux achats de la même récompense, en jours. */
export const MAX_COOLDOWN_DAYS = 90;

/** Durée du délai en millisecondes : 0 sans limite, bornée à `MAX_COOLDOWN_DAYS`. */
export function cooldownMs(cooldownDays: number): number {
  return Math.min(Math.max(cooldownDays, 0), MAX_COOLDOWN_DAYS) * DAY_MS;
}

/**
 * Moment où l'enfant pourra reprendre une récompense limitée, ou null si rien ne l'en empêche :
 * jamais achetée, sans limite, ou délai écoulé depuis son dernier achat.
 */
export function lockedUntil(lastBoughtAt: number | null, cooldownDays: number, now: number): number | null {
  if (lastBoughtAt === null) return null;
  const until = lastBoughtAt + cooldownMs(cooldownDays);
  return until > now ? until : null;
}

/** Jours entiers qu'il reste à attendre, arrondis au-dessus (au moins 1 tant que la récompense est bloquée). */
export function daysLeft(until: number, now: number): number {
  return Math.max(1, Math.ceil((until - now) / DAY_MS));
}
