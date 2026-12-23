import { describe, expect, it } from "vitest";
import { Color, InstancedMesh, Sprite, Vector3 } from "three";
import { castle } from "../src/ui/scene/castle";
import { START } from "../src/ui/scene/course";
import { dice, halo, Kit } from "../src/ui/scene/kit";
import { leafTexture, look, stoneTexture, wash } from "../src/ui/scene/look";
import { momentAt, paletteAt } from "../src/ui/scene/palette";
import { camp, market, stones } from "../src/ui/scene/places";
import { CRAWL_MS, enough, firstQuality, GAME_SLOW_MS, HOPELESS_MS, nextQuality, SAMPLE, SLOW_MS } from "../src/ui/scene/quality";
import { dragon, sweep } from "../src/ui/scene/dragon";
import { clouds, fireworks } from "../src/ui/scene/sky";
import { cheer, sceneState, setScene, type Place, type SceneState } from "../src/ui/scene/store";
import { canPlant, forest, meadow, river, thin } from "../src/ui/scene/nature";
import { CASTLE_AT, grassColor, groundColor, heightAt, MARKET_AT, riverX, STONES_AT, WATER_Y } from "../src/ui/scene/terrain";
import { arch, gable, Yard } from "../src/ui/scene/yard";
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
  it("dans le jeu, baisse plus tôt mais ne fige que l'injouable", () => {
    let q = firstQuality(2);
    for (let i = 0; i < 9; i++) q = nextQuality(q, GAME_SLOW_MS + 1, true);
    expect(q).toEqual({ ratio: 0.5, frozen: false });
    expect(nextQuality(firstQuality(2), CRAWL_MS + 1, true)).toEqual({ ratio: 0.5, frozen: false });
    expect(nextQuality(q, CRAWL_MS + 1, true).frozen).toBe(true);
    expect(nextQuality(firstQuality(2), HOPELESS_MS + 1, true).frozen).toBe(true);
  });
  it("décide vite sur un appareil très lent, sans se fier à un seul accroc", () => {
    expect(enough(SAMPLE, 400)).toBe(true);
    expect(enough(3, 1500)).toBe(true);
    expect(enough(2, 1500)).toBe(false);
    expect(enough(12, 1000)).toBe(false);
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
    const trees = forest().group.children[0] as InstancedMesh;
    expect(trees.count).toBeGreaterThan(100);
  });
  it("mesure la profondeur de la rivière : creuse au milieu, à sec sur la rive", () => {
    const geo = river(paletteAt(12)).geometry, pos = geo.getAttribute("position"), deep = geo.getAttribute("deep");
    for (let i = 0; i < pos.count; i += 37) expect(deep.getX(i)).toBeCloseTo(WATER_Y - heightAt(pos.getX(i), pos.getZ(i)), 4);
  });
  it("peint l'herbe en vert et les sommets en blanc", () => {
    const grass = grassColor(8, 14), snow = groundColor(0, 30, -90, 0.1);
    expect(grass.g).toBeGreaterThan(grass.r);
    expect(grass.g).toBeGreaterThan(grass.b);
    expect(Math.min(snow.r, snow.g, snow.b)).toBeGreaterThan(0.7);
  });
  it("éclaircit la prairie sur un appareil lent, et la rend ensuite", () => {
    const field = meadow(), grass = field.children[0] as InstancedMesh, full = grass.count;
    thin(field, 0.3);
    expect(grass.count).toBe(Math.floor(full * 0.3));
    thin(field, 1);
    expect(grass.count).toBe(full);
  });
});

describe("décor : atelier", () => {
  it("fond les formes en un seul maillage coloré", () => {
    const mesh = new Kit().box([1, 1, 1], 0xff0000).cone([1, 2], 0x00ff00, { at: [0, 3, 0] }).rock(1, 0x0000ff).mesh(look());
    const color = mesh.geometry.getAttribute("color");
    expect(color.count).toBe(mesh.geometry.getAttribute("position").count);
    const first = new Color().fromBufferAttribute(color as never, 0);
    expect(first.r).toBeGreaterThan(0.5);
    expect(first.g + first.b).toBe(0);
    expect(new Kit().filled).toBe(false);
    expect(new Kit().geometry().getAttribute("position")).toBeUndefined();
  });
  it("taille des toits et des portes posés au sol, à la bonne taille", () => {
    for (const shape of [gable(4, 2, 3), arch(1, 2, 0.2)]) {
      shape.computeBoundingBox();
      expect(shape.boundingBox?.min.y).toBeCloseTo(0, 0);
      expect(shape.boundingBox?.max.y).toBeCloseTo(2, 0);
    }
    const yard = new Yard();
    yard.wood.box([1, 1, 1], 0xffffff);
    expect(yard.build().group.children).toHaveLength(2);
  });
  it("peint des textures : pierre claire et joints sombres, feuilles découpées", () => {
    const stone = stoneTexture().image.data as Uint8Array, leaf = leafTexture().image.data as Uint8Array;
    const tones = Array.from(stone).filter((_, i) => i % 4 === 0);
    expect(Math.max(...tones.slice(0, 9000)) - Math.min(...tones.slice(0, 9000))).toBeGreaterThan(60);
    expect(leaf[3]).toBe(0);
    expect(leaf[(64 * 128 + 64) * 4 + 3]).toBe(255);
    expect(wash(0.3, 0.2, 8)).toBeCloseTo(wash(1.3, 0.2, 8), 6);
  });
  it("branche le vent et le contre-jour dans le dessin des feuillages", () => {
    const m = look({ sway: 0.2, leafy: true });
    const shader = { uniforms: {}, vertexShader: "#include <begin_vertex>", fragmentShader: "#include <normal_fragment_begin>\n#include <opaque_fragment>" };
    m.onBeforeCompile(shader as never, null as never);
    expect(shader.vertexShader).toContain("windTime");
    expect(shader.fragmentShader).toContain("rimColor");
    expect(m.customProgramCacheKey()).not.toBe(look().customProgramCacheKey());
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
    const aura = fort.group.children.find((c) => c instanceof Sprite) as Sprite;
    fort.update(0, 0, 1);
    const dim = aura.scale.x;
    fort.update(0, 1, 1);
    expect(aura.scale.x).toBeGreaterThan(dim * 2);
  });
  it("les lanternes et les runes vacillent, les nuages reviennent, le dragon vole", () => {
    const shop = market(), ring = stones(), tent = camp();
    tent.update(1, 1);
    shop.update(1, 1);
    ring.update(1, 1);
    expect(shop.group.children.length).toBeGreaterThan(2);
    const sky = clouds(0xffffff);
    const first = sky.object.children[0];
    if (!first) throw new Error("aucun nuage");
    first.position.x = 85;
    sky.update(0, 1);
    expect(first.position.x).toBe(-84);
    const beast = dragon(), from = beast.object.position.clone();
    beast.update(5);
    expect(sweep().index?.count).toBeGreaterThan(1000);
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
    world.lighten(0.5);
    world.update(0.03, state("world", 1), { width: 1280, height: 800, scroll: 0 });
    expect(world.camera.position.distanceTo(new Vector3(START.x, 3, START.z))).toBeLessThan(9);
    for (let i = 0; i < 90; i++) world.update(0.1, state("shop", 1), { width: 1280, height: 800, scroll: 0 });
    expect(world.camera.position.distanceTo(new Vector3(...VIEWS.shop.from))).toBeLessThan(1.5);
  });
});
