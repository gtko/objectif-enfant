/** Fait vivre la rue : charge le décor, anime les personnages, suit les commandes et mesure la fluidité. */
import { PerspectiveCamera, Scene } from "three/webgpu";
import { pad } from "../scene/game";
import { type Actor, castActor } from "./actor";
import { type Assets, loadAssets } from "./assets";
import { type Folk, folkOf, nearest, stroll, type Walk } from "./crowd";
import { type Engine, startEngine } from "./engine";
import { Gauge, nextTier, TIERS, type Tier } from "./gauge";
import { boxOf, floorAt, indoors, type Town } from "./ground";
import { DEPART, type Eye, EYE, motionOf, type Runner, shotOf, stepEye, stepRunner } from "./hero";
import { streetNow, tell } from "./link";
import { type Matter, matterOf } from "./matter";
import { type Daylight, daylight } from "./sky";
import { buildTown } from "./town";

export interface StageOptions { tier?: Tier | undefined; webgl?: boolean }
export interface Stage { step(dt: number): void; render(): void; stop(): void; /** Pour les captures : place le héros et la caméra. */ put(runner: Partial<Runner>, eye?: Partial<Eye>): void }
interface Neighbour { folk: Folk; walk: Walk; actor: Actor }

const townOf = ({ layout }: Assets): Town => ({ boxes: layout.solids.map(boxOf), bakery: { x: layout.bakery[0], z: layout.bakery[1], turn: (layout.bakery[2] * Math.PI) / 180 } });

function settle(scene: Scene, town: Town, assets: Assets, matter: Matter): Neighbour[] {
  return folkOf(town).map((folk) => {
    const actor = castActor(assets.people[folk.body], assets.moves, matter, folk);
    actor.play(folk.move);
    actor.place(folk.at.x, floorAt(town, folk.at), folk.at.z, folk.heading);
    scene.add(actor.root);
    return { folk, actor, walk: { at: folk.at, heading: folk.heading, next: 0 } };
  });
}
function liven(town: Town, neighbours: readonly Neighbour[], hero: Runner, dt: number): void {
  for (const n of neighbours) {
    const { walk, moving } = stroll(n.folk, n.walk, hero.at, dt), pace = n.folk.pace ?? 1;
    n.walk = walk;
    n.actor.play(moving ? (pace > 2 ? "Jog_Fwd_Loop" : "Walk_Loop") : n.folk.move, moving ? (pace > 2 ? 1.05 : pace) : 1);
    n.actor.place(walk.at.x, floorAt(town, walk.at), walk.at.z, walk.heading);
    n.actor.update(dt);
  }
}
/** Dans la boulangerie, le ciel laisse la place à la lueur du four et des bougies. */
function mood({ ambient, sun }: Daylight, inside: boolean, dt: number): void {
  const t = Math.min(1, dt * 5), aim = inside ? { sky: [1, 0.8, 0.58], force: 3.2 } : { sky: [0.5, 0.66, 1], force: 2 }, [r = 1, g = 1, b = 1] = aim.sky;
  ambient.color.r += (r - ambient.color.r) * t;
  ambient.color.g += (g - ambient.color.g) * t;
  ambient.color.b += (b - ambient.color.b) * t;
  ambient.intensity += (aim.force - ambient.intensity) * t;
  sun.updateMatrixWorld();
}

interface Drive { engine: Engine; camera: PerspectiveCamera; step(dt: number): void; /** Qualité imposée dans l'adresse. */ fixed: Tier | undefined }
/** Boucle d'images : taille de l'écran, pas de temps, mesure de fluidité. */
function drive(canvas: HTMLCanvasElement, { engine, camera, step, fixed }: Drive): () => void {
  const gauge = new Gauge(40);
  let last = 0, frame = 0, size = "";
  const fit = (): void => {
    const { clientWidth: w, clientHeight: h } = canvas, next = `${w}x${h}`;
    if (next === size || !w || !h) return;
    size = next;
    engine.resize(w, h);
    camera.aspect = w / h;
    camera.fov = w > h ? 52 : 66;
    camera.updateProjectionMatrix();
  };
  const tick = (now: number): void => {
    frame = requestAnimationFrame(tick);
    fit();
    const gap = now - last;
    last = now;
    if (gap > 1000) { gauge.reset(); return; }
    step(Math.min(0.05, gap / 1000));
    engine.render();
    const reading = gauge.push(gap);
    if (!reading) return;
    const tier = streetNow().tier, next = fixed ?? nextTier(tier, reading);
    tell({ ...reading, tier: next });
    if (next === tier) return;
    engine.setTier(next);
    gauge.reset(40);
  };
  frame = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(frame);
}

export async function startStreet(canvas: HTMLCanvasElement, options: StageOptions = {}): Promise<Stage> {
  const tier = options.tier ?? "high", scene = new Scene(), camera = new PerspectiveCamera(52, 16 / 9, 0.1, 260);
  const assets = await loadAssets((part) => tell({ part })), town = townOf(assets), matter = matterOf(assets.texture), light = daylight(scene, TIERS[tier].shadow);
  scene.add(buildTown(assets, matter, light.sun));
  const neighbours = settle(scene, town, assets, matter), hero = castActor(assets.people.hero, assets.moves, matter, { size: 0.76, head: 1.4, cloth: 0x4a5ea8 });
  scene.add(hero.root);
  let runner = DEPART, eye = EYE;
  const step = (dt: number): void => {
    runner = stepRunner(town, runner, { x: pad.x, y: pad.y, jump: pad.jump, yaw: eye.yaw }, dt);
    eye = stepEye(town, eye, runner, { turn: pad.turn, tilt: pad.tilt, dt });
    Object.assign(pad, { turn: 0, tilt: 0, jump: false });
    const motion = motionOf(runner), shot = shotOf(eye, runner);
    hero.play(motion.name, motion.speed);
    hero.place(runner.at.x, runner.y, runner.at.z, runner.heading);
    hero.update(dt);
    liven(town, neighbours, runner, dt);
    camera.position.set(shot.x, shot.y, shot.z);
    camera.lookAt(runner.at.x, shot.lookY, runner.at.z);
    light.follow(runner.at.x, runner.at.z);
    mood(light, indoors(town, runner.at), dt);
    tell({ near: nearest(neighbours.map((n) => ({ id: n.folk.id, at: n.walk.at })), runner.at) });
  };
  await assets.settled();
  const engine = await startEngine(canvas, scene, camera, { tier, webgl: options.webgl ?? false });
  const halt = drive(canvas, { engine, camera, step, fixed: options.tier });
  tell({ status: "ready", api: engine.api, tier });
  return { step, render: engine.render, stop: () => { halt(); engine.dispose(); }, put: (r, e) => { runner = { ...runner, ...r }; eye = { ...eye, ...e }; } };
}
