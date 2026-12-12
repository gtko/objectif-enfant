/**
 * Crédit automatique sans validation à la main, sur le vrai Worker : changer l'heure de validation déplace tout de suite
 * la fin de la journée en cours (21 h → 1 h du matin), et la famille peut faire compter toutes seules, au bilan,
 * les missions que l'enfant a cochées.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runBilan } from "../../src/platform/bilan";
import { approveTicked } from "../../src/platform/claims";
import { moveOpenPeriods } from "../../src/platform/weeks";
import type { FamilyRow, WeekRow } from "../../src/platform/rows";
import { familyWithChild, startHarness, type Harness } from "./harness";

let h: Harness;
beforeAll(async () => {
  h = await startHarness();
});
afterAll(() => h.dispose());

const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];
const patchFamily = (parent: string, body: Record<string, unknown>) => h.call("/family", { token: parent, method: "PATCH", body });
const child = async (parent: string, childId: string) => (await h.call(`/children/${childId}`, { token: parent })).json;
const weekOf = async (parent: string, childId: string) => (await child(parent, childId)).child.week as { id: string; endAt: number; score: number; max: number };
const tap = (parent: string, childId: string, body: Record<string, unknown>) => h.call(`/children/${childId}/events`, { token: parent, body });
const iso = (ms: number) => new Date(ms).toISOString();
/** Le cron à cette date, vu pour un seul enfant : la base est partagée par toutes les familles du fichier. */
const cron = async (childId: string, when: string) => (await runBilan(h.env.DB, Date.parse(when))).filter((r) => r.childId === childId);

/** Exécute fn comme si l'horloge du Worker était à cette date. */
async function at<T>(when: string, fn: () => Promise<T>): Promise<T> {
  const realNow = Date.now;
  Date.now = () => Date.parse(when);
  try {
    return await fn();
  } finally {
    Date.now = realNow;
  }
}

/** Samedi 12 décembre 2026, 21 h 36 à Paris : une famille au rythme d'un jour, validée chaque soir à 21 h. */
const SATURDAY = "2026-12-12T20:36:00Z";
async function dailyFamily(name: string, settings: Record<string, unknown> = {}) {
  return at(SATURDAY, async () => {
    const f = await familyWithChild(h, name);
    await patchFamily(f.parent, { periodPoints: 10, settleDays: ALL_DAYS, settleHour: 21, ...settings });
    return f;
  });
}

/** La tablette de l'enfant et les missions qu'elle propose. */
async function tablet(parent: string, childId: string) {
  const { json: code } = await h.call(`/children/${childId}/pairing-code`, { token: parent, body: {} });
  const kid = (await h.call("/auth/pair", { body: { code: code.code, deviceName: "Tablette" } })).json.token as string;
  const missions = (await h.call("/kid", { token: kid })).json.missions as Array<{ id: string; title: string; points: number }>;
  return { kid, missions };
}
const tick = (kid: string, behaviorId: string) => h.call("/kid/claims", { token: kid, body: { behaviorId } });
const claimsOf = (childId: string) =>
  h.env.DB.prepare("SELECT title, status, resolved_by FROM claims WHERE child_id = ? ORDER BY created_at").bind(childId).all<{ title: string; status: string; resolved_by: string | null }>().then((r) => r.results);

describe("changer l'heure de validation", () => {
  it("21 h → 1 h du matin : la journée en cours se ferme dans la nuit, sans bilan ni période en plus", async () => {
    const { parent, childId } = await dailyFamily("Nuit");
    const before = await weekOf(parent, childId);
    expect(iso(before.endAt)).toBe("2026-12-13T20:00:00.000Z");
    const res = await at(SATURDAY, () => patchFamily(parent, { settleHour: 1 }));
    expect([res.status, res.json.settled, res.json.family.settleHour]).toEqual([200, 0, 1]);
    const after = await weekOf(parent, childId);
    // dimanche 21 h → lundi 1 h du matin à Paris (minuit UTC) : la même journée, le même score
    expect([after.id, iso(after.endAt), after.score]).toEqual([before.id, "2026-12-14T00:00:00.000Z", before.score]);
    // le cron de dimanche soir ne valide plus rien, celui de la nuit valide et ouvre la journée suivante jusqu'à 1 h le lendemain
    expect(await cron(childId, "2026-12-13T20:05:00Z")).toEqual([]);
    expect(await cron(childId, "2026-12-14T00:05:00Z")).toEqual([{ childId, earned: 10, max: 10 }]);
    const next = await at("2026-12-14T00:06:00Z", () => weekOf(parent, childId));
    expect(next.id).not.toBe(before.id);
    expect(iso(next.endAt)).toBe("2026-12-15T00:00:00.000Z");
  });

  it("revient à 21 h, ne bouge pas sans changement d'heure, suit un changement de fuseau", async () => {
    const { parent, childId } = await dailyFamily("Retour", { settleHour: 1 });
    expect(iso((await weekOf(parent, childId)).endAt)).toBe("2026-12-13T00:00:00.000Z");
    await at(SATURDAY, () => patchFamily(parent, { settleHour: 21 }));
    // la journée qui se fermait dimanche à 1 h se ferme samedi à 21 h : c'est déjà passé, le prochain cron la valide
    expect(iso((await weekOf(parent, childId)).endAt)).toBe("2026-12-12T20:00:00.000Z");
    await at(SATURDAY, () => patchFamily(parent, { name: "Retour bis", settleHour: 21 }));
    expect(iso((await weekOf(parent, childId)).endAt)).toBe("2026-12-12T20:00:00.000Z");
    await at(SATURDAY, () => patchFamily(parent, { timezone: "UTC" }));
    expect(iso((await weekOf(parent, childId)).endAt)).toBe("2026-12-12T21:00:00.000Z");
    expect(await runBilan(h.env.DB, Date.parse("2026-12-12T21:05:00Z"), { familyId: "inconnue", mode: "manual" }).catch(() => "famille introuvable")).toBe("famille introuvable");
  });

  it("moveOpenPeriods ne touche que les périodes ouvertes de la famille", async () => {
    const a = await dailyFamily("SeuleA");
    const b = await dailyFamily("SeuleB");
    const family = (await h.env.DB.prepare("SELECT f.* FROM families f JOIN children c ON c.family_id = f.id WHERE c.id = ?").bind(a.childId).first<FamilyRow>()) as FamilyRow;
    await moveOpenPeriods(h.env.DB, { ...family, settle_hour: 1 });
    expect(iso((await weekOf(a.parent, a.childId)).endAt)).toBe("2026-12-14T00:00:00.000Z");
    expect(iso((await weekOf(b.parent, b.childId)).endAt)).toBe("2026-12-13T20:00:00.000Z");
    // ni bilan ni période en plus : la semaine soldée au passage au rythme d'un jour, et la journée en cours
    const weeks = await h.env.DB.prepare("SELECT status FROM weeks WHERE child_id = ? ORDER BY status").bind(a.childId).all<{ status: string }>();
    expect(weeks.results.map((w) => w.status)).toEqual(["open", "settled"]);
  });
});

describe("missions cochées comptées toutes seules au bilan", () => {
  it("le réglage se lit, s'enregistre, et ignore une valeur qui n'est pas oui ou non", async () => {
    const { parent } = await dailyFamily("Réglage");
    expect((await h.call("/family", { token: parent })).json.family.autoClaims).toBe(false);
    expect((await patchFamily(parent, { autoClaims: true })).json.family.autoClaims).toBe(true);
    expect((await patchFamily(parent, { autoClaims: "non" })).json.family.autoClaims).toBe(true);
    expect((await patchFamily(parent, { name: "Réglage bis" })).json.family.autoClaims).toBe(true);
    expect((await patchFamily(parent, { autoClaims: false })).json.family.autoClaims).toBe(false);
  });

  it("au bilan de la nuit, ce qui est coché et pas refusé est compté sans parent ; ce qui est refusé reste refusé", async () => {
    const { parent, childId } = await dailyFamily("Auto", { settleHour: 1, autoClaims: true });
    const { kid, missions } = await tablet(parent, childId);
    expect((await h.call("/kid", { token: kid })).json.family.autoClaims).toBe(true);
    await at(SATURDAY, async () => {
      // trois points en moins pour que les missions comptent sous le plafond de 10
      await tap(parent, childId, { kind: "penalty", points: 3, label: "Test", emoji: "😬" });
      for (const m of missions.slice(0, 3)) expect((await tick(kid, m.id)).status).toBe(201);
      const waiting = (await h.call("/claims", { token: parent })).json.claims as Array<{ id: string; title: string }>;
      expect(waiting).toHaveLength(3);
      const refused = waiting.find((c) => c.title === missions[2]?.title);
      expect((await h.call(`/claims/${refused?.id}/refuse`, { token: parent, body: {} })).status).toBe(200);
    });
    expect(await cron(childId, "2026-12-13T00:05:00Z")).toEqual([{ childId, earned: 9, max: 10 }]);
    const byTitle = new Map((await claimsOf(childId)).map((c) => [c.title, c]));
    expect(byTitle.get(missions[0]?.title ?? "")).toMatchObject({ status: "approved", resolved_by: null });
    expect(byTitle.get(missions[1]?.title ?? "")).toMatchObject({ status: "approved", resolved_by: null });
    expect(byTitle.get(missions[2]?.title ?? "")).toMatchObject({ status: "refused", resolved_by: expect.any(String) });
    expect(byTitle.size).toBe(3);
    const { events } = await at("2026-12-13T00:06:00Z", () => child(parent, childId));
    const night = await h.env.DB.prepare("SELECT settled_points, max_points FROM weeks WHERE child_id = ? AND end_at = ?").bind(childId, Date.parse("2026-12-13T00:00:00Z")).first();
    expect(night).toEqual({ settled_points: 9, max_points: 10 });
    const counted = (events as Array<{ kind: string; label: string; delta: number; note: string | null }>).filter((e) => e.kind === "bonus");
    expect(counted.map((e) => [e.label, e.delta, e.note]).sort()).toEqual(
      [[missions[0]?.title, 1, "Mission cochée sur la tablette"], [missions[1]?.title, 1, "Mission cochée sur la tablette"]].sort());
    expect((await at("2026-12-13T00:06:00Z", () => h.call("/claims", { token: parent }))).json.claims).toEqual([]);
  });

  it("sans le réglage, rien ne change : la mission attend un parent, même après le bilan", async () => {
    const { parent, childId } = await dailyFamily("Parent", { settleHour: 1 });
    const { kid, missions } = await tablet(parent, childId);
    await at(SATURDAY, async () => {
      await tap(parent, childId, { kind: "penalty", points: 2, label: "Test", emoji: "😬" });
      await tick(kid, missions[0]?.id ?? "");
    });
    expect(await cron(childId, "2026-12-13T00:05:00Z")).toEqual([{ childId, earned: 8, max: 10 }]);
    expect(await claimsOf(childId)).toEqual([{ title: missions[0]?.title, status: "pending", resolved_by: null }]);
    const late = (await at("2026-12-13T00:06:00Z", () => h.call("/claims", { token: parent }))).json.claims as Array<{ late: boolean }>;
    expect(late.map((c) => c.late)).toEqual([true]);
  });

  it("« Valider la journée » compte aussi les missions cochées, sans dépasser le plafond", async () => {
    const { parent, childId } = await dailyFamily("Bouton", { autoClaims: true });
    const { kid, missions } = await tablet(parent, childId);
    const res = await at(SATURDAY, async () => {
      await tap(parent, childId, { kind: "penalty", points: 1, label: "Test", emoji: "😬" });
      for (const m of missions.slice(0, 3)) await tick(kid, m.id);
      return h.call("/family/settle-now", { token: parent, body: {} });
    });
    // 9 points, trois missions à +1 : la première remplit la journée, les deux autres sont validées sans point en plus
    expect(res.json.results).toEqual([{ childId, earned: 10, max: 10 }]);
    expect((await claimsOf(childId)).map((c) => c.status)).toEqual(["approved", "approved", "approved"]);
    const bonuses = await h.env.DB.prepare("SELECT COUNT(*) AS n FROM events WHERE child_id = ? AND kind = 'bonus'").bind(childId).first<{ n: number }>();
    expect(bonuses?.n).toBe(1);
  });

  it("approveTicked ne compte rien pour une famille qui valide à la main, ni une mission déjà traitée", async () => {
    const { parent, childId } = await dailyFamily("Direct", { autoClaims: true });
    const { kid, missions } = await tablet(parent, childId);
    await at(SATURDAY, async () => {
      await tap(parent, childId, { kind: "penalty", points: 4, label: "Test", emoji: "😬" });
      await tick(kid, missions[0]?.id ?? "");
      await tick(kid, missions[1]?.id ?? "");
    });
    const week = (await h.env.DB.prepare("SELECT * FROM weeks WHERE child_id = ? AND status = 'open'").bind(childId).first<WeekRow>()) as WeekRow;
    const now = Date.parse(SATURDAY);
    expect(await approveTicked(h.env.DB, { week, family: { auto_claims: 0 }, now })).toBe(0);
    expect(await approveTicked(h.env.DB, { week, family: { auto_claims: 1 }, now })).toBe(2);
    expect(await approveTicked(h.env.DB, { week, family: { auto_claims: 1 }, now })).toBe(0);
    expect((await at(SATURDAY, () => weekOf(parent, childId))).score).toBe(8);
  });
});
