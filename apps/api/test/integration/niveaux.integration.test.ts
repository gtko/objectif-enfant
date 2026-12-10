/**
 * Progression sur le vrai Worker : l'expérience monte avec les points gagnés et les coups de cœur,
 * ne baisse ni à l'achat ni au nettoyage, et les périodes en or sont comptées.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { familyWithChild, startHarness, type Harness } from "./harness";

let h: Harness;
beforeAll(async () => {
  h = await startHarness();
});
afterAll(() => h.dispose());

async function at<T>(iso: string, fn: () => Promise<T>): Promise<T> {
  const realNow = Date.now;
  Date.now = () => Date.parse(iso);
  try {
    return await fn();
  } finally {
    Date.now = realNow;
  }
}

const DAILY = { periodPoints: 10, settleDays: [0, 1, 2, 3, 4, 5, 6], settleHour: 20 };
const progress = async (parent: string, childId: string) => (await h.call(`/children/${childId}`, { token: parent })).json.child.progress;

describe("niveaux et badges", () => {
  it("part de zéro et monte avec les bilans : une période sans point perdu est en or", async () => {
    const { parent, childId } = await at("2026-12-07T09:00:00Z", () => familyWithChild(h, "Progrès"));
    expect(await progress(parent, childId)).toEqual({ xp: 0, perfectPeriods: 0, hearts: 0, streaks: 0 });
    // le passage à « chaque jour » solde la semaine en cours, pleine : 50 points, une période en or
    await at("2026-12-07T09:05:00Z", () => h.call("/family", { token: parent, method: "PATCH", body: DAILY }));
    expect(await progress(parent, childId)).toEqual({ xp: 50, perfectPeriods: 1, hearts: 0, streaks: 0 });
    // lundi : 2 points perdus, 8 gagnés, pas en or
    await at("2026-12-07T10:00:00Z", () => h.call(`/children/${childId}/events`, { token: parent, body: { kind: "penalty", points: 2, label: "Retard" } }));
    const monday = await at("2026-12-07T18:00:00Z", () => h.call("/family/settle-now", { token: parent, body: {} }));
    expect(monday.json.results).toEqual([{ childId, earned: 8, max: 10 }]);
    expect(await progress(parent, childId)).toEqual({ xp: 58, perfectPeriods: 1, hearts: 0, streaks: 0 });
    // mardi : journée parfaite
    await at("2026-12-08T18:00:00Z", () => h.call("/family/settle-now", { token: parent, body: {} }));
    const child = (await h.call(`/children/${childId}`, { token: parent })).json.child;
    expect(child).toMatchObject({ wallet: 68, progress: { xp: 68, perfectPeriods: 2, hearts: 0, streaks: 0 } });
  });

  it("un coup de cœur compte, un achat, une correction ou un nettoyage ne retirent rien", async () => {
    const { parent, childId } = await familyWithChild(h, "Fidèle");
    await h.call(`/children/${childId}/surprise`, { token: parent, body: { points: 5, label: "a mis la table" } });
    await h.call(`/children/${childId}/surprise`, { token: parent, body: { points: 2 } });
    expect(await progress(parent, childId)).toEqual({ xp: 7, perfectPeriods: 0, hearts: 2, streaks: 0 });
    // une correction de cagnotte n'est pas de l'expérience
    await h.call(`/children/${childId}/adjust`, { token: parent, body: { delta: 100 } });
    expect(await progress(parent, childId)).toEqual({ xp: 7, perfectPeriods: 0, hearts: 2, streaks: 0 });
    // la tablette voit la même progression, et l'achat vide la cagnotte sans toucher à l'expérience
    const { json: code } = await h.call(`/children/${childId}/pairing-code`, { token: parent, body: {} });
    const kid = (await h.call("/auth/pair", { body: { code: code.code, deviceName: "Tablette" } })).json.token as string;
    const home = await h.call("/kid", { token: kid });
    expect(home.json.child.progress).toEqual({ xp: 7, perfectPeriods: 0, hearts: 2, streaks: 0 });
    const cheap = home.json.rewards.find((r: { costPoints: number }) => r.costPoints <= 107);
    const bought = await h.call(`/kid/buy/${cheap.id}`, { token: kid, body: {} });
    expect(bought.json.child.wallet).toBe(107 - cheap.costPoints);
    expect(bought.json.child.progress).toEqual({ xp: 7, perfectPeriods: 0, hearts: 2, streaks: 0 });
    const cleared = await h.call(`/children/${childId}/clear-history`, { token: parent, body: { emptyWallet: true } });
    expect(cleared.json.child).toMatchObject({ wallet: 0, progress: { xp: 7, perfectPeriods: 0, hearts: 2, streaks: 0 } });
  });

  it("une période en pause ou à zéro point ne rapporte ni expérience ni période en or", async () => {
    const { parent, childId } = await at("2026-12-07T09:00:00Z", () => familyWithChild(h, "Pause"));
    await at("2026-12-07T09:05:00Z", () => h.call("/family", { token: parent, method: "PATCH", body: DAILY }));
    await at("2026-12-07T09:10:00Z", () => h.call(`/children/${childId}`, { token: parent, method: "PATCH", body: { onDemand: true } }));
    await at("2026-12-07T18:00:00Z", () => h.call("/family/settle-now", { token: parent, body: {} }));
    expect(await progress(parent, childId)).toEqual({ xp: 50, perfectPeriods: 1, hearts: 0, streaks: 0 });
    // débloquée puis tous les points perdus : rien de gagné
    await at("2026-12-08T09:00:00Z", () => h.call(`/children/${childId}/presence`, { token: parent, body: { present: true } }));
    await at("2026-12-08T10:00:00Z", () => h.call(`/children/${childId}/events`, { token: parent, body: { kind: "penalty", points: 10, label: "Grosse bêtise" } }));
    await at("2026-12-08T18:00:00Z", () => h.call("/family/settle-now", { token: parent, body: {} }));
    expect(await progress(parent, childId)).toEqual({ xp: 50, perfectPeriods: 1, hearts: 0, streaks: 0 });
  });
});
