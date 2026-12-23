/** La scène 3D sans carte graphique : un faux peintre, de vrais modèles three. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { Box3, Mesh, type Object3D } from "three";
import { HERO_KINDS, monsterAt, MONSTER_KINDS } from "@objectif-enfant/core";
import { buildHero } from "../src/ui/hero3d/heroes";
import { discard, sheet } from "../src/ui/hero3d/kit";
import { loadStage } from "../src/ui/hero3d/load";
import { buildMonster } from "../src/ui/hero3d/monsters";
import { shade } from "../src/ui/hero3d/place";
import { Sparks } from "../src/ui/hero3d/sparks";
import { HeroStage } from "../src/ui/hero3d/stage";

const painter = () => ({ render: vi.fn(), setSize: vi.fn(), setPixelRatio: vi.fn(), dispose: vi.fn() });
const count = (o: Object3D): number => { let n = 0; o.traverse((x) => { if (x instanceof Mesh) n++; }); return n; };
const visibleSparks = (s: Sparks) => s.root.children.filter((c) => c.visible).length;
const open = (calm = false) => {
  const paint = painter();
  return { paint, stage: new HeroStage(document.createElement("canvas"), { painter: paint, calm }) };
};
const play = (stage: HeroStage, seconds: number) => { for (let t = 0; t < seconds; t += 0.05) stage.step(0.05); };

afterEach(() => vi.restoreAllMocks());

describe("modèles", () => {
  it("chaque héros existe en cinq apparences, de plus en plus équipées", () => {
    for (const kind of HERO_KINDS) {
      const parts = [1, 2, 3, 4, 5].map((stage) => count(buildHero(kind, stage).root));
      expect(parts[4], kind).toBeGreaterThan(parts[0] as number);
      const size = new Box3().setFromObject(buildHero(kind, 1).root);
      expect(size.max.y - size.min.y, kind).toBeGreaterThan(1.5);
    }
  });
  it("chaque monstre existe, et le chef porte une couronne", () => {
    for (const kind of MONSTER_KINDS) {
      const plain = count(buildMonster({ kind, boss: false, world: 0 }).root);
      expect(count(buildMonster({ kind, boss: true, world: 7 }).root), kind).toBeGreaterThan(plain);
    }
  });
  it("libère la mémoire d'un modèle retiré", () => {
    const mesh = sheet([[0, 0, 0], [1, 0, 0], [0, 1, 0]], "#ffffff");
    const freed = vi.spyOn(mesh.geometry, "dispose");
    const spot = shade(1);
    spot.add(mesh);
    discard(mesh);
    expect(freed).toHaveBeenCalled();
    expect(spot.children).toHaveLength(0);
  });
});

describe("éclats", () => {
  it("jaillissent puis s'éteignent", () => {
    const sparks = new Sparks(10, () => 0.5);
    sparks.burst([0, 1, 0], "#ffffff", 4);
    sparks.step(0.1);
    expect(visibleSparks(sparks)).toBe(4);
    sparks.step(1);
    expect(visibleSparks(sparks)).toBe(0);
  });
});

describe("scène", () => {
  it("dessine le camp, le héros, et recule la caméra sur un écran étroit", () => {
    const { stage, paint } = open();
    stage.setHero("ninja", 1);
    stage.resize(800, 400);
    stage.step(0.05);
    const near = stage.camera.position.z;
    stage.resize(300, 600);
    stage.step(0.05);
    expect(stage.camera.position.z).toBeGreaterThan(near);
    expect(paint.setSize).toHaveBeenLastCalledWith(300, 600, false);
    expect(paint.render).toHaveBeenCalledTimes(2);
  });
  it("joue un combat du premier coup à la chute du monstre", () => {
    const { stage } = open();
    const before = count(stage.scene);
    stage.setHero("knight", 3);
    stage.setMonster(monsterAt(4));
    const during = count(stage.scene);
    expect(during).toBeGreaterThan(before);
    play(stage, 1);
    stage.play("attack");
    stage.step(0.05);
    stage.play("attack");
    play(stage, 0.5);
    stage.play("special");
    stage.play("attack");
    play(stage, 1.2);
    stage.defeat();
    stage.play("attack");
    play(stage, 1);
    stage.setMonster(null);
    expect(count(stage.scene)).toBeLessThan(during);
    play(stage, 0.2);
  });
  it("un héros endormi ne bouge pas quand on le touche, puis se réveille", () => {
    const { stage } = open(true);
    stage.setHero("fairy", 5);
    stage.setSleeping(true);
    stage.play("jump");
    play(stage, 0.3);
    const model = stage.scene.children.flatMap((c) => c.children).find((c) => Math.abs(c.rotation.x + Math.PI / 2) < 0.01 && c.children.length > 0);
    expect(model).toBeTruthy();
    stage.setSleeping(false);
    stage.step(0.05);
    expect(model?.rotation.x).toBeCloseTo(0);
    stage.play("eat");
    play(stage, 2);
    stage.shine();
    play(stage, 0.3);
  });
  it("change de décor et de héros sans empiler les anciens", () => {
    const { stage } = open();
    stage.setHero("wizard", 2);
    const once = count(stage.scene);
    stage.setWorld(0);
    stage.setWorld(6);
    stage.setHero("wizard", 2);
    expect(count(stage.scene)).toBe(once);
  });
  it("tourne en boucle, se met en pause quand l'écran est caché, et s'arrête", () => {
    let next: FrameRequestCallback = () => undefined;
    vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => { next = cb; return 7; });
    const cancel = vi.fn();
    vi.stubGlobal("cancelAnimationFrame", cancel);
    const { stage, paint } = open();
    stage.run();
    next(performance.now() + 16);
    expect(paint.render).toHaveBeenCalledTimes(1);
    vi.spyOn(document, "hidden", "get").mockReturnValue(true);
    next(performance.now() + 32);
    expect(paint.render).toHaveBeenCalledTimes(1);
    stage.dispose();
    expect(cancel).toHaveBeenCalledWith(7);
    expect(paint.dispose).toHaveBeenCalled();
    expect(stage.scene.children).toHaveLength(0);
    vi.unstubAllGlobals();
  });
  it("échoue proprement sans WebGL", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    await expect(loadStage(document.createElement("canvas"))).rejects.toThrow();
  });
});
