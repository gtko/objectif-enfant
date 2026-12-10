/** Cagnotte commune : le projet de famille en cours, les versements des enfants, le bonus d'équipe et l'annulation avec remboursement. */
import { potLeft, teamGain, teamWins, type TeamPeriod } from "@objectif-enfant/core";
import { all, first, newId, run, stmt } from "./db";

export interface PotRow {
  id: string;
  family_id: string;
  title: string;
  emoji: string;
  target_points: number;
  saved_points: number;
  team_bonus: number;
  team_points: number;
  team_checked_at: number;
  status: "active" | "reached" | "done" | "cancelled";
}

interface ShareRow { child_id: string; name: string; points: number }

const DAY_MS = 86_400_000;

export const potLabel = (title: string): string => `Cagnotte de la famille : ${title}`;
export const cancelLabel = (title: string): string => `Projet de famille annulé : ${title}`;

/** Le projet en cours de la famille (à remplir, ou atteint et pas encore fêté). */
export function currentPot(db: D1Database, familyId: string): Promise<PotRow | null> {
  return first<PotRow>(db, "SELECT * FROM pots WHERE family_id = ? AND status IN ('active','reached')", familyId);
}

const shares = (db: D1Database, potId: string): Promise<ShareRow[]> =>
  all<ShareRow>(db, "SELECT s.child_id, c.name, s.points FROM pot_shares s JOIN children c ON c.id = s.child_id WHERE s.pot_id = ? AND s.points > 0 ORDER BY s.points DESC, c.name", potId);

/** Vue du projet en cours avec la part de chaque enfant, ou null s'il n'y en a pas. */
export async function potView(db: D1Database, familyId: string) {
  const pot = await currentPot(db, familyId);
  if (!pot) return null;
  return {
    id: pot.id, title: pot.title, emoji: pot.emoji, target: pot.target_points, saved: pot.saved_points, teamBonus: pot.team_bonus, teamPoints: pot.team_points, status: pot.status,
    shares: (await shares(db, pot.id)).map((s) => ({ childId: s.child_id, name: s.name, points: s.points })),
  };
}

export interface NewPot { familyId: string; title: string; emoji: string; target: number; teamBonus: number; now: number }

/** Crée le projet de la famille. Faux s'il y en a déjà un en cours. */
export async function createPot(db: D1Database, p: NewPot): Promise<boolean> {
  const added = await run(db, `INSERT INTO pots (id, family_id, title, emoji, target_points, team_bonus, team_checked_at, created_at)
    SELECT ?, ?, ?, ?, ?, ?, ?, ? WHERE NOT EXISTS (SELECT 1 FROM pots WHERE family_id = ? AND status IN ('active','reached'))`,
    newId(), p.familyId, p.title, p.emoji, p.target, p.teamBonus, p.now, p.now, p.familyId);
  return added === 1;
}

export interface Gift { pot: PotRow; childId: string; points: number; now: number }

/**
 * L'enfant verse des points de sa cagnotte dans le projet. Le lot commence par le débit, qui n'a lieu que si l'enfant a assez de points
 * et que le projet peut encore les recevoir ; chaque écriture suivante n'a lieu que si la précédente a modifié une ligne (changes() = 1).
 */
export async function giveToPot(db: D1Database, g: Gift): Promise<boolean> {
  const { pot, points } = g;
  const written = await db.batch([
    stmt(db, `UPDATE children SET wallet = wallet - ? WHERE id = ? AND wallet >= ?
      AND EXISTS (SELECT 1 FROM pots WHERE id = ? AND status = 'active' AND saved_points + ? <= target_points)`, points, g.childId, points, pot.id, points),
    stmt(db, `UPDATE pots SET saved_points = saved_points + ?, status = CASE WHEN saved_points + ? >= target_points THEN 'reached' ELSE status END
      WHERE id = ? AND changes() = 1`, points, points, pot.id),
    stmt(db, `INSERT INTO pot_shares (pot_id, child_id, points) SELECT ?, ?, ? WHERE changes() = 1
      ON CONFLICT(pot_id, child_id) DO UPDATE SET points = points + excluded.points`, pot.id, g.childId, points),
    stmt(db, "INSERT INTO events (id, family_id, child_id, kind, label, emoji, delta, created_at) SELECT ?, ?, ?, 'adjust', ?, ?, ?, ? WHERE changes() = 1",
      newId(), pot.family_id, g.childId, potLabel(pot.title), pot.emoji, -points, g.now),
  ]);
  return written[0]?.meta.changes === 1;
}

/** Rend à un enfant ce qu'il avait versé dans un projet annulé : sa part passe à zéro, puis sa cagnotte et son journal suivent (changes() = 1). */
async function refundShare(db: D1Database, pot: PotRow, share: ShareRow, now: number): Promise<void> {
  await db.batch([
    stmt(db, "UPDATE pot_shares SET points = 0 WHERE pot_id = ? AND child_id = ? AND points = ?", pot.id, share.child_id, share.points),
    stmt(db, "UPDATE children SET wallet = wallet + ? WHERE id = ? AND changes() = 1", share.points, share.child_id),
    stmt(db, "INSERT INTO events (id, family_id, child_id, kind, label, emoji, delta, created_at) SELECT ?, ?, ?, 'refund', ?, ?, ?, ? WHERE changes() = 1",
      newId(), pot.family_id, share.child_id, cancelLabel(pot.title), pot.emoji, share.points, now),
  ]);
}

/**
 * Annule un projet pas encore atteint et rembourse chaque enfant. Peut être rejouée sans risque : un projet déjà annulé
 * ne rembourse que les parts qui ne l'ont pas encore été. Rend null si le projet ne peut pas être annulé.
 */
export async function cancelPot(db: D1Database, pot: PotRow, now: number): Promise<Array<{ childId: string; points: number }> | null> {
  if (pot.status !== "active" && pot.status !== "cancelled") return null;
  await run(db, "UPDATE pots SET status = 'cancelled', closed_at = ? WHERE id = ? AND status = 'active'", now, pot.id);
  const after = await first<PotRow>(db, "SELECT * FROM pots WHERE id = ?", pot.id);
  if (after?.status !== "cancelled") return null;
  const owed = await shares(db, pot.id);
  for (const share of owed) await refundShare(db, pot, share, now);
  return owed.map((s) => ({ childId: s.child_id, points: s.points }));
}

/** Périodes de la famille validées depuis la dernière vérification (hors périodes soldées par un changement de rythme). */
function teamPeriods(db: D1Database, pot: PotRow, now: number): Promise<TeamPeriod[]> {
  return all<TeamPeriod>(
    db,
    `SELECT end_at AS endAt, COALESCE(settled_points, 0) AS earned, max_points AS max FROM weeks
      WHERE family_id = ? AND status = 'settled' AND settled_at > ? AND settled_at <= ? AND settled_at >= end_at - ?`,
    pot.family_id, pot.team_checked_at, now, DAY_MS,
  );
}

/**
 * Bonus d'équipe (cron horaire, après la validation des périodes) : chaque échéance réussie par tous les enfants présents ajoute
 * le bonus du projet, sans dépasser l'objectif. La vérification n'avance que si le projet n'a pas bougé entre-temps.
 */
export async function payTeamBonus(db: D1Database, now: number): Promise<Array<{ potId: string; gain: number }>> {
  const paid: Array<{ potId: string; gain: number }> = [];
  for (const pot of await all<PotRow>(db, "SELECT * FROM pots WHERE status = 'active' AND team_bonus > 0 AND team_checked_at < ?", now)) {
    const gain = teamGain(teamWins(await teamPeriods(db, pot, now)), pot.team_bonus, potLeft(pot.saved_points, pot.target_points));
    const changed = await run(db, `UPDATE pots SET team_checked_at = ?, saved_points = saved_points + ?, team_points = team_points + ?,
      status = CASE WHEN saved_points + ? >= target_points THEN 'reached' ELSE status END
      WHERE id = ? AND status = 'active' AND team_checked_at = ? AND saved_points = ?`, now, gain, gain, gain, pot.id, pot.team_checked_at, pot.saved_points);
    if (changed === 1 && gain > 0) paid.push({ potId: pot.id, gain });
  }
  return paid;
}
