/**
 * Coup de cœur sur le vrai Worker : des points surprise hors barème, versés droit dans la cagnotte,
 * même quand la période est pleine ou en pause, et visibles dans le journal de l'enfant.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { familyWithChild, startHarness, type Harness } from "./harness";

let h: Harness;
beforeAll(async () => {
  h = await startHarness();
});
afterAll(() => h.dispose());

describe("coup de cœur", () => {
  it("verse les points dans la cagnotte sans toucher aux points de la période", async () => {
    const { parent, childId } = await familyWithChild(h, "Surprise");
    const res = await h.call(`/children/${childId}/surprise`, { token: parent, body: { points: 3, label: "  a aidé sa sœur  " } });
    expect(res.status).toBe(201);
    expect(res.json.child).toMatchObject({ wallet: 3, week: { score: 50, max: 50 } });
    expect(res.json.event).toMatchObject({ kind: "adjust", label: "Coup de cœur : a aidé sa sœur", emoji: "i:bh-heart", delta: 3, weekId: null });
    const seen = await h.call(`/children/${childId}`, { token: parent });
    expect(seen.json.events[0]).toMatchObject({ label: "Coup de cœur : a aidé sa sœur", delta: 3 });
  });

  it("marche aussi sans raison, plafond de la période atteint ou période en pause", async () => {
    const { parent, childId } = await familyWithChild(h, "Plein");
    // période pleine : une bonne action est refusée, le coup de cœur passe
    const bonus = await h.call(`/children/${childId}/events`, { token: parent, body: { kind: "bonus", points: 1, label: "Bravo" } });
    expect(bonus.status).toBe(409);
    const first = await h.call(`/children/${childId}/surprise`, { token: parent, body: { points: 1 } });
    expect(first.json.event).toMatchObject({ label: "Coup de cœur", delta: 1 });
    await h.call(`/children/${childId}`, { token: parent, method: "PATCH", body: { onDemand: true } });
    const paused = await h.call(`/children/${childId}/surprise`, { token: parent, body: { points: 20, label: "" } });
    expect(paused.status).toBe(201);
    expect(paused.json.child).toMatchObject({ wallet: 21, week: { paused: true } });
  });

  it("refuse un montant hors bornes, un autre foyer et un enfant retiré", async () => {
    const { parent, childId } = await familyWithChild(h, "Bornes");
    const other = await familyWithChild(h, "Voisin");
    for (const points of [0, -2, 21, 1.5, "3"]) {
      expect((await h.call(`/children/${childId}/surprise`, { token: parent, body: { points } })).status).toBe(400);
    }
    expect((await h.call(`/children/${childId}/surprise`, { token: parent, body: { points: 2, label: "x".repeat(81) } })).status).toBe(400);
    expect((await h.call(`/children/${childId}/surprise`, { token: other.parent, body: { points: 2 } })).status).toBe(404);
    expect((await h.call(`/children/${childId}/surprise`, { body: { points: 2 } })).status).toBe(401);
    await h.call(`/children/${childId}`, { token: parent, method: "DELETE" });
    const gone = await h.call(`/children/${childId}/surprise`, { token: parent, body: { points: 2 } });
    expect(gone.status).toBe(404);
    const rows = await h.env.DB.prepare("SELECT COUNT(*) AS n FROM events WHERE child_id = ?").bind(childId).first<{ n: number }>();
    expect(rows?.n).toBe(0);
    expect((await h.env.DB.prepare("SELECT wallet FROM children WHERE id = ?").bind(childId).first<{ wallet: number }>())?.wallet).toBe(0);
  });
});
