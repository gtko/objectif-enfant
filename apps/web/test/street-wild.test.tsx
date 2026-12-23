import { BoxGeometry, Group, Mesh, MeshBasicMaterial, Scene } from "three/webgpu";
import { describe, expect, it, vi } from "vitest";
import { spawnBoss } from "../src/ui/street/bestiaire/rules";
import { IDS, bossOf, speciesOf } from "../src/ui/street/bestiaire/species";
import { DEPART, type Runner } from "../src/ui/street/hero";
import { castLine } from "../src/ui/street/recolte/fishing";
import { RESOURCES } from "../src/ui/street/recolte/catalogue";
import { LAKES, TOWNS } from "../src/ui/street/region/atlas";
import { castFlames } from "../src/ui/street/region/flames";
import { biomeAt, raiseLand, townAt } from "../src/ui/street/region/land";
import { QUESTS } from "../src/ui/street/tale/chapters";
import { awayFrom, inClearing, PLACES } from "../src/ui/street/tale/places";
import { openAngler } from "../src/ui/street/wild/angler";
import { openHarvest } from "../src/ui/street/wild/harvest";
import { dangerAt, type Herd, herdsOf, isWild, onIslet, settleNear } from "../src/ui/street/wild/herds";
import { BACK, openPack } from "../src/ui/street/wild/pack";
import { patchesOf } from "../src/ui/street/wild/patches";
import { castWay, nearestShore } from "../src/ui/street/wild/shore";
import { openAtlas } from "../src/ui/street/wild/wilds";

const land = raiseLand(), herds = herdsOf(land), patches = patchesOf(land), matter = (name: string) => new MeshBasicMaterial({ name }), models = new Group();
const kinds = (list: readonly { id: string }[]): Set<string> => new Set(list.map((one) => one.id));

describe("où vivent les bêtes et les plantes", () => {
  it("les trente espèces ont leur troupeau, chez elles, loin des villes et des cinématiques", () => {
    expect(kinds(herds)).toEqual(new Set(IDS));
    expect(new Set(herds.map((h) => h.key)).size).toBe(herds.length);
    for (const h of herds) expect([townAt(h.at), inClearing(h.at), land.height(h.at) > land.water(h.at)], h.key).toEqual([-1, false, true]);
    for (const h of herds.filter((one) => !one.key.startsWith("f"))) expect(speciesOf(h.id).biomes).toContain(biomeAt(h.at));
    expect(herdsOf(land)).toBe(herds);
  });
  it("près de Valdoré, rien de trop fort", () => {
    for (const h of herds.filter((one) => awayFrom(one.at, { x: 0, z: 0 }) < 170)) expect(speciesOf(h.id).level, h.id).toBeLessThanOrEqual(3);
    expect(dangerAt({ x: 0, z: 0 })).toBe(1);
    expect(isWild(land, TOWNS[1]?.at ?? { x: 0, z: 0 })).toBe(false);
    expect(settleNear(land, { x: 9000, z: 9000 })).toBeNull();
  });
  it("les vingt ressources poussent quelque part, jamais l'une dans l'autre", () => {
    expect(kinds(patches)).toEqual(kinds(RESOURCES));
    expect(new Set(patches.map((p) => p.key)).size).toBe(patches.length);
    expect(patches.filter((p) => p.id === "ble" && awayFrom(p.at, { x: 0, z: 30 }) < 60).length).toBeGreaterThan(20);
    expect(patchesOf(land)).toBe(patches);
  });
  it("on trouve la plus proche, en évitant celle qui repousse", () => {
    const busy = new Set<string>(), atlas = openAtlas(land, (key) => busy.has(key)), from = { x: 0, z: 40 }, first = patches.find((p) => p.at === atlas.plant("ble", from));
    busy.add(first?.key ?? "");
    expect(atlas.plant("ble", from)).not.toEqual(first?.at);
    expect(atlas.plant("inconnue", from)).toBeNull();
    expect(atlas.herd("dragonnet", from)).not.toBeNull();
    expect(atlas.landing("valdore")).toEqual({ x: 0, z: 25 });
    expect([atlas.haven(["valdore"], { x: 400, z: 0 }), atlas.haven([], from)]).toEqual(["valdore", "valdore"]);
    const far = TOWNS[3] as (typeof TOWNS)[number];
    expect(awayFrom(atlas.landing(far.id), far.at)).toBeLessThan(60);
  });
});

describe("au bord de l'eau", () => {
  it("la rive la plus proche permet de lancer vers le lac", () => {
    for (const lake of LAKES.slice(0, 2)) {
      const shore = nearestShore({ x: lake.x + lake.r + 15, z: lake.z });
      expect(awayFrom(shore, lake)).toBeCloseTo(lake.r + 1);
    }
    expect(nearestShore(LAKES[0] as { x: number; z: number })).toEqual(LAKES[0]);
    const pond = { height: (p: { x: number }) => (p.x > 3 ? -2 : 1), water: () => 0 };
    expect(Math.sin(castWay(pond, { x: 0, z: 0 }, 0) ?? 0)).toBeGreaterThan(0.7);
    expect(castWay(pond, { x: -90, z: 0 }, 0)).toBeNull();
    expect(castWay(pond, { x: 9, z: 0 }, 0)).toBeNull();
  });
  it("à Pontbrume, on pêche dans la baie du vieux pont", () => {
    const land = raiseLand(), shore = nearestShore(PLACES.pontbrume);
    expect(awayFrom(shore, PLACES.pontbrume)).toBeLessThan(90);
    expect(land.height(shore) - land.water(shore)).toBeGreaterThan(-0.85);
    expect(castWay(land, shore, 0)).not.toBeNull();
  });
  it("tout ce que l'histoire demande se trouve sans traverser le pont coulé", () => {
    const land = raiseLand(), herds = herdsOf(land), patches = patchesOf(land);
    expect([...herds, ...patches].filter((h) => onIslet(h.at))).toEqual([]);
    const near = (list: readonly { id: string; at: { x: number; z: number } }[], id: string, from: { x: number; z: number }): number => list.filter((h) => h.id === id && awayFrom(h.at, from) < 190).length;
    for (const id of ["crapaud", "croco"]) expect(near(herds, id, PLACES.pontbrume), id).toBeGreaterThan(0);
    expect(patches.filter((h) => h.id === "bois" && awayFrom(h.at, PLACES.pontbrume) < 110).length).toBeGreaterThan(4);
    for (const id of ["bois", "roseau", "nenuphar", "champignon"]) expect(near(patches, id, PLACES.pontbrume), id).toBeGreaterThan(1);
    for (const step of QUESTS.flatMap((q) => q.steps)) if (step.do === "beat" && IDS.includes(step.id)) expect(herds.some((h) => h.id === step.id), step.id).toBe(true);
  });
  it("la canne apparaît le temps de la pêche", () => {
    const scene = new Scene(), angler = openAngler(scene, models, matter), foot = { x: 1, y: 2, z: 3, heading: 1, drop: 0.5 };
    angler.show(null, null, 0.1);
    angler.show(castLine("prairie", 1, () => 0.5), foot, 0.1);
    angler.show(null, foot, 0.1);
    expect(scene.children).toHaveLength(1);
    expect(scene.children[0]?.position.toArray()).toEqual([1, 2, 3]);
    angler.show(null, null, 0.1);
    expect(scene.children).toHaveLength(0);
  });
});

describe("récolter dans le monde", () => {
  it("la plante à portée se coupe, repousse, et l'écran garde le même objet", () => {
    const scene = new Scene(), harvest = openHarvest(scene, { patches: [{ key: "a", id: "ble", at: { x: 0, z: 0 }, y: 1, turn: 0 }, { key: "b", id: "ble", at: { x: 1, z: 0 }, y: 1, turn: 0 }, { key: "c", id: "bois", at: { x: 200, z: 0 }, y: 0, turn: 0 }], models, matter }), hero = { x: 0.2, z: 0 };
    expect(harvest.cut(true)).toBeNull();
    const reach = harvest.step(hero, 0.1);
    expect(reach?.key).toBe("a");
    expect(harvest.step(hero, 0.1)).toBe(reach);
    expect(scene.children).toHaveLength(2);
    let got = 0;
    for (let i = 0; i < 9 && !got; i++) { got = harvest.cut(true)?.got ?? 0; harvest.step(hero, 0.01); }
    expect(got).toBeGreaterThan(1);
    expect(harvest.resting("a")).toBe(true);
    expect(harvest.step(hero, 0.1)?.key).toBe("b");
    for (let i = 0; i < 100; i++) harvest.step(hero, 1);
    expect(harvest.resting("a")).toBe(false);
    expect(harvest.step({ x: 200, z: 0.5 }, 0.1)?.key).toBe("c");
    expect(scene.children).toHaveLength(1);
    expect(harvest.step({ x: 500, z: 0 }, 0.1)).toBeNull();
  });
});

describe("troupeaux autour du héros", () => {
  const herd: Herd = { key: "h", id: "slime", count: 1, at: { x: 0, z: 0 }, r: 11, seed: 3 };
  const open = (id: Herd["id"] = "slime") => { const scene = new Scene(), noise = vi.fn(); return { scene, noise, pack: openPack(scene, { luck: () => 1, herds: [{ ...herd, id }], models, matter, noise, den: (at, r) => ({ ...at, r, boxes: [], floor: () => 2 }) }) }; };
  const by = (x: number, z: number, more: Partial<Runner> = {}): Runner => ({ ...DEPART, at: { x, z }, y: 2, ...more });
  const run = (pack: ReturnType<typeof open>["pack"], hero: Runner, n: number, dt = 0.05): number => { let hurts = 0; for (let i = 0; i < n; i++) if (pack.step(hero, dt).hurt) hurts++; return hurts; };
  it("arrive quand on approche, mord, et s'en va quand on s'éloigne", () => {
    const { scene, noise, pack } = open();
    run(pack, by(300, 0), 1);
    expect(pack.beasts).toHaveLength(0);
    run(pack, by(30, 0), 12);
    expect([pack.beasts.length, scene.children.length]).toEqual([1, 1]);
    expect(run(pack, by(3, 0), 400)).toBeGreaterThan(0);
    expect(noise.mock.calls.map(([n]) => n)).toEqual(expect.arrayContaining(["gelee", "coup"]));
    run(pack, by(300, 0), 12);
    expect(scene.children).toHaveLength(0);
  });
  it("vaincu, il se repose puis revient", () => {
    const { pack, noise } = open("boar");
    run(pack, by(30, 0), 1);
    const at = pack.beasts[0]?.at ?? herd.at, facing = by(at.x, at.z + 1, { heading: Math.PI });
    expect(pack.hit(by(at.x, at.z + 9), 50)).toEqual([]);
    expect(pack.hit(facing, 50).map((b) => b.id)).toEqual(["boar"]);
    expect(noise).toHaveBeenCalledWith("coup", 0.8);
    run(pack, by(30, 0), 60);
    expect([pack.beasts.length, pack.resting("h")]).toEqual([0, true]);
    run(pack, by(30, 0), BACK + 2, 1);
    expect([pack.beasts.length, pack.resting("h")]).toEqual([1, false]);
  });
  it("le chef vient quand on l'appelle, et tout se cache pendant une cinématique", () => {
    const { scene, noise, pack } = open(), boss = bossOf("grand-sanglier"), den = { x: 100, z: 0, r: 14, boxes: [], floor: () => 0 };
    if (!boss) throw new Error("chef inconnu");
    expect(pack.guards).toBeNull();
    pack.summon([spawnBoss(den, boss)], den);
    pack.summon([spawnBoss(den, boss)], den);
    expect([pack.beasts.length, pack.guards]).toEqual([1, 1]);
    run(pack, by(100, 6, { y: 0 }), 500);
    expect(noise.mock.calls.map(([n]) => n)).toEqual(expect.arrayContaining(["grogne", "coup"]));
    pack.hide(true);
    const still = pack.beasts[0];
    expect(run(pack, by(100, 1, { y: 0 }), 60)).toBe(0);
    expect(pack.beasts[0]).toBe(still);
    expect(scene.children.every((o) => !o.visible)).toBe(true);
    pack.summon(null);
    expect(pack.beasts).toHaveLength(0);
  });
});

describe("les Flammes", () => {
  it("s'éteignent et se rallument avec l'histoire", () => {
    const flames = castFlames(land, () => [new Mesh(new BoxGeometry(), matter("MI_Flame"))], matter), [first, second] = flames.root.children;
    const wait = (): (boolean | undefined)[] => { for (let i = 0; i < 60; i++) flames.step(0.1); return [first?.visible, second?.visible]; };
    expect(first?.position.x).toBe(PLACES.flamme.x);
    flames.light([]);
    expect(wait()).toEqual([false, false]);
    flames.light(["valdore"]);
    expect(wait()).toEqual([true, false]);
    flames.light("all");
    expect(wait()).toEqual([true, true]);
  });
});
