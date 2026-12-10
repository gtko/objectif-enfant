/** Intérêts sur l'épargne : chaque semaine, la cagnotte d'un enfant qui n'a rien acheté grossit un peu. */
import { interestDay, lastSettleAt, maskToDays, pointsPerWeek, weeklyInterest } from "@objectif-enfant/core";
import { all, first, newId, run, stmt } from "./db";
import type { ChildRow, FamilyRow } from "./rows";

export interface InterestPaid {
  childId: string;
  amount: number;
}

/** Semaine d'intérêts : achats comptés après `since` et jusqu'à `due`, l'échéance traitée. */
interface InterestWindow {
  since: number;
  due: number;
  now: number;
}

const INTEREST_ART = "i:mascot-coins";

export const interestLabel = (percent: number): string => `Intérêts de la semaine (+${percent} %)`;

/** Dernière échéance d'intérêts d'une famille, et celle d'avant (début de la semaine sans achat). */
export function interestWindow(family: FamilyRow, now: number): InterestWindow {
  const day = [interestDay(maskToDays(family.settle_days))];
  const due = lastSettleAt(now, family.timezone, day, family.settle_hour);
  return { since: lastSettleAt(due - 1, family.timezone, day, family.settle_hour), due, now };
}

async function payChild(db: D1Database, family: FamilyRow, child: ChildRow, w: InterestWindow): Promise<InterestPaid | null> {
  const bought = await first<{ n: number }>(
    db,
    "SELECT COUNT(*) AS n FROM redemptions WHERE child_id = ? AND status <> 'cancelled' AND created_at > ? AND created_at <= ?",
    child.id, w.since, w.due,
  );
  const cap = pointsPerWeek({ periodPoints: family.weekly_points, settleDays: maskToDays(family.settle_days) });
  const amount = (bought?.n ?? 0) > 0 ? 0 : weeklyInterest(child.wallet, family.interest_percent, cap);
  // Une seule fois par échéance, même si le cron tourne deux fois : la première écriture marque l'échéance comme traitée
  // (et ne passe que si la cagnotte n'a pas bougé depuis la lecture), la ligne du journal ne suit que si elle a eu lieu.
  const written = await db.batch([
    stmt(db, "UPDATE children SET wallet = wallet + ?, interest_paid_at = ? WHERE id = ? AND interest_paid_at < ? AND wallet = ?", amount, w.due, child.id, w.due, child.wallet),
    stmt(
      db,
      "INSERT INTO events (id, family_id, child_id, kind, label, emoji, delta, created_at) SELECT ?, ?, ?, 'adjust', ?, ?, ?, ? WHERE changes() = 1 AND ? > 0",
      newId(), family.id, child.id, interestLabel(family.interest_percent), INTEREST_ART, amount, w.now, amount,
    ),
  ]);
  return written[0]?.meta.changes === 1 && amount > 0 ? { childId: child.id, amount } : null;
}

/** Verse les intérêts échus (cron horaire) aux enfants des familles qui les ont activés. */
export async function payInterest(db: D1Database, now: number): Promise<InterestPaid[]> {
  const paid: InterestPaid[] = [];
  for (const family of await all<FamilyRow>(db, "SELECT * FROM families WHERE interest_percent > 0")) {
    const w = interestWindow(family, now);
    const children = await all<ChildRow>(db, "SELECT * FROM children WHERE family_id = ? AND archived = 0 AND interest_paid_at < ?", family.id, w.due);
    for (const child of children) {
      const done = await payChild(db, family, child, w);
      if (done) paid.push(done);
    }
  }
  return paid;
}

/** À l'activation des intérêts, la première semaine commence maintenant : rien n'est versé pour le passé. */
export async function startInterest(db: D1Database, familyId: string, now: number): Promise<void> {
  await run(db, "UPDATE children SET interest_paid_at = ? WHERE family_id = ?", now, familyId);
}
