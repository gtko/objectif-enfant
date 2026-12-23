import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { PerspectiveCamera } from "three";
import { Adventure } from "../src/ui/scene/adventure";
import { deckAt } from "../src/ui/scene/castle";
import { buildGround, CHESTS, DOORS, floorAt, GEM_COUNT, gemSpots, LAIRS, reachable, START } from "../src/ui/scene/course";
import { awake, FOE_HP, newFoe, REST, stepFoe, strike } from "../src/ui/scene/foes";
import { cue, type Cue, dayOf, hudNow, onCue, pad, readFound, resetPad, saveFound, setAvatar } from "../src/ui/scene/game";
import { forest } from "../src/ui/scene/nature";
import { BRIDGE_Z, heightAt, PATHS, riverX, WATER_Y } from "../src/ui/scene/terrain";
import { clearReach, type Ground, RUN, stepWalker, type Walker } from "../src/ui/scene/walk";

const flat = (over: Partial<Ground> = {}): Ground => ({ floor: () => 0, solids: [], deep: -1, bounds: { minX: -20, maxX: 20, minZ: -20, maxZ: 20 }, ...over });
const walker = (over: Partial<Walker> = {}): Walker => ({ x: 0, y: 0, z: 0, vy: 0, heading: 0, speed: 0, grounded: true, ...over });
const run = (w: Walker, steer: { dx: number; dz: number }, seconds: number, ground: Ground): Walker => {
  let now = w;
  for (let i = 0; i < seconds * 60; i++) now = stepWalker(now, { ...steer, jump: false }, 1 / 60, ground);
  return now;
};
let ground: Ground;
beforeAll(() => { ground = buildGround(forest().plants); });
beforeEach(() => { localStorage.clear(); resetPad(); });

describe("marche du héros", () => {
  it("court dans la direction demandée, puis s'arrête", () => {
    const far = run(walker(), { dx: 0, dz: 1 }, 1, flat());
    expect(far.z).toBeGreaterThan(RUN * 0.7);
    expect(Math.abs(far.x)).toBeLessThan(0.01);
    expect(run(far, { dx: 0, dz: 0 }, 1, flat()).speed).toBeLessThan(0.01);
  });
  it("saute puis retombe, sans double saut", () => {
    let w = stepWalker(walker(), { dx: 0, dz: 0, jump: true }, 1 / 60, flat()), top = 0;
    expect(w.grounded).toBe(false);
    for (let i = 0; i < 90; i++) { w = stepWalker(w, { dx: 0, dz: 0, jump: i < 20 }, 1 / 60, flat()); top = Math.max(top, w.y); }
    expect(top).toBeGreaterThan(1.2);
    expect(top).toBeLessThan(2);
    expect(w).toMatchObject({ y: 0, grounded: true });
  });
  it("bute sur un arbre, une falaise, l'eau profonde et le bord du monde, en glissant le long", () => {
    expect(run(walker(), { dx: 0, dz: 1 }, 2, flat({ solids: [{ x: 0, z: 3, r: 1 }] })).z).toBeLessThan(1.8);
    const cliff = run(walker(), { dx: 1, dz: 1 }, 1, flat({ floor: (x) => (x > 2 ? 5 : 0) }));
    expect(cliff.x).toBeLessThan(2.1);
    expect(cliff.z).toBeGreaterThan(2.5);
    expect(run(walker(), { dx: 1, dz: 0 }, 2, flat({ floor: (x) => (x > 2 ? -3 : 0) })).x).toBeLessThan(2.1);
    expect(run(walker(), { dx: 1, dz: 0 }, 9, flat()).x).toBeLessThanOrEqual(20);
  });
  it("épouse les pentes douces", () => {
    const slope = flat({ floor: (_x, z) => -z * 0.5 }), w = run(walker(), { dx: 0, dz: 1 }, 1, { ...slope, deep: -99 });
    expect(w.grounded).toBe(true);
    expect(w.y).toBeCloseTo(-w.z * 0.5, 5);
  });
  it("rapproche la caméra devant un gros obstacle seulement", () => {
    expect(clearReach([{ x: 0, z: 4, r: 1 }], { x: 0, z: 0 }, 0, 6)).toBeCloseTo(2.8);
    expect(clearReach([{ x: 0, z: 4, r: 0.4 }, { x: 5, z: 0, r: 2 }], { x: 0, z: 0 }, 0, 6)).toBe(6);
  });
});

describe("terrain de jeu", () => {
  it("le sol joué colle au relief, et le pont passe au-dessus de l'eau", () => {
    for (const [x, z] of [[5, 4], [-14, 6], [18, 2]] as const) expect(floorAt(x, z)).toBeCloseTo(heightAt(x, z), 0);
    const mid = riverX(BRIDGE_Z);
    expect(floorAt(mid, BRIDGE_Z)).toBeCloseTo(deckAt(0));
    expect(floorAt(mid, BRIDGE_Z + 2)).toBeLessThan(WATER_Y);
  });
  it("on va à pied de l'étal à la porte du château, par le pont et la rampe", () => {
    const path = PATHS[0] as NonNullable<(typeof PATHS)[0]>;
    const [sx, sz] = path[1] as readonly [number, number];
    let w = walker({ x: sx, z: sz, y: ground.floor(sx, sz) });
    for (const [tx, tz] of path.slice(2).map(([x, z]) => [x, Math.max(z, -19.5)] as const)) {
      for (let i = 0; i < 900 && Math.hypot(tx - w.x, tz - w.z) > 0.5; i++) {
        const d = Math.hypot(tx - w.x, tz - w.z);
        w = stepWalker(w, { dx: (tx - w.x) / d, dz: (tz - w.z) / d, jump: false }, 1 / 60, ground);
      }
      expect(Math.hypot(tx - w.x, tz - w.z), `étape ${tx}, ${tz}`).toBeLessThan(0.6);
    }
    expect(w.y).toBeGreaterThan(6);
  });
  it("tout est atteignable : cristaux, coffres, portes et monstres", () => {
    const open = [...reachable(ground)].map((k) => k.split(":").map(Number) as [number, number]);
    const near = (p: { x: number; z: number }, r: number) => open.some(([x, z]) => Math.hypot(x - p.x, z - p.z) <= r);
    const gems = gemSpots(ground);
    expect(gems).toHaveLength(GEM_COUNT);
    for (const g of gems) expect(near(g, 0.1)).toBe(true);
    for (const c of CHESTS) expect(near(c, 1.6), `coffre ${c.x}, ${c.z}`).toBe(true);
    for (const d of DOORS) expect(near(d, d.r), d.door).toBe(true);
    for (const l of LAIRS) expect(near(l, 1.5), `${l.kind} ${l.x}, ${l.z}`).toBe(true);
  });
});

describe("petits monstres", () => {
  const land = { ground: flat(), roll: () => 0.9 };
  const far = { x: 15, z: 15 };
  it("se promènent près de chez eux et approchent le héros sans le toucher", () => {
    const f = newFoe({ x: 0, z: 0 });
    for (let i = 0; i < 300; i++) stepFoe(f, far, 1 / 60, land);
    expect(Math.hypot(f.x, f.z)).toBeGreaterThan(0.5);
    for (let i = 0; i < 600; i++) stepFoe(f, { x: 0, z: 4 }, 1 / 60, land);
    expect(Math.hypot(f.x, f.z - 4)).toBeGreaterThan(1.1);
    expect(Math.hypot(f.x, f.z - 4)).toBeLessThan(1.6);
  });
  it("rentrent chez eux s'ils s'éloignent trop, et ne vont pas dans l'eau", () => {
    const f = Object.assign(newFoe({ x: 0, z: 0 }), { x: 9, move: "idle" as const });
    for (let i = 0; i < 120; i++) stepFoe(f, { x: 12, z: 0 }, 1 / 60, land);
    expect(f.x).toBeLessThan(9);
    const wet = newFoe({ x: 0, z: 0 });
    for (let i = 0; i < 300; i++) stepFoe(wet, { x: 0, z: 4 }, 1 / 60, { ...land, ground: flat({ floor: (_x, z) => (z > 1 ? -3 : 0) }) });
    expect(wet.z).toBeLessThanOrEqual(1);
  });
  it("s'évaporent après deux coups devant le héros, puis reviennent", () => {
    const front = newFoe({ x: 0, z: 1 }), back = newFoe({ x: 0, z: -1.5 }), hero = { x: 0, z: 0, heading: 0 };
    expect(strike([front, back], hero, flat())).toEqual([front]);
    expect(front).toMatchObject({ hp: FOE_HP - 1, move: "hurt" });
    strike([front], hero, flat());
    expect(awake(front)).toBe(false);
    expect(strike([front], hero, flat())).toEqual([]);
    stepFoe(front, far, 1, land);
    expect(awake(front)).toBe(false);
    stepFoe(front, far, REST, land);
    expect(front).toMatchObject({ hp: FOE_HP, x: 0, z: 1, move: "enter" });
  });
});

describe("trouvailles du jour", () => {
  it("restent sur l'appareil jusqu'au lendemain", () => {
    saveFound({ day: "2026-12-23", gems: [1], chests: [] });
    expect(readFound("2026-12-23").gems).toEqual([1]);
    expect(readFound("2026-12-24")).toEqual({ day: "2026-12-24", gems: [], chests: [] });
    localStorage.setItem("oe.kid.found", "{cassé");
    expect(readFound("2026-12-23").gems).toEqual([]);
    expect(dayOf(new Date(2026, 11, 3))).toBe("2026-12-3");
  });
});

describe("partie", () => {
  const camera = new PerspectiveCamera(46, 1.6, 0.1, 200);
  const play = (game: Adventure, frames: number) => { for (let i = 0; i < frames; i++) game.update(1 / 60, camera); };
  /** Pose le héros ailleurs sans marcher. */
  const drop = (game: Adventure, x: number, z: number) => Object.assign(game.at, { x, z, y: ground.floor(x, z) });
  it("annonce le score et suit le héros, qui avance quand on pousse la manette", () => {
    const game = new Adventure(ground, "j1");
    expect(hudNow()).toMatchObject({ status: "ready", gems: 0, gemsMax: GEM_COUNT, chestsMax: CHESTS.length, door: null });
    play(game, 30);
    const before = { ...game.at };
    pad.y = 1;
    play(game, 40);
    expect(game.at.z).toBeLessThan(before.z - 1.5);
    expect(Math.hypot(camera.position.x - game.at.x, camera.position.z - game.at.z)).toBeLessThan(8);
    pad.turn = 1;
    pad.tilt = 0.2;
    play(game, 1);
    expect(pad.turn).toBe(0);
  });
  it("change de modèle quand l'enfant change de héros", () => {
    const game = new Adventure(ground, "j2"), spot = game.root.children[0];
    setAvatar({ kind: "wizard", stage: 2 });
    play(game, 1);
    const model = spot?.children[0];
    play(game, 1);
    expect(spot?.children[0]).toBe(model);
    setAvatar({ kind: "fairy", stage: 2 });
    play(game, 1);
    expect(spot?.children).toHaveLength(1);
    expect(spot?.children[0]).not.toBe(model);
  });
  it("ramasse, ouvre, chasse, et fête la vallée vidée une fois pour la journée", () => {
    const heard: Cue[] = [], off = onCue((c) => heard.push(c)), game = new Adventure(ground, "j3");
    const lair = LAIRS[0] as (typeof LAIRS)[0];
    drop(game, lair.x, lair.z);
    play(game, 60);
    for (let i = 0; i < 40 && hudNow().pops === 0; i++) { pad.hit = true; play(game, 24); }
    expect(hudNow().pops).toBeGreaterThan(0);
    for (const g of gemSpots(ground)) { drop(game, g.x, g.z); pad.jump = true; play(game, 60); }
    expect(hudNow().gems).toBe(GEM_COUNT);
    for (const c of CHESTS) { drop(game, c.x + 0.9, c.z); play(game, 3); }
    expect(hudNow().chests).toBe(CHESTS.length);
    expect(new Set(heard)).toEqual(new Set(["swing", "hit", "pop", "gem", "jump", "land", "chest", "all"]));
    off();
    cue("gem");
    expect(heard.filter((c) => c === "all")).toHaveLength(1);
    const door = DOORS[1] as (typeof DOORS)[1];
    drop(game, door.x, door.z);
    play(game, 1);
    expect(hudNow().door).toBe("shop");
    void new Adventure(ground, "j3");
    expect(hudNow().gems).toBe(GEM_COUNT);
    void new Adventure(ground, "j4");
    expect(hudNow().gems).toBe(0);
  });
  it("part du bon endroit", () => {
    expect(new Adventure(ground, "j5").at).toMatchObject(START);
  });
});
