/** Missions cochées par l'enfant : lecture pour la tablette et pour la validation du soir par un parent. */
import { applyDelta, isPerfect, xpGain } from "@objectif-enfant/core";
import { all, first, newId, stmt } from "./db";
import type { BehaviorRow, FamilyRow, WeekRow } from "./rows";
import { currentScore } from "./weeks";

/** Après le bilan, un parent a encore une journée pour valider ce que l'enfant avait coché : le rituel du soir peut passer après l'heure. */
export const LATE_MS = 86_400_000;

export interface ClaimRow {
  id: string;
  family_id: string;
  child_id: string;
  week_id: string;
  behavior_id: string;
  title: string;
  emoji: string;
  points: number;
  status: "pending" | "approved" | "refused";
  created_at: number;
}

/** late : la période de la mission est déjà passée au bilan, ses points iront droit dans la cagnotte. */
export function claimView(c: ClaimRow, late: boolean) {
  return { id: c.id, childId: c.child_id, behaviorId: c.behavior_id, title: c.title, emoji: c.emoji, points: c.points, status: c.status, createdAt: c.created_at, late };
}

/** La période d'une mission, avec l'heure de son bilan une fois validée. */
export type ClaimWeek = WeekRow & { settled_at: number | null };

/** Une mission se valide pendant sa période, puis encore une journée après le bilan. */
export function approvable(week: ClaimWeek, now: number): boolean {
  return week.status === "open" || (week.settled_at ?? 0) > now - LATE_MS;
}

/** Missions de la famille (ses bonnes actions actives) avec, pour la période en cours de l'enfant, ce qu'il a déjà coché. */
export async function kidMissions(db: D1Database, familyId: string, childId: string) {
  const week = await first<WeekRow>(db, "SELECT * FROM weeks WHERE child_id = ? AND status = 'open'", childId);
  const missions = await all<BehaviorRow>(db, "SELECT * FROM behaviors WHERE family_id = ? AND kind = 'bonus' AND active = 1 ORDER BY sort, created_at", familyId);
  const claims = week ? await all<ClaimRow>(db, "SELECT * FROM claims WHERE child_id = ? AND week_id = ?", childId, week.id) : [];
  return missions.map((m) => {
    const claim = claims.find((c) => c.behavior_id === m.id);
    return { id: m.id, title: m.title, emoji: m.emoji, points: m.points, claimId: claim?.id ?? null, status: claim?.status ?? null };
  });
}

/** Missions en attente de validation dans la famille (période en cours, ou bilan passé depuis moins d'une journée), de la plus ancienne à la plus récente. */
export async function pendingClaims(db: D1Database, familyId: string, now: number) {
  const rows = await all<ClaimRow & { week_status: string }>(
    db,
    `SELECT c.*, w.status AS week_status FROM claims c JOIN weeks w ON w.id = c.week_id
      WHERE c.family_id = ? AND c.status = 'pending' AND (w.status = 'open' OR w.settled_at > ?) ORDER BY c.created_at`,
    familyId, now - LATE_MS,
  );
  return rows.map((r) => claimView(r, r.week_status !== "open"));
}

export interface Approval { claim: ClaimRow; week: ClaimWeek; parentId: string | null; now: number }

/** Pendant la période : la mission compte comme un appui du parent sur la bonne action, sans dépasser le plafond. */
async function approveOpen(db: D1Database, a: Approval): Promise<number | null> {
  const { claim, week } = a;
  const delta = applyDelta(await currentScore(db, week), claim.points, week.max_points);
  // Une seule validation, même si deux parents appuient ensemble : les points ne sont écrits que si la mission passe de « en attente » à « validée ».
  const written = await db.batch([
    stmt(db, "UPDATE claims SET status = 'approved', resolved_at = ?, resolved_by = ? WHERE id = ? AND status = 'pending'", a.now, a.parentId, claim.id),
    stmt(db, `INSERT INTO events (id, family_id, child_id, week_id, kind, behavior_id, label, emoji, delta, note, created_by, created_at)
      SELECT ?, ?, ?, ?, 'bonus', (SELECT id FROM behaviors WHERE id = ?), ?, ?, ?, 'Mission cochée sur la tablette', ?, ? WHERE changes() = 1 AND ? > 0`,
      newId(), claim.family_id, claim.child_id, week.id, claim.behavior_id, claim.title, claim.emoji, delta, a.parentId, a.now, delta),
  ]);
  return written[0]?.meta.changes === 1 ? delta : null;
}

/**
 * Après le bilan : les points manquants de la période (jamais au-delà de son plafond) vont droit dans la cagnotte et dans l'expérience.
 * Le lot commence par le total de la période, relu tel quel (deux validations en même temps ne dépassent pas le plafond) ; chaque écriture
 * suivante n'a lieu que si la précédente a modifié une ligne (changes() = 1).
 */
async function approveLate(db: D1Database, a: Approval): Promise<number | null> {
  const { claim, week } = a;
  const before = week.settled_points ?? 0;
  const delta = applyDelta(before, claim.points, week.max_points);
  const gold = Number(!isPerfect(before, week.max_points) && isPerfect(before + delta, week.max_points));
  const written = await db.batch([
    stmt(db, `UPDATE weeks SET settled_points = ? WHERE id = ? AND status = 'settled' AND COALESCE(settled_points, 0) = ?
      AND EXISTS (SELECT 1 FROM claims WHERE id = ? AND status = 'pending')`, before + delta, week.id, before, claim.id),
    stmt(db, "UPDATE claims SET status = 'approved', resolved_at = ?, resolved_by = ? WHERE id = ? AND status = 'pending' AND changes() = 1", a.now, a.parentId, claim.id),
    stmt(db, "UPDATE children SET wallet = wallet + ?, xp = xp + ?, perfect_periods = perfect_periods + ? WHERE id = ? AND changes() = 1", delta, xpGain(delta), gold, claim.child_id),
    stmt(db, `INSERT INTO events (id, family_id, child_id, kind, label, emoji, delta, note, created_by, created_at)
      SELECT ?, ?, ?, 'adjust', ?, ?, ?, 'Cochée sur la tablette, validée après le bilan', ?, ? WHERE changes() = 1 AND ? > 0`,
      newId(), claim.family_id, claim.child_id, `Mission validée : ${claim.title}`, claim.emoji, delta, a.parentId, a.now, delta),
  ]);
  return written[1]?.meta.changes === 1 ? delta : null;
}

/** Valide une mission en attente. Rend les points gagnés, ou null si elle vient d'être traitée par ailleurs. */
export function approveClaim(db: D1Database, a: Approval): Promise<number | null> {
  return a.week.status === "open" ? approveOpen(db, a) : approveLate(db, a);
}

/**
 * Famille qui ne valide plus les missions à la main (families.auto_claims = 1) : juste avant le bilan, ce que l'enfant a coché
 * et qu'aucun parent n'a refusé est compté, dans l'ordre où il l'a coché et sans dépasser le plafond. Rend le nombre de missions comptées.
 */
export async function approveTicked(db: D1Database, a: { week: WeekRow; family: Pick<FamilyRow, "auto_claims">; now: number }): Promise<number> {
  if (a.family.auto_claims !== 1) return 0;
  const pending = await all<ClaimRow>(db, "SELECT * FROM claims WHERE week_id = ? AND status = 'pending' ORDER BY created_at", a.week.id);
  let counted = 0;
  for (const claim of pending) {
    const delta = await approveClaim(db, { claim, week: { ...a.week, settled_at: null }, parentId: null, now: a.now });
    if (delta !== null) counted++;
  }
  return counted;
}
