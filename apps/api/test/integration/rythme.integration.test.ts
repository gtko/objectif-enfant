/**
 * Rythme des points sur le vrai Worker : passage d'un bilan par semaine à une validation chaque soir,
 * validation avant l'heure par un parent (une seule fois par journée), validation automatique du soir.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { settleDue, settlementLabel } from "../../src/platform/weeks";
import { familyWithChild, startHarness, type Harness } from "./harness";

let h: Harness;
beforeAll(async () => {
  h = await startHarness();
});
afterAll(() => h.dispose());

const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];
const DAILY = { periodPoints: 10, settleDays: ALL_DAYS, settleHour: 20 };

/** Exécute `fn` comme si l'horloge du Worker indiquait `iso`. */
async function at<T>(iso: string, fn: () => Promise<T>): Promise<T> {
  const realNow = Date.now;
  Date.now = () => Date.parse(iso);
  try {
    return await fn();
  } finally {
    Date.now = realNow;
  }
}

const wallet = async (childId: string) => (await h.env.DB.prepare("SELECT wallet FROM children WHERE id = ?").bind(childId).first<{ wallet: number }>())?.wallet;
const openPeriod = (childId: string) =>
  h.env.DB.prepare("SELECT start_at, end_at, max_points FROM weeks WHERE child_id = ? AND status = 'open'").bind(childId).first<{ start_at: number; end_at: number; max_points: number }>();
const iso = (ms: number | undefined) => (ms === undefined ? null : new Date(ms).toISOString());

describe("rythme de la famille", () => {
  it("une nouvelle famille reçoit 50 points par semaine, bilan le vendredi", async () => {
    const { parent } = await familyWithChild(h, "Hebdo");
    const { json } = await h.call("/family", { token: parent });
    expect(json.family).toMatchObject({ periodPoints: 50, settleDays: [5], settleHour: 18, weeklyPoints: 50, settleDow: 5 });
  });

  it("passer à 10 points chaque soir solde la semaine en cours et ouvre une journée", async () => {
    // jeudi 10 décembre 2026, 11 h à Paris
    const { parent, childId } = await at("2026-12-10T10:00:00Z", () => familyWithChild(h, "Jour"));
    await at("2026-12-10T10:05:00Z", () => h.call(`/children/${childId}/events`, { token: parent, body: { kind: "penalty", points: 3, label: "Retard" } }));
    const patch = await at("2026-12-10T10:10:00Z", () => h.call("/family", { token: parent, method: "PATCH", body: DAILY }));
    expect(patch.status).toBe(200);
    expect(patch.json.settled).toBe(1);
    expect(patch.json.family).toMatchObject({ periodPoints: 10, settleDays: ALL_DAYS, settleHour: 20, weeklyPoints: 10, settleDow: 0 });
    expect(await wallet(childId)).toBe(47);
    const period = await openPeriod(childId);
    expect(period?.max_points).toBe(10);
    // la première journée se termine ce soir à 20 h, heure de Paris
    expect(iso(period?.end_at)).toBe("2026-12-10T19:00:00.000Z");
    const { json } = await h.call(`/children/${childId}`, { token: parent });
    expect(json.child.week).toMatchObject({ score: 10, max: 10 });
    expect(json.events[0]).toMatchObject({ kind: "settlement", label: "Bilan de la semaine : 47/50", delta: 47 });
  });

  it("le plafond de la journée est de 10 points", async () => {
    const { parent, childId } = await familyWithChild(h, "Plafond");
    await h.call("/family", { token: parent, method: "PATCH", body: DAILY });
    const capped = await h.call(`/children/${childId}/events`, { token: parent, body: { kind: "bonus", points: 1, label: "Aide" } });
    expect(capped.status).toBe(409);
    expect(capped.json.error).toBe("Plafond de 10 points déjà atteint");
    const minus = await h.call(`/children/${childId}/events`, { token: parent, body: { kind: "penalty", points: 4, label: "Écran" } });
    expect(minus.json.child.week).toMatchObject({ score: 6, max: 10 });
    const plus = await h.call(`/children/${childId}/events`, { token: parent, body: { kind: "bonus", points: 9, label: "Aide" } });
    expect(plus.json.child.week.score).toBe(10);
  });

  it("un parent valide la journée avant l'heure, une seule fois, et le soir même ne rapporte pas deux fois", async () => {
    const { parent, childId } = await at("2026-12-10T10:00:00Z", () => familyWithChild(h, "Soir"));
    await at("2026-12-10T10:10:00Z", () => h.call("/family", { token: parent, method: "PATCH", body: DAILY }));
    expect(await wallet(childId)).toBe(50);
    await at("2026-12-10T17:00:00Z", () => h.call(`/children/${childId}/events`, { token: parent, body: { kind: "penalty", points: 2, label: "Dispute" } }));

    // 18 h 30 à Paris : validation avec l'enfant, avant l'heure automatique de 20 h
    const first = await at("2026-12-10T17:30:00Z", () => h.call("/family/settle-now", { token: parent, body: {} }));
    expect(first.json).toEqual({ settled: 1, results: [{ childId, earned: 8, max: 10 }] });
    expect(await wallet(childId)).toBe(58);
    // la nouvelle journée court jusqu'à demain soir : l'échéance de ce soir est sautée
    expect(iso((await openPeriod(childId))?.end_at)).toBe("2026-12-11T19:00:00.000Z");

    // un second appui le même soir ne valide rien
    const again = await at("2026-12-10T17:31:00Z", () => h.call("/family/settle-now", { token: parent, body: {} }));
    expect(again.json).toEqual({ settled: 0, results: [] });
    expect(await wallet(childId)).toBe(58);

    // le cron de 20 h passe : rien pour cet enfant ce soir
    const tonight = await settleDue(h.env.DB, Date.parse("2026-12-10T19:05:00Z"));
    expect(tonight.filter((s) => s.childId === childId)).toEqual([]);
    expect(await wallet(childId)).toBe(58);

    // le lendemain, après 20 h, le parent peut de nouveau valider ; sinon le cron le fait à sa place
    const tomorrow = await settleDue(h.env.DB, Date.parse("2026-12-11T19:05:00Z"));
    expect(tomorrow.filter((s) => s.childId === childId)).toEqual([{ childId, earned: 10, max: 10 }]);
    expect(await wallet(childId)).toBe(68);
    expect(iso((await openPeriod(childId))?.end_at)).toBe("2026-12-12T19:00:00.000Z");
    const { json } = await h.call(`/children/${childId}`, { token: parent });
    expect(json.events[0]).toMatchObject({ kind: "settlement", label: "Bilan de la journée : 10/10" });
  });

  it("changer seulement l'heure ou les points ne solde rien", async () => {
    const { parent, childId } = await familyWithChild(h, "Calme");
    const patch = await h.call("/family", { token: parent, method: "PATCH", body: { settleHour: 19, periodPoints: 40, settleDays: [5, 5] } });
    expect(patch.json.settled).toBe(0);
    expect(patch.json.family).toMatchObject({ periodPoints: 40, settleDays: [5], settleHour: 19 });
    expect(await wallet(childId)).toBe(0);
    expect((await openPeriod(childId))?.max_points).toBe(50);
  });

  it("refuse des jours de validation invalides et ignore l'ancien champ settleDow", async () => {
    const { parent } = await familyWithChild(h, "Refus");
    for (const settleDays of [[], [7], [-1], [1.5], "lundi", [1, "2"]]) {
      expect((await h.call("/family", { token: parent, method: "PATCH", body: { settleDays } })).status).toBe(400);
    }
    expect((await h.call("/family", { token: parent, method: "PATCH", body: { periodPoints: 0 } })).status).toBe(400);
    const legacy = await h.call("/family", { token: parent, method: "PATCH", body: { settleDow: 2, weeklyPoints: 30 } });
    expect(legacy.json.family).toMatchObject({ periodPoints: 50, settleDays: [5] });
  });

  it("nomme le bilan selon le rythme", () => {
    expect(settlementLabel(true, 8, 10)).toBe("Bilan de la journée : 8/10");
    expect(settlementLabel(false, 47, 50)).toBe("Bilan de la semaine : 47/50");
  });
});
