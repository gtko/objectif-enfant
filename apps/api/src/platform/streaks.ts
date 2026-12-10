/** Séries souples : à la fin de la semaine, un bonus pour l'enfant qui a réussi la plupart de ses journées. */
import { countStreak, isGoodPeriod, maskToDays, streakAlive, streakAvailable, streakEarned, xpGain, type PeriodResult } from "@objectif-enfant/core";
import { all, newId, stmt } from "./db";
import { interestWindow } from "./interest";
import type { ChildRow, FamilyRow } from "./rows";

export interface StreakPaid {
  childId: string;
  bonus: number;
}

const STREAK_ART = "i:mascot-cheer";

export const streakLabel = (good: number, present: number): string => `Série de la semaine : ${good} bonnes journées sur ${present}`;

const DAY_MS = 86_400_000;

/**
 * Périodes validées de l'enfant dont l'échéance tombe après `since` et jusqu'à `until`, dans l'ordre.
 * Une période soldée plus d'un jour avant son échéance (changement de rythme en cours de semaine) n'est pas une journée de la série.
 */
async function periodsBetween(db: D1Database, childId: string, since: number, until: number): Promise<PeriodResult[]> {
  const rows = await all<{ earned: number | null; max: number }>(
    db,
    "SELECT settled_points AS earned, max_points AS max FROM weeks WHERE child_id = ? AND status = 'settled' AND end_at > ? AND end_at <= ? AND settled_at >= end_at - ? ORDER BY end_at",
    childId, since, until, DAY_MS,
  );
  return rows.map((r) => ({ earned: r.earned ?? 0, max: r.max }));
}

/** Vrai si la famille a réglé un bonus de série et que son rythme s'y prête (au moins 5 validations par semaine). */
export const streakOn = (family: FamilyRow): boolean => family.streak_bonus > 0 && streakAvailable(maskToDays(family.settle_days));

async function payChild(db: D1Database, family: FamilyRow, child: ChildRow, w: { since: number; due: number; now: number }): Promise<StreakPaid | null> {
  const periods = await periodsBetween(db, child.id, w.since, w.due);
  const count = countStreak(periods);
  const bonus = streakEarned(periods) ? family.streak_bonus : 0;
  // Une seule fois par échéance, même si le cron tourne deux fois : la première écriture marque l'échéance comme traitée,
  // la ligne du journal ne suit que si elle a eu lieu et qu'il y a un bonus.
  const written = await db.batch([
    stmt(db, "UPDATE children SET wallet = wallet + ?, xp = xp + ?, streaks = streaks + ?, streak_paid_at = ? WHERE id = ? AND streak_paid_at < ?",
      bonus, xpGain(bonus), Number(bonus > 0), w.due, child.id, w.due),
    stmt(
      db,
      "INSERT INTO events (id, family_id, child_id, kind, label, emoji, delta, created_at) SELECT ?, ?, ?, 'adjust', ?, ?, ?, ? WHERE changes() = 1 AND ? > 0",
      newId(), family.id, child.id, streakLabel(count.good, count.present), STREAK_ART, bonus, w.now, bonus,
    ),
  ]);
  return written[0]?.meta.changes === 1 && bonus > 0 ? { childId: child.id, bonus } : null;
}

/** Verse les bonus de série échus (cron horaire, après la validation des périodes) aux familles qui les ont activés. */
export async function payStreaks(db: D1Database, now: number): Promise<StreakPaid[]> {
  const paid: StreakPaid[] = [];
  for (const family of await all<FamilyRow>(db, "SELECT * FROM families WHERE streak_bonus > 0")) {
    if (!streakOn(family)) continue;
    const w = interestWindow(family, now);
    const children = await all<ChildRow>(db, "SELECT * FROM children WHERE family_id = ? AND archived = 0 AND streak_paid_at < ?", family.id, w.due);
    for (const child of children) {
      const done = await payChild(db, family, child, w);
      if (done) paid.push(done);
    }
  }
  return paid;
}

/** Série en cours de l'enfant pour sa tablette : ses journées depuis la dernière échéance, ou null si la famille n'a pas de bonus. */
export async function streakProgress(db: D1Database, family: FamilyRow, childId: string, now: number) {
  if (!streakOn(family)) return null;
  const w = interestWindow(family, now);
  const periods = await periodsBetween(db, childId, w.due, Number.MAX_SAFE_INTEGER);
  const days = periods.filter((p) => p.max > 0).map((p) => isGoodPeriod(p.earned, p.max));
  return { bonus: family.streak_bonus, days, alive: streakAlive(periods, maskToDays(family.settle_days).length) };
}
