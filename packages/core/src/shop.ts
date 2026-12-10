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

/** Les trois vitesses de la boutique : petit plaisir rapide, récompense à attendre un peu, grand projet. */
export type ShopTier = "quick" | "medium" | "big";
export const SHOP_TIERS: readonly ShopTier[] = ["quick", "medium", "big"];

const QUICK_DAYS = 3;
const MEDIUM_WEEKS = 2;

/**
 * Prix maximal des deux premières vitesses pour une famille qui gagne `weekPoints` par semaine parfaite :
 * un petit plaisir se gagne en 3 jours au plus, une récompense moyenne en 2 semaines au plus.
 */
export function tierLimits(weekPoints: number): { quick: number; medium: number } {
  const week = Math.max(0, weekPoints);
  return { quick: Math.floor((week * QUICK_DAYS) / 7), medium: week * MEDIUM_WEEKS };
}

/** Vitesse d'une récompense selon le prix payé par l'enfant et les points d'une semaine parfaite. */
export function shopTier(price: number, weekPoints: number): ShopTier {
  const limits = tierLimits(weekPoints);
  if (price <= limits.quick) return "quick";
  return price <= limits.medium ? "medium" : "big";
}
