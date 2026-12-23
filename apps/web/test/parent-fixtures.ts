// Données factices partagées par les tests des écrans parents (parent-*.test.tsx).
import { vi } from "vitest";
import type { Behavior, Child, Family, PointEvent, Reward } from "../src/data/types";
import type { ParentCtx, ParentData } from "../src/pages/ParentApp";

export const family: Family = {
  id: "f1", name: "Famille Martin", timezone: "Europe/Paris", periodPoints: 50, centsPerPoint: 5, currency: "EUR", settleDays: [5], settleHour: 18, interestPercent: 0, streakBonus: 0, positive: false, jokers: 3, jokerPrivilege: "", autoClaims: false,
};

/** La même famille passée à 10 points par jour, validés chaque soir à 20 h. */
export const dailyFamily: Family = { ...family, periodPoints: 10, settleDays: [0, 1, 2, 3, 4, 5, 6], settleHour: 20 };

/** La famille au rythme d'un jour passée à la méthode positive : la journée part de zéro, 3 jokers, un privilège du soir. */
export const positiveFamily: Family = { ...dailyFamily, positive: true, jokers: 3, jokerPrivilege: "l'histoire du soir" };
/** Journée positive en cours : 4 points gagnés sur 10, `left` jokers sur 3. */
export const positiveWeek = (left = 3, score = 4) => ({ id: "w1", startAt: 0, endAt: Date.now() + 3_600_000, max: 10, score, paused: false, jokers: { total: 3, left } });
/** Une règle oubliée en méthode positive : notée, sans point retiré. */
export const jokerEvent = (over: Partial<PointEvent> = {}): PointEvent => event({ id: "j1", label: "Cris", delta: 0, ...over });

export const child = (over: Partial<Child> = {}): Child => ({
  id: "c1", name: "Léo", emoji: "i:av-dino", color: "#22C79A", avatarUrl: null, wallet: 160, targetRewardId: null, onDemand: false, progress: { xp: 0, perfectPeriods: 0, hearts: 0, streaks: 0 },
  week: { id: "w1", startAt: 0, endAt: Date.now() + 2 * 86_400_000, max: 50, score: 42, paused: false, jokers: null }, lastWeek: null, ...over,
});

export const behaviors: Behavior[] = [
  { id: "b1", kind: "rule", title: "Chambre pas rangée", emoji: "i:bh-broom", points: 1, active: true, sort: 1 },
  { id: "b2", kind: "rule", title: "Cris", emoji: "🙊", points: 2, active: true, sort: 2 },
  { id: "b3", kind: "bonus", title: "Aide à table", emoji: "i:bh-hands", points: 1, active: true, sort: 3 },
  { id: "b4", kind: "rule", title: "Inactive", emoji: "i:bh-bed", points: 1, active: false, sort: 4 },
];

const reward = (id: string, title: string, sort: number, over: Partial<Reward> = {}): Reward => ({
  id, title, description: null, emoji: "i:rw-movie", imageUrl: null, imageKey: null, costPoints: 60, boostPercent: 0, cooldownDays: 0, realCents: null, active: true, sort, ...over,
});
export const rewards: Reward[] = [
  reward("r4", "Quatrième", 4),
  reward("r1", "Soirée film", 1),
  reward("r2", "Crédits de jeu", 2, { emoji: "i:rw-gamecoins", costPoints: 180, imageUrl: "/files/photo.webp" }),
  reward("r3", "Jeux vidéo", 3, { emoji: "🎮", costPoints: 80 }),
  reward("r0", "Cachée", 0, { active: false }),
];

export const event = (over: Partial<PointEvent> = {}): PointEvent => ({
  id: "e1", kind: "penalty", label: "A crié sur sa sœur", emoji: "i:bh-shout", delta: -1, note: null, weekId: "w1",
  createdAt: Date.now() - 60_000, undone: false, ...over,
});

export function makeCtx(over: Partial<ParentData> = {}): ParentCtx {
  return {
    data: { family, parents: [], children: [child()], behaviors, rewards, pending: [], claims: [], pot: null, ...over },
    reload: vi.fn(async () => undefined),
    toast: vi.fn(),
    fail: vi.fn(),
  };
}

/** Fabrique du mock de ../src/data/api (à appeler dans vi.mock via vi.hoisted). */
export function apiMock() {
  return {
    family: vi.fn(), children: vi.fn(), behaviors: vi.fn(), rewards: vi.fn(), redemptions: vi.fn(),
    child: vi.fn(), tap: vi.fn(), undo: vi.fn(), addChild: vi.fn(), pairingCode: vi.fn(), adjust: vi.fn(),
    updateChild: vi.fn(), removeChild: vi.fn(), upload: vi.fn(), settleNow: vi.fn(), reopenDay: vi.fn(), clearHistory: vi.fn(), setPresence: vi.fn(), surprise: vi.fn(), claims: vi.fn(), approveClaim: vi.fn(), refuseClaim: vi.fn(), pot: vi.fn(), createPot: vi.fn(), finishPot: vi.fn(), cancelPot: vi.fn(),
  };
}
