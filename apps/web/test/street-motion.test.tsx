import { AnimationClip, Bone, Group, type Mesh, MeshBasicMaterial, NumberKeyframeTrack } from "three/webgpu";
import { describe, expect, it } from "vitest";
import { castActor, halfOf } from "../src/ui/street/actor";
import { ember, FIERY, fireParts, flame, spark } from "../src/ui/street/fire";

const slide = (name: string, to: number): AnimationClip => new AnimationClip(name, 1, ["thigh_l", "hand_r"].map((bone) => new NumberKeyframeTrack(`${bone}.position[x]`, [0, 1], [0, to])));
function puppet() {
  const model = new Group();
  for (const name of ["thigh_l", "hand_r"]) { const bone = new Bone(); bone.name = name; model.add(bone); }
  const actor = castActor(model, [slide("Walk_Loop", 1), slide("Idle_Loop", 0), slide("Harvest", 10)], () => new MeshBasicMaterial(), { size: 1, head: 1 });
  const at = (name: string): number => actor.root.getObjectByName(name)?.position.x ?? Number.NaN;
  return { actor, thigh: () => at("thigh_l"), hand: () => at("hand_r") };
}

describe("un geste en marchant", () => {
  it("coupe un mouvement à la taille, une seule fois", () => {
    const clip = slide("Walk_Loop", 1);
    expect(halfOf(clip, "legs").tracks.map((t) => t.name)).toEqual(["thigh_l.position[x]"]);
    expect(halfOf(clip, "chest").tracks.map((t) => t.name)).toEqual(["hand_r.position[x]"]);
    expect(halfOf(clip, "legs")).toBe(halfOf(clip, "legs"));
  });
  it("les jambes continuent de marcher pendant que la main cueille", () => {
    const { actor, thigh, hand } = puppet();
    actor.play("Walk_Loop");
    actor.update(0.2);
    actor.once("Harvest");
    actor.play("Walk_Loop");
    actor.update(0.3);
    expect(thigh()).toBeGreaterThan(0.3);
    expect(thigh()).toBeLessThan(0.7);
    expect(hand()).toBeGreaterThan(1.5);
  });
  it("à l'arrêt, tout le corps suit le geste, et repart si l'on marche", () => {
    const { actor, thigh } = puppet();
    actor.play("Idle_Loop");
    actor.update(0.3);
    actor.once("Harvest");
    actor.update(0.3);
    expect(thigh()).toBeGreaterThan(1.5);
    for (let i = 0; i < 4; i++) { actor.play("Walk_Loop"); actor.update(0.1); }
    expect(thigh()).toBeLessThan(1);
  });
});

describe("le feu", () => {
  it("a trois pièces posées au sol, gardées une fois pour toutes", () => {
    const parts = fireParts();
    expect(parts.map((p) => (p.material as Mesh["material"] & { name: string }).name)).toEqual([...FIERY]);
    expect(fireParts()).toBe(parts);
    const veil = parts[0]?.geometry;
    veil?.computeBoundingBox();
    expect(veil?.boundingBox?.min.y).toBeGreaterThan(-0.05);
    expect(veil?.boundingBox?.max.y).toBeLessThan(1.2);
  });
  it("flammes et étincelles sont transparentes, les braises non", () => {
    expect([flame(), ember(), spark()].map((m) => m.transparent)).toEqual([true, false, true]);
  });
});
