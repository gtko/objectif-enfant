import { existsSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BEADS, boardOf, shouldMove, touch, valueOf } from "../src/ui/street/recolte/abacus";
import { addTo, giveAll, hasAll, loadOf, noteIn, readCounts, sell, spaceOf } from "../src/ui/street/recolte/bag";
import { BIOMES, FISH, fishOf, foundIn, RESOURCES, resourceOf, THINGS, thingOf } from "../src/ui/street/recolte/catalogue";
import { type Catch, castLine, easiest, fishFor, HOOK, hook, QUICK, reel, roundsFor, tickLine } from "../src/ui/street/recolte/fishing";
import { canGather, grow, isNeat, needleAt, RIPE, strike, SWEEP } from "../src/ui/street/recolte/gather";
import { rodsFor, startOf, sumFor, wordsOf } from "../src/ui/street/recolte/sums";
import { LEVELS } from "../src/ui/street/missions";

const dice = (seed: number) => { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; };

describe("catalogue", () => {
  it("20 ressources et 20 poissons, noms uniques, niveaux de 1 à 10, au moins 4 de chaque par biome", () => {
    expect([RESOURCES.length, FISH.length, new Set(THINGS.map((t) => t.id)).size]).toEqual([20, 20, 40]);
    for (const t of THINGS) { expect(t.level).toBeGreaterThanOrEqual(1); expect(t.level).toBeLessThanOrEqual(10); expect(t.biomes.length).toBeGreaterThan(0); }
    for (const b of BIOMES) { expect(foundIn(RESOURCES, b).length).toBeGreaterThanOrEqual(4); expect(foundIn(FISH, b).length).toBeGreaterThanOrEqual(4); }
    expect([thingOf("truite")?.name, resourceOf("truite"), fishOf("ble")]).toEqual(["Truite", undefined, undefined]);
  });
  it("chaque objet a son image, et le fichier des modèles tient dans 1 Mo", () => {
    for (const { id } of THINGS) expect(existsSync(`public/rue/objets/${id}.webp`), id).toBe(true);
    expect(statSync("public/rue/recolte.glb").size).toBeLessThan(1_000_000);
  });
});

describe("sac", () => {
  it("se remplit jusqu'à sa limite et refuse l'inconnu", () => {
    const bag = addTo({ ble: 57 }, "bois", 9);
    expect(bag).toEqual({ ble: 57, bois: 3 });
    expect([loadOf(bag), spaceOf(bag), spaceOf(bag, 10)]).toEqual([60, 0, 0]);
    expect(addTo(bag, "bois")).toBe(bag);
    expect(addTo({}, "licorne", 2)).toEqual({});
  });
  it("donne tout ou rien, et vend ce qu'il a", () => {
    expect(giveAll({ ble: 5, bois: 2 }, { ble: 5, bois: 1 })).toEqual({ bois: 1 });
    expect(giveAll({ ble: 4 }, { ble: 5 })).toBeNull();
    expect(hasAll({ ble: 5 }, {})).toBe(true);
    expect(sell({ fer: 3 }, "fer", 9)).toEqual({ bag: {}, coins: 21 });
    expect(sell({ fer: 3 }, "or", 1)).toEqual({ bag: { fer: 3 }, coins: 0 });
  });
  it("garde les records, et ne relit que des nombres sensés", () => {
    const album = noteIn({}, "truite", 40);
    expect(noteIn(album, "truite", 30)).toBe(album);
    expect(noteIn(album, "truite", 50)).toEqual({ truite: 50 });
    expect(noteIn(album, "ble")).toEqual({ truite: 40, ble: 1 });
    expect(readCounts({ ble: 2, bois: -1, or: 1.5, licorne: 3, lin: "4" })).toEqual({ ble: 2 });
    expect([readCounts(null), readCounts("x")]).toEqual([{}, {}]);
  });
});

describe("récolte", () => {
  it("chaque coup avance, le bon moment ajoute une pièce, puis ça repousse", () => {
    const one = strike(RIPE, "pierre", true), two = strike(one.growth, "pierre", false), three = strike(two.growth, "pierre", true);
    expect([one.got, two.got, three.got]).toEqual([0, 0, 3]);
    expect(three.growth).toEqual({ hits: 0, neat: 0, rest: 60 });
    expect(strike(three.growth, "pierre", true).got).toBe(0);
    expect(grow(three.growth, 100).rest).toBe(0);
    expect(grow(RIPE, 1)).toBe(RIPE);
    expect(strike(RIPE, "licorne", true).got).toBe(0);
  });
  it("l'aiguille va et vient, et la zone dorée est au milieu", () => {
    expect([needleAt(0), needleAt(SWEEP), needleAt(SWEEP * 2)]).toEqual([0, 1, 0]);
    expect([isNeat(needleAt(SWEEP / 2)), isNeat(0.2)]).toEqual([true, false]);
    const or = RESOURCES.find((r) => r.id === "or");
    expect(or && [canGather(or, 8), canGather(or, 9)]).toEqual([false, true]);
  });
});

describe("boulier", () => {
  it("pose et relit tous les nombres jusqu'à 999", () => {
    for (let n = 0; n < 1000; n++) expect(valueOf(boardOf(n, 3))).toBe(n);
  });
  it("une boule entraîne ses voisines", () => {
    expect(valueOf(touch(boardOf(0, 2), 0, "ones", 2))).toBe(3);
    expect(valueOf(touch(boardOf(4, 2), 0, "ones", 1))).toBe(1);
    expect(valueOf(touch(boardOf(4, 2), 1, "fives", 0))).toBe(54);
  });
  it("toucher les boules qui brillent mène toujours au résultat", () => {
    for (const [from, goal] of [[15, 23], [0, 99], [48, 7], [10, 5]] as const) {
      let board = boardOf(from, 2);
      for (let guard = 0; guard < 20 && valueOf(board) !== goal; guard++) {
        const move = [0, 1].flatMap((rod) => (["fives", "ones"] as const).flatMap((row) => Array.from({ length: BEADS[row] }, (_, b) => [rod, row, b] as const))).find((b) => shouldMove(board, goal, b));
        if (move) board = touch(board, ...move);
      }
      expect(valueOf(board)).toBe(goal);
    }
  });
});

describe("calculs", () => {
  it("justes, jamais négatifs, et toujours possibles sur le boulier de la classe", () => {
    const roll = dice(7);
    for (const grade of LEVELS) for (const level of [1, 5, 10]) for (let i = 0; i < 400; i++) {
      const sum = sumFor(grade, level, roll), { a, b, op, answer } = sum;
      expect(answer).toBe(op === "+" ? a + b : op === "−" ? a - b : a * b);
      expect(answer).toBeGreaterThan(0);
      expect(Math.max(answer, startOf(sum))).toBeLessThan(10 ** rodsFor(grade));
      if (grade === "cp") expect(op).not.toBe("×");
    }
    expect([startOf({ a: 6, b: 7, op: "×", answer: 42 }), startOf({ a: 6, b: 7, op: "+", answer: 13 }), wordsOf({ a: 6, b: 7, op: "×", answer: 42 })]).toEqual([0, 6, "6 × 7"]);
  });
});

describe("pêche", () => {
  const until = (c: Catch, stage: Catch["stage"], roll: () => number): Catch => { let now = c; for (let i = 0; i < 2000 && now.stage !== stage; i++) now = tickLine(now, 0.05, roll); return now; };
  const start = (seed = 3, biome: Parameters<typeof castLine>[0] = "prairie", level = 3): { c: Catch; roll: () => number } => { const roll = dice(seed), c = castLine(biome, level, roll); if (!c) throw new Error("pas de poisson"); return { c, roll }; };

  it("ne propose que des poissons du biome à la portée du héros", () => {
    const roll = dice(5), seen = new Set(Array.from({ length: 300 }, () => fishFor("foret", 5, roll)?.id));
    expect([...seen].sort()).toEqual(["ablette", "goujon", "perche", "sandre", "truite"]);
    expect(castLine("desert", 3, roll)).toBeNull();
    expect(easiest("desert")).toBe(4);
    expect([1, 5, 9].map(roundsFor)).toEqual([2, 3, 4]);
  });
  it("le flotteur bouge, puis plonge ; trop tôt ou trop tard, le poisson revient", () => {
    const { c, roll } = start(), early = hook(c, "cp", roll);
    expect([early.stage, early.note]).toEqual(["wait", "early"]);
    expect(until({ ...c, teases: 1 }, "nibble", roll).teases).toBe(0);
    const bite = until(c, "bite", roll), late = tickLine(bite, HOOK, roll);
    expect([late.stage, late.note, late.fish]).toEqual(["wait", "late", c.fish]);
    expect(until(late, "bite", roll).stage).toBe("bite");
  });
  it("une erreur aide sans faire perdre le poisson, et tout juste donne trois étoiles", () => {
    const { c, roll } = start(), hooked = hook(until(c, "bite", roll), "cp", roll), answer = hooked.sum?.answer ?? 0;
    expect(hook(hooked, "cp", roll)).toBe(hooked);
    expect([reel(hooked, answer + 1, "cp", roll).note, reel(hooked, answer - 1, "cp", roll).note]).toEqual(["big", "small"]);
    const win = (first: Catch, slow = 0): Catch => { let now = first; while (now.stage === "pull") now = reel({ ...now, t: slow }, now.sum?.answer ?? 0, "cp", () => 0.5); return now; };
    const best = win(hooked), clumsy = win(reel(hooked, answer + 1, "cp", roll)), slow = win(hooked, QUICK.cp + 1);
    expect([best.stars, clumsy.stars, slow.stars]).toEqual([3, 1, 2]);
    expect(best.cm).toBeGreaterThan(slow.cm);
    const [low = 0, high = 0] = fishOf(c.fish)?.size ?? [];
    expect(slow.cm).toBeGreaterThanOrEqual(low);
    expect(best.cm).toBeLessThanOrEqual(high);
    expect(reel(best, 1, "cp", roll)).toBe(best);
  });
});
