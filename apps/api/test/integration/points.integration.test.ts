/** Points de la semaine sur le vrai Worker : -1, bonus plafonné à 50, plancher à 0, annulation, cron du vendredi. */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import worker from "../../src/index";
import { familyWithChild, startHarness, type Harness } from "./harness";

let h: Harness;
beforeAll(async () => {
  h = await startHarness();
});
afterAll(() => h.dispose());

describe("points de la semaine", () => {
  it("retire, rend sans dépasser le plafond, et annule", async () => {
    const { parent, childId } = await familyWithChild(h, "Pia");
    const minus = await h.call(`/children/${childId}/events`, { token: parent, body: { kind: "penalty", points: 1, label: "Écran" } });
    expect(minus.json.child.week.score).toBe(49);
    const plus = await h.call(`/children/${childId}/events`, { token: parent, body: { kind: "bonus", points: 5, label: "Aide" } });
    expect(plus.json.child.week.score).toBe(50);
    expect((await h.call(`/children/${childId}/events`, { token: parent, body: { kind: "bonus", points: 1, label: "Aide" } })).status).toBe(409);
    const big = await h.call(`/children/${childId}/events`, { token: parent, body: { kind: "penalty", points: 100, label: "Bêtise" } });
    expect(big.json.child.week.score).toBe(0);
    expect((await h.call(`/children/${childId}/events`, { token: parent, body: { kind: "penalty", points: 1, label: "Encore" } })).status).toBe(409);
    const undo = await h.call(`/events/${big.json.event.id}/undo`, { token: parent, body: {} });
    expect(undo.json.child.week.score).toBe(50);
  });

  it("une bonne action vaut ses points habituels ou ceux choisis par le parent, jamais une règle", async () => {
    const { parent, childId } = await familyWithChild(h, "Zoé");
    const tap = (body: Record<string, unknown>) => h.call(`/children/${childId}/events`, { token: parent, body });
    const create = async (kind: string, title: string, points: number) =>
      (await h.call("/behaviors", { token: parent, body: { kind, title, points } })).json.behavior.id as string;
    const bonus = await create("bonus", "Mettre la table", 1);
    const rule = await create("rule", "Cris", 2);
    await tap({ kind: "penalty", points: 20, label: "Bêtise" });
    expect((await tap({ behaviorId: bonus })).json.event.delta).toBe(1);
    const chosen = await tap({ behaviorId: bonus, points: 3 });
    expect([chosen.json.event.label, chosen.json.event.delta, chosen.json.child.week.score]).toEqual(["Mettre la table", 3, 34]);
    expect((await tap({ behaviorId: bonus, points: 0 })).status).toBe(400);
    expect((await tap({ behaviorId: bonus, points: 51 })).status).toBe(400);
    expect((await tap({ behaviorId: rule, points: 9 })).json.event.delta).toBe(-2);
    expect((await tap({ behaviorId: bonus, points: 50 })).json.event.delta).toBe(18);
  });

  it("le cron horaire clôture les semaines échues", async () => {
    const { parent, childId } = await familyWithChild(h, "Cron");
    const waits: Promise<unknown>[] = [];
    const ctx = { waitUntil: (p: Promise<unknown>) => waits.push(p), passThroughOnException: () => {}, props: {} } as unknown as ExecutionContext;
    const realNow = Date.now;
    Date.now = () => Date.UTC(2100, 0, 1);
    try {
      await worker.scheduled({} as ScheduledController, h.env, ctx);
      await Promise.all(waits);
    } finally {
      Date.now = realNow;
    }
    const child = await h.call(`/children/${childId}`, { token: parent });
    expect(child.json.child.wallet).toBeGreaterThanOrEqual(50);
  });
});
