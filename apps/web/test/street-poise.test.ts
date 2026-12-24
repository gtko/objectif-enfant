import { AnimationClip, Bone, Group, MeshBasicMaterial, Quaternion, QuaternionKeyframeTrack, Vector3 } from "three/webgpu";
import { describe, expect, it } from "vitest";
import { castActor } from "../src/ui/street/actor";
import { choreOf } from "../src/ui/street/chores";
import { castPoise, gazeOf, glance, tiltOf } from "../src/ui/street/poise";

const here = { x: 0, z: 0 };
/** Direction du regard, en radians, d'après l'os de la tête. */
const facingOf = (root: Group): number => { root.updateMatrixWorld(true); const to = new Vector3(0, 0, 1).applyQuaternion((root.getObjectByName("Head") as Bone).getWorldQuaternion(new Quaternion())); return Math.atan2(to.x, to.z); };
function doll(): Group {
  const neck = new Bone(), head = new Bone(), model = new Group();
  neck.name = "neck_01";
  head.name = "Head";
  neck.rotation.x = 0.4;
  head.rotation.x = -0.4;
  model.add(neck.add(head));
  return model;
}

describe("regard", () => {
  it("se tourne vers ce qui est proche et devant, jamais derrière ni trop loin", () => {
    expect(gazeOf(here, 0, { x: 2, z: 2 })).toBeCloseTo(Math.PI / 4);
    expect(gazeOf(here, 0, { x: -3, z: 0.1 })).toBeCloseTo(-1.1);
    expect([gazeOf(here, 0, { x: 0.1, z: -2 }), gazeOf(here, 0, { x: 0, z: 20 }), gazeOf(here, 0, null), gazeOf(here, 0, here)]).toEqual([0, 0, 0, 0]);
  });
  it("jette des coups d'œil des deux côtés, entrecoupés de repos", () => {
    const seen = Array.from({ length: 400 }, (_, i) => glance(i * 0.5, 0.3));
    expect(Math.max(...seen)).toBeGreaterThan(0.2);
    expect(Math.min(...seen)).toBeLessThan(-0.2);
    expect(seen.filter((v) => v === 0).length).toBeGreaterThan(80);
  });
  it("tourne vraiment la tête, sans s'emballer d'une image à l'autre", () => {
    const body = doll(), poise = castPoise(body);
    for (let i = 0; i < 120; i++) { poise.release(); poise.apply(0.8, 1 / 30); }
    expect(facingOf(body)).toBeCloseTo(0.8, 1);
    poise.release();
    expect(facingOf(body)).toBeCloseTo(0);
  });
});

describe("élan", () => {
  it("penche dans le virage et vers l'avant au départ, avec mesure", () => {
    expect(tiltOf({ speed: 4, turn: 2, push: 5 })).toEqual({ roll: expect.closeTo(-0.088), pitch: expect.closeTo(0.035) });
    expect(tiltOf({ speed: 12, turn: -30, push: -90 })).toEqual({ roll: 0.15, pitch: -0.07 });
  });
  it("un personnage qui démarre se penche, puis se redresse à allure régulière", () => {
    const still = new AnimationClip("Idle_Loop", 1, [new QuaternionKeyframeTrack("Head.quaternion", [0, 1], [0, 0, 0, 1, 0, 0, 0, 1])]), actor = castActor(doll(), [still], () => new MeshBasicMaterial(), { size: 1, head: 1 }), sway = actor.root.children[0];
    actor.play("Idle_Loop");
    actor.gaze({ x: 2, z: 2 });
    actor.update(0);
    for (let i = 0; i < 60; i++) actor.update(1 / 30);
    expect(facingOf(actor.root)).toBeGreaterThan(0.5);
    let z = 0, most = 0;
    for (let i = 0; i < 90; i++) { z += Math.min(4, i * 0.4) / 30; actor.place(0, 0, z, 0); actor.update(1 / 30); most = Math.max(most, sway?.rotation.x ?? 0); }
    expect(most).toBeGreaterThan(0.025);
    expect(Math.abs(sway?.rotation.x ?? 1)).toBeLessThan(0.01);
  });
});

describe("occupations", () => {
  const over = (folk: Parameters<typeof choreOf>[0]): Set<string> => new Set(Array.from({ length: 12 }, (_, i) => choreOf(folk, i * 6, false)));
  it("chacun alterne ses gestes, et un habitant sans métier alterne repos et travail", () => {
    expect(over({ id: "gardener", move: "Idle_Loop" })).toEqual(new Set(["Fixing_Kneeling", "Idle_Loop"]));
    expect(over({ id: "olga", move: "Idle_Loop" })).toEqual(new Set(["Interact", "Idle_Loop"]));
    expect(over({ id: "idris", move: "Interact" })).toEqual(new Set(["Interact"]));
  });
  it("on pose tout pour accueillir le héros ; les enfants sautent de joie", () => {
    expect(choreOf({ id: "smith", move: "Interact" }, 0, true)).toBe("Idle_Loop");
    expect(choreOf({ id: "nino", move: "Idle_Loop", pace: 2 }, 0, true)).toBe("Dance_Loop");
  });
});
