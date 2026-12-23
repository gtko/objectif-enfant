/** « Rouvrir la journée » : annule le dernier bilan de la journée vécue, pour corriger un oubli puis valider de nouveau. */
import { canTakeBack, dayClosed, isPerfect, reopenedDeadline, xpGain } from "@objectif-enfant/core";
import type { ClaimWeek } from "./claims";
import { first, stmt } from "./db";
import type { ChildRow, FamilyRow } from "./rows";
import { calendarOf, openWeeks, type OpenWeek } from "./weeks";

export interface Reopened {
  /** Enfants dont la journée est rouverte. */
  reopened: string[];
  /** Enfants qui ont déjà dépensé les points du bilan : leur journée reste validée. */
  spent: string[];
}

/** La période que `open` a remplacée : son bilan et l'ouverture de `open` portent le même instant. */
const previousOf = (db: D1Database, open: OpenWeek): Promise<ClaimWeek | null> =>
  first<ClaimWeek>(db, "SELECT * FROM weeks WHERE child_id = ? AND status = 'settled' AND settled_at = ? ORDER BY end_at DESC LIMIT 1", open.child_id, open.start_at);

interface Swap { open: OpenWeek; previous: ClaimWeek; earned: number; endAt: number; now: number }

/**
 * Le lot commence par reprendre les points, seulement si le bilan est toujours en place et la cagnotte suffisante ; la suite n'a lieu
 * que si la période est bien rouverte. Deux appuis en même temps ne reprennent donc les points qu'une fois. Les appuis et les missions
 * faits depuis le bilan rejoignent la journée rouverte, puis la période du lendemain disparaît.
 */
async function swapBack(db: D1Database, s: Swap): Promise<boolean> {
  const { open, previous, earned } = s;
  // Un enfant pas là tous les jours, débloqué après un bilan en pause : la journée rouverte garde les points du déblocage.
  const budget = previous.max_points > 0 ? previous : open;
  const back = "EXISTS (SELECT 1 FROM weeks WHERE id = ? AND status = 'open')";
  const written = await db.batch([
    stmt(db, `UPDATE children SET wallet = wallet - ?, xp = MAX(0, xp - ?), perfect_periods = MAX(0, perfect_periods - ?) WHERE id = ? AND wallet >= ?
      AND EXISTS (SELECT 1 FROM weeks WHERE id = ? AND status = 'settled') AND ${back}`,
      earned, xpGain(earned), Number(isPerfect(previous.settled_points ?? 0, previous.max_points)), open.child_id, earned, previous.id, open.id),
    stmt(db, "UPDATE weeks SET status = 'open', settled_points = NULL, settled_at = NULL, end_at = ?, base_points = ?, max_points = ? WHERE id = ? AND changes() = 1",
      s.endAt, budget.base_points, budget.max_points, previous.id),
    stmt(db, `UPDATE events SET undone_at = ? WHERE week_id = ? AND kind = 'settlement' AND undone_at IS NULL AND ${back}`, s.now, previous.id, previous.id),
    stmt(db, `UPDATE events SET week_id = ? WHERE week_id = ? AND ${back}`, previous.id, open.id, previous.id),
    // une mission cochée dans les deux périodes ne compte qu'une fois : la seconde part avec la période du lendemain
    stmt(db, `UPDATE OR IGNORE claims SET week_id = ? WHERE week_id = ? AND ${back}`, previous.id, open.id, previous.id),
    stmt(db, `DELETE FROM weeks WHERE id = ? AND ${back}`, open.id, previous.id),
  ]);
  return written[0]?.meta.changes === 1;
}

/** Points versés par le bilan, d'après le journal : une mission validée plus tard a sa propre ligne et reste acquise. */
async function earnedAt(db: D1Database, weekId: string): Promise<number> {
  const row = await first<{ delta: number }>(db, "SELECT delta FROM events WHERE week_id = ? AND kind = 'settlement' AND undone_at IS NULL", weekId);
  return row?.delta ?? 0;
}

/** Rouvre la journée vécue de chaque enfant de la famille dont elle est déjà validée. */
export async function reopenDay(db: D1Database, family: FamilyRow, now: number): Promise<Reopened> {
  const calendar = calendarOf(family);
  const result: Reopened = { reopened: [], spent: [] };
  for (const open of await openWeeks(db, family.id)) {
    if (!dayClosed({ open: open.end_at, last: open.last_end }, now, calendar)) continue;
    const previous = await previousOf(db, open);
    const child = await first<ChildRow>(db, "SELECT * FROM children WHERE id = ? AND archived = 0", open.child_id);
    if (!previous || !child) continue;
    const earned = await earnedAt(db, previous.id);
    if (!canTakeBack(child.wallet, earned)) result.spent.push(child.id);
    else if (await swapBack(db, { open, previous, earned, endAt: reopenedDeadline(previous.end_at, now, calendar), now })) result.reopened.push(child.id);
  }
  return result;
}
