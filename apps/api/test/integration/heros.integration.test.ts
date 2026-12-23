/** Le héros sur le vrai Worker : choisi par l'enfant, il grandit avec les points gagnés, mange, dort et bat des monstres. */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { REFUSALS } from "../../src/hero-routes";
import { heroState, saveHero, type HeroRow } from "../../src/platform/hero";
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

const DAY = "2026-12-23T";
async function tablet(name: string) {
  const { parent, childId } = await familyWithChild(h, name);
  const { json } = await h.call(`/children/${childId}/pairing-code`, { token: parent, body: {} });
  const kid = (await h.call("/auth/pair", { body: { code: json.code, deviceName: "Tablette" } })).json.token as string;
  return { parent, childId, kid };
}
const act = (kid: string, action: string, body: object = {}) => h.call(`/kid/hero/${action}`, { token: kid, body });

describe("le héros de l'enfant", () => {
  it("se choisit, se renomme et change d'apparence sans perdre ses victoires", async () => {
    await at(`${DAY}10:00:00Z`, async () => {
      const { kid, parent } = await tablet("Choix");
      expect((await h.call("/kid", { token: kid })).json.hero).toBeNull();
      expect((await act(kid, "feed")).status).toBe(404);
      expect((await h.call("/kid/hero", { token: kid, body: { kind: "pirate", name: "Jack" } })).status).toBe(400);
      expect((await h.call("/kid/hero", { token: kid, body: { kind: "ninja", name: "   " } })).status).toBe(400);
      expect((await h.call("/kid/hero", { token: parent, body: { kind: "ninja", name: "Papa" } })).status).toBe(401);
      const made = await h.call("/kid/hero", { token: kid, body: { kind: "ninja", name: "Kaze" } });
      expect(made.status).toBe(201);
      expect(made.json.hero).toEqual({ kind: "ninja", name: "Kaze", victories: 0, fullness: 60, energy: 100, sleeping: false, sleepLeftMs: 0 });
      expect((await act(kid, "win", { rank: 0 })).json.hero).toMatchObject({ victories: 1, energy: 80 });
      const changed = await h.call("/kid/hero", { token: kid, body: { kind: "fairy", name: "Lila" } });
      expect(changed.json.hero).toMatchObject({ kind: "fairy", name: "Lila", victories: 1, energy: 80 });
      expect((await h.call("/kid", { token: kid })).json.hero).toEqual(changed.json.hero);
    });
  });

  it("mange, dort et se réveille", async () => {
    const { kid } = await at(`${DAY}10:00:00Z`, async () => {
      const t = await tablet("Soins");
      await h.call("/kid/hero", { token: t.kid, body: { kind: "knight", name: "Arthur" } });
      expect((await act(t.kid, "sleep")).json.error).toContain("n'a pas sommeil");
      expect((await act(t.kid, "feed")).json.hero.fullness).toBe(85);
      await act(t.kid, "feed");
      const full = await act(t.kid, "feed");
      expect([full.status, full.json.error]).toEqual([409, "Ton héros n'a plus faim"]);
      await act(t.kid, "win", { rank: 0 });
      expect((await act(t.kid, "sleep")).json.hero).toMatchObject({ sleeping: true, energy: 80, sleepLeftMs: 20 * 18_000 });
      expect((await act(t.kid, "feed")).json.error).toBe("Chut, ton héros dort !");
      return t;
    });
    const later = await at(`${DAY}10:03:00Z`, () => h.call("/kid", { token: kid }));
    expect(later.json.hero).toMatchObject({ sleeping: true, energy: 90 });
    expect((await at(`${DAY}10:03:00Z`, () => act(kid, "wake"))).json.hero).toMatchObject({ sleeping: false, energy: 90 });
  });

  it("bat des monstres sans gagner de points, et les points gagnés en ouvrent de nouveaux", async () => {
    await at(`${DAY}10:00:00Z`, async () => {
      const { kid, parent, childId } = await tablet("Combat");
      await h.call("/kid/hero", { token: kid, body: { kind: "wizard", name: "Merlin" } });
      expect((await act(kid, "win", { rank: 0 })).status).toBe(200);
      expect((await act(kid, "win", { rank: 0 })).json.error).toBe(REFUSALS["already-won"]);
      expect((await act(kid, "win", { rank: 1 })).json.error).toContain("trop fort");
      const home = (await h.call("/kid", { token: kid })).json;
      expect(home.child).toMatchObject({ wallet: 0, progress: { xp: 0 } });
      await h.call(`/children/${childId}/surprise`, { token: parent, body: { points: 5 } });
      expect((await act(kid, "win", { rank: 1 })).json.hero.victories).toBe(2);
      expect((await h.call("/kid", { token: kid })).json.child).toMatchObject({ wallet: 5, progress: { xp: 5 } });
    });
  });

  it("n'écrit pas par-dessus un changement arrivé entre-temps", async () => {
    const { kid, childId } = await tablet("Double");
    await h.call("/kid/hero", { token: kid, body: { kind: "ninja", name: "Kaze" } });
    const row = (await h.env.DB.prepare("SELECT * FROM heroes WHERE child_id = ?").bind(childId).first<HeroRow>()) as HeroRow;
    const next = { ...heroState(row), victories: 1 };
    expect(await saveHero(h.env.DB, row, next)).toBe(true);
    expect(await saveHero(h.env.DB, row, next)).toBe(false);
  });
});
