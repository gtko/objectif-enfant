import { Bone, Group, Vector3 } from "three/webgpu";
import { describe, expect, it } from "vitest";
import { bendTo, skeletonOf } from "../src/ui/street/bestiaire/bones";
import { dustOf, starsOf } from "../src/ui/street/bestiaire/dust";
import { rest } from "../src/ui/street/bestiaire/motion";
import { type Beast, spawnBoss, spawnHerd } from "../src/ui/street/bestiaire/rules";
import type { Sheet } from "../src/ui/street/bestiaire/sheet";
import { type Boss, bossOf, type SpeciesId } from "../src/ui/street/bestiaire/species";

const bone = (name: string, [x, y, z]: [number, number, number], ...children: Bone[]): Bone => { const made = new Bone(); made.name = name; made.position.set(x, y, z); for (const child of children) made.add(child); return made; };
/** Un corps sur une patte, avec un œil, une bouche et une queue. */
const body = (): Group => new Group().add(bone("bete-body", [0, 0.6, 0], bone("bete-leg-l", [0.2, 0, 0], bone("bete-leg-l2", [0, -0.25, 0.08], bone("bete-leg-l3", [0, -0.27, -0.08]))), bone("bete-eye-l", [0.1, 0.3, 0.2]), bone("bete-mouth", [0, 0.2, 0.2]), bone("bete-tail", [0, 0, -0.3]))) as Group;
function bent(sheet: Sheet, motion = rest(0)) {
  const top = body(), bones = skeletonOf(top, "bete");
  bendTo(bones, sheet, motion, { top, step: "two" });
  top.updateMatrixWorld(true);
  return { bones, node: (name: string) => top.getObjectByName(`bete-${name}`) as Bone, foot: () => (top.getObjectByName("bete-leg-l3") as Bone).getWorldPosition(new Vector3()) };
}

describe("squelette", () => {
  it("lit les os, les pattes et la hauteur des hanches", () => {
    const { joints, legs, build } = bent({}).bones;
    expect([...joints.keys()]).toContain("leg-l3");
    expect(legs).toHaveLength(1);
    expect(build.hip).toBeCloseTo(0.6);
    expect(joints.get("leg-l3")?.at.y).toBeCloseTo(0.08);
  });
  it("le pied reste à sa place et à plat quand le corps bouge, se penche ou monte trop haut", () => {
    const home = bent({}).foot();
    for (const sheet of [{ move: [0, -0.15, 0.1] }, { body: [0.3, 0.2, 0.1] }, { move: [0, 0.2, 0] }] as Sheet[]) {
      const { foot, node } = bent(sheet), up = new Vector3(0, 1, 0).transformDirection(node("leg-l3").matrixWorld);
      expect(foot().distanceTo(home)).toBeLessThan(1e-5);
      expect(up.y).toBeGreaterThan(0.999);
    }
    expect(bent({ "paw-l": [0, 0.2, 0.1] }).foot().toArray().map((n) => +n.toFixed(4))).toEqual([0.2, 0.28, 0.1]);
  });
  it("le genou plie du bon côté, les yeux se ferment, la bouche s'ouvre", () => {
    const { node } = bent({ move: [0, -0.2, 0], face: [1, 1, 0] });
    expect(node("leg-l2").getWorldPosition(new Vector3()).z).toBeGreaterThan(0.1);
    expect(node("eye-l").scale.y).toBeLessThan(0.2);
    expect(node("mouth").scale.y).toBeGreaterThan(1.5);
  });
  it("la queue traîne derrière quand la bête tourne", () => {
    const calm = rest(0), lags = calm.lags.map((lag) => ({ ...lag, yaw: { at: -0.4, speed: 0 } }));
    expect(bent({}, { ...calm, lags }).node("tail").rotation.y).toBeLessThan(-0.2);
  });
});

describe("poussière et étoiles", () => {
  const arena = { x: 0, z: 0, r: 10, boxes: [], floor: () => 0 }, one = (id: SpeciesId, more: Partial<Beast>): Beast => ({ ...(spawnHerd(arena, id, 1)[0] as Beast), ...more });
  const count = (b: Beast, mode: Beast["mode"], t: number): number => dustOf(b, { mode, t }, 1).length;
  it("à la chute, au départ, à l'atterrissage, sous la charge et au coup des plus lourds", () => {
    expect([count(one("boar", { mode: "gone", t: 0.42 }), "gone", 0.38), count(one("boar", { mode: "gone", t: 0.96 }), "gone", 0.94), count(one("boar", { mode: "gone", t: 0.7 }), "gone", 0.68)]).toEqual([6, 14, 0]);
    expect([count(one("crapaud", { mode: "daze", t: 0 }), "rush", 0), count(one("crapaud", { mode: "daze", t: 0.1 }), "daze", 0)]).toEqual([7, 0]);
    expect([count(one("loup", { mode: "rush", t: 0.1 }), "rush", 0.08), count(one("loup", { mode: "rush", t: 0.12 }), "rush", 0.1), count(one("loup", { mode: "chase" }), "chase", 0)]).toEqual([1, 0, 0]);
    const slam = { mode: "rush", t: 0.17 } as const;
    expect([count(one("golem", slam), "rush", 0.15), count(one("taupe", slam), "rush", 0.15), count({ ...spawnBoss(arena, bossOf("geant-glace") as Boss), ...slam }, "rush", 0.15)]).toEqual([9, 0, 9]);
  });
  it("les étoiles disent quand frapper ; jamais sur un animal ni sur une gelée", () => {
    expect([starsOf(one("golem", { mode: "daze", t: 0.8 })), starsOf(one("golem", { mode: "daze", t: 0 })), starsOf(one("cerf", { mode: "daze", t: 0.8 })), starsOf(one("slime", { mode: "daze", t: 0.1 })), starsOf(one("golem", { mode: "chase", t: 0.8 }))]).toEqual([1, 0, 0, 0, 0]);
  });
});
