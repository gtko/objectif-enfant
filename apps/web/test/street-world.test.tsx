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
import { boxOf, type Town } from "../src/ui/street/ground";
import { ARCH, DENS } from "../src/ui/street/guide";
import { DEPART } from "../src/ui/street/hero";
import { type Arena, spawn } from "../src/ui/street/hunt";
import { pick, radar, resetStreet, speakTo, store, streetNow, tell } from "../src/ui/street/link";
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
  const face = box("visage", "MI_Skin");
  face.geometry.morphAttributes.position = [0, 1, 2].map(() => face.geometry.getAttribute("position"));
  face.updateMorphTargets();
  return root.add(...bones, box("tenue", "MI_Peasant"), face) as Group;
};
const beasts = named("slime", "slime-face", "hat-crown", "hat-mage", "boar-body", "boar-head", "boar-fl", "boar-fr", "boar-bl", "boar-br"), props = named("sword", "axe", "shield", "it-loaf", "it-coin", "g-Fern_1");
const moves = ["Idle_Loop", "Walk_Loop", "Jog_Fwd_Loop", "Sword_Attack", "Hit_Chest", "Idle_Talking_Loop", "Interact"].map((n) => new AnimationClip(n, 1, []));
const assets: Assets = { street: new Group(), plants: named("P_Pine_5"), region: new Group(), props, beasts, moves, layout: { plants: [], solids: [], bakery: [-9.6, 8.4, 88], houses: [], towers: [] }, people: { hero: body(), baker: body(), seller: body(), walker: body(), smith: body() }, texture: () => new Texture(), settled: async () => [] };
const den: Arena = { x: 300, z: 0, r: 16, boxes: [], floor: () => 2 };
const faces = (o: { root: Group }): number[] => { let found: number[] = []; o.root.traverse((c) => { const m = c as Mesh; if (m.morphTargetInfluences?.length === 3) found = m.morphTargetInfluences; }); return found; };
const town: Town = { boxes: [boxOf([0, -24, 2, 2, 0])], bakery: { x: -9.6, z: 8.4, turn: 1.53 } };

beforeEach(() => { resetPad(); resetStreet(); localStorage.clear(); });
afterEach(() => vi.clearAllMocks());

describe("objets et bouches", () => {
  it("un objet inconnu donne un groupe vide, la gelée ne fait pas d'ombre", () => {
    expect(castProp(props, "inconnu", matter).children).toHaveLength(0);
    const jelly = castProp(new Group().add(box("j", "MI_Jelly")) as Group, "j", matter).children[0] as Mesh;
    expect(jelly.castShadow).toBe(false);
  });
  it("la vraie bouche du visage s'ouvre avec la voix puis se referme", () => {
    const root = body(), mouth = castMouth(root), shapes = faces({ root });
    const hold = (lips: Parameters<typeof mouth.move>[0]): number[] => { for (let i = 0; i < 30; i++) mouth.move(lips, 0.05); return shapes.map((v) => Math.round(v * 100) / 100); };
    expect(hold({ open: 1, shape: 1 })).toEqual([1, 0, 0]);
    expect(hold({ open: 1, shape: 0 })).toEqual([0.7, 1, 0]);
    expect(hold({ open: 1, shape: 2 })).toEqual([0.75, 0, 1]);
    expect(hold(null)).toEqual([0, 0, 0]);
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

describe("monstres", () => {
  it("chaque état se voit, et la bête vaincue disparaît", () => {
    for (const kind of ["slime", "boar"] as const) {
      const [beast] = spawn(kind, 1, den), actor = castBeast(kind, beasts, matter);
      if (!beast) throw new Error("pas de bête");
      for (const mode of ["roam", "hop", "aim", "rush", "daze"] as const) { actor.show({ ...beast, mode, sore: 0.1 }, 0.05); expect(actor.root.visible).toBe(true); }
      actor.show({ ...beast, mode: "gone", t: 1 }, 0.05);
      expect(actor.root.visible).toBe(false);
    }
  });
  it("une chasse : coups, morsures, vie qui baisse", () => {
    const scene = new Scene(), noise = vi.fn(), fight = openFight(scene, { beasts, matter }, noise);
    fight.open("slime", 1, den);
    const near = () => { const at = fight.beasts[0]?.at ?? den; return { ...DEPART, y: 2, at: { x: at.x, z: at.z + 1 }, heading: Math.PI }; };
    expect(fight.hit(near(), 1)).toBe(0);
    expect(fight.beasts.map(lifeOf)[0]).toBeCloseTo(2 / 3);
    let hurts = 0;
    const still = near();
    for (let i = 0; i < 200; i++) if (fight.step(still, 0.02).hurt) hurts++;
    expect(hurts).toBeGreaterThan(0);
    expect(fight.hit(near(), 5)).toBe(1);
    fight.open("boar", 1, den);
    for (let i = 0; i < 400; i++) fight.step({ ...DEPART, at: { x: den.x, z: 8 } }, 0.02);
    expect(noise.mock.calls.map(([n]) => n)).toEqual(expect.arrayContaining(["gelee", "coup", "grogne"]));
    fight.close();
    expect(scene.children).toHaveLength(0);
  });
});

describe("partie complète", () => {
  let play: Play, cast: Cast;
  /** Au sud de la porte, une campagne plate et sans obstacle. */
  const open: Town = { ...town, wide: { inside: (p) => p.z < 26 && Math.abs(p.x) < 19, height: () => 0, open: () => true, near: () => [] } };
  const run = (n: number, dt = 0.05): void => { for (let i = 0; i < n; i++) play.step(dt); };
  beforeEach(() => {
    const scene = new Scene(), streets = new Group(), hero = castActor(assets.people.hero, moves, matter, { size: 1, head: 1 }), stock = { props, beasts, matter };
    const light = { ambient: { color: { r: 0, g: 0, b: 0 }, intensity: 1 }, sun: { updateMatrixWorld: vi.fn() }, follow: vi.fn() } as unknown as Cast["light"];
    const camera = { position: { set: vi.fn() }, lookAt: vi.fn() } as unknown as Cast["camera"];
    cast = { town: open, region: { follow: vi.fn() }, folks: settle(streets, town, assets, matter), hero, gear: castGear(scene, hero, stock), beacon: castBeacon(), parcel: castParcel(scene, props, matter), fight: openFight(scene, stock, vi.fn()), camera, light };
    play = createPlay(cast);
  });
  const folkAt = (id: string) => cast.folks.find((f) => f.folk.id === id)?.walk.at ?? ARCH;

  it("les habitants vivent, et celui qui parle ouvre la bouche", () => {
    liven(town, cast.folks, { x: 0, z: 60 }, { who: "baker", dt: 0.05 });
    const baker = cast.folks.find((f) => f.folk.id === "baker"), lady = cast.folks.find((f) => f.folk.id === "lady");
    expect(baker && faces(baker.actor)[0]).toBeGreaterThan(0.3);
    expect(lady && faces(lady.actor)[0]).toBe(0);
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
  it("on passe la porte à pied, le repaire s'anime, on gagne et on rentre", () => {
    store({ ...FRESH, prey: "fight", kills: 2, track: "hunt" });
    run(1);
    expect([streetNow().place, cast.fight.beasts.length]).toEqual(["town", 0]);
    play.put({ at: ARCH });
    run(1);
    expect(streetNow().place).toBe("wild");
    expect(radar.target).toMatchObject({ kind: "place", at: DENS.slime });
    play.put({ at: { x: DENS.slime.x, z: DENS.slime.z - 60 } });
    run(1);
    expect(cast.fight.beasts).toHaveLength(1);
    for (let i = 0; i < 12 && streetNow().save.prey === "fight"; i++) {
      const at = cast.fight.beasts[0]?.at ?? den;
      tell({ hearts: 4 });
      play.put({ at: { x: at.x, z: at.z + 1 }, heading: Math.PI });
      pad.hit = true;
      run(14);
    }
    expect(streetNow().save).toMatchObject({ prey: "back", kills: 3 });
    play.put({ at: { x: 0, z: 20 } });
    run(1);
    expect(streetNow().place).toBe("town");
    play.put({ at: { x: 300, z: 300 } });
    run(1);
    expect(cast.fight.beasts).toHaveLength(0);
  });
  it("sans cœur, on se réveille en ville et la chasse peut reprendre", () => {
    store({ ...FRESH, hunt: 1, prey: "fight", track: "hunt" });
    play.put({ at: DENS.boar });
    run(2);
    expect(streetNow().foe).toBe(1);
    tell({ hearts: 1 });
    for (let i = 0; i < 600 && streetNow().place === "wild"; i++) run(1);
    expect(streetNow()).toMatchObject({ place: "town", hearts: 4, foe: null, save: { prey: "fight" } });
  });
});
