/** Semaines : ouverture, score courant et clôture du vendredi. */
import { nextSettleAt, settleWeek, weekScore } from "@objectif-enfant/core";
import { all, first, newId, stmt } from "./db";
import type { ChildRow, FamilyRow, WeekRow } from "./rows";

export async function loadFamily(db: D1Database, familyId: string): Promise<FamilyRow> {
  const family = await first<FamilyRow>(db, "SELECT * FROM families WHERE id = ?", familyId);
  if (!family) throw new Error("famille introuvable");
  return family;
}

export function newWeekStatement(db: D1Database, family: FamilyRow, childId: string, startAt: number): D1PreparedStatement {
  const endAt = nextSettleAt(startAt, family.timezone, family.settle_dow, family.settle_hour);
  return stmt(
    db,
    "INSERT INTO weeks (id, child_id, family_id, start_at, end_at, base_points, max_points) VALUES (?, ?, ?, ?, ?, ?, ?)",
    newId(), childId, family.id, startAt, endAt, family.weekly_points, family.weekly_points,
  );
}

/** Garantit une semaine ouverte pour l'enfant (écriture si besoin). */
export async function ensureOpenWeek(db: D1Database, family: FamilyRow, childId: string, now: number): Promise<WeekRow> {
  const existing = await first<WeekRow>(db, "SELECT * FROM weeks WHERE child_id = ? AND status = 'open'", childId);
  if (existing) return existing;
  await newWeekStatement(db, family, childId, now).run();
  const created = await first<WeekRow>(db, "SELECT * FROM weeks WHERE child_id = ? AND status = 'open'", childId);
  if (!created) throw new Error("semaine non créée");
  return created;
}

export async function weekDeltas(db: D1Database, weekId: string): Promise<number[]> {
  const rows = await all<{ delta: number }>(
    db,
    "SELECT delta FROM events WHERE week_id = ? AND undone_at IS NULL AND kind IN ('penalty','bonus') ORDER BY created_at",
    weekId,
  );
  return rows.map((r) => r.delta);
}

export async function currentScore(db: D1Database, week: WeekRow): Promise<number> {
  return weekScore({ base: week.base_points, max: week.max_points }, await weekDeltas(db, week.id));
}

async function settleOne(db: D1Database, week: WeekRow, now: number): Promise<void> {
  const child = await first<ChildRow>(db, "SELECT * FROM children WHERE id = ?", week.child_id);
  if (!child) return;
  const family = await loadFamily(db, week.family_id);
  const deltas = await weekDeltas(db, week.id);
  const result = settleWeek({ wallet: child.wallet, base: week.base_points, max: week.max_points }, deltas);
  // Une seule clôture par semaine, même si le cron repasse ou tourne deux fois en même temps (spec/cagnotte, SettledAtMostOnce) :
  // chaque écriture du lot n'a lieu que si la précédente a modifié une ligne (changes() = 1), en commençant par le passage
  // open -> settled de la semaine. Une seconde exécution ne trouve plus la semaine ouverte et n'écrit rien.
  const next = nextSettleAt(Math.max(week.end_at, now), family.timezone, family.settle_dow, family.settle_hour);
  await db.batch([
    stmt(db, "UPDATE weeks SET status = 'settled', settled_points = ?, settled_at = ? WHERE id = ? AND status = 'open'", result.earned, now, week.id),
    stmt(db, "UPDATE children SET wallet = wallet + ? WHERE id = ? AND changes() = 1", result.earned, child.id),
    stmt(
      db,
      "INSERT INTO events (id, family_id, child_id, week_id, kind, label, emoji, delta, created_at) SELECT ?, ?, ?, ?, 'settlement', ?, '🏆', ?, ? WHERE changes() = 1",
      newId(), family.id, child.id, week.id, `Bilan de la semaine : ${result.earned}/${week.max_points}`, result.earned, now,
    ),
    stmt(
      db,
      "INSERT INTO weeks (id, child_id, family_id, start_at, end_at, base_points, max_points) SELECT ?, ?, ?, ?, ?, ?, ? WHERE changes() = 1",
      newId(), child.id, family.id, Math.max(week.end_at, now), next, family.weekly_points, family.weekly_points,
    ),
  ]);
}

/** Clôture toutes les semaines échues (option : limitées à une famille, ou forcées maintenant). */
export async function settleDue(db: D1Database, now: number, opts: { familyId?: string; force?: boolean } = {}): Promise<number> {
  let settled = 0;
  for (let round = 0; round < 10; round++) {
    const due = opts.force
      ? await all<WeekRow>(db, "SELECT * FROM weeks WHERE status = 'open' AND family_id = ?", opts.familyId ?? "")
      : await all<WeekRow>(db, "SELECT * FROM weeks WHERE status = 'open' AND end_at <= ? LIMIT 500", now);
    if (due.length === 0) break;
    for (const week of due) {
      await settleOne(db, opts.force ? { ...week, end_at: now } : week, now);
      settled++;
    }
    if (opts.force) break;
  }
  return settled;
}
