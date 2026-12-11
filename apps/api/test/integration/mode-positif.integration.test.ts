/**
 * Méthode positive sur le vrai Worker : la période part de zéro et ne fait que monter avec les bonnes actions ;
 * une règle oubliée ne retire jamais de point, elle coûte un joker de la période.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startPoints } from "../../src/platform/weeks";
import { weekJokers } from "../../src/platform/views";
import type { FamilyRow, WeekRow } from "../../src/platform/rows";
import { familyWithChild, startHarness, type Harness } from "./harness";

let h: Harness;
beforeAll(async () => {
  h = await startHarness();
});
afterAll(() => h.dispose());

const patchFamily = (parent: string, body: Record<string, unknown>) => h.call("/family", { token: parent, method: "PATCH", body });
const child = async (parent: string, childId: string) => (await h.call(`/children/${childId}`, { token: parent })).json;
const tap = (parent: string, childId: string, body: Record<string, unknown>) => h.call(`/children/${childId}/events`, { token: parent, body });
const settle = (parent: string) => h.call("/family/settle-now", { token: parent, body: {} });

/** Exécute fn comme si l'horloge du Worker était à cette date. */
async function at<T>(iso: string, fn: () => Promise<T>): Promise<T> {
  const realNow = Date.now;
  Date.now = () => Date.parse(iso);
  try {
    return await fn();
  } finally {
    Date.now = realNow;
  }
}

/** Le bilan de la semaine suivante (lundi 14 décembre 2026) : la période positive ouverte le 7 peut alors être validée. */
const settleNextWeek = (parent: string) => at("2026-12-14T08:00:00Z", () => settle(parent));

/** Une famille passée en méthode positive le lundi 7 décembre 2026, dont la première période positive vient de commencer. */
async function positiveFamily(name: string, method: Record<string, unknown> = {}) {
  const made = await at("2026-12-07T08:00:00Z", async () => {
    const f = await familyWithChild(h, name);
    await patchFamily(f.parent, { positive: true, ...method });
    await settle(f.parent);
    return f;
  });
  const behaviors = (await h.call("/behaviors", { token: made.parent })).json.behaviors as Array<{ id: string; kind: string; title: string; points: number }>;
  return { ...made, rule: behaviors.find((b) => b.kind === "rule") as { id: string; title: string; points: number }, bonus: behaviors.find((b) => b.kind === "bonus") as { id: string; title: string; points: number } };
}

describe("règles de la méthode positive", () => {
  const family = (over: Partial<FamilyRow>) => ({ weekly_points: 10, positive: 0, ...over }) as FamilyRow;
  const week = (base: number, max: number) => ({ base_points: base, max_points: max }) as WeekRow;
  it("une période part de son plafond en classique, de zéro en positif", () => {
    expect(startPoints(family({}))).toBe(10);
    expect(startPoints(family({ positive: 1 }))).toBe(0);
  });
  it("les jokers n'existent que dans une période positive, et ne descendent pas sous zéro", () => {
    expect(weekJokers(week(10, 10), 3, ["penalty"])).toBeNull();
    expect(weekJokers(week(0, 0), 3, [])).toBeNull();
    expect(weekJokers(week(0, 10), 3, [])).toEqual({ total: 3, left: 3 });
    expect(weekJokers(week(0, 10), 3, ["bonus", "penalty", "bonus", "penalty"])).toEqual({ total: 3, left: 1 });
    expect(weekJokers(week(0, 10), 2, ["penalty", "penalty", "penalty"])).toEqual({ total: 2, left: 0 });
    expect(weekJokers(week(0, 10), 0, ["penalty"])).toEqual({ total: 0, left: 0 });
  });
});

describe("méthode positive", () => {
  it("se règle par famille : classique par défaut, 0 à 5 jokers, un privilège du soir à nommer", async () => {
    const { parent } = await familyWithChild(h, "Réglage");
    expect((await h.call("/family", { token: parent })).json.family).toMatchObject({ positive: false, jokers: 3, jokerPrivilege: "" });
    expect((await patchFamily(parent, { jokers: 6 })).status).toBe(400);
    expect((await patchFamily(parent, { jokers: -1 })).status).toBe(400);
    const saved = await patchFamily(parent, { positive: true, jokers: 2, jokerPrivilege: "  20 minutes de dessin animé  " });
    expect(saved.json.family).toMatchObject({ positive: true, jokers: 2, jokerPrivilege: "20 minutes de dessin animé" });
    // un autre réglage ne touche pas à la méthode ; le privilège peut être vidé, et un texte trop long est coupé
    expect((await patchFamily(parent, { name: "Réglage" })).json.family).toMatchObject({ positive: true, jokers: 2, jokerPrivilege: "20 minutes de dessin animé" });
    expect((await patchFamily(parent, { jokerPrivilege: "" })).json.family.jokerPrivilege).toBe("");
    expect((await patchFamily(parent, { jokerPrivilege: "x".repeat(200) })).json.family.jokerPrivilege).toHaveLength(80);
    expect((await patchFamily(parent, { positive: false, jokers: 0 })).json.family).toMatchObject({ positive: false, jokers: 0 });
  });

  it("s'applique à la période suivante : celle en cours garde ses points et ses règles", async () => {
    const { parent, childId } = await familyWithChild(h, "Bascule");
    await patchFamily(parent, { positive: true });
    const before = await child(parent, childId);
    expect(before.child.week).toMatchObject({ score: 50, max: 50, jokers: null });
    const lost = await tap(parent, childId, { kind: "penalty", points: 1, label: "Retard" });
    expect(lost.json.event.delta).toBe(-1);
    expect((await settle(parent)).json.results).toMatchObject([{ childId, earned: 49, max: 50 }]);
    const after = await child(parent, childId);
    expect(after.child.wallet).toBe(49);
    expect(after.child.week).toMatchObject({ score: 0, max: 50, paused: false, jokers: { total: 3, left: 3 } });
  });

  it("les bonnes actions font monter la période depuis zéro, jusqu'au plafond", async () => {
    const { parent, childId, bonus } = await positiveFamily("Monte");
    const first = await tap(parent, childId, { behaviorId: bonus.id });
    expect(first.json).toMatchObject({ event: { kind: "bonus", delta: bonus.points }, child: { week: { score: bonus.points, max: 50 } } });
    expect((await tap(parent, childId, { kind: "bonus", points: 45, label: "Grande aide" })).json.child.week.score).toBe(bonus.points + 45);
    // il reste moins que demandé avant le plafond : le gain est rogné, puis plus rien ne s'ajoute
    expect((await tap(parent, childId, { kind: "bonus", points: 30, label: "Encore" })).json).toMatchObject({ event: { delta: 5 - bonus.points }, child: { week: { score: 50 } } });
    const full = await tap(parent, childId, { behaviorId: bonus.id });
    expect(full.status).toBe(409);
    expect(full.json.error).toBe("Plafond de 50 points déjà atteint");
    expect((await settleNextWeek(parent)).json.results).toMatchObject([{ childId, earned: 50, max: 50 }]);
    const next = await child(parent, childId);
    expect(next.child.week).toMatchObject({ score: 0, jokers: { total: 3, left: 3 } });
    expect(next.child.progress.perfectPeriods).toBe(2);
  });

  it("une règle oubliée coûte un joker, jamais un point, et se rattrape en l'annulant", async () => {
    const { parent, childId, rule, bonus } = await positiveFamily("Joker", { jokers: 2, jokerPrivilege: "Histoire du soir" });
    await tap(parent, childId, { behaviorId: bonus.id });
    const first = await tap(parent, childId, { behaviorId: rule.id });
    expect(first.status).toBe(201);
    expect(first.json).toMatchObject({ event: { kind: "penalty", label: rule.title, delta: 0 }, child: { week: { score: bonus.points, jokers: { total: 2, left: 1 } } } });
    // une remarque libre « avec 5 points » ne retire rien non plus
    const second = await tap(parent, childId, { kind: "penalty", points: 5, label: "Dispute" });
    expect(second.json).toMatchObject({ event: { delta: 0 }, child: { week: { score: bonus.points, jokers: { total: 2, left: 0 } } } });
    // sans joker, la règle est encore notée, le compteur reste à zéro
    const third = await tap(parent, childId, { behaviorId: rule.id });
    expect(third.json.child.week).toMatchObject({ score: bonus.points, jokers: { total: 2, left: 0 } });
    await h.call(`/events/${third.json.event.id}/undo`, { token: parent, body: {} });
    expect((await child(parent, childId)).child.week.jokers).toEqual({ total: 2, left: 0 });
    await h.call(`/events/${second.json.event.id}/undo`, { token: parent, body: {} });
    expect((await child(parent, childId)).child.week).toMatchObject({ score: bonus.points, jokers: { total: 2, left: 1 } });
    // le bilan verse ce qui a été gagné, et les jokers reviennent tous à la période suivante
    expect((await settleNextWeek(parent)).json.results).toMatchObject([{ childId, earned: bonus.points, max: 50 }]);
    const next = await child(parent, childId);
    expect(next.child.wallet).toBe(50 + bonus.points);
    expect(next.child.week).toMatchObject({ score: 0, jokers: { total: 2, left: 2 } });
  });

  it("sans joker réglé, une règle oubliée est seulement notée", async () => {
    const { parent, childId, rule } = await positiveFamily("Rappel", { jokers: 0 });
    const noted = await tap(parent, childId, { behaviorId: rule.id });
    expect(noted.json).toMatchObject({ event: { kind: "penalty", delta: 0 }, child: { week: { score: 0, jokers: { total: 0, left: 0 } } } });
  });

  it("une journée sans bonne action rapporte zéro, et les missions cochées la font monter", async () => {
    const { parent, childId, bonus } = await positiveFamily("Missions");
    const { json: code } = await h.call(`/children/${childId}/pairing-code`, { token: parent, body: {} });
    const kid = (await h.call("/auth/pair", { body: { code: code.code, deviceName: "Tablette" } })).json.token as string;
    const home = await h.call("/kid", { token: kid });
    expect(home.json.family).toMatchObject({ positive: true, jokers: 3 });
    expect(home.json.child.week).toMatchObject({ score: 0, jokers: { total: 3, left: 3 } });
    await h.call("/kid/claims", { token: kid, body: { behaviorId: bonus.id } });
    const [claim] = (await h.call("/claims", { token: parent })).json.claims;
    expect((await h.call(`/claims/${claim.id}/approve`, { token: parent, body: {} })).json).toMatchObject({ delta: bonus.points, child: { week: { score: bonus.points } } });
    await settleNextWeek(parent);
    expect((await settleNextWeek(parent)).json.settled).toBe(0);
    expect((await child(parent, childId)).child).toMatchObject({ wallet: 50 + bonus.points, lastWeek: { points: bonus.points, max: 50 } });
  });

  it("un enfant qui n'est pas là tous les jours repart de zéro quand sa journée est débloquée", async () => {
    const { parent, childId, bonus } = await positiveFamily("Alterné");
    await h.call(`/children/${childId}`, { token: parent, method: "PATCH", body: { onDemand: true } });
    expect((await child(parent, childId)).child.week).toMatchObject({ paused: true, max: 0, score: 0, jokers: null });
    await h.call(`/children/${childId}/presence`, { token: parent, body: { present: true } });
    expect((await child(parent, childId)).child.week).toMatchObject({ paused: false, max: 50, score: 0, jokers: { total: 3, left: 3 } });
    expect((await tap(parent, childId, { behaviorId: bonus.id })).json.child.week.score).toBe(bonus.points);
  });
});
