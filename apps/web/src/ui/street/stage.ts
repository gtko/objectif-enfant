/** Fait vivre la ville et la clairière : charge le décor, anime les personnages, suit les commandes et mesure la fluidité. */
import { PerspectiveCamera, Scene } from "three/webgpu";
import { pad } from "../scene/game";
import { type Assets, loadAssets } from "./assets";
import { castBeacon, castParcel } from "./beacon";
import { type Engine, startEngine } from "./engine";
import { openFight } from "./fight";
import { Gauge, nextTier, TIERS, type Tier } from "./gauge";
import { castGear } from "./gear";
import { buildGlade } from "./glade";
import { boxOf, type Town } from "./ground";
import { type Eye, type Runner } from "./hero";
import { gladeTown } from "./hunt";
import { castActor } from "./actor";
import { radar, streetNow, tell } from "./link";
import { matterOf } from "./matter";
import { type Cast, createPlay } from "./play";
import { settle } from "./folks";
import { daylight } from "./sky";
import { buildTown } from "./town";
import { sfx } from "./voice";

export interface StageOptions { tier?: Tier | undefined; webgl?: boolean }
export interface Stage { step(dt: number): void; render(): void; stop(): void; /** Pour les captures : place le héros et la caméra. */ put(runner: Partial<Runner>, eye?: Partial<Eye>): void }

const townOf = ({ layout }: Assets): Town => ({ boxes: layout.solids.map(boxOf), bakery: { x: layout.bakery[0], z: layout.bakery[1], turn: (layout.bakery[2] * Math.PI) / 180 } });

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
  const streets = buildTown(assets, matter, light.sun), glade = buildGlade(assets, matter), stock = { props: assets.props, beasts: assets.beasts, matter };
  const hero = castActor(assets.people.hero, assets.moves, matter, { size: 0.76, head: 1.4, cloth: 0x4a5ea8, hair: 0x3a2618 }), beacon = castBeacon(), folks = settle(streets, town, assets, matter);
  scene.add(streets, glade, hero.root, beacon.root);
  const cast: Cast = {
    town, glade: gladeTown(town), scenery: { town: streets, glade }, folks, hero, beacon, camera, light,
    parcel: castParcel(scene, assets.props, matter), gear: castGear(scene, hero, stock), fight: openFight(scene, stock, sfx),
  };
  radar.houses = assets.layout.houses;
  const play = createPlay(cast);
  play.step(0.001);
  await assets.settled();
  const engine = await startEngine(canvas, scene, camera, { tier, webgl: options.webgl ?? false });
  const halt = drive(canvas, { engine, camera, step: play.step, fixed: options.tier });
  tell({ status: "ready", api: engine.api, tier });
  Object.assign(pad, { hit: false, jump: false });
  return { step: play.step, render: engine.render, put: play.put, stop: () => { halt(); engine.dispose(); } };
}
