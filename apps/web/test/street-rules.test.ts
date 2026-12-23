import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Layout } from "../src/ui/street/assets";
import { folkOf, nearest, stroll } from "../src/ui/street/crowd";
import { boxOf, floorAt, indoors, pushOut, reachOf, type Spot, stepTo, toLocal, toWorld, type Town, walkable } from "../src/ui/street/ground";
import { DEPART, EYE, motionOf, RUN, type Runner, shotOf, stepEye, stepRunner } from "../src/ui/street/hero";
import { resetStreet, streetNow, tell } from "../src/ui/street/link";
import { answer, type Choice, choicesFor, START, talk } from "../src/ui/street/story";

const layout = JSON.parse(readFileSync(new URL("../public/rue/layout.json", import.meta.url), "utf8")) as Layout;
const [bx, bz, deg] = layout.bakery;
const town: Town = { boxes: layout.solids.map(boxOf), bakery: { x: bx, z: bz, turn: (deg * Math.PI) / 180 } };
const empty: Town = { ...town, boxes: [] };
const still = { x: 0, y: 0, jump: false, yaw: 0 };

/** Marche tout droit vers un point ; rend l'endroit atteint. */
function walkTo(from: Spot, to: Spot): Spot {
  let p = from;
  for (let i = 0; i < 600 && Math.hypot(to.x - p.x, to.z - p.z) > 0.15; i++) {
    const d = Math.hypot(to.x - p.x, to.z - p.z);
    p = stepTo(town, p, ((to.x - p.x) / d) * 0.07, ((to.z - p.z) / d) * 0.07);
  }
  return p;
}

describe("sol de la rue", () => {
  it("les repères tournés font l'aller-retour", () => {
    const back = toWorld(town.bakery, toLocal(town.bakery, { x: 1, z: 2 }));
    expect(back.x).toBeCloseTo(1);
    expect(back.z).toBeCloseTo(2);
  });
  it("on va du départ jusque devant le comptoir en passant par la porte", () => {
    const door = toWorld(town.bakery, { x: 1, z: 5.5 }), counter = toWorld(town.bakery, { x: 1, z: 1.6 });
    const inside = walkTo(walkTo(DEPART.at, door), counter);
    expect(Math.hypot(inside.x - counter.x, inside.z - counter.z)).toBeLessThan(0.2);
    expect(indoors(town, inside)).toBe(true);
    expect(floorAt(town, inside)).toBe(0.04);
  });
  it("on descend la rue jusqu'à la place", () => {
    const plaza = walkTo(DEPART.at, { x: 0, z: -18 });
    expect(plaza.z).toBeLessThan(-17.8);
  });
  it("les murs, la fontaine et la porte de la ville arrêtent le héros", () => {
    expect(walkable(town, { x: 9, z: 0 })).toBe(false);
    expect(walkable(town, { x: 0, z: 26 })).toBe(false);
    expect(Math.hypot(walkTo({ x: 0, z: -18 }, { x: 0, z: -24 }).x, walkTo({ x: 0, z: -18 }, { x: 0, z: -24 }).z + 24)).toBeGreaterThan(2);
    expect(pushOut([boxOf([0, 0, 1, 1, 0])], { x: 0.1, z: 0.9 })).toEqual({ x: 0.1, z: 1.3 });
    expect(pushOut([boxOf([0, 0, 1, 1, 0])], { x: 0.9, z: 0 }).x).toBeCloseTo(1.3);
    expect(stepTo(empty, { x: 5.3, z: 21 }, 0.2, 0)).toEqual({ x: 5.3, z: 21 });
  });
  it("le trottoir est plus haut que la rue", () => {
    expect(floorAt(town, { x: 5.2, z: 0 })).toBeGreaterThan(floorAt(town, { x: 0, z: 0 }));
  });
  it("la caméra ne traverse pas les murs", () => {
    expect(reachOf(town, { x: 0, z: 10 }, 0, 4)).toBeCloseTo(4, 0);
    expect(reachOf(town, { x: 4.6, z: 10 }, Math.PI / 2, 4)).toBeLessThan(1.2);
    expect(reachOf(town, { x: bx, z: bz }, 0, 9)).toBeLessThan(3.8);
  });
});

describe("héros et caméra", () => {
  const run = (r: Runner, push: Parameters<typeof stepRunner>[2], n: number): Runner => Array.from({ length: n }).reduce<Runner>((s) => stepRunner(empty, s, push, 1 / 60), r);
  it("avance à l'opposé de la caméra, et le côté droit reste à droite", () => {
    const ahead = run({ ...DEPART, at: { x: 0, z: 10 } }, { ...still, y: 1 }, 60), right = run({ ...DEPART, at: { x: 0, z: 10 } }, { ...still, x: 1 }, 40);
    expect(ahead.at.z).toBeLessThan(8);
    expect(ahead.speed).toBeCloseTo(RUN, 1);
    expect(right.at.x).toBeGreaterThan(1);
  });
  it("saute puis retombe au sol", () => {
    const up = stepRunner(empty, DEPART, { ...still, jump: true }, 1 / 60);
    expect(up.grounded).toBe(false);
    expect(motionOf(run(up, still, 5)).name).toBe("Jump_Loop");
    expect(run(up, still, 90)).toMatchObject({ y: 0, grounded: true });
  });
  it("choisit repos, marche ou course", () => {
    expect(motionOf(DEPART).name).toBe("Idle_Loop");
    expect(motionOf({ ...DEPART, speed: 1 }).name).toBe("Walk_Loop");
    expect(motionOf({ ...DEPART, speed: 4 }).name).toBe("Jog_Fwd_Loop");
  });
  it("la caméra obéit au doigt, sinon se replace derrière", () => {
    expect(stepEye(town, EYE, DEPART, { turn: 0.5, tilt: 5, dt: 0.016 })).toMatchObject({ yaw: EYE.yaw - 0.5, tilt: 0.95 });
    const eye = stepEye(town, { ...EYE, yaw: 1 }, { ...DEPART, speed: 4 }, { turn: 0, tilt: 0, dt: 0.5 });
    expect(eye.yaw).toBeLessThan(1);
    const shot = shotOf(EYE, DEPART);
    expect(shot.z).toBeGreaterThan(DEPART.at.z);
    expect(shot.y).toBeGreaterThan(shot.lookY);
  });
});

describe("habitants", () => {
  const folks = folkOf(town), passer = folks.find((f) => f.path) ?? folks[0]!, far = { x: 0, z: 100 };
  it("chacun commence à un endroit libre, et suit son chemin en boucle", () => {
    for (const f of folks) for (const p of f.path ?? []) expect(walkable(town, p)).toBe(true);
    let walk = { at: passer.at, heading: 0, next: 0 };
    const seen = new Set<number>();
    for (let i = 0; i < 4000; i++) { const s = stroll(passer, walk, far, 0.03); walk = s.walk; seen.add(walk.next); expect(s.moving).toBe(true); }
    expect(seen.size).toBe(passer.path?.length);
  });
  it("s'arrête et regarde le héros tout proche", () => {
    const { walk, moving } = stroll(passer, { at: { x: 0, z: 0 }, heading: 0, next: 0 }, { x: 1, z: 0 }, 1);
    expect(moving).toBe(false);
    expect(walk.heading).toBeCloseTo(Math.PI / 2);
  });
  it("le marchand immobile se tourne vers le client puis reprend sa place", () => {
    const seller = folks.find((f) => f.id === "seller") ?? folks[0]!, start = { at: { x: 0, z: 0 }, heading: 0, next: 0 };
    expect(stroll(seller, start, { x: 2, z: 0 }, 1).walk.heading).toBeCloseTo(Math.PI / 2);
    expect(stroll(seller, start, far, 1).walk.heading).toBeCloseTo(seller.heading);
  });
  it("propose de parler au plus proche seulement", () => {
    expect(nearest([{ id: "a", at: { x: 2, z: 0 } }, { id: "b", at: { x: 1, z: 0 } }], { x: 0, z: 0 })).toBe("b");
    expect(nearest(folks, far)).toBeNull();
  });
});

describe("mission du pain", () => {
  const right: Choice = { label: "12", right: true };
  it("propose trois nombres dont un seul est bon", () => {
    for (const sum of [{ a: 7, b: 5 }, { a: 6, b: 5 }, { a: 4, b: 4 }]) expect(choicesFor(sum).filter((c) => c.right)).toEqual([{ label: String(sum.a + sum.b), right: true }]);
  });
  it("compter, livrer, réussir", () => {
    expect(talk(START, "baker").line.choices).toHaveLength(3);
    expect(answer(START, { label: "13", right: false })).toMatchObject({ story: { step: "count" } });
    const { story } = answer(START, right);
    expect(story.step).toBe("deliver");
    expect(talk(story, "baker").line.text).toContain("Capucine");
    const end = talk(story, "seller").story;
    expect(end.step).toBe("done");
    expect(talk(end, "baker").line.choices).toBeUndefined();
    expect(answer(end, right).story).toBe(end);
    expect(talk(end, "inconnu").line).toEqual({ who: "inconnu", text: "Bonjour !" });
  });
  it("l'état de l'écran se remet à zéro", () => {
    tell({ near: "baker", fps: 40 });
    expect(streetNow()).toMatchObject({ near: "baker", fps: 40 });
    resetStreet();
    expect(streetNow()).toMatchObject({ near: null, status: "loading" });
  });
});
