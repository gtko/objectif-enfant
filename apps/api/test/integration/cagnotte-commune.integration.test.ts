/**
 * Cagnotte commune sur le vrai Worker : un projet de famille que les enfants remplissent en versant des points de leur cagnotte,
 * ou grâce au bonus d'équipe quand tous réussissent leur journée. Jamais au-delà de l'objectif, remboursé si le projet est annulé.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { kidPotRoutes, potRoutes } from "../../src/pot-routes";
import { cancelLabel, payTeamBonus, potLabel } from "../../src/platform/pot";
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

async function pair(parent: string, childId: string): Promise<string> {
  const { json: code } = await h.call(`/children/${childId}/pairing-code`, { token: parent, body: {} });
  return (await h.call("/auth/pair", { body: { code: code.code, deviceName: "Tablette" } })).json.token as string;
}

/** Une famille avec un enfant appairé qui a déjà `wallet` points dans sa cagnotte (offerts en coups de cœur). */
async function setup(name: string, wallet = 0) {
  const { parent, childId } = await familyWithChild(h, name);
  const kid = await pair(parent, childId);
  for (let left = wallet; left > 0; left -= 20) await h.call(`/children/${childId}/surprise`, { token: parent, body: { points: Math.min(20, left) } });
  return { parent, childId, kid };
}

const create = (parent: string, body: Record<string, unknown>) => h.call("/pot", { token: parent, body });
const pot = async (parent: string) => (await h.call("/pot", { token: parent })).json.pot;
const give = (kid: string, points: unknown) => h.call("/kid/pot", { token: kid, body: { points } });
const wallet = async (parent: string, childId: string) => (await h.call(`/children/${childId}`, { token: parent })).json.child.wallet as number;

describe("routes de la cagnotte commune", () => {
  it("le parent lit, crée, fête ou annule ; la tablette verse", () => {
    const paths = (app: { routes: Array<{ method: string; path: string }> }) => [...new Set(app.routes.filter((r) => r.method !== "ALL").map((r) => `${r.method} ${r.path}`))];
    expect(paths(potRoutes)).toEqual(["GET /", "POST /", "POST /:id/done", "POST /:id/cancel"]);
    expect(paths(kidPotRoutes)).toEqual(["POST /"]);
    expect(potLabel("Parc")).toBe("Cagnotte de la famille : Parc");
    expect(cancelLabel("Parc")).toBe("Projet de famille annulé : Parc");
  });
});

describe("cagnotte commune", () => {
  it("un seul projet à la fois, avec un objectif et un bonus bornés, visible sur la tablette de la famille seulement", async () => {
    const { parent, kid } = await setup("Projet");
    const other = await setup("Voisins");
    expect(await pot(parent)).toBeNull();
    expect((await h.call("/kid", { token: kid })).json.pot).toBeNull();
    expect((await give(kid, 5)).status).toBe(404);
    expect((await create(parent, { title: "Parc", targetPoints: 9 })).status).toBe(400);
    expect((await create(parent, { title: "Parc", targetPoints: 5001 })).status).toBe(400);
    expect((await create(parent, { title: "Parc", targetPoints: 100, teamBonus: 21 })).status).toBe(400);
    expect((await create(parent, { targetPoints: 100 })).status).toBe(400);
    const made = await create(parent, { title: " Sortie au parc ", emoji: "i:rw-park", targetPoints: 100, teamBonus: 2 });
    expect(made.status).toBe(201);
    expect(made.json.pot).toMatchObject({ title: "Sortie au parc", emoji: "i:rw-park", target: 100, saved: 0, teamBonus: 2, teamPoints: 0, status: "active", shares: [] });
    expect((await create(parent, { title: "Autre", targetPoints: 50 })).status).toBe(409);
    expect((await h.call("/kid", { token: kid })).json.pot).toMatchObject({ id: made.json.pot.id, title: "Sortie au parc" });
    expect(await pot(other.parent)).toBeNull();
    expect((await h.call("/kid", { token: other.kid })).json.pot).toBeNull();
    // sans icône, Pépite ; et sans bonus d'équipe par défaut
    expect((await create(other.parent, { title: "Cinéma", targetPoints: 10 })).json.pot).toMatchObject({ emoji: "i:mascot-cheer", teamBonus: 0 });
    // chacun son rôle, chacun sa famille
    expect((await h.call("/pot", { token: kid })).status).toBe(401);
    expect((await h.call("/kid/pot", { token: parent, body: { points: 1 } })).status).toBe(401);
    expect((await h.call(`/pot/${made.json.pot.id}/cancel`, { token: other.parent, body: {} })).status).toBe(404);
    expect((await h.call(`/pot/${made.json.pot.id}/done`, { token: other.parent, body: {} })).status).toBe(409);
    expect((await h.call(`/pot/${made.json.pot.id}/done`, { token: parent, body: {} })).status).toBe(409);
  });

  it("l'enfant verse ses points : sa cagnotte baisse, le projet monte, jamais plus que ce qu'il a", async () => {
    const { parent, childId, kid } = await setup("Verse", 20);
    await create(parent, { title: "Parc", emoji: "i:rw-park", targetPoints: 100 });
    expect((await give(kid, 0)).status).toBe(400);
    expect((await give(kid, 1.5)).status).toBe(400);
    const first = await give(kid, 5);
    expect(first.status).toBe(201);
    expect(first.json).toMatchObject({ given: 5, child: { wallet: 15 }, pot: { saved: 5, status: "active", shares: [{ childId, name: "Verse", points: 5 }] } });
    const seen = await h.call(`/children/${childId}`, { token: parent });
    expect(seen.json.events[0]).toMatchObject({ kind: "adjust", label: "Cagnotte de la famille : Parc", emoji: "i:rw-park", delta: -5 });
    // l'expérience ne baisse pas quand il partage
    expect(seen.json.child.progress.xp).toBe(20);
    // il demande plus que ce qu'il a : tout ce qui lui reste part dans le projet
    expect((await give(kid, 100)).json).toMatchObject({ given: 15, child: { wallet: 0 }, pot: { saved: 20, shares: [{ points: 20 }] } });
    const empty = await give(kid, 1);
    expect(empty.status).toBe(409);
    expect(empty.json.error).toBe("Ta cagnotte est vide pour l'instant");
    expect(await wallet(parent, childId)).toBe(0);
  });

  it("le projet ne dépasse jamais son objectif, même à deux en même temps ; atteint, il se fête puis laisse la place", async () => {
    const { parent, childId, kid } = await setup("Plein", 20);
    const sister = (await h.call("/children", { token: parent, body: { name: "Mia", emoji: "🐱" } })).json.child.id as string;
    const kid2 = await pair(parent, sister);
    await h.call(`/children/${sister}/surprise`, { token: parent, body: { points: 20 } });
    const made = await create(parent, { title: "Glaces", targetPoints: 10 });
    const id = made.json.pot.id as string;
    const both = await Promise.all([give(kid, 8), give(kid2, 8)]);
    const refused = both.findIndex((r) => r.status === 409);
    if (refused >= 0) {
      // pile en même temps : un seul passe. Il manque 2 points, et celui qui en propose encore 8 n'en donne que 2
      expect(both[1 - refused]).toMatchObject({ status: 201, json: { given: 8, pot: { saved: 8 } } });
      expect((await wallet(parent, childId)) + (await wallet(parent, sister))).toBe(32);
      expect((await give(refused === 0 ? kid : kid2, 8)).json).toMatchObject({ given: 2, pot: { saved: 10, status: "reached" } });
    } else {
      // l'un juste après l'autre : le second don est réduit aux 2 points qui manquent
      expect(both.map((r) => [r.status, r.json.given]).sort()).toEqual([[201, 2], [201, 8]]);
    }
    expect(await pot(parent)).toMatchObject({ saved: 10, status: "reached" });
    expect((await pot(parent)).shares.map((s: { points: number }) => s.points)).toEqual([8, 2]);
    const full = await give(kid, 1);
    expect(full.status).toBe(409);
    expect(full.json.error).toBe("La cagnotte de la famille est déjà pleine");
    // atteint : on ne l'annule plus, on le fête
    expect((await h.call(`/pot/${id}/cancel`, { token: parent, body: {} })).status).toBe(409);
    expect((await create(parent, { title: "Suivant", targetPoints: 10 })).status).toBe(409);
    expect((await h.call(`/pot/${id}/done`, { token: parent, body: {} })).json).toEqual({ ok: true });
    expect((await h.call(`/pot/${id}/done`, { token: parent, body: {} })).status).toBe(409);
    expect(await pot(parent)).toBeNull();
    expect((await h.call(`/pot/${id}/cancel`, { token: parent, body: {} })).status).toBe(409);
    expect((await create(parent, { title: "Suivant", targetPoints: 10 })).status).toBe(201);
    expect((await wallet(parent, childId)) + (await wallet(parent, sister))).toBe(30);
  });

  it("annulé, le projet rend à chaque enfant ce qu'il avait versé, une seule fois", async () => {
    const { parent, childId, kid } = await setup("Annule", 20);
    const sister = (await h.call("/children", { token: parent, body: { name: "Zoé", emoji: "🐱" } })).json.child.id as string;
    const kid2 = await pair(parent, sister);
    await h.call(`/children/${sister}/surprise`, { token: parent, body: { points: 10 } });
    const id = (await create(parent, { title: "Zoo", emoji: "i:rw-park", targetPoints: 100 })).json.pot.id as string;
    await give(kid, 5);
    await give(kid, 2);
    await give(kid2, 3);
    const cancelled = await h.call(`/pot/${id}/cancel`, { token: parent, body: {} });
    expect(cancelled.json.refunded).toEqual([{ childId, points: 7 }, { childId: sister, points: 3 }]);
    expect(await pot(parent)).toBeNull();
    expect([await wallet(parent, childId), await wallet(parent, sister)]).toEqual([20, 10]);
    const seen = await h.call(`/children/${childId}`, { token: parent });
    expect(seen.json.events[0]).toMatchObject({ kind: "refund", label: "Projet de famille annulé : Zoo", delta: 7 });
    // rejouer l'annulation ne rembourse rien de plus, et la tablette ne peut plus verser
    expect((await h.call(`/pot/${id}/cancel`, { token: parent, body: {} })).json.refunded).toEqual([]);
    expect([await wallet(parent, childId), await wallet(parent, sister)]).toEqual([20, 10]);
    expect((await give(kid, 1)).status).toBe(404);
  });
});

describe("bonus d'équipe", () => {
  const DAILY = { periodPoints: 10, settleDays: [0, 1, 2, 3, 4, 5, 6], settleHour: 20 };
  const day = (date: number, hour: string) => `2026-12-${String(date).padStart(2, "0")}T${hour}:00Z`;

  it("monte quand tous les enfants présents réussissent leur journée, une seule fois, sans dépasser l'objectif", async () => {
    // lundi 7 décembre 2026 : famille de deux enfants au rythme quotidien, projet de 10 points avec 4 points de bonus d'équipe
    const f = await at(day(7, "08:00"), async () => {
      const made = await familyWithChild(h, "Équipe");
      await h.call("/family", { token: made.parent, method: "PATCH", body: DAILY });
      const sister = (await h.call("/children", { token: made.parent, body: { name: "Lou", emoji: "🐱" } })).json.child.id as string;
      const id = (await create(made.parent, { title: "Bowling", targetPoints: 10, teamBonus: 4 })).json.pot.id as string;
      return { ...made, sister, id };
    });
    const cron = async (date: number, hour = "19:05") => (await payTeamBonus(h.env.DB, Date.parse(day(date, hour)))).filter((p) => p.potId === f.id);
    const play = async (date: number, lost: number) => {
      if (lost > 0) await at(day(date, "10:00"), () => h.call(`/children/${f.childId}/events`, { token: f.parent, body: { kind: "penalty", points: lost, label: "Oups" } }));
      await at(day(date, "18:00"), () => h.call("/family/settle-now", { token: f.parent, body: {} }));
    };
    // rien de validé : rien à gagner (la semaine soldée par le passage au rythme quotidien ne compte pas)
    expect(await cron(7, "09:00")).toEqual([]);
    // lundi : les deux réussissent (8 sur 10 suffit)
    await play(7, 2);
    expect(await cron(7)).toEqual([{ potId: f.id, gain: 4 }]);
    expect(await cron(7, "19:30")).toEqual([]);
    expect(await pot(f.parent)).toMatchObject({ saved: 4, teamPoints: 4, status: "active", shares: [] });
    // mardi : l'un des deux rate sa journée
    await play(8, 3);
    expect(await cron(8)).toEqual([]);
    // mercredi : la sœur n'est pas là (journée en pause), l'autre réussit pour l'équipe
    await at(day(9, "09:00"), () => h.call(`/children/${f.sister}`, { token: f.parent, method: "PATCH", body: { onDemand: true } }));
    await play(9, 0);
    expect(await cron(9)).toEqual([{ potId: f.id, gain: 4 }]);
    // jeudi : il ne manque que 2 points, le bonus s'arrête à l'objectif et le projet est atteint
    await play(10, 1);
    expect(await cron(10)).toEqual([{ potId: f.id, gain: 2 }]);
    expect(await pot(f.parent)).toMatchObject({ saved: 10, teamPoints: 10, status: "reached" });
    await play(11, 0);
    expect(await cron(11)).toEqual([]);
    expect((await pot(f.parent)).saved).toBe(10);
  });

  it("un projet sans bonus d'équipe ne monte pas tout seul", async () => {
    const f = await at(day(7, "08:00"), async () => {
      const made = await familyWithChild(h, "Solo");
      await h.call("/family", { token: made.parent, method: "PATCH", body: DAILY });
      const id = (await create(made.parent, { title: "Piscine", targetPoints: 50 })).json.pot.id as string;
      return { ...made, id };
    });
    await at(day(7, "18:00"), () => h.call("/family/settle-now", { token: f.parent, body: {} }));
    expect((await payTeamBonus(h.env.DB, Date.parse(day(7, "19:05")))).filter((p) => p.potId === f.id)).toEqual([]);
    expect((await pot(f.parent)).saved).toBe(0);
  });
});
