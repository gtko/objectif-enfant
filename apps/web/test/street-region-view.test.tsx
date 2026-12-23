import { BoxGeometry, Color, Group, InstancedMesh, type Material, Mesh, MeshBasicMaterial, Texture } from "three/webgpu";
import { describe, expect, it } from "vitest";
import type { Assets } from "../src/ui/street/assets";
import { matterOf } from "../src/ui/street/matter";
import { SEA, TOWNS } from "../src/ui/street/region/atlas";
import { buildFlora, REACH } from "../src/ui/street/region/flora";
import { buildHamlets, castHamlet, castRampart } from "../src/ui/street/region/hamlet";
import { BRIDGE } from "../src/ui/street/region/villages";
import { PLACES } from "../src/ui/street/tale/places";
import { castFresco, FRESCO } from "../src/ui/street/region/fresco";
import { raiseLand } from "../src/ui/street/region/land";
import { buildRegion, shelf } from "../src/ui/street/region/region";
import { CROPS, Garden } from "../src/ui/street/region/sow";
import { buildTerrain, grain, partOf, pathMask } from "../src/ui/street/region/terrain";

const land = raiseLand(), matter = matterOf(() => new Texture());
const box = (kind: string) => (model: string): Mesh[] => { const made = new Mesh(new BoxGeometry(), new MeshBasicMaterial({ name: kind })); made.name = model; return [made]; };
const parts = box("MI_RoundTiles");
const manyOf = (root: Group): InstancedMesh[] => { const found: InstancedMesh[] = []; root.traverse((o) => { if (o instanceof InstancedMesh) found.push(o); }); return found; };

describe("le sol à l'écran", () => {
  it("les morceaux se raccordent et portent la couleur du biome", () => {
    const a = partOf(land, 4, 4), b = partOf(land, 5, 4), at = (g: typeof a, k: number): number[] => ["position", "normal", "color"].flatMap((n) => [0, 1, 2].map((i) => g.getAttribute(n).array[k * 3 + i] ?? 0));
    expect(at(a, 30)).toEqual(at(b, 0));
    expect(new Color().fromArray(at(a, 0), 6).g).toBeGreaterThan(0.05);
  });
  it("les chemins sont peints, le large n'est pas dessiné", () => {
    const mask = pathMask(land, 256), painted = (mask.image as unknown as { data: Uint8Array }).data.filter((v) => v > 0).length;
    expect(painted).toBeGreaterThan(400);
    const ground = buildTerrain(land, grain(16));
    expect(ground.children.length).toBeLessThan(110);
    expect(ground.children.some((c) => c.position.y === SEA)).toBe(true);
  });
});

describe("les villes à l'écran", () => {
  it("un modèle répété n'est dessiné qu'une fois, les ailes du moulin tournent", () => {
    const { root, spinners } = castHamlet(land, [{ model: "house-a", x: 0, z: 90, turn: 0, scale: 1, roof: 0xff0000 }, { model: "house-a", x: 20, z: 90, turn: 0, scale: 1, roof: 0xff0000 }, { model: "campfire", x: 5, z: 80, turn: 0, scale: 1 }, { model: "mill-sails", x: 0, z: 60, turn: 0, scale: 1 }], parts, matter);
    expect(manyOf(root).map((m) => m.count)).toEqual([2, 1, 1, 1, 1]);
    expect(spinners).toHaveLength(1);
  });
  it("les villes lointaines sont cachées", () => {
    const hamlets = buildHamlets(land, box("MI_Fire"), matter), far = TOWNS[9]!, seen = (): boolean[] => hamlets.root.children.slice(0, 10).map((c) => c.visible);
    hamlets.follow(far.at, 0.1);
    expect(seen()[9]).toBe(true);
    expect(seen()[4]).toBe(false);
    expect(castRampart(parts, matter).children.length).toBeGreaterThan(30);
  });
});

describe("le vieux pont à l'écran", () => {
  it("dort de travers sous l'eau, puis remonte tout doucement", () => {
    const hamlets = buildHamlets(land, box("MI_Painted"), matter), span = hamlets.root.children.at(-1) as Group;
    hamlets.follow(BRIDGE, 0.1);
    expect(span.position.y).toBeLessThan(BRIDGE.foot - 2);
    expect(span.rotation.z).toBeGreaterThan(0.1);
    hamlets.bridge(true);
    hamlets.follow(BRIDGE, 0.5);
    expect(span.position.y).toBeLessThan(BRIDGE.foot);
    for (let i = 0; i < 80; i++) hamlets.follow(BRIDGE, 0.1);
    expect(span.position.y).toBeCloseTo(BRIDGE.foot);
    expect(span.rotation.z).toBeCloseTo(0);
  });
});

describe("la ville enfouie à l'écran", () => {
  it("dort sous les dunes, puis monte jusqu'à sa place", () => {
    const hamlets = buildHamlets(land, box("MI_Painted"), matter), city = hamlets.root.children.at(-2) as Group;
    hamlets.follow(PLACES.porte, 0.1);
    expect(city.visible).toBe(false);
    hamlets.city(true);
    hamlets.follow(PLACES.porte, 0.5);
    expect(city.visible).toBe(true);
    expect(city.position.y).toBeLessThan(-8);
    for (let i = 0; i < 80; i++) hamlets.follow(PLACES.porte, 0.1);
    expect(city.position.y).toBeCloseTo(0);
  });
});

describe("la fresque du vieux temple", () => {
  it("presque effacée, elle s'illumine peu à peu au clair de lune", () => {
    const fresco = castFresco(land, matter), ink = ((fresco.root.children[1] as Group).children[0] as Mesh).material as MeshBasicMaterial;
    fresco.step(1);
    const pale = ink.color.r;
    fresco.shine(true);
    fresco.step(0.5);
    expect(ink.color.r).toBeGreaterThan(pale);
    for (let i = 0; i < 80; i++) fresco.step(0.1);
    expect(ink.color.r).toBeGreaterThan(3);
    expect(fresco.root.position.y).toBeCloseTo(land.height(FRESCO));
  });
});

describe("la végétation à l'écran", () => {
  it("vrais arbres de près, images de loin, et rien ne bouge pour un petit pas", () => {
    const flora = buildFlora(new Garden(land), parts, { matter, atlas: new Texture() }), at = { x: 60, z: 330 };
    flora.follow(at, REACH.low);
    const count = (): number => manyOf(flora.root).reduce((sum, m) => sum + m.count, 0), first = count();
    expect(first).toBeGreaterThan(50);
    flora.follow({ x: 61, z: 330 }, REACH.low);
    expect(count()).toBe(first);
    flora.follow({ x: 61, z: 330 }, REACH.high);
    expect(count()).toBeGreaterThan(first);
  });
  it("la région se monte avec les modèles des quatre fichiers ; les villes s'y ajoutent en route", () => {
    const names = [...new Set(Object.values(CROPS).flat().map((c) => c.model))], stock = (list: string[]): Group => new Group().add(...list.map((n) => parts(n)[0] as Mesh)) as Group;
    const late = stock(names.slice(0, 4)), assets = { region: new Group(), back: stock(["tower"]), plants: stock(names.slice(4)), props: stock(["lamp"]), texture: () => new Texture() } as unknown as Assets, find = shelf(assets);
    expect(find(names[0]!)).toHaveLength(0);
    const region = buildRegion(assets, matter), before = region.root.children.length;
    region.bridge(true);
    region.follow({ x: 0, z: 60 }, "low", 0.1);
    assets.region.add(late);
    expect(region.settle().length).toBeGreaterThan(1);
    for (const change of ["sails", "bridge", "city", "fresco"] as const) region[change](true);
    expect([names[0]!, names[6]!, "lamp", "inconnu"].map((n) => find(n).length)).toEqual([1, 1, 1, 0]);
    expect(find("lamp")).toBe(find("lamp"));
    region.follow({ x: 0, z: 60 }, "low", 0.1);
    expect(region.root.children).toHaveLength(before + 1);
    expect(region.ground.height({ x: 0, z: 60 })).toBe(land.height({ x: 0, z: 60 }));
  });
  it("vitres opaques, toits teintés et feuillages se fabriquent", () => {
    for (const [kind, options] of [["MI_WindowPane", { shade: true }], ["MI_Flame", { shade: true }], ["MI_RoundTiles", { shade: true, tint: 0x336699 }], ["Grass", { shade: true }], ["Leaves_TwistedTree", { shade: true }], ["Leaves_TwistedTree", {}]] as const) expect((matter(kind, options) as Material).isMaterial).toBe(true);
  });
});
