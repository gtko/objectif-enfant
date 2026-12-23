import type { HeroKind, Progress } from "@objectif-enfant/core";
export interface Family {
  id: string;
  name: string;
  timezone: string;
  periodPoints: number;
  centsPerPoint: number;
  currency: string;
  settleDays: number[];
  settleHour: number;
  interestPercent: number;
  streakBonus: number; positive: boolean; jokers: number; jokerPrivilege: string; autoClaims: boolean;
}
export interface Week {
  id: string;
  startAt: number;
  endAt: number;
  max: number;
  score: number;
  paused: boolean; jokers: { total: number; left: number } | null;
}
export interface Child {
  id: string;
  name: string;
  emoji: string;
  color: string;
  avatarUrl: string | null;
  wallet: number;
  targetRewardId: string | null;
  onDemand: boolean;
  progress: Progress;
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
  boostPercent: number;
  cooldownDays: number;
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
export interface Me {
  kind: "parent" | "child";
  family: Family;
  parent: { id: string; name: string; email: string } | null;
  child: Child | null;
}
export interface KidHome {
  family: Family;
  child: Child;
  events: PointEvent[];
  rewards: Reward[];
  redemptions: Redemption[];
  streak: { bonus: number; days: boolean[]; alive: boolean } | null;
  missions: Mission[]; pot: Pot | null; hero: Hero | null;
}
type ClaimStatus = "pending" | "approved" | "refused";
export interface Mission { id: string; title: string; emoji: string; points: number; claimId: string | null; status: ClaimStatus | null }
export interface Claim { id: string; childId: string; behaviorId: string; title: string; emoji: string; points: number; status: ClaimStatus; createdAt: number; late: boolean }
export interface Pot { id: string; title: string; emoji: string; target: number; saved: number; teamBonus: number; teamPoints: number; status: "active" | "reached"; shares: { childId: string; name: string; points: number }[] }
/** Le héros de l'enfant ; son niveau se déduit de l'expérience de l'enfant. */
export interface Hero { kind: HeroKind; name: string; victories: number; fullness: number; energy: number; sleeping: boolean; sleepLeftMs: number }
