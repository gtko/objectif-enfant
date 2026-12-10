/**
 * Nettoyage de l'historique d'un enfant sur le vrai Worker : les bilans passés, corrections et achats disparaissent,
 * les points de la période en cours restent, et la cagnotte ne repart de zéro que si le parent le demande.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { familyWithChild, startHarness, type Harness } from "./harness";

let h: Harness;
beforeAll(async () => {
  h = await startHarness();
});
afterAll(() => h.dispose());

const DAILY = { periodPoints: 10, settleDays: [0, 1, 2, 3, 4, 5, 6], settleHour: 20 };
const count = async (sql: string, id: string) => (await h.env.DB.prepare(sql).bind(id).first<{ n: number }>())?.n;

describe("nettoyer l'historique", () => {
  it("efface le passé, garde les points du jour et la cagnotte", async () => {
    const { parent, childId } = await familyWithChild(h, "Propre");
    // le passage à « chaque jour » verse la semaine en cours (50 points) : c'est le bilan à effacer
    await h.call("/family", { token: parent, method: "PATCH", body: DAILY });
    await h.call(`/children/${childId}/adjust`, { token: parent, body: { delta: 5, label: "Cadeau" } });
    await h.call(`/children/${childId}/events`, { token: parent, body: { kind: "penalty", points: 2, label: "Retard" } });
    const mistake = await h.call(`/children/${childId}/events`, { token: parent, body: { kind: "penalty", points: 1, label: "Erreur" } });
    await h.call(`/events/${mistake.json.event.id}/undo`, { token: parent, body: {} });
    const before = await h.call(`/children/${childId}`, { token: parent });
    expect(before.json.events.map((e: { kind: string }) => e.kind).sort()).toEqual(["adjust", "penalty", "penalty", "settlement"]);
    expect(before.json.child.lastWeek).toMatchObject({ points: 50 });

    const cleared = await h.call(`/children/${childId}/clear-history`, { token: parent, body: {} });
    expect(cleared.status).toBe(200);
    expect(cleared.json.removed).toBe(3);
    expect(cleared.json.child).toMatchObject({ wallet: 55, lastWeek: null, week: { score: 8, max: 10 } });
    const after = await h.call(`/children/${childId}`, { token: parent });
    expect(after.json.events).toHaveLength(1);
    expect(after.json.events[0]).toMatchObject({ kind: "penalty", label: "Retard", delta: -2, undone: false });
    expect(await count("SELECT COUNT(*) AS n FROM weeks WHERE child_id = ?", childId)).toBe(1);

    // la journée en cours se valide ensuite normalement
    const settled = await h.call("/family/settle-now", { token: parent, body: {} });
    expect(settled.json.results).toEqual([{ childId, earned: 8, max: 10 }]);
    expect((await h.call(`/children/${childId}`, { token: parent })).json.child.wallet).toBe(63);
  });

  it("remet aussi la cagnotte à zéro quand le parent le demande, sans toucher aux autres enfants", async () => {
    const { parent, childId } = await familyWithChild(h, "Zéro");
    const other = (await h.call("/children", { token: parent, body: { name: "Voisin", emoji: "🐯" } })).json.child.id as string;
    await h.call("/family", { token: parent, method: "PATCH", body: DAILY });
    const cleared = await h.call(`/children/${childId}/clear-history`, { token: parent, body: { emptyWallet: true } });
    expect(cleared.json).toMatchObject({ removed: 1, child: { wallet: 0, week: { score: 10 } } });
    const again = await h.call(`/children/${childId}/clear-history`, { token: parent, body: { emptyWallet: true } });
    expect(again.json).toMatchObject({ removed: 0, child: { wallet: 0 } });
    const neighbour = await h.call(`/children/${other}`, { token: parent });
    expect(neighbour.json.child.wallet).toBe(50);
    expect(neighbour.json.events).toHaveLength(1);
  });

  it("refuse l'enfant d'une autre famille et la tablette d'un enfant", async () => {
    const { childId } = await familyWithChild(h, "Chez-moi");
    const stranger = await familyWithChild(h, "Ailleurs");
    expect((await h.call(`/children/${childId}/clear-history`, { token: stranger.parent, body: {} })).status).toBe(404);
    expect((await h.call(`/children/${childId}/clear-history`, { body: {} })).status).toBe(401);
    expect(await count("SELECT COUNT(*) AS n FROM weeks WHERE child_id = ?", childId)).toBe(1);
  });
});
