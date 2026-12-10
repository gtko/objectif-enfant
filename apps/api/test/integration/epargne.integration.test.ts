/**
 * Épargne sur le vrai Worker : intérêts hebdomadaires sur la cagnotte gardée sans achat (une seule fois par semaine,
 * plafonnés à une semaine parfaite) et coup de pouce des parents sur une récompense.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import worker from "../../src/index";
import { interestLabel, payInterest } from "../../src/platform/interest";
import { familyWithChild, startHarness, type Harness } from "./harness";

let h: Harness;
beforeAll(async () => {
  h = await startHarness();
});
afterAll(() => h.dispose());

const DAILY = { periodPoints: 10, settleDays: [0, 1, 2, 3, 4, 5, 6], settleHour: 20 };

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
/** Intérêts versés à cet enfant par un passage du cron à `iso` (les autres familles du harnais sont ignorées). */
const interestFor = async (childId: string, iso: string) => (await payInterest(h.env.DB, Date.parse(iso))).filter((p) => p.childId === childId);

async function pairTablet(parent: string, childId: string): Promise<string> {
  const { json: code } = await h.call(`/children/${childId}/pairing-code`, { token: parent, body: {} });
  return (await h.call("/auth/pair", { body: { code: code.code, deviceName: "Tablette" } })).json.token as string;
}

describe("intérêts sur l'épargne", () => {
  it("sont désactivés par défaut et bornés à 20 %", async () => {
    const { parent, childId } = await at("2026-12-07T10:00:00Z", () => familyWithChild(h, "Sans"));
    expect((await h.call("/family", { token: parent })).json.family.interestPercent).toBe(0);
    await h.call(`/children/${childId}/adjust`, { token: parent, body: { delta: 500 } });
    expect(await interestFor(childId, "2026-12-13T19:05:00Z")).toEqual([]);
    expect(await wallet(childId)).toBe(500);
    expect((await h.call("/family", { token: parent, method: "PATCH", body: { interestPercent: 21 } })).status).toBe(400);
    expect((await h.call("/family", { token: parent, method: "PATCH", body: { interestPercent: 20 } })).json.family.interestPercent).toBe(20);
  });

  it("chaque dimanche soir, une cagnotte gardée sans achat grossit de 5 %, une seule fois", async () => {
    // lundi 7 décembre 2026, 11 h à Paris : la famille passe à 10 points par jour (la semaine en cours verse 50 points)
    const { parent, childId } = await at("2026-12-07T10:00:00Z", async () => {
      const f = await familyWithChild(h, "Épargne");
      await h.call("/family", { token: f.parent, method: "PATCH", body: DAILY });
      await h.call(`/children/${f.childId}/adjust`, { token: f.parent, body: { delta: 150 } });
      const patch = await h.call("/family", { token: f.parent, method: "PATCH", body: { interestPercent: 5 } });
      expect(patch.json.family).toMatchObject({ interestPercent: 5, periodPoints: 10 });
      return f;
    });
    // rien pour le passé : la première semaine d'intérêts commence à l'activation
    expect(await interestFor(childId, "2026-12-07T12:00:00Z")).toEqual([]);
    expect(await interestFor(childId, "2026-12-13T18:55:00Z")).toEqual([]);
    // dimanche 13 décembre, 20 h 05 à Paris
    expect(await interestFor(childId, "2026-12-13T19:05:00Z")).toEqual([{ childId, amount: 10 }]);
    expect(await wallet(childId)).toBe(210);
    expect(await interestFor(childId, "2026-12-13T20:05:00Z")).toEqual([]);
    expect(await wallet(childId)).toBe(210);
    const { json } = await h.call(`/children/${childId}`, { token: parent });
    expect(json.events[0]).toMatchObject({ kind: "adjust", label: "Intérêts de la semaine (+5 %)", delta: 10, emoji: "i:mascot-coins" });
    expect(interestLabel(5)).toBe("Intérêts de la semaine (+5 %)");

    // semaine suivante : un achat le mardi, donc pas d'intérêts le dimanche 20
    const kid = await at("2026-12-15T10:00:00Z", async () => {
      const token = await pairTablet(parent, childId);
      const home = await h.call("/kid", { token });
      const film = home.json.rewards.find((r: any) => r.costPoints === 40);
      expect((await h.call(`/kid/buy/${film.id}`, { token, body: {} })).json.child.wallet).toBe(170);
      return { token, filmId: film.id as string };
    });
    expect(await interestFor(childId, "2026-12-20T19:05:00Z")).toEqual([]);
    expect(await wallet(childId)).toBe(170);
    expect(await interestFor(childId, "2026-12-20T21:05:00Z")).toEqual([]);

    // troisième semaine : un achat annulé par un parent ne compte pas comme une dépense (170 × 5 % = 8,5 -> 9)
    await at("2026-12-22T10:00:00Z", async () => {
      await h.call(`/kid/buy/${kid.filmId}`, { token: kid.token, body: {} });
      const { json: pending } = await h.call("/redemptions?status=pending", { token: parent });
      await h.call(`/redemptions/${pending.redemptions[0].id}/cancel`, { token: parent, body: {} });
    });
    expect(await wallet(childId)).toBe(170);
    expect(await interestFor(childId, "2026-12-27T19:05:00Z")).toEqual([{ childId, amount: 9 }]);
    expect(await wallet(childId)).toBe(179);
  });

  it("ne dépassent jamais une semaine parfaite, et suivent le jour du bilan d'une famille hebdomadaire", async () => {
    const { parent, childId } = await at("2026-12-07T10:00:00Z", async () => {
      const f = await familyWithChild(h, "Plafond");
      await h.call("/family", { token: f.parent, method: "PATCH", body: { interestPercent: 10 } });
      await h.call(`/children/${f.childId}/adjust`, { token: f.parent, body: { delta: 5000 } });
      return f;
    });
    // un enfant ajouté ensuite commence sa première semaine d'intérêts à sa création
    const late = await at("2026-12-09T10:00:00Z", () => h.call("/children", { token: parent, body: { name: "Cadet", emoji: "🐯" } }));
    await h.call(`/children/${late.json.child.id}/adjust`, { token: parent, body: { delta: 100 } });
    expect(await interestFor(late.json.child.id, "2026-12-09T11:05:00Z")).toEqual([]);
    // jeudi : rien. Vendredi 11 décembre 18 h 05 à Paris : 10 % de 5000 = 500, plafonnés à 50 points
    expect(await interestFor(childId, "2026-12-10T17:05:00Z")).toEqual([]);
    expect(await interestFor(childId, "2026-12-11T17:05:00Z")).toEqual([{ childId, amount: 50 }]);
    expect(await wallet(childId)).toBe(5050);
    expect(await wallet(late.json.child.id)).toBe(110);
  });

  it("le cron horaire fait le bilan puis verse les intérêts", async () => {
    const { parent, childId } = await at("2026-12-07T10:00:00Z", async () => {
      const f = await familyWithChild(h, "Cron");
      await h.call("/family", { token: f.parent, method: "PATCH", body: { interestPercent: 5 } });
      return f;
    });
    const waits: Promise<unknown>[] = [];
    const ctx = { waitUntil: (p: Promise<unknown>) => waits.push(p), passThroughOnException: () => {}, props: {} } as unknown as ExecutionContext;
    // vendredi 11 décembre, 18 h 05 à Paris : bilan de la semaine (50 points), puis 5 % d'intérêts dessus (2,5 -> 3)
    await at("2026-12-11T17:05:00Z", async () => {
      await worker.scheduled({} as ScheduledController, h.env, ctx);
      await Promise.all(waits);
    });
    expect(await wallet(childId)).toBe(53);
    const { json } = await h.call(`/children/${childId}`, { token: parent });
    expect(json.events.map((e: any) => e.label)).toEqual(expect.arrayContaining(["Intérêts de la semaine (+5 %)", "Bilan de la semaine : 50/50"]));
  });
});

describe("coup de pouce des parents", () => {
  it("l'enfant ne paie que sa part, et un remboursement lui rend ce qu'il a payé", async () => {
    const { parent, childId } = await familyWithChild(h, "Pouce");
    await h.call(`/children/${childId}/adjust`, { token: parent, body: { delta: 650 } });
    const created = await h.call("/rewards", { token: parent, body: { title: "Console", costPoints: 1000, boostPercent: 50 } });
    expect(created.status).toBe(201);
    expect(created.json.reward).toMatchObject({ costPoints: 1000, boostPercent: 50 });
    const id = created.json.reward.id as string;
    const kid = await pairTablet(parent, childId);
    expect((await h.call("/kid", { token: kid })).json.rewards.find((r: any) => r.id === id).boostPercent).toBe(50);

    const buy = await h.call(`/kid/buy/${id}`, { token: kid, body: {} });
    expect(buy.status).toBe(201);
    expect(buy.json.child.wallet).toBe(150);
    const { json: pending } = await h.call("/redemptions?status=pending", { token: parent });
    expect(pending.redemptions[0]).toMatchObject({ title: "Console", costPoints: 500 });
    const { json: history } = await h.call(`/children/${childId}`, { token: parent });
    expect(history.events[0]).toMatchObject({ kind: "purchase", delta: -500, note: "Coup de pouce des parents : 500 pts offerts" });
    await h.call(`/redemptions/${pending.redemptions[0].id}/cancel`, { token: parent, body: {} });
    expect(await wallet(childId)).toBe(650);

    // sans coup de pouce, la même récompense redevient trop chère
    const off = await h.call(`/rewards/${id}`, { token: parent, method: "PATCH", body: { boostPercent: 0 } });
    expect(off.json.reward.boostPercent).toBe(0);
    expect((await h.call(`/kid/buy/${id}`, { token: kid, body: {} })).status).toBe(409);
    expect((await h.call(`/rewards/${id}`, { token: parent, method: "PATCH", body: { boostPercent: 95 } })).status).toBe(400);
    // une récompense sans coup de pouce s'achète au prix affiché, sans note
    const plain = await h.call("/rewards", { token: parent, body: { title: "Film", costPoints: 40 } });
    expect(plain.json.reward.boostPercent).toBe(0);
    expect((await h.call(`/kid/buy/${plain.json.reward.id}`, { token: kid, body: {} })).json.child.wallet).toBe(610);
    expect((await h.call(`/children/${childId}`, { token: parent })).json.events[0]).toMatchObject({ kind: "purchase", delta: -40, note: null });
  });
});
