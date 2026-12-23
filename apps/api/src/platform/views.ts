/** Lectures composées (aucune écriture). */
import { isPositivePeriod, jokersLeft, maskToDays, weekScore } from "@objectif-enfant/core";
import { all, first } from "./db";
import type { ChildRow, EventRow, FamilyRow, RedemptionRow, RewardRow, WeekRow } from "./rows";

export const fileUrl = (key: string | null): string | null => (key ? `/api/files/${key}` : null);

export function familyView(f: FamilyRow) {
  const settleDays = maskToDays(f.settle_days);
  return {
    id: f.id,
    name: f.name,
    timezone: f.timezone,
    periodPoints: f.weekly_points,
    centsPerPoint: f.cents_per_point,
    currency: f.currency,
    settleDays,
    settleHour: f.settle_hour,
    interestPercent: f.interest_percent,
    streakBonus: f.streak_bonus,
    positive: f.positive === 1, jokers: f.jokers, jokerPrivilege: f.joker_privilege, autoClaims: f.auto_claims === 1,
    // Anciens noms, lus par l'app Android 0.1.0 (une seule validation par semaine).
    weeklyPoints: f.weekly_points,
    settleDow: settleDays[0] ?? 5,
  };
}

export function rewardView(r: RewardRow) {
  return {
    id: r.id,
    title: r.title,
    description: r.description,
    emoji: r.emoji,
    imageUrl: fileUrl(r.image_key),
    imageKey: r.image_key,
    costPoints: r.cost_points,
    boostPercent: r.boost_percent,
    cooldownDays: r.cooldown_days,
    realCents: r.real_cents,
    active: r.active === 1,
    sort: r.sort,
  };
}

export function eventView(e: EventRow) {
  return {
    id: e.id,
    kind: e.kind,
    label: e.label,
    emoji: e.emoji,
    delta: e.delta,
    note: e.note,
    weekId: e.week_id,
    createdAt: e.created_at,
    undone: e.undone_at !== null,
  };
}

export function redemptionView(r: RedemptionRow) {
  return {
    id: r.id,
    childId: r.child_id,
    rewardId: r.reward_id,
    title: r.title,
    emoji: r.emoji,
    costPoints: r.cost_points,
    status: r.status,
    createdAt: r.created_at,
    resolvedAt: r.resolved_at,
  };
}

/**
 * Jokers d'une période positive : chaque règle oubliée (une ligne « penalty » sans point retiré) en coûte un.
 * null pour une période classique ou en pause, où les règles retirent des points.
 */
export function weekJokers(week: WeekRow, total: number, kinds: readonly string[]): { total: number; left: number } | null {
  if (!isPositivePeriod(week.base_points, week.max_points)) return null;
  return { total, left: jokersLeft(total, kinds.filter((k) => k === "penalty").length) };
}

export async function childSummary(db: D1Database, child: ChildRow) {
  const week = await first<WeekRow>(db, "SELECT * FROM weeks WHERE child_id = ? AND status = 'open'", child.id);
  const deltas = week
    ? await all<{ delta: number; kind: string }>(db, "SELECT delta, kind FROM events WHERE week_id = ? AND undone_at IS NULL AND kind IN ('penalty','bonus') ORDER BY created_at", week.id)
    : [];
  const family = await first<{ jokers: number }>(db, "SELECT jokers FROM families WHERE id = ?", child.family_id);
  const last = await first<WeekRow>(db, "SELECT * FROM weeks WHERE child_id = ? AND status = 'settled' ORDER BY settled_at DESC, end_at DESC LIMIT 1", child.id);
  return {
    id: child.id,
    name: child.name,
    emoji: child.emoji,
    color: child.color,
    avatarUrl: fileUrl(child.avatar_key),
    wallet: child.wallet,
    targetRewardId: child.target_reward_id,
    onDemand: child.on_demand === 1,
    progress: { xp: child.xp, perfectPeriods: child.perfect_periods, hearts: child.hearts, streaks: child.streaks },
    week: week
      ? {
          id: week.id,
          startAt: week.start_at,
          endAt: week.end_at,
          max: week.max_points,
          paused: week.max_points === 0,
          score: weekScore({ base: week.base_points, max: week.max_points }, deltas.map((d) => d.delta)),
          jokers: weekJokers(week, family?.jokers ?? 0, deltas.map((d) => d.kind)),
        }
      : null,
    lastWeek: last ? { points: last.settled_points ?? 0, max: last.max_points, endAt: last.end_at } : null,
  };
}

export async function childEvents(db: D1Database, childId: string, limit: number) {
  const rows = await all<EventRow>(db, "SELECT * FROM events WHERE child_id = ? ORDER BY created_at DESC LIMIT ?", childId, limit);
  return rows.map(eventView);
}

export async function familyRewards(db: D1Database, familyId: string, onlyActive: boolean) {
  const rows = await all<RewardRow>(
    db,
    `SELECT * FROM rewards WHERE family_id = ? ${onlyActive ? "AND active = 1" : ""} ORDER BY sort, cost_points`,
    familyId,
  );
  return rows.map(rewardView);
}

export async function findChild(db: D1Database, familyId: string, childId: string): Promise<ChildRow | null> {
  return first<ChildRow>(db, "SELECT * FROM children WHERE id = ? AND family_id = ? AND archived = 0", childId, familyId);
}
