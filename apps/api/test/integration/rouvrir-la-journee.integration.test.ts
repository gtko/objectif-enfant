/**
 * Une journée est ce que le parent valide, pas l'horloge : valider après minuit compte pour la veille,
 * et « Rouvrir la journée » annule la dernière validation pour corriger un oubli.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runBilan } from "../../src/platform/bilan";
import { reopenDay } from "../../src/platform/reopen";
import type { FamilyRow } from "../../src/platform/rows";
import { familyWithChild, startHarness, type Harness } from "./harness";

let h: Harness;
beforeAll(async () => {
  h = await startHarness();
});
afterAll(() => h.dispose());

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

/** Famille au rythme d'un jour, validée toute seule à 1 h : la journée du 21 décembre 2026 est en cours, cagnotte vide. */
async function nightFamily(name: string, settings: Record<string, unknown> = {}) {
  return at("2026-12-21T09:00:00Z", async () => {
    const f = await familyWithChild(h, name);
    await h.call("/family", { token: f.parent, method: "PATCH", body: { periodPoints: 10, settleDays: [0, 1, 2, 3, 4, 5, 6], settleHour: 1, ...settings } });
    await h.env.DB.prepare("UPDATE children SET wallet = 0, xp = 0, perfect_periods = 0 WHERE id = ?").bind(f.childId).run();
    const post = (when: string, path: string, body: unknown = {}) => at(when, () => h.call(path, { token: f.parent, body }));
    return {
      ...f,
      settle: (when: string) => post(when, "/family/settle-now").then((r) => r.json.settled as number),
      reopen: (when: string) => post(when, "/family/reopen-day"),
      forget: (when: string, points: number) => post(when, `/children/${f.childId}/events`, { kind: "penalty", points, label: "Oubli" }),
      cron: (when: string) => runBilan(h.env.DB, Date.parse(when)),
      state: async () => (await h.call(`/children/${f.childId}`, { token: f.parent })).json,
    };
  });
}

// Heures de Paris en décembre = UTC + 1.
const EVENING = "2026-12-21T21:00:00Z"; // lundi 22 h
const HALF_PAST_MIDNIGHT = "2026-12-21T23:30:00Z"; // nuit de lundi à mardi, 0 h 30
const ONE = "2026-12-22T00:05:00Z"; // 1 h 05
const HALF_PAST_ONE = "2026-12-22T00:30:00Z"; // 1 h 30
const NEXT_EVENING = "2026-12-22T21:00:00Z"; // mardi 22 h

describe("valider après minuit", () => {
  it("à 0 h 30, ferme la veille ; le soir suivant se valide normalement", async () => {
    const f = await nightFamily("Minuit");
    expect(await f.settle(HALF_PAST_MIDNIGHT)).toBe(1);
    expect(await f.settle(HALF_PAST_ONE)).toBe(0);
    expect(await f.settle(NEXT_EVENING)).toBe(1);
    expect((await f.state()).child.wallet).toBe(20);
  });

  it("à 1 h 30, après le bilan automatique, ne consomme pas la journée du lendemain", async () => {
    const f = await nightFamily("Tard");
    await f.cron(ONE);
    expect(await f.settle(HALF_PAST_ONE)).toBe(0);
    expect((await f.state()).child.wallet).toBe(10);
    expect(await f.settle(NEXT_EVENING)).toBe(1);
    expect((await f.state()).child.wallet).toBe(20);
  });
});

describe("rouvrir la journée", () => {
  it("reprend les points, garde les appuis faits depuis, puis valide de nouveau", async () => {
    const f = await nightFamily("Oubli");
    await f.forget(EVENING, 1);
    await f.cron(ONE);
    await f.forget(HALF_PAST_ONE, 2);
    const res = await f.reopen("2026-12-22T00:35:00Z");
    expect([res.status, res.json]).toEqual([200, { reopened: [f.childId], spent: [] }]);
    const { child, events } = await f.state();
    expect(child).toMatchObject({ wallet: 0, progress: { xp: 0, perfectPeriods: 0 }, week: { score: 7, max: 10, endAt: Date.parse("2026-12-22T05:00:00Z") } });
    expect(events.find((e: { kind: string }) => e.kind === "settlement")).toMatchObject({ delta: 9, undone: true });
    // un second appui ne reprend rien
    expect((await f.reopen("2026-12-22T00:36:00Z")).json).toEqual({ reopened: [], spent: [] });
    expect(await f.settle("2026-12-22T00:40:00Z")).toBe(1);
    expect((await f.state()).child).toMatchObject({ wallet: 7, week: { score: 10, endAt: Date.parse("2026-12-23T00:00:00Z") } });
    expect(await f.settle(NEXT_EVENING)).toBe(1);
  });

  it("sans nouvelle validation, la journée rouverte se referme toute seule à 6 h", async () => {
    const f = await nightFamily("Endormi");
    await f.cron(ONE);
    await f.reopen(HALF_PAST_ONE);
    await f.cron("2026-12-22T04:05:00Z");
    expect((await f.state()).child.wallet).toBe(0);
    await f.cron("2026-12-22T05:05:00Z");
    expect((await f.state()).child).toMatchObject({ wallet: 10, progress: { perfectPeriods: 1 }, week: { endAt: Date.parse("2026-12-23T00:00:00Z") } });
    expect(await f.settle(NEXT_EVENING)).toBe(1);
  });

  it("validée trop tôt dans la journée, elle retrouve son échéance de la nuit", async () => {
    const f = await nightFamily("Matin");
    expect(await f.settle("2026-12-21T10:00:00Z")).toBe(1);
    expect((await f.reopen("2026-12-21T11:00:00Z")).json.reopened).toEqual([f.childId]);
    expect((await f.state()).child.week.endAt).toBe(Date.parse("2026-12-22T00:00:00Z"));
  });

  it("laisse la journée validée si les points sont déjà dépensés", async () => {
    const f = await nightFamily("Dépensé");
    await f.settle(EVENING);
    await h.env.DB.prepare("UPDATE children SET wallet = 4 WHERE id = ?").bind(f.childId).run();
    expect((await f.reopen("2026-12-21T21:10:00Z")).json).toEqual({ reopened: [], spent: [f.childId] });
    expect((await f.state()).child).toMatchObject({ wallet: 4, week: { endAt: Date.parse("2026-12-23T00:00:00Z") } });
  });

  it("deux appuis en même temps ne reprennent les points qu'une fois", async () => {
    const f = await nightFamily("Double");
    await f.settle(EVENING);
    await h.env.DB.prepare("UPDATE children SET wallet = 50 WHERE id = ?").bind(f.childId).run();
    await at("2026-12-21T21:10:00Z", () => Promise.all([1, 2].map(() => h.call("/family/reopen-day", { token: f.parent, body: {} }))));
    expect((await f.state()).child.wallet).toBe(40);
    const open = await h.env.DB.prepare("SELECT COUNT(*) AS n FROM weeks WHERE child_id = ? AND status = 'open'").bind(f.childId).first<{ n: number }>();
    expect(open?.n).toBe(1);
  });

  it("un enfant débloqué après un bilan en pause garde ses points du jour", async () => {
    const f = await nightFamily("Garde");
    await at("2026-12-21T09:10:00Z", () => h.call(`/children/${f.childId}`, { token: f.parent, method: "PATCH", body: { onDemand: true } }));
    await f.settle(EVENING);
    await at("2026-12-21T21:05:00Z", () => h.call(`/children/${f.childId}/presence`, { token: f.parent, body: { present: true } }));
    expect((await f.reopen("2026-12-21T21:10:00Z")).json.reopened).toEqual([f.childId]);
    expect((await f.state()).child).toMatchObject({ wallet: 0, week: { score: 10, max: 10, paused: false } });
  });

  it("une journée pas encore validée n'a rien à rouvrir", async () => {
    const f = await nightFamily("Encours");
    const family = (await h.env.DB.prepare("SELECT f.* FROM families f JOIN children c ON c.family_id = f.id WHERE c.id = ?").bind(f.childId).first<FamilyRow>()) as FamilyRow;
    expect(await reopenDay(h.env.DB, family, Date.parse(EVENING))).toEqual({ reopened: [], spent: [] });
  });

  it("une semaine ne se rouvre pas", async () => {
    const { parent } = await familyWithChild(h, "Semaine");
    const res = await h.call("/family/reopen-day", { token: parent, body: {} });
    expect([res.status, res.json.error]).toEqual([409, "Seule une journée se rouvre, pas une semaine"]);
  });
});
