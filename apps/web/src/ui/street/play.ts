/** Une image de jeu : commandes, déplacements, livraisons, chasse, passage d'un lieu à l'autre. */
import type { Group, PerspectiveCamera } from "three/webgpu";
import { pad } from "../scene/game";
import type { Actor } from "./actor";
import type { Beacon, Parcel } from "./beacon";
import { nearest } from "./crowd";
import { type Fight, lifeOf } from "./fight";
import { liven, type Neighbour } from "./folks";
import type { Gear } from "./gear";
import { floorAt, indoors, type Spot, toWorld, type Town } from "./ground";
import { ARCH, dropSpot, type Place, type Target, targetOf, wayTo, type World } from "./guide";
import { DEPART, type Eye, EYE, motionOf, type Runner, shotOf, stepEye, stepRunner } from "./hero";
import { GATE } from "./hunt";
import { type Near, radar, store, streetNow, tell, wish } from "./link";
import { beaten, huntOf, missionOf, pickUp, propOf } from "./quest";
import { heartsOf, powerOf } from "./shop";
import type { Daylight } from "./sky";
import { music, sfx } from "./voice";

export interface Cast {
  town: Town; glade: Town; scenery: Readonly<Record<Place, Group>>;
  folks: readonly Neighbour[]; hero: Actor; gear: Gear; beacon: Beacon; parcel: Parcel; fight: Fight; camera: PerspectiveCamera; light: Daylight;
}
export interface Play { step(dt: number): void; put(runner: Partial<Runner>, eye?: Partial<Eye>): void }
interface State { runner: Runner; eye: Eye; item: Spot | null; /** Mission dont l'objet est posé. */ laid: number; stride: number; swing: number; shout: number; view: { x: number; y: number; z: number; lx: number; ly: number; lz: number } | null }

const away = (a: Spot, b: Spot): number => Math.hypot(a.x - b.x, a.z - b.z);
/** Dans la boulangerie, le ciel laisse la place à la lueur du four et des bougies. Un visage qui parle est mieux éclairé. */
function mood({ ambient, sun }: Daylight, { inside, talking }: { inside: boolean; talking: boolean }, dt: number): void {
  const t = Math.min(1, dt * 5), aim = inside ? { sky: [1, 0.8, 0.58], force: talking ? 4.2 : 3.2 } : { sky: [0.5, 0.66, 1], force: talking ? 3.4 : 2 }, [r = 1, g = 1, b = 1] = aim.sky;
  ambient.color.r += (r - ambient.color.r) * t;
  ambient.color.g += (g - ambient.color.g) * t;
  ambient.color.b += (b - ambient.color.b) * t;
  ambient.intensity += (aim.force - ambient.intensity) * t;
  sun.updateMatrixWorld();
}
function shout(state: State, text: string): void { state.shout = 2.2; tell({ shout: text }); }

/** Passe sous la porte : la ville disparaît, la clairière apparaît, et inversement. */
function travel(cast: Cast, state: State): void {
  const { place, save } = streetNow(), next: Place = place === "town" ? "glade" : "town", hunt = huntOf(save), full = heartsOf(save);
  cast.scenery.town.visible = next === "town";
  cast.scenery.glade.visible = next === "glade";
  const at = next === "glade" ? { x: GATE.x, z: GATE.z - 2.2 } : { x: ARCH.x, z: ARCH.z - 1.8 };
  state.runner = { ...DEPART, at, heading: Math.PI };
  state.eye = { ...EYE, yaw: 0 };
  state.view = null;
  if (next === "glade" && save.prey === "fight") cast.fight.open(hunt.beast, hunt.count - save.kills); else cast.fight.close();
  tell({ place: next, hearts: full, foe: null, near: null });
  music(next === "glade" ? "chasse" : "village");
}

/** L'objet à livrer attend par terre ; marcher dessus suffit pour le prendre. */
function parcels(cast: Cast, state: State, dt: number): void {
  const { save, place } = streetNow();
  if (save.step !== "fetch") state.laid = -1;
  else if (state.laid !== save.mission) {
    const giver = cast.folks.find((f) => f.folk.id === missionOf(save).from);
    // La pièce de Colin est vraiment devant la boulangerie.
    state.item = giver ? (propOf(save) === "it-coin" ? toWorld(cast.town.bakery, { x: 1, z: 5.6 }) : dropSpot(cast.town, giver.walk.at)) : null;
    state.laid = save.mission;
  }
  const lying = save.step === "fetch" && place === "town" ? state.item : null;
  cast.parcel.put(lying ? propOf(save) : null, lying, lying ? floorAt(cast.town, lying) : 0);
  cast.parcel.step(dt);
  if (!lying || streetNow().line || away(lying, state.runner.at) > 1) return;
  store(pickUp(save));
  sfx("ecus", 0.4);
  shout(state, "Colis ramassé !");
}

/** Coups donnés, coups reçus, monstres vaincus. */
function battle(cast: Cast, state: State, dt: number): void {
  const { save, hearts } = streetNow(), { fight, hero } = cast, before = state.swing;
  state.swing -= dt;
  if (pad.hit && state.swing <= 0) { state.swing = 0.62; hero.once("Sword_Attack", 1.7); sfx("epee", 0.5); }
  // Le coup porte au milieu du geste, pas à l'appui.
  if (before > 0.38 && state.swing <= 0.38) {
    const won = fight.hit(state.runner, powerOf(save));
    for (let i = 0; i < won; i++) store(beaten(streetNow().save));
    if (won) shout(state, streetNow().save.prey === "back" ? "Chasse réussie !" : "Bien joué !");
  }
  const { hurt, at } = fight.step(state.runner, dt);
  state.runner = { ...state.runner, at };
  const boar = fight.beasts.find((b) => b.kind === "boar" && b.mode !== "gone");
  tell({ foe: boar ? lifeOf(boar) : null });
  if (!hurt) return;
  hero.once("Hit_Chest", 1.3);
  tell({ hearts: hearts - 1 });
  if (hearts > 1) return;
  travel(cast, state);
  shout(state, "Tu es sonné ! Reprends des forces et retente ta chance");
}

/** Pendant une conversation, la caméra vient devant le visage de celui qui parle. */
function film(cast: Cast, state: State, dt: number): void {
  const { line } = streetNow(), { camera } = cast, { runner, eye } = state, shot = shotOf(eye, runner), speaker = line ? cast.folks.find((f) => f.folk.id === line.who) : undefined;
  let want = { x: shot.x, y: shot.y, z: shot.z, lx: runner.at.x, ly: shot.lookY, lz: runner.at.z };
  if (speaker) {
    const { at } = speaker.walk, tall = floorAt(cast.town, at) + 1.68 * speaker.folk.size, turn = Math.atan2(runner.at.x - at.x, runner.at.z - at.z) + 0.26, far = 0.95 + 0.4 * speaker.folk.size;
    want = { x: at.x + Math.sin(turn) * far, y: tall - 0.06, z: at.z + Math.cos(turn) * far, lx: at.x, ly: tall - 0.24, lz: at.z };
  }
  const now = state.view, t = speaker || (now && away({ x: now.x, z: now.z }, { x: want.x, z: want.z }) > 0.7) ? 1 - Math.exp(-7 * dt) : 1;
  const mix = (key: keyof typeof want): number => (now ? now[key] + (want[key] - now[key]) * t : want[key]);
  state.view = { x: mix("x"), y: mix("y"), z: mix("z"), lx: mix("lx"), ly: mix("ly"), lz: mix("lz") };
  camera.position.set(state.view.x, state.view.y, state.view.z);
  camera.lookAt(state.view.lx, state.view.ly, state.view.lz);
  cast.hero.root.visible = away(state.view, runner.at) > 0.85;
}

function nearOf(cast: Cast, place: Place, hero: Spot): Near {
  const { save } = streetNow();
  if (place === "glade") return away(GATE, hero) < 2 ? "gate" : null;
  const who = nearest(cast.folks.map((n) => ({ id: n.folk.id, at: n.walk.at })), hero);
  return who ?? (save.prey === "fight" && away(ARCH, hero) < 2.6 ? "gate" : null);
}
/** Boussole, mini-carte et flèche au-dessus de l'objectif. */
function guide(cast: Cast, state: State, dt: number): void {
  const { save, place } = streetNow(), { runner, eye } = state, town = place === "town" ? cast.town : cast.glade;
  const world: World = { place, folks: cast.folks.map((n) => ({ id: n.folk.id, at: n.walk.at })), beasts: cast.fight.beasts, item: state.item };
  const target: Target | null = targetOf(save, world, runner.at);
  cast.beacon.point(streetNow().line ? null : target, target ? floorAt(town, target.at) : 0, dt);
  Object.assign(radar, {
    hero: runner.at, heading: runner.heading, yaw: eye.yaw, target, way: target ? wayTo(town, runner.at, target.at) : null,
    folks: place === "town" ? world.folks.map((f) => f.at) : [], beasts: cast.fight.beasts.filter((b) => b.mode !== "gone").map((b) => b.at),
  });
}
/** Déplacement du héros et de la caméra d'après les commandes. */
function walk(cast: Cast, state: State, dt: number): void {
  const { line, shop, place } = streetNow(), town = place === "town" ? cast.town : cast.glade, busy = line !== null || shop;
  state.runner = stepRunner(town, state.runner, { x: busy ? 0 : pad.x, y: busy ? 0 : pad.y, jump: pad.jump && !busy, yaw: state.eye.yaw }, dt);
  state.eye = stepEye(town, state.eye, state.runner, { turn: pad.turn, tilt: pad.tilt, dt });
  state.stride += state.runner.grounded ? state.runner.speed * dt : 0;
  if (state.stride > 1.35) { state.stride = 0; sfx("pas", 0.16); }
}

export function createPlay(cast: Cast): Play {
  const state: State = { runner: DEPART, eye: EYE, item: null, laid: -1, stride: 0, swing: 0, shout: 0, view: null };
  const step = (dt: number): void => {
    walk(cast, state, dt);
    if (wish.travel) { wish.travel = false; travel(cast, state); }
    const { place, line, save } = streetNow();
    if (place === "glade") battle(cast, state, dt); else liven(cast.town, cast.folks, state.runner.at, { who: line?.who ?? null, dt });
    parcels(cast, state, dt);
    Object.assign(pad, { turn: 0, tilt: 0, jump: false, hit: false });
    const { runner } = state, motion = motionOf(runner);
    cast.hero.play(motion.name, motion.speed);
    cast.hero.place(runner.at.x, runner.y, runner.at.z, runner.heading);
    cast.hero.update(dt);
    cast.gear.sync(save, place === "glade");
    cast.gear.step(runner.at, dt);
    film(cast, state, dt);
    guide(cast, state, dt);
    cast.light.follow(runner.at.x, runner.at.z);
    mood(cast.light, { inside: indoors(place === "town" ? cast.town : cast.glade, runner.at), talking: line !== null }, dt);
    tell({ near: nearOf(cast, streetNow().place, runner.at) });
    if (state.shout > 0 && (state.shout -= dt) <= 0) tell({ shout: null });
  };
  return { step, put: (runner, eye) => { state.runner = { ...state.runner, ...runner }; state.eye = { ...state.eye, ...eye }; state.view = null; } };
}
