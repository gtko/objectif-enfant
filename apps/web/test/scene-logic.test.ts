import { describe, expect, it } from "vitest";
import { Color, InstancedMesh, Mesh, Vector3 } from "three";
import { castle } from "../src/ui/scene/castle";
import { dice, halo, Kit } from "../src/ui/scene/kit";
import { momentAt, paletteAt } from "../src/ui/scene/palette";
import { market, stones } from "../src/ui/scene/places";
import { firstQuality, nextQuality, SLOW_MS } from "../src/ui/scene/quality";
import { clouds, dragon, fireworks } from "../src/ui/scene/sky";
import { cheer, sceneState, setScene, type Place, type SceneState } from "../src/ui/scene/store";
import { canPlant, CASTLE_AT, forest, heightAt, MARKET_AT, riverX, STONES_AT, water, WATER_Y } from "../src/ui/scene/terrain";
import { buildWorld, VIEWS } from "../src/ui/scene/world";

describe("décor : qualité selon l'appareil", () => {
  it("part de l'écran sans dépasser 1,5", () => {
    expect(firstQuality(3)).toEqual({ ratio: 1.5, frozen: false });
    expect(firstQuality(1)).toEqual({ ratio: 1, frozen: false });
  });
  it("baisse par paliers quand l'appareil peine, puis fige l'image", () => {
    let q = firstQuality(2);
    expect(nextQuality(q, SLOW_MS)).toBe(q);
    const ratios: number[] = [];
    while (!q.frozen) { q = nextQuality(q, SLOW_MS + 1); ratios.push(q.ratio); }
    expect(ratios).toEqual([1, 0.7, 0.5, 0.5]);
    expect(nextQuality(q, 500)).toBe(q);
  });
});

describe("décor : heure du jour", () => {
  it("suit l'horloge de l'appareil", () => {
    expect([3, 6, 9, 16, 17, 19, 20, 23].map(momentAt)).toEqual(["night", "dawn", "day", "day", "dusk", "dusk", "night", "night"]);
    expect(paletteAt(23).stars).toBe(1);
    expect(paletteAt(12).stars).toBe(0);
  });
});

describe("décor : état partagé", () => {
  it("borne la force du phare et compte les fêtes", () => {
    setScene({ place: "shop", power: 4 });
    expect(sceneState()).toMatchObject({ place: "shop", power: 1 });
    setScene({ power: -1 });
    expect(sceneState()).toMatchObject({ place: "shop", power: 0 });
    const before = sceneState().cheers;
    cheer();
    expect(sceneState().cheers).toBe(before + 1);
  });
});

describe("décor : relief", () => {
  it("met la rivière sous l'eau et les lieux au sec", () => {
    for (let z = -20; z <= 10; z += 5) expect(heightAt(riverX(z), z)).toBeLessThan(WATER_Y);
    for (const spot of [CASTLE_AT, MARKET_AT, STONES_AT]) expect(heightAt(spot.x, spot.z)).toBeGreaterThan(0.5);
    expect(heightAt(CASTLE_AT.x, CASTLE_AT.z)).toBeCloseTo(CASTLE_AT.y, 0);
  });
  it("ne plante rien dans la rivière, sur les lieux ni devant la caméra", () => {
    expect(canPlant(riverX(0), 0)).toBe(false);
    for (const spot of [CASTLE_AT, MARKET_AT, STONES_AT]) expect(canPlant(spot.x, spot.z)).toBe(false);
    expect(canPlant(VIEWS.kid.from[0], VIEWS.kid.from[2])).toBe(false);
    const trees = forest().children[0] as InstancedMesh;
    expect(trees.count).toBeGreaterThan(100);
  });
  it("fait onduler l'eau autour de son niveau", () => {
    const river = water(0x3f8fae);
    river.ripple(3);
    const pos = river.mesh.geometry.getAttribute("position");
    for (let i = 0; i < pos.count; i++) expect(Math.abs(pos.getY(i) - WATER_Y)).toBeLessThan(0.3);
  });
});

describe("décor : atelier low-poly", () => {
  it("fond les formes en un seul maillage coloré", () => {
    const mesh = new Kit().box([1, 1, 1], 0xff0000).cone([1, 2, 5], 0x00ff00, { at: [0, 3, 0] }).mesh();
    const color = mesh.geometry.getAttribute("color");
    expect(color.count).toBe(mesh.geometry.getAttribute("position").count);
    expect(new Color().fromBufferAttribute(color as never, 0).getHex()).toBe(0xff0000);
  });
  it("rend toujours le même hasard, et un halo opaque au centre seulement", () => {
    expect(dice(4)()).toBe(dice(4)());
    const data = halo().image.data as Uint8Array;
    expect(data[3]).toBe(0);
    expect(data[(16 * 32 + 16) * 4 + 3]).toBeGreaterThan(200);
  });
});

describe("décor : ce qui bouge", () => {
  it("le phare du château grandit avec les points", () => {
    const fort = castle();
    const aura = fort.group.children[3] as Mesh;
    fort.update(0, 0, 1);
    const dim = aura.scale.x;
    fort.update(0, 1, 1);
    expect(aura.scale.x).toBeGreaterThan(dim * 2);
  });
  it("les lanternes et les runes vacillent, les nuages reviennent, le dragon vole", () => {
    const shop = market(), ring = stones();
    shop.update(1, 1);
    ring.update(1, 1);
    expect(shop.group.children).toHaveLength(2);
    const sky = clouds(0xffffff);
    const first = sky.object.children[0];
    if (!first) throw new Error("aucun nuage");
    first.position.x = 79;
    sky.update(0, 1);
    expect(first.position.x).toBe(-78);
    const beast = dragon(), from = beast.object.position.clone();
    beast.update(5, 0);
    expect(beast.object.position.distanceTo(from)).toBeGreaterThan(5);
  });
  it("le feu d'artifice s'allume puis s'éteint", () => {
    const show = fireworks();
    show.update(0, 0.1);
    expect(show.object.visible).toBe(false);
    show.launch();
    expect(show.object.visible).toBe(true);
    for (let i = 0; i < 30; i++) show.update(0, 0.1);
    expect(show.object.visible).toBe(false);
  });
});

describe("décor : caméra", () => {
  const state = (place: Place, cheers = 0): SceneState => ({ place, power: 0.5, cheers });
  it("vole vers le lieu de l'écran affiché, sur téléphone comme sur tablette", () => {
    const world = buildWorld(12, state("kid"));
    world.update(0.03, state("kid"), { width: 412, height: 900, scroll: 0 });
    const phone = world.camera.fov;
    world.update(0.03, state("kid"), { width: 900, height: 900, scroll: 0 });
    world.update(0.03, state("kid", 1), { width: 1280, height: 800, scroll: 400 });
    expect(world.camera.fov).toBeLessThan(phone);
    for (let i = 0; i < 90; i++) world.update(0.1, state("shop", 1), { width: 1280, height: 800, scroll: 0 });
    expect(world.camera.position.distanceTo(new Vector3(...VIEWS.shop.from))).toBeLessThan(1.5);
  });
});
