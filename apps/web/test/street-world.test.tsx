import { AnimationClip, Bone, BoxGeometry, Group, Mesh, MeshBasicMaterial, Scene, Texture } from "three/webgpu";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { pad, resetPad } from "../src/ui/scene/game";
import { castActor } from "../src/ui/street/actor";
import type { Assets } from "../src/ui/street/assets";
import { castBeacon, castParcel } from "../src/ui/street/beacon";
import { castBeast } from "../src/ui/street/beasts";
import { lifeOf, openFight } from "../src/ui/street/fight";
import { liven, settle } from "../src/ui/street/folks";
import { castGear, wearHat } from "../src/ui/street/gear";
import { buildGlade, dice, rise } from "../src/ui/street/glade";
import { boxOf, type Town } from "../src/ui/street/ground";
import { ARCH } from "../src/ui/street/guide";
import { DEPART } from "../src/ui/street/hero";
import { GATE, GLADE, gladeTown, spawn } from "../src/ui/street/hunt";
import { pick, radar, resetStreet, speakTo, store, streetNow, tell, wish } from "../src/ui/street/link";
import { castMouth } from "../src/ui/street/mouth";
import { type Cast, createPlay, type Play } from "../src/ui/street/play";
import { castProp } from "../src/ui/street/props";
import { FRESH } from "../src/ui/street/quest";

vi.mock("../src/ui/street/voice", () => ({ say: vi.fn(), hush: vi.fn(), music: vi.fn(), sfx: vi.fn(), lipsOf: (who: string) => (who === "baker" ? { open: 1, shape: 2 } : null) }));

const box = (name: string, kind = "MI_Wood"): Mesh => { const made = new Mesh(new BoxGeometry(), new MeshBasicMaterial({ name: kind })); made.name = name; return made; };
const named = (...names: string[]): Group => new Group().add(...names.map((n) => box(n))) as Group;
const matter = (kind: string) => new MeshBasicMaterial({ name: kind });
const body = (): Group => {
  const root = new Group(), bones = ["Head", "hand_r", "lowerarm_l"].map((name) => { const b = new Bone(); b.name = name; return b; });
  return root.add(...bones, box("tenue", "MI_Peasant")) as Group;
};
const beasts = named("slime", "slime-face", "hat-crown", "hat-mage", "boar-body", "boar-head", "boar-fl", "boar-fr", "boar-bl", "boar-br"), props = named("sword", "axe", "shield", "it-loaf", "it-coin", "g-Rock_Medium_1", "g-Rock_Medium_2", "g-Rock_Medium_3", "g-Fern_1");
const moves = ["Idle_Loop", "Walk_Loop", "Jog_Fwd_Loop", "Sword_Attack", "Hit_Chest", "Idle_Talking_Loop", "Interact"].map((n) => new AnimationClip(n, 1, []));
const assets: Assets = { street: new Group(), plants: named("P_Pine_5"), props, beasts, moves, layout: { plants: [], solids: [], bakery: [-9.6, 8.4, 88], houses: [], towers: [] }, people: { hero: body(), baker: body(), seller: body(), walker: body(), smith: body() }, texture: () => new Texture(), settled: async () => [] };
const town: Town = { boxes: [boxOf([0, -24, 2, 2, 0])], bakery: { x: -9.6, z: 8.4, turn: 1.53 } };

beforeEach(() => { resetPad(); resetStreet(); localStorage.clear(); wish.travel = false; });
afterEach(() => vi.clearAllMocks());

describe("objets et bouches", () => {
  it("un objet inconnu donne un groupe vide, la gelée ne fait pas d'ombre", () => {
    expect(castProp(props, "inconnu", matter).children).toHaveLength(0);
    const jelly = castProp(new Group().add(box("j", "MI_Jelly")) as Group, "j", matter).children[0] as Mesh;
    expect(jelly.castShadow).toBe(false);
  });
  it("la bouche s'ouvre avec la voix puis se referme", () => {
    const head = new Group(), mouth = castMouth(head, "seller");
    for (let i = 0; i < 20; i++) mouth.move({ open: 1, shape: 0 }, 0.05);
    expect(mouth.root.visible).toBe(true);
    const tall = mouth.root.scale.y;
    for (let i = 0; i < 20; i++) mouth.move(null, 0.05);
    expect(mouth.root.visible).toBe(false);
    expect(mouth.root.scale.y).toBeLessThan(tall);
    expect(castMouth(head, "baker").root.position.y).not.toBe(mouth.root.position.y);
  });
  it("la flèche flotte au-dessus du but, et disparaît sans but", () => {
    const beacon = castBeacon();
    beacon.point({ kind: "npc", at: { x: 3, z: 4 }, top: 2 }, 0.1, 0.1);
    expect(beacon.root.position.toArray()).toEqual([3, 0.1, 4]);
    beacon.point(null, 0, 0.1);
    expect(beacon.root.visible).toBe(false);
  });
  it("le colis se pose, tourne, puis s'en va", () => {
    const scene = new Scene(), parcel = castParcel(scene, props, matter), root = scene.children[0] as Group;
    parcel.put("it-loaf", { x: 1, z: 2 }, 0);
    parcel.put("it-loaf", { x: 1, z: 2 }, 0);
    parcel.step(0.5);
    expect(root.children).toHaveLength(1);
    expect(root.rotation.y).toBeGreaterThan(0);
    parcel.put(null, null, 0);
    expect(root.children).toHaveLength(0);
  });
});

describe("équipement", () => {
  it("porte ce qui est acheté, et l'arme seulement dans la clairière", () => {
    const scene = new Scene(), hero = castActor(assets.people.hero, moves, matter, { size: 1, head: 1 }), gear = castGear(scene, hero, { props, beasts, matter }), dye = vi.spyOn(hero, "dye");
    const at = (name: string): number => hero.root.getObjectByName(name)?.children.length ?? -1, worn = { hat: "hat-crown", weapon: "axe", shield: "shield", pet: "slime", cloth: "red" };
    gear.sync({ ...FRESH, worn, step: "carry" }, true);
    expect([at("Head"), at("hand_r"), at("lowerarm_l")]).toEqual([1, 1, 1]);
    expect(dye).toHaveBeenCalledWith(0xc8323c);
    gear.sync({ ...FRESH, step: "carry" }, false);
    expect([at("Head"), at("hand_r"), at("lowerarm_l")]).toEqual([0, 0, 0]);
    const pet = scene.children[0] as Group;
    gear.step({ x: 50, z: 0 }, 0.1);
    expect(pet.position.x).toBeGreaterThan(40);
    gear.step({ x: 53, z: 0 }, 0.1);
    gear.step({ x: pet.position.x, z: pet.position.z }, 0.1);
    expect(pet.position.y).toBe(0);
    expect(wearHat(undefined, beasts, matter, { name: "hat-mage", hooded: false }).children).toHaveLength(1);
  });
});

describe("clairière et monstres", () => {
  it("toujours le même décor, plat au milieu, en colline au loin", () => {
    expect(dice(5)()).toBe(dice(5)());
    expect([rise(10), rise(60)]).toEqual([0, 11]);
    const glade = buildGlade(assets, matter);
    expect(glade.visible).toBe(false);
    expect(glade.children.length).toBeGreaterThan(8);
  });
  it("chaque état se voit, et la bête vaincue disparaît", () => {
    for (const kind of ["slime", "boar"] as const) {
      const [beast] = spawn(kind, 1), actor = castBeast(kind, beasts, matter);
      if (!beast) throw new Error("pas de bête");
      for (const mode of ["roam", "hop", "aim", "rush", "daze"] as const) { actor.show({ ...beast, mode, sore: 0.1 }, 0.05); expect(actor.root.visible).toBe(true); }
      actor.show({ ...beast, mode: "gone", t: 1 }, 0.05);
      expect(actor.root.visible).toBe(false);
    }
  });
  it("une chasse : coups, morsures, vie qui baisse", () => {
    const scene = new Scene(), noise = vi.fn(), fight = openFight(scene, { beasts, matter }, noise);
    fight.open("slime", 1);
    const near = () => { const at = fight.beasts[0]?.at ?? GATE; return { ...DEPART, at: { x: at.x, z: at.z + 1 }, heading: Math.PI }; };
    expect(fight.hit(near(), 1)).toBe(0);
    expect(fight.beasts.map(lifeOf)[0]).toBeCloseTo(2 / 3);
    let hurts = 0;
    const still = near();
    for (let i = 0; i < 200; i++) if (fight.step(still, 0.02).hurt) hurts++;
    expect(hurts).toBeGreaterThan(0);
    expect(fight.hit(near(), 5)).toBe(1);
    fight.open("boar", 1);
    for (let i = 0; i < 400; i++) fight.step({ ...DEPART, at: { x: GLADE.x, z: 8 } }, 0.02);
    expect(noise.mock.calls.map(([n]) => n)).toEqual(expect.arrayContaining(["gelee", "coup", "grogne"]));
    fight.close();
    expect(scene.children).toHaveLength(0);
  });
});

describe("partie complète", () => {
  let play: Play, cast: Cast;
  const run = (n: number, dt = 0.05): void => { for (let i = 0; i < n; i++) play.step(dt); };
  beforeEach(() => {
    const scene = new Scene(), streets = new Group(), glade = new Group(), hero = castActor(assets.people.hero, moves, matter, { size: 1, head: 1 }), stock = { props, beasts, matter };
    const light = { ambient: { color: { r: 0, g: 0, b: 0 }, intensity: 1 }, sun: { updateMatrixWorld: vi.fn() }, follow: vi.fn() } as unknown as Cast["light"];
    const camera = { position: { set: vi.fn() }, lookAt: vi.fn() } as unknown as Cast["camera"];
    cast = { town, glade: gladeTown(town), scenery: { town: streets, glade }, folks: settle(streets, town, assets, matter), hero, gear: castGear(scene, hero, stock), beacon: castBeacon(), parcel: castParcel(scene, props, matter), fight: openFight(scene, stock, vi.fn()), camera, light };
    play = createPlay(cast);
  });
  const folkAt = (id: string) => cast.folks.find((f) => f.folk.id === id)?.walk.at ?? ARCH;

  it("les habitants vivent, et celui qui parle ouvre la bouche", () => {
    liven(town, cast.folks, { x: 0, z: 60 }, { who: "baker", dt: 0.05 });
    const baker = cast.folks.find((f) => f.folk.id === "baker"), lady = cast.folks.find((f) => f.folk.id === "lady");
    expect(baker?.mouth?.root.visible).toBe(true);
    expect(lady?.mouth?.root.visible).toBe(false);
    expect(lady?.walk.at).not.toEqual(lady?.folk.at);
  });
  it("on parle, on ramasse le colis en marchant dessus, on suit la flèche", () => {
    play.put({ at: { ...folkAt("baker"), z: folkAt("baker").z + 1 } });
    run(1);
    expect(streetNow().near).toBe("baker");
    speakTo("baker");
    run(3);
    expect(cast.beacon.root.visible).toBe(false);
    pick({ do: "close" });
    run(1);
    expect(radar.target?.kind).toBe("item");
    play.put({ at: radar.target?.at ?? ARCH });
    run(1);
    expect(streetNow()).toMatchObject({ save: { step: "carry" }, shout: "Colis ramassé !" });
    run(1);
    expect(radar.target?.kind).toBe("npc");
    run(60);
    expect(streetNow().shout).toBeNull();
    Object.assign(pad, { y: 1 });
    play.put({ at: { x: 0, z: 10 } });
    run(20);
    expect(radar.hero.z).toBeLessThan(9);
  });
  it("la pièce de Colin attend devant la boulangerie", () => {
    store({ ...FRESH, mission: 9, step: "fetch" });
    run(1);
    expect(Math.hypot((radar.target?.at.x ?? 0) - town.bakery.x, (radar.target?.at.z ?? 0) - town.bakery.z)).toBeCloseTo(Math.hypot(1, 5.6));
  });
  it("la porte mène à la clairière ; on y gagne, et on rentre", () => {
    store({ ...FRESH, prey: "fight", kills: 2, track: "hunt" });
    play.put({ at: ARCH });
    run(1);
    expect(streetNow().near).toBe("gate");
    wish.travel = true;
    run(1);
    expect(streetNow().place).toBe("glade");
    expect(cast.scenery.glade.visible).toBe(true);
    expect(cast.fight.beasts).toHaveLength(1);
    for (let i = 0; i < 12 && streetNow().save.prey === "fight"; i++) {
      const at = cast.fight.beasts[0]?.at ?? GATE;
      tell({ hearts: 4 });
      play.put({ at: { x: at.x, z: at.z + 1 }, heading: Math.PI });
      pad.hit = true;
      run(14);
    }
    expect(streetNow().save).toMatchObject({ prey: "back", kills: 3 });
    play.put({ at: GATE });
    run(1);
    expect(streetNow().near).toBe("gate");
    wish.travel = true;
    run(1);
    expect(streetNow().place).toBe("town");
  });
  it("sans cœur, on se réveille en ville et la chasse peut reprendre", () => {
    store({ ...FRESH, hunt: 1, prey: "fight", track: "hunt" });
    wish.travel = true;
    run(1);
    run(1);
    expect(streetNow().foe).toBe(1);
    tell({ hearts: 1 });
    for (let i = 0; i < 600 && streetNow().place === "glade"; i++) run(1);
    expect(streetNow()).toMatchObject({ place: "town", hearts: 4, foe: null, save: { prey: "fight" } });
  });
});
