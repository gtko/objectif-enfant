/**
 * Missions cochées sur le vrai Worker : l'enfant déclare une bonne action sur sa tablette, elle attend un parent,
 * qui la valide (points comptés une seule fois, sans dépasser le plafond) ou la refuse, pendant la période ou dans la journée qui suit le bilan.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { claimRoutes, kidClaimRoutes } from "../../src/claims-routes";
import { approvable, claimView, LATE_MS, type ClaimRow, type ClaimWeek } from "../../src/platform/claims";
import { familyWithChild, startHarness, type Harness } from "./harness";

let h: Harness;
beforeAll(async () => {
  h = await startHarness();
});
afterAll(() => h.dispose());

async function setup(name: string) {
  const { parent, childId } = await familyWithChild(h, name);
  const { json: code } = await h.call(`/children/${childId}/pairing-code`, { token: parent, body: {} });
  const kid = (await h.call("/auth/pair", { body: { code: code.code, deviceName: "Tablette" } })).json.token as string;
  const missions = (await h.call("/kid", { token: kid })).json.missions as Array<{ id: string; title: string; points: number; claimId: string | null; status: string | null }>;
  return { parent, childId, kid, missions };
}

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

const claim = (kid: string, behaviorId: string) => h.call("/kid/claims", { token: kid, body: { behaviorId } });
const pending = async (parent: string) => (await h.call("/claims", { token: parent })).json.claims as Array<{ id: string; childId: string; title: string; points: number; status: string }>;

describe("règles des missions cochées", () => {
  const week = (over: Partial<ClaimWeek>): ClaimWeek => ({ id: "w", child_id: "c", family_id: "f", start_at: 0, end_at: 10, base_points: 10, max_points: 10, status: "settled", settled_points: 8, settled_at: 1_000, ...over });
  it("une mission se valide pendant sa période, puis une journée après le bilan, pas plus", () => {
    expect(approvable(week({ status: "open", settled_at: null }), 9e15)).toBe(true);
    expect(approvable(week({}), 1_000 + LATE_MS - 1)).toBe(true);
    expect(approvable(week({}), 1_000 + LATE_MS)).toBe(false);
    expect(approvable(week({ settled_at: null }), LATE_MS)).toBe(false);
    expect(LATE_MS).toBe(24 * 3_600_000);
  });
  it("la vue d'une mission dit si son bilan est déjà passé", () => {
    const row: ClaimRow = { id: "k", family_id: "f", child_id: "c", week_id: "w", behavior_id: "b", title: "Mettre la table", emoji: "i:bh-hands", points: 2, status: "pending", created_at: 5 };
    expect(claimView(row, true)).toEqual({ id: "k", childId: "c", behaviorId: "b", title: "Mettre la table", emoji: "i:bh-hands", points: 2, status: "pending", createdAt: 5, late: true });
    expect(claimView(row, false).late).toBe(false);
  });
  it("la tablette coche et décoche, le parent lit, valide et refuse", () => {
    const paths = (app: { routes: Array<{ method: string; path: string }> }) => [...new Set(app.routes.filter((r) => r.method !== "ALL").map((r) => `${r.method} ${r.path}`))];
    expect(paths(kidClaimRoutes)).toEqual(["POST /", "DELETE /:id"]);
    expect(paths(claimRoutes)).toEqual(["GET /", "POST /:id/approve", "POST /:id/refuse"]);
  });
});

describe("missions cochées par l'enfant", () => {
  it("la tablette liste les bonnes actions de la famille, rien n'est coché au départ", async () => {
    const { parent, kid, missions } = await setup("Liste");
    const bonuses = (await h.call("/behaviors", { token: parent })).json.behaviors.filter((b: { kind: string; active: boolean }) => b.kind === "bonus" && b.active);
    expect(missions.map((m) => m.title)).toEqual(bonuses.map((b: { title: string }) => b.title));
    expect(missions.length).toBeGreaterThan(0);
    expect(missions.every((m) => m.claimId === null && m.status === null)).toBe(true);
    expect(await pending(parent)).toEqual([]);
    // une règle (point en moins) n'est pas une mission, pas plus qu'une mission inconnue
    const rule = (await h.call("/behaviors", { token: parent })).json.behaviors.find((b: { kind: string }) => b.kind === "rule");
    expect((await claim(kid, rule.id)).status).toBe(404);
    expect((await claim(kid, "inconnue")).status).toBe(404);
    expect((await h.call("/kid/claims", { token: kid, body: {} })).status).toBe(400);
    expect((await h.call("/kid/claims", { token: parent, body: { behaviorId: missions[0]?.id } })).status).toBe(401);
    expect((await h.call("/claims", { token: kid })).status).toBe(401);
  });

  it("coche une mission, puis le parent la valide : les points reviennent, une seule fois", async () => {
    const { parent, childId, kid, missions } = await setup("Valide");
    const mission = missions[0] as { id: string; title: string; points: number };
    await h.call(`/children/${childId}/events`, { token: parent, body: { kind: "penalty", points: 3, label: "Retard" } });
    const made = await claim(kid, mission.id);
    expect(made.status).toBe(201);
    expect(made.json.missions.find((m: { id: string }) => m.id === mission.id)).toMatchObject({ status: "pending" });
    expect((await claim(kid, mission.id)).status).toBe(409);
    const list = await pending(parent);
    expect(list).toMatchObject([{ childId, title: mission.title, points: mission.points, status: "pending" }]);
    // tant qu'elle attend, le score ne bouge pas
    expect((await h.call(`/children/${childId}`, { token: parent })).json.child.week.score).toBe(47);

    const claimId = list[0]?.id as string;
    const both = await Promise.all([h.call(`/claims/${claimId}/approve`, { token: parent, body: {} }), h.call(`/claims/${claimId}/approve`, { token: parent, body: {} })]);
    expect(both.map((r) => r.status).sort()).toEqual([200, 409]);
    const ok = both.find((r) => r.status === 200);
    expect(ok?.json).toMatchObject({ delta: mission.points, claim: { status: "approved" }, child: { week: { score: 47 + mission.points } } });
    expect(await pending(parent)).toEqual([]);
    const seen = await h.call(`/children/${childId}`, { token: parent });
    expect(seen.json.events.filter((e: { label: string }) => e.label === mission.title)).toMatchObject([{ kind: "bonus", delta: mission.points, note: "Mission cochée sur la tablette" }]);
    const home = await h.call("/kid", { token: kid });
    expect(home.json.missions.find((m: { id: string }) => m.id === mission.id)).toMatchObject({ status: "approved" });
    // déjà traitée : ni refus ni nouvelle coche, et l'enfant ne peut plus la retirer
    expect((await h.call(`/claims/${claimId}/refuse`, { token: parent, body: {} })).status).toBe(409);
    expect((await claim(kid, mission.id)).status).toBe(409);
    expect((await h.call(`/kid/claims/${claimId}`, { token: kid, method: "DELETE" })).status).toBe(409);
  });

  it("au plafond, la validation ne donne pas de point en plus mais la mission est bien validée", async () => {
    const { parent, childId, kid, missions } = await setup("Plafond");
    await claim(kid, missions[0]?.id as string);
    const [first] = await pending(parent);
    const done = await h.call(`/claims/${first?.id}/approve`, { token: parent, body: {} });
    expect(done.json).toMatchObject({ delta: 0, claim: { status: "approved" }, child: { week: { score: 50, max: 50 } } });
    const seen = await h.call(`/children/${childId}`, { token: parent });
    expect(seen.json.events).toEqual([]);
  });

  it("le parent refuse, l'enfant décoche, et un autre foyer n'y touche pas", async () => {
    const { parent, kid, missions } = await setup("Refus");
    const other = await setup("Voisins");
    await claim(kid, missions[0]?.id as string);
    await claim(kid, missions[1]?.id as string);
    const [a, b] = await pending(parent);
    expect((await h.call(`/claims/${a?.id}/approve`, { token: other.parent, body: {} })).status).toBe(404);
    expect((await h.call(`/claims/${a?.id}/refuse`, { token: other.parent, body: {} })).status).toBe(404);
    expect((await h.call(`/kid/claims/${a?.id}`, { token: other.kid, method: "DELETE" })).status).toBe(409);
    expect(await pending(other.parent)).toEqual([]);
    const refused = await h.call(`/claims/${a?.id}/refuse`, { token: parent, body: {} });
    expect(refused.json.claim).toMatchObject({ status: "refused" });
    expect((await h.call(`/claims/${a?.id}/refuse`, { token: parent, body: {} })).status).toBe(409);
    // l'enfant retire la seconde tant qu'elle attend, puis peut la recocher
    const undone = await h.call(`/kid/claims/${b?.id}`, { token: kid, method: "DELETE" });
    expect(undone.json.missions.map((m: { status: string | null }) => m.status).slice(0, 2)).toEqual(["refused", null]);
    expect(await pending(parent)).toEqual([]);
    expect((await claim(kid, missions[1]?.id as string)).status).toBe(201);
  });

  it("après le bilan, le parent a encore une journée : les points manquants vont droit dans la cagnotte, jamais au-delà du plafond", async () => {
    const { parent, childId, kid, missions } = await setup("Tard");
    const [m0, m1, m2] = missions as Array<{ id: string; title: string; points: number }>;
    await h.call(`/children/${childId}/events`, { token: parent, body: { kind: "penalty", points: 1, label: "Retard" } });
    for (const m of [m0, m1, m2]) await claim(kid, m?.id as string);
    expect((await pending(parent)).map((c) => (c as { late?: boolean }).late)).toEqual([false, false, false]);
    // le bilan passe avant le rituel du soir : 49 points versés, les trois missions attendent toujours
    await h.call("/family/settle-now", { token: parent, body: {} });
    const waiting = await pending(parent);
    expect(waiting).toMatchObject([{ title: m0?.title, late: true }, { title: m1?.title, late: true }, { title: m2?.title, late: true }]);
    expect((await h.call("/kid", { token: kid })).json.missions.every((m: { status: string | null }) => m.status === null)).toBe(true);
    const [a, b, c] = waiting.map((w) => w.id);

    const both = await Promise.all([h.call(`/claims/${a}/approve`, { token: parent, body: {} }), h.call(`/claims/${a}/approve`, { token: parent, body: {} })]);
    expect(both.map((r) => r.status).sort()).toEqual([200, 409]);
    const ok = both.find((r) => r.status === 200);
    expect(ok?.json).toMatchObject({ delta: 1, late: true, claim: { status: "approved", late: true }, child: { wallet: 50, lastWeek: { points: 50, max: 50 }, progress: { xp: 50, perfectPeriods: 1 } } });
    const seen = await h.call(`/children/${childId}`, { token: parent });
    expect(seen.json.events.filter((e: { kind: string }) => e.kind === "adjust")).toMatchObject([
      { label: `Mission validée : ${m0?.title}`, delta: 1, weekId: null, note: "Cochée sur la tablette, validée après le bilan" },
    ]);
    // la période est maintenant pleine : la suivante est validée sans point en plus, et la période ne compte pas deux fois « en or »
    const full = await h.call(`/claims/${b}/approve`, { token: parent, body: {} });
    expect(full.json).toMatchObject({ delta: 0, late: true, child: { wallet: 50, progress: { xp: 50, perfectPeriods: 1 } } });
    expect((await h.call(`/children/${childId}`, { token: parent })).json.events.filter((e: { kind: string }) => e.kind === "adjust")).toHaveLength(1);
    // une journée après le bilan, ce qui reste n'est plus proposé ni validable
    const later = new Date(Date.now() + 25 * 3_600_000).toISOString();
    await at(later, async () => {
      expect(await pending(parent)).toEqual([]);
      const gone = await h.call(`/claims/${c}/approve`, { token: parent, body: {} });
      expect(gone.status).toBe(409);
      expect(gone.json.error).toContain("terminée depuis trop longtemps");
    });
    expect((await pending(parent)).map((w) => w.id)).toEqual([c]);
  });

  it("pas de mission à cocher quand la période est en pause", async () => {
    const { parent, childId, kid, missions } = await setup("Pause");
    await h.call(`/children/${childId}`, { token: parent, method: "PATCH", body: { onDemand: true } });
    const paused = await claim(kid, missions[0]?.id as string);
    expect(paused.status).toBe(409);
    expect(paused.json.error).toContain("en pause");
    expect(await pending(parent)).toEqual([]);
  });
});
