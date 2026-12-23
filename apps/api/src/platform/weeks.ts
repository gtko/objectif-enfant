/** Périodes de points (une semaine ou une journée selon le rythme de la famille) : ouverture, score courant et validation. */
import { dayClosed, isDaily, isPerfect, maskToDays, movedDeadline, nextSettleAt, periodBase, settleWeek, weekScore, xpGain, type SettleCalendar } from "@objectif-enfant/core";
import { all, first, newId, run, stmt } from "./db";
import type { ChildRow, FamilyRow, WeekRow } from "./rows";

export async function loadFamily(db: D1Database, familyId: string): Promise<FamilyRow> {
  const family = await first<FamilyRow>(db, "SELECT * FROM families WHERE id = ?", familyId);
  if (!family) throw new Error("famille introuvable");
  return family;
}

/** Capital de départ d'une période de la famille : son plafond en méthode classique, zéro en méthode positive. */
export const startPoints = (family: FamilyRow): number => periodBase(family.weekly_points, family.positive === 1);

export function newWeekStatement(db: D1Database, family: FamilyRow, childId: string, startAt: number): D1PreparedStatement {
  const endAt = nextSettleAt(startAt, family.timezone, maskToDays(family.settle_days), family.settle_hour);
  return stmt(
    db,
    "INSERT INTO weeks (id, child_id, family_id, start_at, end_at, base_points, max_points) VALUES (?, ?, ?, ?, ?, ?, ?)",
    newId(), childId, family.id, startAt, endAt, startPoints(family), family.weekly_points,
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

/**
 * Enfant qui n'est pas là tous les jours (children.on_demand = 1) : sa période en cours est mise en pause
 * (plafond max_points à 0 : aucun point à gagner ni à perdre) ou débloquée avec les points de la famille. Les appuis déjà faits restent et recomptent au déblocage.
 */
export async function setPresence(db: D1Database, family: FamilyRow, opts: { childId: string; present: boolean; now: number }): Promise<void> {
  const week = await ensureOpenWeek(db, family, opts.childId, opts.now);
  const points = opts.present ? family.weekly_points : 0;
  await run(db, "UPDATE weeks SET base_points = ?, max_points = ? WHERE id = ? AND status = 'open'", opts.present ? startPoints(family) : 0, points, week.id);
}

/**
 * L'heure (ou le fuseau) de validation vient de changer sans changer de rythme : chaque période ouverte garde sa journée
 * et se termine à la nouvelle heure, tout de suite (pas seulement à partir de la période suivante).
 */
export async function moveOpenPeriods(db: D1Database, family: FamilyRow): Promise<void> {
  const calendar = calendarOf(family);
  const open = await all<WeekRow>(db, "SELECT * FROM weeks WHERE status = 'open' AND family_id = ?", family.id);
  for (const week of open) {
    await run(db, "UPDATE weeks SET end_at = ? WHERE id = ? AND status = 'open'", movedDeadline(week.end_at, calendar), week.id);
  }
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

/**
 * due : échéance passée (cron). manual : un parent valide avant l'heure, l'échéance visée est alors sautée.
 * replan : le rythme vient de changer, la période en cours est soldée et la suivante suit le nouveau calendrier.
 */
export type SettleMode = "due" | "manual" | "replan";

/** Ce qui se fait juste avant le bilan d'une période (les missions cochées comptées toutes seules, voir platform/bilan.ts). */
export type BeforeSettle = (week: WeekRow, family: FamilyRow) => Promise<void>;

export interface Settled {
  childId: string;
  earned: number;
  max: number;
}

/** Libellé du bilan dans le journal, selon le rythme en vigueur pendant la période. */
export const settlementLabel = (daily: boolean, earned: number, max: number): string =>
  `Bilan de la ${daily ? "journée" : "semaine"} : ${earned}/${max}`;

async function settleOne(db: D1Database, week: WeekRow, now: number, opts: { mode: SettleMode; daily?: boolean; before?: BeforeSettle }): Promise<Settled | null> {
  const family = await loadFamily(db, week.family_id);
  if (opts.before) await opts.before(week, family);
  const child = await first<ChildRow>(db, "SELECT * FROM children WHERE id = ?", week.child_id);
  if (!child) return null;
  const days = maskToDays(family.settle_days);
  const deltas = await weekDeltas(db, week.id);
  const result = settleWeek({ wallet: child.wallet, base: week.base_points, max: week.max_points }, deltas);
  // Validée avant l'heure, la période suivante ne se termine pas à l'échéance d'aujourd'hui mais à la suivante :
  // sinon la même journée (ou la même semaine) rapporterait deux fois ses points.
  const from = opts.mode === "replan" ? now : Math.max(week.end_at, now);
  const next = nextSettleAt(from, family.timezone, days, family.settle_hour);
  // Un enfant qui n'est pas là tous les jours repart en pause : rien à gagner tant qu'un parent ne débloque pas la période.
  const points = child.on_demand === 1 ? 0 : family.weekly_points;
  // En méthode positive, la période suivante part de zéro : ses points se gagnent avec les bonnes actions.
  const base = child.on_demand === 1 ? 0 : startPoints(family);
  // Une seule clôture par période, même si le cron repasse ou tourne deux fois en même temps (spec/cagnotte, SettledAtMostOnce) :
  // chaque écriture du lot n'a lieu que si la précédente a modifié une ligne (changes() = 1), en commençant par le passage
  // open -> settled de la période. Une seconde exécution ne trouve plus la période ouverte et n'écrit rien.
  const written = await db.batch([
    stmt(db, "UPDATE weeks SET status = 'settled', settled_points = ?, settled_at = ? WHERE id = ? AND status = 'open'", result.earned, now, week.id),
    // Les points gagnés nourrissent aussi l'expérience, qui ne baisse jamais, et une période sans point perdu compte comme « en or ».
    stmt(db, "UPDATE children SET wallet = wallet + ?, xp = xp + ?, perfect_periods = perfect_periods + ? WHERE id = ? AND changes() = 1",
      result.earned, xpGain(result.earned), Number(isPerfect(result.earned, week.max_points)), child.id),
    stmt(
      db,
      "INSERT INTO weeks (id, child_id, family_id, start_at, end_at, base_points, max_points) SELECT ?, ?, ?, ?, ?, ?, ? WHERE changes() = 1",
      newId(), child.id, family.id, now, next, base, points,
    ),
    // Une période en pause (plafond 0) se termine sans bilan dans le journal : il n'y avait rien à gagner.
    stmt(
      db,
      "INSERT INTO events (id, family_id, child_id, week_id, kind, label, emoji, delta, created_at) SELECT ?, ?, ?, ?, 'settlement', ?, '🏆', ?, ? WHERE changes() = 1 AND ? > 0",
      newId(), family.id, child.id, week.id, settlementLabel(opts.daily ?? isDaily(days), result.earned, week.max_points), result.earned, now, week.max_points,
    ),
  ]);
  return written[0]?.meta.changes === 1 && week.max_points > 0 ? { childId: child.id, earned: result.earned, max: week.max_points } : null;
}

/** Calendrier des validations de la famille. */
export const calendarOf = (family: FamilyRow): SettleCalendar => ({ timeZone: family.timezone, days: maskToDays(family.settle_days), hour: family.settle_hour });

export type OpenWeek = WeekRow & { last_end: number | null };

/** Périodes ouvertes d'une famille, avec l'échéance de la dernière période validée de l'enfant. */
export const openWeeks = (db: D1Database, familyId: string): Promise<OpenWeek[]> =>
  all<OpenWeek>(
    db,
    `SELECT w.*, (SELECT p.end_at FROM weeks p WHERE p.child_id = w.child_id AND p.status = 'settled' ORDER BY p.settled_at DESC, p.end_at DESC LIMIT 1) AS last_end
      FROM weeks w WHERE w.status = 'open' AND w.family_id = ?`,
    familyId,
  );

/** Périodes ouvertes d'une famille qu'un parent peut encore valider maintenant (la journée vécue n'est pas déjà validée). */
async function openToValidate(db: D1Database, familyId: string, now: number, mode: SettleMode): Promise<WeekRow[]> {
  const open = await openWeeks(db, familyId);
  if (mode === "replan") return open;
  const family = await loadFamily(db, familyId);
  return open.filter((week) => !dayClosed({ open: week.end_at, last: week.last_end }, now, calendarOf(family)));
}

/**
 * Valide les périodes : toutes celles arrivées à échéance (cron), ou celles d'une famille, tout de suite
 * (mode manual ou replan). `daily` force le libellé du bilan quand le rythme vient de changer.
 */
export async function settleDue(db: D1Database, now: number, opts: { familyId?: string; mode?: SettleMode; daily?: boolean; before?: BeforeSettle } = {}): Promise<Settled[]> {
  const mode = opts.mode ?? "due";
  const settled: Settled[] = [];
  const how = { mode, ...(opts.daily === undefined ? {} : { daily: opts.daily }), ...(opts.before ? { before: opts.before } : {}) };
  const settleAll = async (weeks: WeekRow[]): Promise<void> => {
    for (const week of weeks) {
      const done = await settleOne(db, week, now, how);
      if (done) settled.push(done);
    }
  };
  if (mode !== "due") {
    await settleAll(await openToValidate(db, opts.familyId ?? "", now, mode));
    return settled;
  }
  for (let round = 0; round < 10; round++) {
    const due = await all<WeekRow>(db, "SELECT * FROM weeks WHERE status = 'open' AND end_at <= ? LIMIT 500", now);
    if (due.length === 0) break;
    await settleAll(due);
  }
  return settled;
}
