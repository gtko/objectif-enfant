/**
 * Séries souples sur le vrai Worker : le dimanche soir, 5 bonnes journées sur 7 rapportent le bonus réglé par la famille,
 * une seule fois, et la tablette suit la série en cours.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import worker from "../../src/index";
import { payStreaks, streakLabel } from "../../src/platform/streaks";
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
/** Bonus versés à cet enfant par un passage du cron à `iso` (les autres familles du harnais sont ignorées). */
const streakFor = async (childId: string, iso: string) => (await payStreaks(h.env.DB, Date.parse(iso))).filter((p) => p.childId === childId);
const child = async (parent: string, childId: string) => (await h.call(`/children/${childId}`, { token: parent })).json;

/**
 * Famille au rythme quotidien avec un bonus de série de 10 points, créée le jeudi 3 décembre 2026.
 * Le lundi 7 au matin, la période restée ouverte est soldée et l'échéance du dimanche 6 est traitée : la semaine du test part propre.
 */
async function dailyFamily(name: string) {
  const f = await at("2026-12-03T10:00:00Z", async () => {
    const made = await familyWithChild(h, name);
    await h.call("/family", { token: made.parent, method: "PATCH", body: { ...DAILY, streakBonus: 10 } });
    return made;
  });
  await at("2026-12-07T08:00:00Z", () => h.call("/family/settle-now", { token: f.parent, body: {} }));
  expect(await streakFor(f.childId, "2026-12-07T08:05:00Z")).toEqual([]);
  return f;
}

/** Joue une journée de décembre 2026 : `lost` points perdus le matin, validation à 19 h (heure de Paris), avant l'heure automatique. */
async function playDay(f: { parent: string; childId: string }, date: number, lost: number) {
  const day = `2026-12-${String(date).padStart(2, "0")}`;
  if (lost > 0) await at(`${day}T10:00:00Z`, () => h.call(`/children/${f.childId}/events`, { token: f.parent, body: { kind: "penalty", points: lost, label: "Oups" } }));
  await at(`${day}T18:00:00Z`, () => h.call("/family/settle-now", { token: f.parent, body: {} }));
}

async function pair(parent: string, childId: string): Promise<string> {
  const { json: code } = await h.call(`/children/${childId}/pairing-code`, { token: parent, body: {} });
  return (await h.call("/auth/pair", { body: { code: code.code, deviceName: "Tablette" } })).json.token as string;
}

describe("séries souples", () => {
  it("le bonus est désactivé par défaut, borné à 50 points et réservé au rythme quotidien", async () => {
    const { parent, childId } = await at("2026-12-03T10:00:00Z", () => familyWithChild(h, "Hebdo"));
    expect((await h.call("/family", { token: parent })).json.family.streakBonus).toBe(0);
    expect((await h.call("/family", { token: parent, method: "PATCH", body: { streakBonus: 51 } })).status).toBe(400);
    expect((await h.call("/family", { token: parent, method: "PATCH", body: { streakBonus: 50 } })).json.family.streakBonus).toBe(50);
    expect((await h.call("/family", { token: parent, method: "PATCH", body: { name: "Hebdo" } })).json.family.streakBonus).toBe(50);
    // une validation par semaine : pas de série, ni sur la tablette ni au passage du cron
    const kid = await pair(parent, childId);
    expect((await h.call("/kid", { token: kid })).json.streak).toBeNull();
    expect(await streakFor(childId, "2026-12-13T19:05:00Z")).toEqual([]);
    expect((await child(parent, childId)).child.progress.streaks).toBe(0);
  });

  it("la semaine soldée par un changement de rythme ne compte pas comme une journée de la série", async () => {
    // lundi 7 décembre : la famille passe au rythme quotidien, sa semaine (échéance vendredi) est soldée quatre jours avant
    const f = await at("2026-12-07T10:00:00Z", async () => {
      const made = await familyWithChild(h, "Bascule");
      await h.call("/family", { token: made.parent, method: "PATCH", body: { ...DAILY, streakBonus: 10 } });
      return made;
    });
    const kid = await pair(f.parent, f.childId);
    const monday = await at("2026-12-07T10:05:00Z", () => h.call("/kid", { token: kid }));
    expect(monday.json.streak).toEqual({ bonus: 10, days: [], alive: true });
    await playDay(f, 7, 0);
    const tuesday = await at("2026-12-08T08:00:00Z", () => h.call("/kid", { token: kid }));
    expect(tuesday.json.streak).toEqual({ bonus: 10, days: [true], alive: true });
  });

  it("5 bonnes journées sur 7 rapportent le bonus le dimanche soir, une seule fois", async () => {
    const f = await dailyFamily("Série");
    const kid = await pair(f.parent, f.childId);
    const before = (await child(f.parent, f.childId)).child;
    // lundi parfait, mardi 8/10, mercredi 3/10 (ratée)
    await playDay(f, 7, 0);
    await playDay(f, 8, 2);
    await playDay(f, 9, 7);
    const mid = await at("2026-12-10T08:00:00Z", () => h.call("/kid", { token: kid }));
    expect(mid.json.streak).toEqual({ bonus: 10, days: [true, true, false], alive: true });
    expect(await streakFor(f.childId, "2026-12-10T08:00:00Z")).toEqual([]);
    // jeudi parfait, vendredi 0/10 (ratée), samedi 9/10, dimanche parfait : 5 bonnes journées, 2 ratées
    await playDay(f, 10, 0);
    await playDay(f, 11, 10);
    await playDay(f, 12, 1);
    await playDay(f, 13, 0);
    expect(await streakFor(f.childId, "2026-12-13T18:30:00Z")).toEqual([]);
    expect(await streakFor(f.childId, "2026-12-13T19:05:00Z")).toEqual([{ childId: f.childId, bonus: 10 }]);
    expect(await streakFor(f.childId, "2026-12-13T19:06:00Z")).toEqual([]);
    const after = await child(f.parent, f.childId);
    const earned = 10 + 8 + 3 + 10 + 0 + 9 + 10;
    expect(after.child.wallet).toBe(before.wallet + earned + 10);
    expect(after.child.progress).toMatchObject({ xp: before.progress.xp + earned + 10, streaks: 1 });
    expect(streakLabel(5, 7)).toBe("Série de la semaine : 5 bonnes journées sur 7");
    expect(after.events.filter((e: { label: string }) => e.label === streakLabel(5, 7))).toMatchObject([{ kind: "adjust", delta: 10, emoji: "i:mascot-cheer" }]);
    // lundi matin : une nouvelle série commence
    const next = await at("2026-12-14T08:00:00Z", () => h.call("/kid", { token: kid }));
    expect(next.json.streak).toEqual({ bonus: 10, days: [], alive: true });
  });

  it("trois journées ratées : pas de bonus, et la tablette le sait dès la troisième", async () => {
    const f = await dailyFamily("Ratée");
    const kid = await pair(f.parent, f.childId);
    const before = (await child(f.parent, f.childId)).child;
    for (const [date, lost] of [[7, 5], [8, 5], [9, 5], [10, 0], [11, 0], [12, 0], [13, 0]] as const) await playDay(f, date, lost);
    const sunday = await at("2026-12-13T18:30:00Z", () => h.call("/kid", { token: kid }));
    expect(sunday.json.streak).toEqual({ bonus: 10, days: [false, false, false, true, true, true, true], alive: false });
    expect(await streakFor(f.childId, "2026-12-13T19:05:00Z")).toEqual([]);
    const after = await child(f.parent, f.childId);
    expect(after.child.wallet).toBe(before.wallet + 55);
    expect(after.child.progress.streaks).toBe(0);
    expect(after.events.some((e: { label: string }) => e.label.startsWith("Série"))).toBe(false);
    // l'échéance est traitée : un second passage ne recalcule rien
    const row = await h.env.DB.prepare("SELECT streak_paid_at AS at FROM children WHERE id = ?").bind(f.childId).first<{ at: number }>();
    expect(row?.at).toBe(Date.parse("2026-12-13T19:00:00Z"));
  });

  it("un enfant qui n'est là que trois jours gagne sa série s'il les réussit tous", async () => {
    const f = await dailyFamily("Alternée");
    await at("2026-12-07T08:10:00Z", () => h.call(`/children/${f.childId}`, { token: f.parent, method: "PATCH", body: { onDemand: true } }));
    const present = async (date: number) => at(`2026-12-${String(date).padStart(2, "0")}T09:00:00Z`, () => h.call(`/children/${f.childId}/presence`, { token: f.parent, body: { present: true } }));
    // lundi et mardi en pause, puis trois jours avec la famille, puis week-end en pause
    await playDay(f, 7, 0);
    await playDay(f, 8, 0);
    for (const [date, lost] of [[9, 0], [10, 2], [11, 1]] as const) {
      await present(date);
      await playDay(f, date, lost);
    }
    await playDay(f, 12, 0);
    await playDay(f, 13, 0);
    expect(await streakFor(f.childId, "2026-12-13T19:05:00Z")).toEqual([{ childId: f.childId, bonus: 10 }]);
    const after = await child(f.parent, f.childId);
    expect(after.events.some((e: { label: string }) => e.label === streakLabel(3, 3))).toBe(true);
  });

  it("le cron horaire valide la journée puis verse le bonus de série", async () => {
    const f = await dailyFamily("Cron");
    for (const date of [7, 8, 9, 10, 11, 12]) await playDay(f, date, 0);
    const before = (await child(f.parent, f.childId)).child.wallet;
    const waits: Promise<unknown>[] = [];
    const ctx = { waitUntil: (p: Promise<unknown>) => waits.push(p), passThroughOnException: () => {}, props: {} } as unknown as ExecutionContext;
    // dimanche 13 décembre, 20 h 05 à Paris : le cron valide la journée (10 points) puis verse le bonus (10 points)
    await at("2026-12-13T19:05:00Z", async () => {
      await worker.scheduled({} as ScheduledController, h.env, ctx);
      await Promise.all(waits);
    });
    const after = await child(f.parent, f.childId);
    expect(after.child.wallet).toBe(before + 20);
    expect(after.events.map((e: { label: string }) => e.label)).toEqual(expect.arrayContaining([streakLabel(7, 7), "Bilan de la journée : 10/10"]));
  });
});
