/** Formes des lignes D1. */
export interface FamilyRow {
  id: string;
  name: string;
  timezone: string;
  /** Points donnés à chaque période (semaine ou journée) : c'est aussi son plafond. */
  weekly_points: number;
  cents_per_point: number;
  currency: string;
  /** Masque de bits des jours de validation (bit n = jour n, 0 = dimanche). */
  settle_days: number;
  settle_hour: number;
  /** Intérêts hebdomadaires sur la cagnotte, en pourcentage (0 = aucun). */
  interest_percent: number;
  streak_bonus: number; positive: number; jokers: number; joker_privilege: string; auto_claims: number;
}
export interface ChildRow {
  id: string;
  family_id: string;
  name: string;
  emoji: string;
  color: string;
  avatar_key: string | null;
  wallet: number;
  target_reward_id: string | null;
  on_demand: number;
  xp: number; perfect_periods: number; hearts: number; streaks: number;
}
export interface WeekRow {
  id: string;
  child_id: string;
  family_id: string;
  start_at: number;
  end_at: number;
  base_points: number;
  max_points: number;
  status: "open" | "settled";
  settled_points: number | null;
}
export interface EventRow {
  id: string;
  child_id: string;
  week_id: string | null;
  kind: "penalty" | "bonus" | "settlement" | "purchase" | "refund" | "adjust";
  behavior_id: string | null;
  label: string;
  emoji: string;
  delta: number;
  note: string | null;
  created_at: number;
  undone_at: number | null;
}
export interface BehaviorRow {
  id: string;
  kind: "rule" | "bonus";
  title: string;
  emoji: string;
  points: number;
  active: number;
  sort: number;
}
export interface RewardRow {
  id: string;
  title: string;
  description: string | null;
  emoji: string;
  image_key: string | null;
  cost_points: number;
  /** Part offerte par les parents, en pourcentage (0 = aucune). */
  boost_percent: number;
  cooldown_days: number;
  real_cents: number | null;
  active: number;
  sort: number;
}
export interface RedemptionRow {
  id: string;
  child_id: string;
  reward_id: string | null;
  title: string;
  emoji: string;
  cost_points: number;
  status: "pending" | "delivered" | "cancelled";
  created_at: number;
  resolved_at: number | null;
}
