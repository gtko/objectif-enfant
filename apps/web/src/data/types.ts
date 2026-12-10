export interface Family {
  id: string;
  name: string;
  timezone: string;
  weeklyPoints: number;
  centsPerPoint: number;
  currency: string;
  settleDow: number;
  settleHour: number;
}
export interface Week {
  id: string;
  startAt: number;
  endAt: number;
  max: number;
  score: number;
}
export interface Child {
  id: string;
  name: string;
  emoji: string;
  color: string;
  avatarUrl: string | null;
  wallet: number;
  targetRewardId: string | null;
  week: Week | null;
  lastWeek: { points: number; max: number; endAt: number } | null;
}
export type EventKind = "penalty" | "bonus" | "settlement" | "purchase" | "refund" | "adjust";
export interface PointEvent {
  id: string;
  kind: EventKind;
  label: string;
  emoji: string;
  delta: number;
  note: string | null;
  weekId: string | null;
  createdAt: number;
  undone: boolean;
}
export interface Behavior {
  id: string;
  kind: "rule" | "bonus";
  title: string;
  emoji: string;
  points: number;
  active: boolean;
  sort: number;
}
export interface Reward {
  id: string;
  title: string;
  description: string | null;
  emoji: string;
  imageUrl: string | null;
  imageKey: string | null;
  costPoints: number;
  realCents: number | null;
  active: boolean;
  sort: number;
}
export interface Redemption {
  id: string;
  childId: string;
  rewardId: string | null;
  title: string;
  emoji: string;
  costPoints: number;
  status: "pending" | "delivered" | "cancelled";
  createdAt: number;
}
/** Compte d'un parent de la famille (sans secret). */
export interface ParentAccount {
  id: string;
  name: string;
  email: string;
}
export interface Me {
  kind: "parent" | "child";
  family: Family;
  parent: ParentAccount | null;
  child: Child | null;
}
export interface KidHome {
  family: Family;
  child: Child;
  events: PointEvent[];
  rewards: Reward[];
  redemptions: Redemption[];
}
