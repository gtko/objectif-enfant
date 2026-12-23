/** Une image de jeu : commandes, déplacements, livraisons, histoire, passage d'un lieu à l'autre. */
import { pad } from "../scene/game";
import { battle, courage, gathering, shoreline } from "./battle";
import { nearest } from "./crowd";
import { liven } from "./folks";
import { darken, DULL, sink } from "./gloom";
import { floorAt, indoors, type Spot, toWorld } from "./ground";
import { dropSpot, type Place, type Target, targetOf, wayTo, type World } from "./guide";
import { DEPART, type Eye, EYE, motionOf, type Runner, shotOf, stepEye, stepRunner } from "./hero";
import { type StreetHud, isBusy, type Near, orders, radar, store, streetNow, tell } from "./link";
import { towerOpen } from "./late/tower";
import { missionOf, pickUp, propOf } from "./quest";
import { TOWNS } from "./region/atlas";
import { biomeAt, townAt } from "./region/land";
import type { Cast, State } from "./roster";
import type { Daylight } from "./sky";
import { awayFrom as away, PLACES, reached } from "./tale/places";
import type { SceneId } from "./tale/scenes";
import { advance, bridgeStands, cityStands, frescoShines, isGloomy, isNight, litFlames, lostChild, sailsTurn, sceneNow, stepNow } from "./tale/story";
import { type Ears, openEars } from "./sound/ears";
import { sfx } from "./voice";
import { missingFor, toolFor } from "./tools/tools";
import { rides } from "./wild/mount";

/** Force de la nuit : on doit toujours voir où l'on marche. */
const DARK = 0.9;
/** Le sable est si clair qu'il faut une nuit plus profonde dans les scènes du désert. */
const DUNES = 1.15;
export interface Play { step(dt: number): void; put(runner: Partial<Runner>, eye?: Partial<Eye>): void }

/** Dans la boulangerie, le ciel laisse la place à la lueur du four et des bougies. Un visage qui parle est mieux éclairé. */
function mood({ ambient, sun }: Daylight, { inside, talking, wild }: { inside: boolean; talking: boolean; wild: boolean }, dt: number): void {
  const t = Math.min(1, dt * 5), aim = inside ? { sky: [1, 0.8, 0.58], force: talking ? 4.2 : 3.2 } : { sky: [0.5, 0.66, 1], force: talking ? 3.6 : wild ? 2.6 : 2.7 }, [r = 1, g = 1, b = 1] = aim.sky;
  ambient.color.r += (r - ambient.color.r) * t;
  ambient.color.g += (g - ambient.color.g) * t;
  ambient.color.b += (b - ambient.color.b) * t;
  ambient.intensity += (aim.force - ambient.intensity) * t;
  sun.updateMatrixWorld();
}

/** Ville ou campagne ; arriver dans une ville rend les cœurs et la note sur la carte. */
function borders(cast: Cast, state: State): void {
  const { place, save } = streetNow(), next: Place = cast.town.wide?.inside(state.runner.at) ?? true ? "town" : "wild", town = TOWNS[townAt(state.runner.at)];
  if (next !== place) tell({ place: next, ...(next === "town" ? { hearts: courage(state, save), foe: null } : {}) });
  if (!town || town.id === state.town) return;
  state.town = town.id;
  const known = save.seen.includes(town.id);
  if (!known) store({ ...save, seen: [...save.seen, town.id] });
  if (town.id !== "valdore") tell({ shout: known ? town.name : `Ville découverte : ${town.name}`, hearts: courage(state, save) });
}
/** Voyage rapide vers une ville découverte. */
function travel(cast: Cast, state: State): void {
  const { travel: town } = orders;
  orders.travel = null;
  if (!town || !streetNow().save.seen.includes(town)) return;
  const at = cast.wilds.landing(town);
  state.runner = { ...DEPART, at, y: floorAt(cast.town, at) };
  state.view = null;
  tell({ panel: null });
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
  tell({ shout: "Colis ramassé !" });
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

const nearOf = (cast: Cast, hero: Spot): Near => nearest(cast.folks.filter((n) => n.actor.root.visible).map((n) => ({ id: n.folk.id, at: n.walk.at })), hero);
/** Boussole, mini-carte et flèche au-dessus de l'objectif. */
function guide(cast: Cast, state: State, dt: number): void {
  const { save, place } = streetNow(), { runner, eye } = state, { town, pack, wilds } = cast;
  const world: World = { place, folks: cast.folks.map((n) => ({ id: n.folk.id, at: n.walk.at })), beasts: pack.beasts, item: state.item, plant: wilds.plant, herd: wilds.herd, shore: wilds.shore };
  const target: Target | null = targetOf(save, world, runner.at);
  const busy = isBusy(streetNow()), way = target ? wayTo(town, runner.at, target.at) : null;
  cast.beacon.point(busy ? null : target, target ? floorAt(town, target.at) : 0, dt);
  cast.trail.show(runner.at, busy || !radar.trail ? null : way, (p) => floorAt(town, p), dt);
  Object.assign(radar, {
    hero: runner.at, heading: runner.heading, yaw: eye.yaw, target, way,
    folks: world.folks.map((f) => f.at), beasts: pack.beasts.filter((b) => b.mode !== "gone").map((b) => b.at),
  });
}
/** Le héros est-il sur sa monture ? */
const mounted = (state: State): boolean => { const hud = streetNow(); return rides(hud.save, { wild: hud.place === "wild", fighting: state.swing > 0 || hud.foe !== null, busy: Boolean(hud.fishing) || hud.line !== null }); };
/** Déplacement du héros et de la caméra d'après les commandes. */
function walk(cast: Cast, state: State, ears: Ears, dt: number): void {
  const { town } = cast, busy = isBusy(streetNow());
  state.runner = stepRunner(town, state.runner, { x: busy ? 0 : pad.x, y: busy ? 0 : pad.y, jump: pad.jump && !busy, yaw: state.eye.yaw, ride: mounted(state) }, dt);
  state.eye = stepEye(town, state.eye, state.runner, { turn: pad.turn, tilt: pad.tilt, dt });
  state.stride += state.runner.grounded ? state.runner.speed * dt : 0;
  if (state.stride > 1.35) { state.stride = 0; ears.step(state.runner.at); }
}
/** L'annonce du milieu de l'écran s'efface d'elle-même. */
function fade(state: State, dt: number): void {
  const { shout } = streetNow();
  if (shout !== state.said) { state.said = shout; state.shout = 2.4; return; }
  if (shout && (state.shout -= dt) <= 0) { state.said = null; tell({ shout: null }); }
}

/** Ouvre une cinématique, celle de l'histoire ou une page du livre à revoir : le héros prend sa place dans la scène. */
function openScene(cast: Cast, state: State, id: SceneId): void {
  const at = cast.director.spotOf(id);
  state.back = orders.replay ? state.runner : null;
  Object.assign(orders, { replay: null, skip: false });
  state.runner = { ...DEPART, at, y: floorAt(cast.town, at) };
  cast.pack.hide(true);
  tell({ film: "", shop: false, panel: null, beside: null, foe: null });
  cast.director.start(id);
}
/** Rend la main. Une scène revue ramène le héros là où il était ; sinon l'histoire avance. */
function closeScene(cast: Cast, state: State): void {
  cast.pack.hide(false);
  state.view = null;
  tell({ film: null });
  if (state.back) state.runner = state.back;
  else store(advance(streetNow().save));
  state.back = null;
}
/** La cinématique que l'histoire attend, ou celle que l'on veut revoir ; jamais pendant une conversation ou une pêche. */
const sceneWanted = (hud: StreetHud): SceneId | null => (hud.playing && !hud.line && !hud.fishing ? (orders.replay ?? sceneNow(hud.save)) : null);
/** Fait avancer la cinématique attendue, puis rend la main. Vrai tant qu'elle joue. */
function cinema(cast: Cast, state: State, dt: number): boolean {
  const hud = streetNow(), { director, region, hero } = cast, wanted = cast.whole ? sceneWanted(hud) : null;
  if (hud.film === null && wanted) openScene(cast, state, wanted);
  if (streetNow().film === null) return false;
  const now = orders.skip ? (director.stop(), null) : director.step(dt), { runner } = state;
  if (!now) { closeScene(cast, state); return false; }
  tell({ film: now.text, filmVoice: now.voice });
  hero.root.visible = true;
  hero.play("Idle_Loop");
  hero.place(runner.at.x, runner.y, runner.at.z, runner.heading);
  hero.update(dt);
  darken(!now.night ? 0 : biomeAt(now.look) === "desert" ? DUNES : DARK, dt * 2);
  cast.fox.step(runner.at, null, { shown: false, dt });
  cast.mount.carry(null, runner, dt);
  cast.lamp.follow(runner, now.night && isNight(streetNow().save, runner.at), dt);
  if (now.grey !== null) sink(now.grey ? DULL.scene : 0, dt * 2);
  region.follow(now.look, hud.tier, dt);
  cast.light.follow({ ...now.look, y: floorAt(cast.town, now.look) });
  cast.beacon.point(null, 0, dt);
  cast.trail.root.visible = false;
  mood(cast.light, { inside: false, talking: true, wild: true }, dt);
  return true;
}
/** Roussette guide pendant l'histoire ; une fois offerte, elle suit le héros. */
function companion(cast: Cast, state: State, dt: number): void {
  const { save } = streetNow(), step = stepNow(save), leads = save.track === "tale" && step?.do === "go" && step.fox === true;
  cast.fox.step(state.runner.at, leads ? PLACES[step.place] : null, { shown: leads || save.worn.pet === "renardeau", dt });
}
/** Ce que l'histoire change dans le monde : Flammes, couleurs, lieux atteints. */
function chronicle(cast: Cast, state: State, dt: number): void {
  const { save, line } = streetNow(), step = stepNow(save);
  cast.region.flames.light(litFlames(save));
  cast.region.sails(sailsTurn(save));
  cast.region.bridge(bridgeStands(save));
  cast.region.city(cityStands(save));
  cast.region.fresco(frescoShines(save));
  cast.clouds.show(towerOpen(save), dt);
  const night = isNight(save, state.runner.at);
  darken(night ? DARK * 0.8 : 0, dt);
  cast.lamp.follow(state.runner, night, dt);
  sink(isGloomy(save, state.runner.at) ? DULL.play : 0, dt);
  if (step?.do === "go" && !line && save.track === "tale" && reached(step.place, state.runner.at)) store(advance(save));
}
/** Le héros à l'écran, son équipement, la lumière et le décor qui le suivent. */
function dress(cast: Cast, state: State, dt: number): void {
  const { runner } = state, { place, line, save, tier, beside } = streetNow(), wild = place === "wild", ride = mounted(state), motion = motionOf(runner, ride), seat = cast.mount.carry(ride ? save.worn.mount ?? null : null, runner, dt);
  cast.hero.play(motion.name, motion.speed);
  cast.hero.place(runner.at.x, runner.y + seat, runner.at.z, runner.heading);
  cast.hero.gaze(cast.folks.find((n) => n.folk.id === streetNow().near)?.walk.at ?? null);
  cast.hero.update(dt);
  cast.gear.sync(save, wild && !streetNow().fishing, beside && !missingFor(save, beside.id) ? toolFor(beside.id) : null);
  cast.gear.step({ ...runner.at, y: runner.y }, dt);
  film(cast, state, dt);
  cast.light.follow({ ...runner.at, y: runner.y });
  cast.region.follow(runner.at, tier, dt);
  mood(cast.light, { inside: indoors(cast.town, runner.at), talking: line !== null, wild }, dt);
}

function outdoors(cast: Cast, state: State, dt: number): void {
  battle(cast, state, dt);
  gathering(cast, state, dt);
  shoreline(cast, state, dt);
}

export function createPlay(cast: Cast): Play {
  const state: State = { runner: DEPART, eye: EYE, item: null, laid: -1, stride: 0, swing: 0, said: null, shout: 0, view: null, won: 0, breath: 0, back: null, wait: 0, guard: 0, dash: 0, falls: 0, look: 0, cast: 0, town: "valdore" }, ears = openEars(cast);
  const rest = (): void => { Object.assign(pad, { turn: 0, tilt: 0, jump: false, hit: false }); };
  const step = (dt: number): void => {
    fade(state, dt);
    const filmed = cinema(cast, state, dt);
    ears.listen(state.runner.at, dt);
    if (filmed) { rest(); return; }
    travel(cast, state);
    walk(cast, state, ears, dt);
    borders(cast, state);
    if (cast.whole) outdoors(cast, state, dt);
    liven(cast.town, cast.folks, state.runner.at, { who: streetNow().line?.who ?? null, dt, lost: lostChild(streetNow().save) });
    companion(cast, state, dt);
    if (cast.life.step({ ...state.runner.at, y: state.runner.y }, isNight(streetNow().save, state.runner.at), dt)) sfx("envol", 0.25);
    parcels(cast, state, dt);
    chronicle(cast, state, dt);
    rest();
    dress(cast, state, dt);
    guide(cast, state, dt);
    tell({ near: nearOf(cast, state.runner.at) });
  };
  return { step, put: (runner, eye) => { state.runner = { ...state.runner, ...runner }; state.eye = { ...state.eye, ...eye }; state.view = null; } };
}
