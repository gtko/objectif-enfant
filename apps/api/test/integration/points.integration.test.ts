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
