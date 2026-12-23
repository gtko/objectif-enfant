import { AnimationClip, Group, type InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, Scene, Vector3 } from "three/webgpu";
import { describe, expect, it } from "vitest";
import type { Who } from "../src/ui/street/assets";
import { boxOf, isClear, type Town } from "../src/ui/street/ground";
import { type Bird, openBirds, PECKERS } from "../src/ui/street/life/birds";
import { openLife } from "../src/ui/street/life/life";
import { castSwarm, type Mite, miteOf } from "../src/ui/street/life/mites";
import { setOut, townsfolk, travellers, wander } from "../src/ui/street/life/passers";
import { castWings } from "../src/ui/street/life/wings";
import { TOWNS } from "../src/ui/street/region/atlas";
import { footing } from "../src/ui/street/region/footing";
import { raiseLand } from "../src/ui/street/region/land";
import { Garden } from "../src/ui/street/region/sow";

const land = raiseLand(), town: Town = { boxes: [boxOf([0, -24, 2, 2, 0])], bakery: { x: -9.6, z: 8.4, turn: 1.53 }, wide: footing(land, new Garden(land)) };
const people = townsfolk(town), roads = travellers(town, land), far = { x: 9000, z: 9000 };
const copy = (birds: readonly Bird[]): Bird[] => birds.map((b) => ({ ...b }));

describe("les passants", () => {
  it("chaque ville a ses promeneurs, chaque route ses voyageurs, toujours sur un sol libre", () => {
    for (const site of TOWNS.slice(1)) expect(people.filter((p) => p.key.startsWith(`${site.id}-`)).length, site.id).toBeGreaterThan(0);
    expect(roads.length).toBeGreaterThan(8);
    for (const p of [...people, ...roads]) expect(p.path.every((s) => isClear(town, s)), p.key).toBe(true);
    expect(new Set([...people, ...roads].map((p) => p.key)).size).toBe(people.length + roads.length);
  });
  it("il marche, se repose au bout du chemin, puis fait demi-tour", () => {
    const one = { ...people[0]!, pace: 2, path: [{ x: 0, z: 0 }, { x: 0, z: 3 }, { x: 0, z: 6 }] };
    let stroll = setOut(one, 0), rested = false, turned = false;
    for (let i = 0; i < 400; i++) {
      const now = wander(one, stroll, far, 0.05);
      stroll = now.stroll;
      rested ||= !now.moving && stroll.rest > 0;
      turned ||= stroll.way === -1 && now.moving;
      expect(Math.abs(stroll.at.x) + Math.max(0, stroll.at.z - 6.5)).toBeLessThan(1);
    }
    expect([rested, turned]).toEqual([true, true]);
  });
  it("il s'arrête et regarde le héros qui s'approche", () => {
    const one = people[0]!, stroll = setOut(one, 0.5), hero = { x: stroll.at.x + 1, z: stroll.at.z };
    let now = wander(one, stroll, hero, 0.1);
    for (let i = 0; i < 40; i++) now = wander(one, now.stroll, hero, 0.1);
    expect([now.met, now.moving, now.stroll.at]).toEqual([true, false, stroll.at]);
    expect(Math.sin(now.stroll.heading)).toBeCloseTo(1, 1);
  });
});

describe("les oiseaux", () => {
  const field = { floor: () => 2, free: () => true, luck: () => 0 }, home = { x: 0, y: 2, z: 0 };
  it("la bande picore par terre, s'envole quand on approche, puis revient ailleurs", () => {
    const sky = openBirds(field);
    for (let i = 0; i < 30; i++) sky.step(home, true, 0.1);
    const calm = copy(sky.step(home, true, 0.1).birds).slice(0, PECKERS);
    expect(calm.every((b) => b.fly === 0 && b.size === 1 && b.y < 2.2)).toBe(true);
    const near = { x: 0, y: 2, z: 12 }, start = sky.step(near, true, 0.1);
    expect([start.gone, sky.step(near, true, 0.1).gone]).toEqual([true, false]);
    for (let i = 0; i < 20; i++) sky.step(near, true, 0.1);
    expect(copy(sky.step(near, true, 0.1).birds).slice(0, PECKERS).every((b) => b.fly === 1 && b.y > 4)).toBe(true);
    for (let i = 0; i < 50; i++) sky.step(near, true, 0.1);
    expect(sky.step(near, true, 0.1).birds[0]?.size).toBe(0);
    for (let i = 0; i < 100; i++) sky.step(near, true, 0.1);
    expect(sky.step(near, true, 0.1).birds[0]).toMatchObject({ size: 1, fly: 0 });
  });
  it("la nuit, le ciel est vide ; loin, la bande est oubliée ; sans place libre, elle ne se pose pas", () => {
    const sky = openBirds(field), stuck = openBirds({ ...field, free: () => false });
    for (let i = 0; i < 20; i++) { sky.step(home, true, 0.1); stuck.step(home, true, 0.1); }
    expect(sky.step(home, true, 0.1).birds.at(-1)?.size).toBeGreaterThan(1);
    expect(stuck.step(home, true, 0.1).birds[0]?.size).toBe(0);
    expect(sky.step({ ...far, y: 0 }, true, 0.1).birds[0]?.size).toBe(0);
    for (let i = 0; i < 20; i++) sky.step(home, true, 0.1);
    expect(sky.step(home, false, 0.1)).toMatchObject({ gone: true });
    expect(sky.step(home, false, 0.1).birds.at(-1)?.size).toBe(0);
  });
  it("les ailes suivent chaque oiseau", () => {
    const wings = castWings(2), at = new Matrix4(), bird: Bird = { x: 3, y: 1, z: 4, heading: 0, fly: 1, size: 1, peck: 0 };
    wings.show([bird, { ...bird, size: 0 }]);
    wings.root.getMatrixAt(0, at);
    expect(new Vector3().setFromMatrixPosition(at).x).toBeCloseTo(3);
    wings.root.getMatrixAt(1, at);
    expect(new Vector3().setFromMatrixScale(at).x).toBeLessThan(0.001);
  });
});

describe("l'air de chaque pays", () => {
  it("papillons, feuilles, sable et flocons le jour ; lucioles la nuit", () => {
    expect((["prairie", "foret", "marais", "desert", "montagne"] as const).map((b) => miteOf(b, false))).toEqual(["papillon", "feuille", "luciole", "sable", "flocon"]);
    expect(miteOf("desert", true)).toBe("luciole");
  });
  it("un essaim ne se dessine que s'il se voit", () => {
    for (const kind of ["papillon", "feuille", "luciole", "sable", "flocon"] satisfies Mite[]) {
      const swarm = castSwarm(kind);
      expect(swarm.root.visible).toBe(false);
      swarm.show(0.5, 3);
      expect(swarm.root.visible).toBe(true);
      swarm.show(0, 3);
      expect(swarm.root.visible).toBe(false);
    }
  });
});

it("autour du héros : des passants arrivent un par un, puis s'effacent quand il part", () => {
  const each = <V,>(make: () => V): Record<Who, V> => ({ boy: make(), girl: make(), baker: make(), seller: make(), walker: make(), smith: make() });
  const scene = new Scene(), site = TOWNS[3]!.at, hero = { ...site, y: land.height(site) }, life = openLife(scene, { town, land, assets: { people: each(() => new Group().add(new Mesh())), moves: each((): AnimationClip[] => []) }, matter: () => new MeshBasicMaterial() as never, luck: () => 0.4 });
  const root = scene.children[0] as Group, passers = (): number => root.children.filter((o) => (o as Group).isGroup).length;
  life.step(hero, false, 0.4);
  expect(passers()).toBe(1);
  for (let i = 0; i < 60; i++) life.step(hero, false, 0.1);
  expect(passers()).toBeGreaterThan(2);
  expect(passers()).toBeLessThanOrEqual(9);
  expect(root.children.some((o) => (o as InstancedMesh).isInstancedMesh)).toBe(true);
  life.step({ x: 0, y: 0, z: 5000 }, true, 0.1);
  expect(passers()).toBe(0);
});
