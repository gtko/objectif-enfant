import { describe, expect, it } from "vitest";
import { folkOf } from "../src/ui/street/crowd";
import { boxOf, floorAt, isClear, type Spot, stepTo, type Town, walkable } from "../src/ui/street/ground";
import { RUN, STRIDE, stepRunner, DEPART } from "../src/ui/street/hero";
import { BIOMES, LAKES, SEA, TOWNS, WALLS } from "../src/ui/street/region/atlas";
import { footing, inWalls, RAMPART } from "../src/ui/street/region/footing";
import { biomeAt, raiseLand, realms, steepAt, townAt } from "../src/ui/street/region/land";
import { dice, hash, lerp, noise, step01 } from "../src/ui/street/region/noise";
import { Garden, PLOT, plotOf } from "../src/ui/street/region/sow";
import { archOf, BRIDGE, CITY, DECKS, everyPiece, gatesOf, planOf, SIGHTS, solidOf, standsOf } from "../src/ui/street/region/villages";
import { PLACES } from "../src/ui/street/tale/places";

const land = raiseLand(), garden = new Garden(land), ground = footing(land, garden);
const town: Town = { boxes: [boxOf([0, -24, 2, 2, 0])], bakery: { x: -9.6, z: 8.4, turn: 1.53 }, wide: ground };
const between = (a: Spot, b: Spot): number => Math.hypot(a.x - b.x, a.z - b.z);

describe("hasard qui se répète", () => {
  it("même graine, même suite ; le bruit reste entre -1 et 1 et se raccorde", () => {
    expect(dice(5)()).toBe(dice(5)());
    expect(hash(1, 2, 3)).toBe(hash(1, 2, 3));
    expect([lerp(2, 4, 0.5), step01(0, 10, 5), step01(0, 10, 20), step01(0, 10, -1)]).toEqual([3, 0.5, 1, 0]);
    for (let i = 0; i < 200; i++) expect(Math.abs(noise(i * 0.37, i * 0.21, 4))).toBeLessThanOrEqual(1);
    expect(noise(0.4, 0.3, 1, 8)).toBeCloseTo(noise(8.4, 0.3, 1, 8));
  });
});

describe("l'île", () => {
  it("dix villes, une par niveau, dans cinq biomes", () => {
    expect(TOWNS.map((t) => t.level)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(new Set(TOWNS.map((t) => t.id)).size).toBe(10);
    expect(new Set(TOWNS.map((t) => biomeAt(t.at)))).toEqual(new Set(BIOMES));
    for (const t of TOWNS) expect(realms(t.at).reduce((a, b) => a + b, 0)).toBeCloseTo(1);
  });
  it("chaque ville est à plat, hors de l'eau, et loin des autres", () => {
    TOWNS.forEach((t, i) => {
      expect(townAt(t.at)).toBe(i);
      expect(steepAt(land, t.at)).toBeLessThan(0.05);
      expect(land.height(t.at)).toBeGreaterThan(land.water(t.at));
      for (const o of TOWNS) if (o !== t) expect(between(o.at, t.at)).toBeGreaterThan(130);
    });
    expect(townAt({ x: 100, z: 100 })).toBe(-1);
  });
  it("la mer entoure l'île, et les lacs sont remplis", () => {
    for (const p of [{ x: -535, z: -560 }, { x: 640, z: 620 }]) expect(land.height(p)).toBeLessThan(SEA);
    for (const l of LAKES) { expect(land.water(l)).toBe(l.level); expect(land.height(l)).toBeLessThan(l.level - 1); }
  });
  it("on va à pied de Valdoré à chaque ville en suivant les routes", () => {
    for (const path of land.paths) for (const p of path) {
      expect(land.road(p)).toBe(0);
      expect(walkable(town, p), `${Math.round(p.x)}, ${Math.round(p.z)}`).toBe(true);
    }
    for (const t of TOWNS) expect(Math.min(...land.paths.flat().map((p) => between(p, t.at)))).toBeLessThan(45);
    expect(land.road({ x: -530, z: -560 })).toBe(97);
  });
});

describe("villes et lieux", () => {
  it("les maisons laissent les portes libres et ne se touchent pas", () => {
    for (const site of TOWNS.slice(1)) {
      const plan = planOf(land, site), homes = plan.filter((p) => site.houses.includes(p.model)), gates = gatesOf(land, site);
      expect(homes.length, site.id).toBeGreaterThan(7);
      expect(gates.length, site.id).toBeGreaterThan(0);
      expect(plan.filter((p) => p.model === "gate")).toHaveLength(gates.length);
      homes.forEach((a, i) => homes.slice(i + 1).forEach((b) => expect(between(a, b)).toBeGreaterThan(5)));
    }
    expect(planOf(land, TOWNS[0]!)).toEqual([]);
  });
  it("les habitants ont une place libre, et l'eau du lac se visite au ponton", () => {
    for (const site of TOWNS.slice(1)) for (const p of standsOf(land, site)) expect(ground.near(p).some((b) => between(b, p) < 1.2), site.id).toBe(false);
    const [deck] = DECKS;
    if (!deck) throw new Error("pas de ponton");
    expect(ground.open(deck)).toBe(true);
    expect(ground.height(deck)).toBeGreaterThan(SEA);
    expect(ground.open({ x: -470, z: 130 })).toBe(false);
    expect(solidOf({ model: "pier", x: 0, z: 0, turn: 0, scale: 1 })).toEqual([]);
    expect(everyPiece(land)[0]).toHaveLength(SIGHTS.length);
  });
});

describe("lieux de l'histoire", () => {
  it("chacun est au sec, sans pente, et l'on peut s'y tenir", () => {
    for (const [name, p] of Object.entries(PLACES)) {
      expect(walkable(town, p), name).toBe(true);
      expect(land.height(p), name).toBeGreaterThan(land.water(p));
      expect(steepAt(land, p), name).toBeLessThan(0.35);
    }
  });
  it("les habitants des autres villes ont la place de vivre et de courir", () => {
    for (const f of folkOf(town).filter((o) => townAt(o.at) > 0)) for (const p of [f.at, ...(f.path ?? [])]) {
      expect(walkable(town, p), f.id).toBe(true);
      expect(ground.near(p).some((b) => Math.hypot(b.x - p.x, b.z - p.z) < Math.min(b.hw, b.hd)), f.id).toBe(false);
    }
  });
});

describe("marcher dans la campagne", () => {
  it("les remparts arrêtent, la porte laisse passer", () => {
    const go = (from: Spot, dx: number, dz: number): Spot => { let p = from; for (let i = 0; i < 160; i++) p = stepTo(town, p, dx, dz); return p; };
    expect(go({ x: 0, z: 20 }, 0, 0.1).z).toBeGreaterThan(34);
    expect(go({ x: WALLS.x + 6, z: 0 }, -0.1, 0).x).toBeGreaterThan(WALLS.x);
    expect([inWalls({ x: 0, z: 0 }), inWalls({ x: 0, z: 40 })]).toEqual([true, false]);
    expect(RAMPART).toHaveLength(5);
  });
  it("le héros court plus vite dehors et suit le relief", () => {
    let r = { ...DEPART, at: { x: 0, z: 40 }, y: ground.height({ x: 0, z: 40 }) };
    for (let i = 0; i < 120; i++) r = stepRunner(town, r, { x: 0, y: 1, jump: false, yaw: Math.PI }, 1 / 60);
    expect(r.speed).toBeCloseTo(STRIDE, 1);
    expect(STRIDE).toBeGreaterThan(RUN);
    expect(r.y).toBeCloseTo(floorAt(town, r.at), 0);
  });
  it("une falaise trop raide ne se grimpe pas", () => {
    const steps: Town = { ...town, wide: { inside: () => false, height: (p) => (p.x > 1 ? (p.x - 1) * 4 : 0), open: () => true, near: () => [] } };
    let p = { x: 0, z: 50 };
    for (let i = 0; i < 60; i++) p = stepTo(steps, p, 0.1, 0);
    expect(p.x).toBeLessThan(1.4);
  });
});

describe("le vieux pont de Pontbrume", () => {
  const cross = (up: boolean): Spot => {
    const over: Town = { ...town, wide: footing(land, garden, { up }) };
    let p: Spot = { x: BRIDGE.x, z: BRIDGE.z - BRIDGE.hd - 4 };
    for (let i = 0; i < 260; i++) p = stepTo(over, p, 0, 0.1);
    return p;
  };
  it("coulé, l'îlot ne s'atteint pas ; remonté, on traverse", () => {
    expect(cross(false).z).toBeLessThan(BRIDGE.z);
    expect(cross(true).z).toBeGreaterThan(BRIDGE.z + BRIDGE.hd);
  });
  it("on marche sur l'arche, plus haute au milieu", () => {
    expect(archOf(0)).toBeGreaterThan(archOf(BRIDGE.hd) + 1.5);
    expect(archOf(-BRIDGE.hd - 5)).toBeCloseTo(archOf(BRIDGE.hd + 5));
    const up = footing(land, garden, { up: true });
    expect([up.height(BRIDGE), ground.height(BRIDGE)]).toEqual([archOf(0), land.height(BRIDGE)]);
    expect([up.open(BRIDGE), ground.open(BRIDGE)]).toEqual([true, false]);
  });
  it("rien à récolter sur l'îlot tant que le pont dort", () => {
    const crops = garden.around(PLACES.ilot, 19, "crop");
    expect(crops).toEqual([]);
  });
});

describe("la ville enfouie", () => {
  it("n'arrête personne tant qu'elle dort, puis ses colonnes sont bien là", () => {
    const pillar = CITY.find((p) => p.model === "column") as Spot, blocks = (city: boolean): boolean => footing(land, garden, { up: false, city }).near(pillar).some((b) => b.x === pillar.x && b.z === pillar.z);
    expect([blocks(false), blocks(true)]).toEqual([false, true]);
  });
  it("laisse la place au combat, et ne touche pas Soleilune", () => {
    for (const p of CITY) { expect(between(p, PLACES.porte)).toBeGreaterThan(17); expect(townAt(p, -2)).toBe(-1); }
  });
});

describe("ce qui pousse", () => {
  it("toujours pareil, jamais sur la route ni dans une ville", () => {
    const at = { x: 60, z: 330 }, [i, j] = [Math.floor(at.x / PLOT), Math.floor(at.z / PLOT)];
    expect(plotOf(land, i, j, "grass")).toEqual(plotOf(land, i, j, "grass"));
    const trees = garden.around(at, 150, "tree");
    expect(trees.length).toBeGreaterThan(60);
    for (const p of trees) { expect(land.road(p)).toBeGreaterThanOrEqual(3); expect(townAt(p, 1)).toBe(-1); }
    expect(plotOf(land, Math.floor(-530 / PLOT), Math.floor(-560 / PLOT), "tree")).toEqual([]);
  });
  it("les nénuphars flottent, les troncs arrêtent le héros", () => {
    const lily = garden.around({ x: 330, z: 380 }, 120, "bush").find((p) => p.model === "lily");
    expect(lily && lily.y - land.water(lily)).toBe(0);
    const tree = garden.around({ x: 60, z: 330 }, 60, "tree")[0];
    if (!tree) throw new Error("pas d'arbre");
    expect(garden.solids(tree).some((b) => b.x === tree.x && b.hw > 0)).toBe(true);
    expect(ground.near(tree).some((b) => b.x === tree.x)).toBe(true);
    expect([isClear(town, tree), isClear(town, PLACES.chenevert), isClear(town, { x: 0, z: -24 })]).toEqual([false, false, false]);
    expect(isClear(town, { x: PLACES.chenevert.x + 5, z: PLACES.chenevert.z + 5 })).toBe(true);
  });
});
