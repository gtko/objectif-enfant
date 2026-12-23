import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { poseOf, tempoOf } from "../src/ui/street/bestiaire/pose";
import { type Arena, type Beast, BEATS, bites, bump, chance, lifeOf, type Mode, SIGHT, spawnBoss, spawnHerd, spoils, stepBeast, strike, traitsOf } from "../src/ui/street/bestiaire/rules";
import { BIOMES, BOSSES, bossOf, IDS, living, LOOTS, type SpeciesId, speciesOf } from "../src/ui/street/bestiaire/species";
import { boxOf, type Spot } from "../src/ui/street/ground";

const arena: Arena = { x: 40, z: -20, r: 14, boxes: [boxOf([46, -20, 1, 1, 20])], floor: () => 0 };
const far: Spot = { x: 400, z: 0 };
const one = (id: SpeciesId, more: Partial<Beast> = {}): Beast => ({ ...(spawnHerd(arena, id, 1)[0] as Beast), ...more });
const south = (b: Beast, gap: number): Spot => ({ x: b.at.x, z: b.at.z + gap });
const gap = (a: Spot, b: Spot): number => Math.hypot(a.x - b.x, a.z - b.z);
/** Fait vivre la bête ; rend tous les états traversés. */
function live(start: Beast, hero: Spot, seconds: number, each: (b: Beast) => void = () => undefined): { b: Beast; modes: Set<Mode> } {
  let b = start;
  const modes = new Set<Mode>([b.mode]);
  for (let i = 0; i < seconds * 50; i++) { b = stepBeast(b, arena, hero, 0.02); modes.add(b.mode); each(b); }
  return { b, modes };
}

describe("fiches du bestiaire", () => {
  it("vingt monstres et dix animaux, quatre monstres et deux animaux au moins par biome", () => {
    expect(IDS.filter((id) => !speciesOf(id).animal)).toHaveLength(20);
    expect(IDS.filter((id) => speciesOf(id).animal)).toHaveLength(10);
    for (const biome of BIOMES) {
      expect(living(biome, false).length).toBeGreaterThanOrEqual(4);
      expect(living(biome, true).length).toBeGreaterThanOrEqual(2);
      const levels = living(biome, false).map((id) => speciesOf(id).level);
      expect(levels).toEqual([...levels].sort((a, b) => a - b));
    }
  });
  it("niveaux de 1 à 10, butin connu, animaux inoffensifs", () => {
    for (const id of IDS) {
      const s = speciesOf(id);
      expect(s.level >= 1 && s.level <= 10 && s.hp > 0 && s.coins > 0).toBe(true);
      expect(s.style === "flee").toBe(s.animal);
      for (const [loot, odds] of s.drops) { expect(LOOTS[loot]).toBeTruthy(); expect(odds > 0 && odds <= 1).toBe(true); }
    }
  });
  it("un chef par niveau, dans l'ordre des villes", () => {
    expect(BOSSES.map((b) => b.level)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(BOSSES.map((b) => b.biome)).toEqual(["prairie", "prairie", "foret", "foret", "marais", "marais", "desert", "desert", "montagne", "montagne"]);
    for (const b of BOSSES) expect(b.hp).toBeGreaterThan(speciesOf(b.kind).hp);
    expect(bossOf("inconnu")).toBeUndefined();
  });
  it("chaque espèce et chaque chef a son modèle, sous son nom, dans un fichier de moins de 2 Mo", () => {
    const file = readFileSync(new URL("../public/rue/bestiaire.glb", import.meta.url)), json = JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)).toString()) as { nodes: { name?: string }[] }, names = new Set(json.nodes.map((n) => n.name));
    for (const id of [...IDS, ...BOSSES.map((b) => b.model ?? b.kind), "couronne"]) expect(names.has(id), id).toBe(true);
    for (const id of IDS) expect(names.has(`${id}-body`), id).toBe(true);
    expect(file.length).toBeLessThan(2_000_000);
  });
});

describe("vie des bêtes", () => {
  it("se pose en rond, sans quitter l'arène ni entrer dans un rocher", () => {
    const herd = spawnHerd(arena, "slime", 5);
    expect(new Set(herd.map((b) => `${b.at.x.toFixed(2)} ${b.at.z.toFixed(2)}`)).size).toBe(5);
    for (const id of IDS) for (const start of spawnHerd(arena, id, 3, 4)) for (const hero of [far, { x: 40, z: -20 }]) live(start, hero, 12, (b) => {
      expect(gap(b.at, arena)).toBeLessThanOrEqual(arena.r);
      expect(b.y).toBeGreaterThanOrEqual(0);
    });
  });
  it("calme tant que le héros est loin, elle se promène près de chez elle", () => {
    const { b, modes } = live(one("taupe"), { x: arena.x + SIGHT + 3, z: arena.z }, 20, (x) => expect(gap(x.at, x.home)).toBeLessThan(6));
    expect([...modes]).toEqual(["roam"]);
    expect(b.shot).toBeNull();
  });
  it("chaque monstre approche, se prépare assez longtemps, attaque, puis souffle", () => {
    for (const id of IDS.filter((i) => !speciesOf(i).animal)) {
      const start = one(id), { modes } = live(start, south(start, 5), 16);
      for (const mode of ["chase", "aim", "rush", "daze"] as const) expect(modes.has(mode), `${id} ${mode}`).toBe(true);
      expect(BEATS[speciesOf(id).style].aim).toBeGreaterThanOrEqual(0.7);
    }
  });
  it("un héros immobile finit par être touché par chaque monstre", () => {
    for (const id of IDS.filter((i) => !speciesOf(i).animal)) {
      const start = one(id), hero = south(start, 4);
      let hurt = false;
      live(start, hero, 25, (b) => { hurt ||= bites(b, { at: hero, y: 0 }); });
      expect(hurt, id).toBe(true);
    }
  });
  it("si le héros sort, elle rentre chez elle et guérit", () => {
    const { b, modes } = live(one("croco", { mode: "chase", hp: 5, at: { x: 33, z: -20 } }), far, 12);
    expect(modes.has("home")).toBe(true);
    expect(b.mode).toBe("roam");
    expect(lifeOf(b)).toBe(1);
    expect(stepBeast(one("croco", { mode: "home" }), arena, { x: 42, z: -20 }, 0.02).mode).toBe("chase");
  });
  it("l'animal se sauve plus vite que le héros, puis s'essouffle : on peut le rattraper", () => {
    let hero: Spot = south(one("lapin"), 5), b = one("lapin"), widest = 0, caught = false;
    for (let i = 0; i < 50 * 40 && !caught; i++) {
      b = stepBeast(b, arena, hero, 0.02);
      const d = gap(hero, b.at);
      widest = Math.max(widest, d);
      caught = d < 1;
      hero = { x: hero.x + ((b.at.x - hero.x) / d) * 4.4 * 0.02, z: hero.z + ((b.at.z - hero.z) / d) * 4.4 * 0.02 };
    }
    expect(widest).toBeGreaterThan(5);
    expect(caught).toBe(true);
    expect(live(one("cerf", { mode: "daze" }), far, 3).b.mode).toBe("roam");
    expect(bites(b, { at: b.at, y: 0 })).toBe(false);
  });
  it("la charge s'arrête contre un rocher, la boule aussi", () => {
    const { b } = live(one("boar", { mode: "rush", at: { x: 42, z: -20 }, heading: Math.PI / 2 }), { x: 48, z: -20 }, 0.6);
    expect(b.mode).toBe("daze");
    const shot = { at: { x: 44, z: -20 }, heading: Math.PI / 2, t: 0 };
    expect(live(one("araignee", { shot }), far, 0.5).b.shot).toBeNull();
    expect(live(one("araignee", { shot: { ...shot, heading: -Math.PI / 2 } }), far, 0.5).b.shot).not.toBeNull();
    expect(live(one("araignee", { shot: { ...shot, heading: -Math.PI / 2 } }), far, 3).b.shot).toBeNull();
  });
});

describe("combat", () => {
  const facing = (b: Beast, away = 1.2) => ({ at: south(b, away), heading: Math.PI });
  it("il faut être devant et à portée ; étourdi, le monstre prend double dégât", () => {
    const b = one("momie", { mode: "chase" });
    expect(strike(b, arena, facing(b, 4), 1)).toBe(b);
    expect(strike(b, arena, { ...facing(b), heading: 0 }, 1)).toBe(b);
    expect(strike(b, arena, facing(b), 1).hp).toBe(b.hp - 1);
    expect(strike({ ...b, mode: "daze" }, arena, facing(b), 1).hp).toBe(b.hp - 2);
  });
  it("un coup réveille le calme, fait reculer le petit, pas le gros ni le chef", () => {
    const small = one("taupe"), big = one("boar"), boss = spawnBoss(arena, BOSSES[1] as (typeof BOSSES)[number]);
    expect(strike(small, arena, facing(small), 1).mode).toBe("chase");
    expect(strike({ ...small, mode: "rush" }, arena, facing(small), 1).mode).toBe("daze");
    expect(strike(small, arena, facing(small), 1).at).not.toEqual(small.at);
    expect(strike(big, arena, facing(big), 1).at).toEqual(big.at);
    expect(strike(boss, arena, facing(boss, 2.5), 1).at).toEqual(boss.at);
    expect(strike(one("cerf"), arena, facing(one("cerf")), 1).mode).toBe("flee");
  });
  it("vaincue, elle ne bouge plus, ne mord plus et n'arrête plus personne", () => {
    const b = one("slime"), gone = strike(b, arena, facing(b), 9);
    expect(gone).toMatchObject({ mode: "gone", hp: 0 });
    expect(strike(gone, arena, facing(b), 1)).toBe(gone);
    expect(live(gone, b.at, 1).b).toMatchObject({ mode: "gone", at: gone.at });
    expect(bites(gone, { at: b.at, y: 0 })).toBe(false);
    expect(bump(gone, b.at)).toBe(b.at);
  });
  it("on évite une attaque en sautant ou en s'écartant", () => {
    for (const id of ["slime", "boar", "guepe", "golem"] as const) {
      const b = one(id, { mode: "rush", heading: 0 }), near = south(b, 0.8);
      expect(bites(b, { at: near, y: 0 })).toBe(true);
      expect(bites(b, { at: near, y: 1 })).toBe(false);
      expect(bites(b, { at: south(b, 4), y: 0 })).toBe(false);
      expect(bites({ ...b, mode: "aim" }, { at: near, y: 0 })).toBe(false);
    }
    const spit = one("serpent", { mode: "rush" });
    expect(bites(spit, { at: spit.at, y: 0 })).toBe(false);
    expect(bites({ ...spit, shot: { at: far, heading: 0, t: 0 } }, { at: far, y: 0 })).toBe(true);
  });
  it("le corps arrête le héros, et un chef prend plus de place", () => {
    const b = one("golem");
    expect(gap(b.at, bump(b, south(b, 0.3)))).toBeCloseTo(traitsOf(b).size + 0.25);
    expect(bump(b, south(b, 3))).toEqual(south(b, 3));
    expect(traitsOf({ id: "golem", boss: "gardien-pierre" }).size).toBeGreaterThan(traitsOf(b).size);
  });
  it("le butin suit la chance, et le chef laisse tout", () => {
    const b = one("taupe"), many = Array.from({ length: 400 }, (_, i) => spoils(b, i)), lamps = many.filter((s) => s.loots.includes("lampe")).length;
    expect(spoils(b, 3)).toEqual(spoils(b, 3));
    expect(many[0]?.coins).toBe(4);
    expect(lamps > 40 && lamps < 130).toBe(true);
    const boss = spawnBoss(arena, BOSSES[0] as (typeof BOSSES)[number]);
    expect(spoils(boss, 1)).toEqual({ coins: 40, loots: ["mousse", "defense", "viande"] });
    expect(chance(3, 4)).toBe(chance(3, 4));
  });
});

describe("poses", () => {
  const modes: readonly Mode[] = ["roam", "chase", "aim", "rush", "daze", "flee", "home", "gone"];
  it("toujours des nombres justes, jamais un corps écrasé", () => {
    for (const id of IDS) for (const mode of modes) for (const t of [0, 0.4, 2.5]) {
      const pose = poseOf(one(id, { mode, t, sore: 0 }), { stride: t * 7, clock: t * 3 });
      expect(pose.tall).toBeGreaterThan(0.3);
      expect(Object.values(pose.parts).flat().concat(pose.lift, pose.lean, pose.roll).every((n) => Number.isFinite(n) && Math.abs(n) < 2.2)).toBe(true);
    }
  });
  it("les bras se lèvent avant de frapper, les pattes s'arrêtent au repos", () => {
    expect(poseOf(one("golem", { mode: "aim", t: 0.8 }), { stride: 0, clock: 0 }).parts["arm-l"]?.[0]).toBeLessThan(-1);
    expect(tempoOf(one("cerf", { t: 0.5 }))).toBeGreaterThan(0);
    expect(tempoOf(one("cerf", { t: 3 }))).toBe(0);
  });
  it("le roi oublié flotte, même si ses règles sont celles du feu follet", () => {
    expect(poseOf(spawnBoss(arena, BOSSES[9] as (typeof BOSSES)[number]), { stride: 0, clock: 0 }).lift).toBeGreaterThan(0);
  });
});
