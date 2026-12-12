/** Le bilan complet d'une période : d'abord les missions cochées que la famille compte toutes seules, puis la validation des points. */
import { approveTicked } from "./claims";
import { settleDue, type Settled, type SettleMode } from "./weeks";

/**
 * Valide les périodes comme `settleDue` (cron, « Valider la journée », changement de rythme), en comptant juste avant
 * les missions cochées par l'enfant quand la famille a choisi de ne plus les valider à la main.
 */
export function runBilan(db: D1Database, now: number, opts: { familyId?: string; mode?: SettleMode; daily?: boolean } = {}): Promise<Settled[]> {
  return settleDue(db, now, { ...opts, before: async (week, family) => { await approveTicked(db, { week, family, now }); } });
}
