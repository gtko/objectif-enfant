import { AnimationClip, Bone, BoxGeometry, Group, Mesh, MeshBasicMaterial, Scene, Texture } from "three/webgpu";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { pad, resetPad } from "../src/ui/scene/game";
import type { Assets } from "../src/ui/street/assets";
import { castBeacon, castParcel } from "../src/ui/street/beacon";
import { liven, settle } from "../src/ui/street/folks";
import { castGear, wearHat } from "../src/ui/street/gear";
import { castTrail } from "../src/ui/street/coach/trail";
import { boxOf, type Town } from "../src/ui/street/ground";
import { ARCH, goalText } from "../src/ui/street/guide";
import { castKid } from "../src/ui/street/kid/body";
import { FIRST_LOOK } from "../src/ui/street/kid/look";
import { orders, endFishing, pick, radar, replay, resetStreet, speakTo, store, streetNow, tell } from "../src/ui/street/link";
import { powerOf } from "../src/ui/street/shop";
import { castBurst } from "../src/ui/street/skills/burst";
import { type SkillId, SKILLS } from "../src/ui/street/skills/skills";
import { DASH } from "../src/ui/street/skills/technique";
import { giantLife, giantOf, REWARD } from "../src/ui/street/late/giant";
import { visit } from "../src/ui/street/late/visit";
import { castClouds } from "../src/ui/street/late/clouds";
import { BREATH } from "../src/ui/street/late/summit";
import { castMouth } from "../src/ui/street/mouth";
import { createPlay, type Play } from "../src/ui/street/play";
import { courage, HELP, rescue } from "../src/ui/street/battle";
import { DEPART, EYE } from "../src/ui/street/hero";
import { castProp } from "../src/ui/street/props";
import { TOWNS } from "../src/ui/street/region/atlas";
import { FRESH, type Save } from "../src/ui/street/quest";
import { dusk, gloom } from "../src/ui/street/gloom";
import type { Cast, State } from "../src/ui/street/roster";
import { QUESTS } from "../src/ui/street/tale/chapters";
import { createDirector, secsOf, viewAt } from "../src/ui/street/tale/director";
import { PLACES } from "../src/ui/street/tale/places";
import { SCENES } from "../src/ui/street/tale/scenes";
import { openAngler } from "../src/ui/street/wild/angler";
import { castLamp } from "../src/ui/street/tale/lamp";
import { openMount } from "../src/ui/street/wild/mount";
import { openFox, skirt, trot, wishOf } from "../src/ui/street/wild/fox";
import { openHarvest } from "../src/ui/street/wild/harvest";
import { openPack } from "../src/ui/street/wild/pack";

vi.mock("../src/ui/street/voice", () => ({ lengthOf: () => 1, say: vi.fn(), hush: vi.fn(), speaking: () => false, sfx: vi.fn(), lipsOf: (who: string) => (who === "baker" ? { open: 1, shape: 2 } : null) }));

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
const assets: Assets = { street: new Group(), back: new Group(), rest: async () => undefined, bestiary: new Group(), harvest: new Group(), plants: named("P_Pine_5"), region: new Group(), props, beasts, moves: { boy: moves, girl: moves, baker: moves, seller: moves, walker: moves, smith: moves }, layout: { plants: [], solids: [], bakery: [-9.6, 8.4, 88], houses: [], towers: [] }, people: { boy: body(), girl: body(), baker: body(), seller: body(), walker: body(), smith: body() }, texture: () => new Texture(), settled: async () => [] };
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
    const scene = new Scene(), hero = castKid({ ...assets, matter }, FIRST_LOOK), gear = castGear(scene, hero, { props, beasts, matter }), wear = vi.spyOn(hero, "wear");
    const at = (name: string): number => hero.root.getObjectByName(name)?.children.length ?? -1, worn = { hat: "hat-crown", weapon: "axe", shield: "shield", pet: "slime", cloth: "red" };
    gear.sync({ ...FRESH, worn, step: "carry" }, true);
    expect([at("Head"), at("hand_r"), at("lowerarm_l")]).toEqual([1, 1, 1]);
    expect(wear).toHaveBeenLastCalledWith(FIRST_LOOK, 0xc8323c);
    gear.sync({ ...FRESH, step: "carry" }, false);
    expect([at("Head"), at("hand_r"), at("lowerarm_l")]).toEqual([0, 0, 0]);
    const pet = scene.children[0] as Group;
    gear.step({ x: 50, y: 0, z: 0 }, 0.1);
    expect(pet.position.x).toBeGreaterThan(40);
    gear.step({ x: 53, y: 0, z: 0 }, 0.1);
    gear.step({ x: pet.position.x, y: 0, z: pet.position.z }, 0.1);
    expect(pet.position.y).toBe(0);
    gear.leave();
    expect(scene.children).not.toContain(pet);
    expect(wearHat(undefined, beasts, matter, { name: "hat-mage", hooded: false }).children).toHaveLength(1);
  });
});

const life = vi.fn(() => false);
describe("partie complète", () => {
  let play: Play, cast: Cast;
  /** Au sud de la porte, une campagne plate et sans obstacle. */
  const open: Town = { ...town, wide: { inside: (p) => p.z < 26 && Math.abs(p.x) < 19, height: () => 0, open: () => true, near: () => [], water: (p) => (p.x > 200 ? 5 : -9) } };
  const run = (n: number, dt = 0.05): void => { for (let i = 0; i < n; i++) play.step(dt); };
  beforeEach(() => {
    const scene = new Scene(), streets = new Group(), hero = castKid({ ...assets, matter }, FIRST_LOOK), models = new Group();
    const light = { ambient: { color: { r: 0, g: 0, b: 0 }, intensity: 1 }, sun: { updateMatrixWorld: vi.fn() }, follow: vi.fn() } as unknown as Cast["light"];
    const camera = { position: { set: vi.fn() }, lookAt: vi.fn() } as unknown as Cast["camera"], flames = { root: new Group(), light: vi.fn(), step: vi.fn() }, sails = vi.fn(), bridge = vi.fn(), city = vi.fn(), fresco = vi.fn(), folks = settle(streets, town, assets, matter);
    const herds = [{ key: "h", id: "slime" as const, count: 1, at: { x: -34, z: 116 }, r: 11, seed: 3 }], patches = [{ key: "p", id: "ble", at: { x: 60, z: 60 }, y: 0, turn: 0 }];
    cast = {
      whole: true, town: open, region: { follow: vi.fn(), flames, sails, bridge, city, fresco }, folks, hero, gear: castGear(scene, hero, { props, beasts, matter }), beacon: castBeacon(), trail: castTrail(), parcel: castParcel(scene, props, matter), camera, light,
      pack: openPack(scene, { herds, models, matter, noise: vi.fn(), luck: () => 1, den: (at, r) => ({ ...at, r, boxes: [], floor: () => 0 }) }), harvest: openHarvest(scene, { patches, models, matter }), angler: openAngler(scene, models, matter), mount: openMount(scene, models, matter), clouds: castClouds(0), burst: castBurst(), fox: openFox(scene, models, matter, { floor: () => 0, free: () => true }), lamp: castLamp(), life: { step: life },
      director: createDirector({ town: open, folks, camera, scene, models, matter, flames, sails, bridge, city, fresco }),
      wilds: { herds, patches, plant: () => ({ x: 60, z: 60 }), herd: () => ({ x: -34, z: 116 }), shore: () => ({ x: 200, z: 60 }), landing: () => ({ x: 0, z: 25 }), haven: () => "valdore" },
    };
    play = createPlay(cast);
    gloom.value = 0;
    tell({ playing: true, save: errand });
  });
  /** Après l'histoire : livraisons et chasses seulement. */
  const errand: Save = { ...FRESH, tools: ["serpe"], tale: 99, track: "mission" };
  /** Passe la cinématique en cours. */
  const skip = (): void => { orders.skip = true; run(1); };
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
    expect(radar.target?.at).toEqual({ x: 60, z: 60 });
    store({ ...streetNow().save, step: "fetch" });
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
    store({ ...errand, mission: 9, step: "fetch" });
    run(1);
    expect(Math.hypot((radar.target?.at.x ?? 0) - town.bakery.x, (radar.target?.at.z ?? 0) - town.bakery.z)).toBeCloseTo(Math.hypot(1, 5.6));
  });
  it("on passe la porte à pied, on bat les gelées, on gagne et on rentre", () => {
    store({ ...errand, prey: "fight", kills: 2, track: "hunt" });
    run(1);
    expect([streetNow().place, cast.pack.beasts.length]).toEqual(["town", 0]);
    play.put({ at: ARCH });
    run(1);
    expect(streetNow().place).toBe("wild");
    expect(radar.target).toMatchObject({ kind: "place", at: { x: -34, z: 116 } });
    play.put({ at: { x: -34, z: 90 } });
    run(12);
    expect(radar.target?.kind).toBe("beast");
    let life = 1;
    for (let i = 0; i < 20 && streetNow().save.prey === "fight"; i++) {
      const at = cast.pack.beasts[0]?.at ?? ARCH;
      tell({ hearts: 4 });
      play.put({ at: { x: at.x, z: at.z + 1 }, heading: Math.PI });
      pad.hit = true;
      run(14);
      life = Math.min(life, streetNow().foe ?? 1);
    }
    expect(life).toBeLessThan(1);
    expect(streetNow().save).toMatchObject({ prey: "back", kills: 3 });
    expect(streetNow().save.xp).toBeGreaterThan(0);
    play.put({ at: { x: 0, z: 20 } });
    run(1);
    expect(streetNow().place).toBe("town");
  });
  it("sans cœur, on se réveille en ville et la chasse peut reprendre", () => {
    store({ ...errand, prey: "fight", track: "hunt" });
    play.put({ at: { x: -34, z: 113 } });
    run(1);
    tell({ hearts: 1 });
    for (let i = 0; i < 900 && !streetNow().shout?.startsWith("Tu es sonné"); i++) run(1);
    expect(radar.hero).toEqual({ x: 0, z: 25 });
    expect(streetNow()).toMatchObject({ hearts: 4, foe: null, save: { prey: "fight" } });
  });
  it("à bout de forces, le chef s'en va et le héros se réveille en ville", () => {
    const state: State = { runner: { ...DEPART, at: { x: 90, z: 60 } }, eye: EYE, item: null, laid: -1, stride: 0, swing: 0, said: null, shout: 0, view: null, won: 0, look: 0, cast: 0, town: "valdore" };
    rescue(cast, state);
    expect([state.runner.at, cast.pack.beasts.length, streetNow().hearts]).toEqual([{ x: 0, z: 25 }, 0, 4]);
  });
  it("récolter : le bouton apparaît près du blé, et la livraison avance", () => {
    store({ ...errand, step: "need" });
    play.put({ at: { x: 60, z: 61 } });
    run(1);
    expect(streetNow().beside?.id).toBe("ble");
    for (let i = 0; i < 5 && !streetNow().save.bag.ble; i++) { orders.cut = true; run(1); }
    expect(streetNow().save.bag.ble).toBeGreaterThan(0);
    expect(streetNow().shout).toContain("de blé");
  });
  it("pêcher : l'eau est proposée au bord, la canne se montre, le poisson va dans le sac", () => {
    play.put({ at: { x: 197, z: 60 } });
    run(8);
    expect(streetNow().shore).not.toBeNull();
    tell({ fishing: "prairie" });
    run(2);
    expect(streetNow().shore).toBeNull();
    endFishing({ fish: "gardon", cm: 12 });
    run(1);
    expect(streetNow()).toMatchObject({ fishing: null, save: { bag: { gardon: 1 } } });
  });
  it("la carte ramène dans une ville découverte, jamais dans une autre", () => {
    play.put({ at: { x: 60, z: 90 } });
    orders.travel = "mouette";
    run(1);
    expect(radar.hero.z).toBeGreaterThan(80);
    orders.travel = "valdore";
    tell({ panel: "map" });
    run(1);
    expect([radar.hero, streetNow().panel]).toEqual([{ x: 0, z: 25 }, null]);
  });
  it("arriver dans une ville la note sur la carte", () => {
    const [, port] = TOWNS;
    play.put({ at: port.at });
    run(1);
    expect(streetNow().save.seen).toContain(port.id);
    expect(streetNow().shout).toBe(`Ville découverte : ${port.name}`);
  });

  it("une cinématique joue, puis rend la main et fait avancer l'histoire", () => {
    store(FRESH);
    run(1);
    expect(streetNow().film).toBe(SCENES.ouverture.shots[0]?.text);
    const total = SCENES.ouverture.shots.reduce((sum, _, n) => sum + secsOf("ouverture", n), 0);
    run(Math.ceil(total * 20) + 4);
    expect(streetNow()).toMatchObject({ film: null, save: { tale: 0, stage: 1 } });
    expect(viewAt({ from: [0, 0, 0, 0, 0, 0], to: [2, 2, 2, 2, 2, 2], secs: 1 }, 0.5)).toEqual([1, 1, 1, 1, 1, 1]);
  });
  it("la nuit : on arrive à la Flamme, elle s'éteint, les couleurs s'en vont", () => {
    store({ ...FRESH, tale: 3 });
    play.put({ at: PLACES.flamme });
    run(2);
    expect(streetNow().film).not.toBeNull();
    for (let i = 0; i < 900 && gloom.value < 0.7; i++) run(1);
    expect(streetNow().film).not.toBeNull();
    expect(cast.region.flames.light).toHaveBeenCalledWith([]);
    skip();
    expect(streetNow().save).toMatchObject({ tale: 3, stage: 2 });
    run(200);
    expect(gloom.value).toBeCloseTo(0.5, 1);
  });
  it("le chef attend dans sa tanière ; vaincu, l'étincelle apparaît, puis la Flamme se rallume", () => {
    store({ ...FRESH, tale: 5, stage: 2 });
    run(300);
    skip();
    expect(streetNow().save.stage).toBe(3);
    run(2);
    const chief = (): { x: number; z: number } => cast.pack.beasts.find((b) => b.boss)?.at ?? PLACES.taniere;
    for (let i = 0; i < 60 && streetNow().save.stage === 3; i++) {
      tell({ hearts: 4 });
      play.put({ at: { x: chief().x, z: chief().z + 1.6 }, heading: Math.PI });
      pad.hit = true;
      run(14);
    }
    expect(streetNow()).toMatchObject({ foe: null, save: { stage: 4 } });
    run(260);
    skip();
    store({ ...streetNow().save, stage: 7 });
    run(560);
    skip();
    expect(streetNow().save.tale).toBe(6);
    expect(cast.region.flames.light).toHaveBeenLastCalledWith(["valdore"]);
  });
  it("Barnabé remonte le vieux pont, et il reste debout", () => {
    const tale = QUESTS.findIndex((q) => q.id === "planches"), stage = QUESTS[tale]?.steps.findIndex((s) => s.do === "scene" && s.id === "pont") ?? 0;
    store({ ...FRESH, tale, stage });
    run(1);
    expect(cast.region.bridge).not.toHaveBeenLastCalledWith(true);
    run(Math.ceil(SCENES.pont.shots.reduce((sum, _, n) => sum + secsOf("pont", n), 0) * 20) + 6);
    expect(cast.region.bridge).toHaveBeenLastCalledWith(true);
    expect(streetNow().save.tale).toBe(tale + 1);
  });
  it("le nom du roi réveille la ville sous le sable", () => {
    const tale = QUESTS.findIndex((q) => q.id === "gardien"), stage = QUESTS[tale]?.steps.findIndex((s) => s.do === "scene" && s.id === "ville") ?? 0;
    store({ ...FRESH, tale, stage });
    run(1);
    expect(cast.region.city).not.toHaveBeenLastCalledWith(true);
    run(Math.ceil(SCENES.ville.shots.reduce((sum, _, n) => sum + secsOf("ville", n), 0) * 20) + 6);
    expect(cast.region.city).toHaveBeenLastCalledWith(true);
    expect(streetNow().save).toMatchObject({ tale, stage: stage + 1 });
  });
  it("le clair de lune réveille la fresque du temple", () => {
    const tale = QUESTS.findIndex((q) => q.id === "souvenir"), stage = QUESTS[tale]?.steps.findIndex((s) => s.do === "scene" && s.id === "fresque") ?? 0;
    store({ ...FRESH, tale, stage });
    run(2);
    expect(cast.region.fresco).toHaveBeenLastCalledWith(true);
  });
  it("sur Flocon, le héros galope assis ; dès qu'il frappe, il saute à terre", () => {
    store({ ...FRESH, tale: QUESTS.length, track: "deliver", worn: { mount: "flocon" } });
    play.put({ at: { x: 0, z: 60 } });
    run(2);
    Object.assign(pad, { x: 0, y: 1 });
    run(20);
    const high = cast.hero.root.position.y;
    expect(high).toBeGreaterThan(0.6);
    pad.hit = true;
    run(1);
    expect(cast.hero.root.position.y).toBeLessThan(0.2);
    Object.assign(pad, { x: 0, y: 0, hit: false });
  });
  it("la tour des nuages : les gardiens arrivent, l'étage est gagné, le suivant s'ouvre après un répit", () => {
    const climber: Save = { ...FRESH, tale: QUESTS.length, track: "tower", xp: 9000 }, { trone } = PLACES;
    store(climber);
    run(2);
    expect([cast.clouds.root.visible, cast.pack.guards]).toEqual([true, null]);
    play.put({ at: { x: trone.x, z: trone.z } });
    run(2);
    expect(cast.pack.guards).toBe(3);
    expect(streetNow().shout).toBe("Étage 1");
    expect(radar.target?.kind).toBe("beast");
    const beat = (): void => { for (const b of cast.pack.beasts) cast.pack.hit({ ...DEPART, at: { x: b.at.x, z: b.at.z + 0.5 }, heading: Math.PI }, 9999); };
    beat();
    run(1);
    expect([streetNow().save.tower, streetNow().save.coins, cast.pack.guards]).toEqual([1, 12, null]);
    run(Math.ceil(BREATH / 0.05) + 2);
    expect(cast.pack.guards).toBe(3);
    play.put({ at: { x: 0, z: 60 } });
    run(2);
    expect(cast.pack.guards).toBeNull();
    store({ ...climber, tower: 4 });
    play.put({ at: { x: trone.x, z: trone.z } });
    run(Math.ceil(BREATH / 0.05) + 2);
    expect(streetNow().foeName).toBe("Le grand sanglier de mousse");
    store({ ...streetNow().save, track: "hunt" });
    run(1);
    expect(cast.pack.guards).toBeNull();
  });
  it("revoir une scène du livre ne fait pas avancer l'histoire et ramène le héros à sa place", () => {
    play.put({ at: { x: 40, z: 90 } });
    run(1);
    const before = streetNow().save;
    replay("aube");
    run(2);
    expect(streetNow().film).not.toBeNull();
    skip();
    expect([streetNow().film, streetNow().save.tale, streetNow().save.stage]).toEqual([null, before.tale, before.stage]);
    run(1);
    expect(radar.hero.x).toBeCloseTo(40, 0);
  });
  it("après trois chutes, deux cœurs de plus", () => {
    const state = { runner: DEPART, eye: EYE, view: null, falls: 0 } as unknown as State;
    for (let i = 1; i < HELP.falls; i++) rescue(cast, state);
    expect(streetNow()).toMatchObject({ hearts: courage({ falls: 0 }, errand) });
    rescue(cast, state);
    expect(streetNow().hearts).toBe(courage({ falls: 0 }, errand) + HELP.hearts);
    expect(streetNow().shout).toContain("Mélusine");
  });
  it("une technique frappe, protège, soigne ou fait bondir, puis se repose", () => {
    play.put({ at: { x: -34, z: 110 }, heading: 0 });
    tell({ save: { ...errand, skill: "tourbillon" }, hearts: 2 });
    run(4);
    const blow = vi.spyOn(cast.pack, "hit"), cast_ = (skill: SkillId): void => { tell({ save: { ...streetNow().save, skill } }); orders.skill = true; run(1); };
    cast_("tourbillon");
    expect(blow).toHaveBeenCalledWith(expect.anything(), powerOf(errand) * 2, SKILLS.tourbillon.blow?.reach);
    expect(streetNow().wait).toBe(8);
    run(1);
    expect(cast.burst.root.visible).toBe(true);
    cast_("tourbillon");
    expect(blow).toHaveBeenCalledTimes(1);
    play.put({ at: { x: 30, z: 60 } });
    run(170);
    tell({ hearts: 2 });
    cast_("soin");
    expect(streetNow().hearts).toBe(4);
    run(610);
    const from = { ...radar.hero };
    cast_("elan");
    run(Math.ceil(DASH / 0.05) + 1);
    expect(Math.hypot(radar.hero.x - from.x, radar.hero.z - from.z)).toBeGreaterThan(3);
    run(130);
    tell({ hearts: 4 });
    cast_("bouclier");
    vi.spyOn(cast.pack, "step").mockImplementation((hero) => ({ hurt: true, at: hero.at }));
    run(40);
    expect(streetNow().hearts).toBe(4);
    run(42);
    expect(streetNow().hearts).toBeLessThan(4);
  });
  it("le géant de la semaine attend dans son repaire, une fois par semaine", () => {
    const save: Save = { ...errand, tale: QUESTS.length, track: "giant" }, giant = giantOf(save);
    if (!giant) throw new Error("pas de géant");
    tell({ save });
    run(1);
    expect([cast.pack.guards, goalText(save, "wild")]).toEqual([null, `Géant de la semaine : ${giant.boss.name.replace(/^L/, "l")}`]);
    const { x, z } = PLACES[giant.place];
    play.put({ at: { x, z: z + 20 } });
    run(2);
    expect([cast.pack.guards, cast.pack.beasts.find((b) => b.boss)?.most]).toEqual([1, giantLife(save, giant.boss)]);
    vi.spyOn(cast.pack, "guards", "get").mockReturnValue(0);
    run(1);
    expect(streetNow().save).toMatchObject({ coins: REWARD.coins, dust: REWARD.dust, track: "mission", tale: QUESTS.length });
    expect(visit(cast, { runner: DEPART } as unknown as State)).toBe(false);
  });
  it("le moulin se bloque, le roi des gelées en sort et s'enfuit ; pardonné, il rend l'étincelle", () => {
    store({ ...FRESH, tale: 8, stage: 5 });
    run(1);
    const seconds = (id: "roue" | "ami" | "phare"): number => SCENES[id].shots.reduce((sum, _, n) => sum + secsOf(id, n), 0);
    run(Math.ceil(seconds("roue") * 20) + 6);
    expect(cast.region.sails).toHaveBeenCalledWith(true);
    expect(cast.region.sails).toHaveBeenLastCalledWith(false);
    expect(streetNow().save).toMatchObject({ tale: 9, stage: 0 });
    store({ ...FRESH, tale: 10, stage: 4 });
    run(Math.ceil(seconds("ami") * 20) + 6);
    expect(cast.region.sails).toHaveBeenLastCalledWith(true);
    store({ ...FRESH, tale: 10, stage: 7 });
    run(Math.ceil(seconds("phare") * 20) + 6);
    expect(cast.region.flames.light).toHaveBeenLastCalledWith(["valdore", "mouette"]);
    expect(streetNow().save).toMatchObject({ tale: 11, worn: { cloth: "marin" } });
  });
  it("la nuit des lanternes : il fait noir dans la forêt, Pipo a disparu, puis tout s'illumine", () => {
    const quest = (id: string): number => QUESTS.findIndex((q) => q.id === id), pipo = () => cast.folks.find((f) => f.folk.id === "pipo")?.actor.root.visible;
    store({ ...FRESH, tale: quest("recherche"), stage: 0 });
    play.put({ at: PLACES.lanterne });
    run(200);
    expect(dusk.value).toBeGreaterThan(0.6);
    expect([pipo(), cast.lamp.root.visible]).toEqual([false, true]);
    for (const [id, stage] of [["recherche", 2], ["reine", 2], ["reine", 4], ["reine", 6]] as const) {
      const now = quest(id), step = QUESTS[now]?.steps[stage];
      if (step?.do !== "scene") throw new Error("pas une cinématique");
      store({ ...FRESH, tale: now, stage });
      run(Math.ceil(SCENES[step.id].shots.reduce((sum, _, n) => sum + secsOf(step.id, n), 0) * 20) + 6);
      expect(streetNow().film, step.id).toBeNull();
    }
    expect(streetNow().save).toMatchObject({ tale: quest("reine") + 1, worn: { cloth: "lucioles" } });
    expect(cast.region.flames.light).toHaveBeenLastCalledWith(["valdore", "mouette", "lanterne"]);
    play.put({ at: PLACES.lanterne });
    run(200);
    expect([pipo(), dusk.value < 0.05, cast.lamp.root.visible]).toEqual([true, true, false]);
  });
  it("Roussette court devant pendant la piste, attend, puis suit le héros une fois offerte", () => {
    const fox = vi.spyOn(cast.fox, "step"), piste = QUESTS.findIndex((q) => q.id === "piste");
    store({ ...FRESH, tale: piste, stage: 1 });
    play.put({ at: { x: 170, z: 250 } });
    run(20);
    expect(fox).toHaveBeenLastCalledWith(expect.anything(), PLACES.souche, { shown: true, dt: 0.05 });
    store({ ...FRESH, tale: 99, worn: { pet: "renardeau" } });
    run(2);
    expect(fox).toHaveBeenLastCalledWith(expect.anything(), null, { shown: true, dt: 0.05 });
    store({ ...FRESH, tale: 99 });
    run(1);
    expect(fox).toHaveBeenLastCalledWith(expect.anything(), null, { shown: false, dt: 0.05 });
    const hero = { x: 0, z: 0 }, goal = { x: 0, z: 40 };
    expect(wishOf(hero, { x: 0, z: 3 }, goal)).toEqual({ x: 0, z: 6 });
    expect(wishOf(hero, { x: 0, z: 14 }, goal)).toEqual({ x: 0, z: 14 });
    expect(wishOf(hero, { x: 0, z: 2 }, null)).toEqual({ x: 0, z: 2 });
    expect(trot(hero, { x: 0, z: 60 }, goal, 0.1)).toEqual({ at: { x: 1.6, z: 1.2 }, speed: 0 });
    // Une maison barre la route : elle en fait le tour, sans jamais y entrer.
    const free = (p: { x: number; z: number }): boolean => Math.abs(p.x) > 4 || p.z < 5 || p.z > 11;
    let trail = { at: { x: 0.5, z: 0 }, side: 1 };
    for (let i = 0; i < 200 && trail.at.z < 13; i++) { const long = Math.hypot(trail.at.x, 16 - trail.at.z) / 0.4; trail = skirt(trail.at, { x: trail.at.x - trail.at.x / long, z: trail.at.z + (16 - trail.at.z) / long }, trail.side, free); expect(free(trail.at)).toBe(true); }
    expect(trail.at.z).toBeGreaterThanOrEqual(13);
    expect(skirt(hero, goal, 1, () => false)).toEqual({ at: hero, side: 1 });
    let at = { x: 0, z: 0.5 };
    for (let i = 0; i < 80; i++) at = trot(hero, at, goal, 0.05).at;
    expect(at.z).toBeGreaterThan(5.5);
  });
  it("loin d'un habitant, il n'est ni dessiné ni animé", () => {
    const shown = (id: string): boolean | undefined => cast.folks.find((f) => f.folk.id === id)?.actor.root.visible;
    play.put({ at: { x: 0, z: 10 } });
    run(1);
    expect([shown("baker"), shown("captain")]).toEqual([true, false]);
    play.put({ at: PLACES.port });
    run(1);
    expect([shown("baker"), shown("captain"), shown("nino")]).toEqual([false, true, true]);
  });
});
