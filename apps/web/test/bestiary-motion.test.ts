import { describe, expect, it } from "vitest";
import { actOf, play } from "../src/ui/street/bestiaire/acts";
import { cadence, dutyOf, footOf, paceOf, startOf, type Step } from "../src/ui/street/bestiaire/gait";
import { ease, follow, keyed, type Motion, rest, settle, spring } from "../src/ui/street/bestiaire/motion";
import { fadeOf, POOF, poseOf, stageOf, stepOf } from "../src/ui/street/bestiaire/pose";
import { ring } from "../src/ui/street/bestiaire/puffs";
import { type Beast, type Mode, spawnBoss, spawnHerd } from "../src/ui/street/bestiaire/rules";
import { between, pair, put, type Sheet } from "../src/ui/street/bestiaire/sheet";
import { bossOf, type Boss, IDS, type SpeciesId, speciesOf } from "../src/ui/street/bestiaire/species";

const arena = { x: 0, z: 0, r: 10, boxes: [], floor: () => 0 };
const one = (id: SpeciesId, more: Partial<Beast> = {}): Beast => ({ ...(spawnHerd(arena, id, 1)[0] as Beast), ...more });
const chief = (id: string, more: Partial<Beast> = {}): Beast => ({ ...spawnBoss(arena, bossOf(id) as Boss), ...more });
const walking = (speed: number, more: Partial<Motion> = {}): Motion => ({ ...rest(1), speed, clock: 1, ...more });
const build = (model: string) => ({ hip: 0.5, girth: 0.3, model });
const pose = (b: Beast, m = walking(0), model: string = b.id): Sheet => poseOf(b, m, build(model));

describe("pas", () => {
  it("un pied posé ne glisse pas : il recule juste autant que le corps avance", () => {
    for (const [kind, name, hip] of [["four", "fl", 0.5], ["crawl", "br", 0.3], ["two", "l", 0.5], ["many", "l2", 0.4]] as const) for (const speed of [0.6, 1.8, -0.6]) {
      const paw = { name, x: 0.2, z: 0.3 }, rate = cadence(kind, hip, speed), duty = dutyOf(kind, paceOf(speed, hip)), landing = -startOf(kind, name, paceOf(speed, hip)) + 1;
      const ground = [0.1, 0.5, 0.9].map((k) => { const phase = landing + k * duty, foot = footOf(kind, paw, { phase, speed, spin: 0, hip }); expect(foot.y).toBe(0); return foot.z + (speed * (phase - landing)) / rate; });
      expect(Math.max(...ground) - Math.min(...ground)).toBeLessThan(0.01);
    }
  });
  it("marche, trot puis galop ; le crocodile ne galope jamais", () => {
    expect(paceOf(0.4, 0.5)).toBe(0);
    expect(paceOf(2.5, 0.5)).toBe(1);
    expect(paceOf(9, 0.5)).toBe(2);
    expect(startOf("four", "fr", 2)).toBeCloseTo(0.62);
    expect(startOf("crawl", "fr", 2)).toBe(1);
    expect(startOf("hop", "bl", 1)).toBe(0);
    expect(startOf("four", "?", 1) + startOf("hop", "?", 1)).toBe(0);
    expect(startOf("many", "l1", 0)).not.toBeCloseTo(startOf("many", "r1", 0));
    expect(cadence("four", 0.5, 9)).toBeGreaterThan(cadence("four", 0.5, 1));
  });
  it("à l'arrêt les pieds restent en place ; en tournant sur place, ils se lèvent", () => {
    const paw = { name: "fl", x: 0.2, z: 0.4 }, lifted = (spin: number): number => Math.max(...[0, 0.2, 0.4, 0.6, 0.8].map((phase) => footOf("four", paw, { phase, speed: 0, spin, hip: 0.5 }).y));
    expect(footOf("four", paw, { phase: 0.3, speed: 0, spin: 0, hip: 0.5 })).toEqual({ x: 0, y: 0, z: 0, tip: 0 });
    expect(lifted(3)).toBeGreaterThan(0.03);
  });
});

describe("mouvement observé", () => {
  it("retrouve la vitesse d'après la place, et ignore une remise en place", () => {
    let m = rest(1), b = one("boar", { heading: 0, at: { x: 0, z: 0 } });
    const seen = { dt: 0.02, size: 1, cadence: () => 1 };
    for (let i = 0; i < 60; i++) { b = { ...b, at: { x: 0, z: b.at.z + 0.04 } }; m = follow(m, b, seen); }
    expect(m.speed).toBeCloseTo(2, 1);
    expect(follow(m, { ...b, at: { x: 0, z: 90 } }, seen).speed).toBeCloseTo(m.speed);
    expect(follow(m, b, { ...seen, dt: 0 }).phase).toBe(m.phase);
    const turned = follow(m, { ...b, heading: 0.2 }, seen);
    expect(turned.spin).toBeGreaterThan(0);
    expect(turned.lags[0]?.yaw.speed).toBeLessThan(0);
  });
  it("les repères, les fondus et les ressorts arrivent où il faut", () => {
    expect([keyed(-1, [[0, 2], [1, 4]]), keyed(0.5, [[0, 2], [1, 4]]), keyed(9, [[0, 2], [1, 4]]), keyed(1, [])]).toEqual([2, 3, 4, 0]);
    expect(ease(0.5)).toBe(0.5);
    expect(settle(0, 1, 50)).toBeCloseTo(1);
    let s = { at: 0, speed: 0 }, top = 0;
    for (let i = 0; i < 200; i++) { s = spring(s, 1, 80, 0.016); top = Math.max(top, s.at); }
    expect(s.at).toBeCloseTo(1);
    expect(top).toBeGreaterThan(1.02);
  });
  it("les couches d'une pose s'ajoutent, en miroir des deux côtés", () => {
    const s: Sheet = {};
    pair(s, "arm-*2", [1, 2, 3]);
    put(s, "arm-l2", [1, 0, 0]);
    expect(s).toEqual({ "arm-l2": [2, 2, 3], "arm-r2": [1, -2, -3] });
    expect(between({ head: [2, 0, 0] }, { tail: [0, 4, 0] }, 0.5)).toEqual({ head: [1, 0, 0], tail: [0, 2, 0] });
    expect(between({}, s, 1)).toBe(s);
  });
});

describe("poses", () => {
  const modes: readonly Mode[] = ["roam", "chase", "aim", "rush", "daze", "flee", "home", "gone"];
  it("toujours des nombres justes, jamais un corps écrasé", () => {
    for (const id of IDS) for (const mode of modes) for (const t of [0, 0.2, 0.7, 2.5]) for (const speed of [0, 1, 7]) {
      const made = pose(one(id, { mode, t, sore: t / 3 }), walking(speed, { phase: t, clock: t * 9, spin: t }));
      expect(Object.values(made).flat().every((n) => Number.isFinite(n) && Math.abs(n) < 7), `${id} ${mode}`).toBe(true);
      expect(1 + (made.shape?.[0] ?? 0)).toBeGreaterThan(0.15);
    }
  });
  it("chaque monstre a son attaque, qui part de zéro et y revient ; les animaux n'en ont pas", () => {
    for (const id of IDS) expect(actOf(id) === undefined, id).toBe(speciesOf(id).animal);
    for (const id of [...IDS, "geant", "roi"]) for (const at of [0, 3]) {
      const s: Sheet = {}, act = actOf(id);
      if (!act) continue;
      play(act, s, at, 1);
      for (const [name, turn] of Object.entries(s)) for (const n of turn) expect(Math.abs(Math.sin(n)), `${id} ${name}`).toBeLessThan(1e-6);
    }
  });
  it("le golem lève les bras puis les abat ; le temps de l'attaque va de 0 à 3", () => {
    const arm = (mode: Mode, t: number): number => pose(one("golem", { mode, t })) ["arm-l"]?.[0] ?? 0;
    expect(arm("aim", 0.78)).toBeLessThan(-2.5);
    expect(arm("rush", 0.3)).toBeGreaterThan(-1.2);
    expect([stageOf(one("golem", { mode: "aim", t: 0.4 })), stageOf(one("golem", { mode: "rush", t: 9 })), stageOf(one("golem", { mode: "daze", t: 9 })), stageOf(one("golem")), stageOf(one("cerf", { mode: "daze" }))]).toEqual([0.5, 2, 3, null, null]);
  });
  it("au galop le dos plie, au repos l'animal finit par brouter", () => {
    const back = [0, 0.25, 0.5, 0.75].map((phase) => pose(one("cerf", { mode: "flee" }), walking(7, { phase })).hips?.[0] ?? 0), neck = Array.from({ length: 40 }, (_, i) => pose(one("cerf"), walking(0, { clock: i })).neck?.[0] ?? 0);
    expect(Math.max(...back) - Math.min(...back)).toBeGreaterThan(0.4);
    expect(Math.max(...neck)).toBeGreaterThan(1);
    expect(Math.min(...neck)).toBeLessThan(0.1);
  });
  it("vaincue, elle bascule puis rapetisse ; la gelée s'aplatit et le roi s'incline", () => {
    expect(Math.abs(pose(one("boar", { mode: "gone", t: 0.7 })).whole?.[1] ?? 0)).toBeCloseTo(1.5);
    expect(pose(one("boar", { mode: "gone", t: POOF + 0.3 })).shape?.[2]).toBe(-1);
    expect(pose(one("slime", { mode: "gone", t: 0.7 })).shape?.[0]).toBeLessThan(-0.6);
    expect(pose(chief("roi-oublie", { mode: "gone", t: 0.7 }), walking(0), "roi").head?.[0]).toBeGreaterThan(0.3);
  });
  it("le roi oublié flotte, même si ses règles sont celles du feu follet ; le dragon vole en plein ciel", () => {
    expect(pose(chief("roi-oublie"), walking(0), "roi").whole?.[0]).toBeGreaterThan(0);
    expect(pose(one("dragonnet", { y: 13 })).body?.[0]).toBeGreaterThan(0.9);
  });
  it("chaque bête a sa façon de poser les pieds, et l'attaque part sans attendre", () => {
    const kinds: [SpeciesId, Step][] = [["croco", "crawl"], ["loup", "four"], ["lapin", "hop"], ["crabe", "many"], ["golem", "two"]];
    for (const [id, step] of kinds) expect(stepOf(speciesOf(id).gait, id)).toBe(step);
    expect(fadeOf("rush")).toBeLessThan(fadeOf("chase"));
  });
  it("la poussière part en couronne, toujours la même pour la même graine", () => {
    const puffs = ring({ x: 1, y: 0, z: 2 }, 6, { size: 0.1, push: 1, seed: 4 });
    expect(puffs).toHaveLength(6);
    expect(puffs).toEqual(ring({ x: 1, y: 0, z: 2 }, 6, { size: 0.1, push: 1, seed: 4 }));
    expect(new Set(puffs.map((p) => Math.sign(p.dx))).size).toBe(2);
  });
});
