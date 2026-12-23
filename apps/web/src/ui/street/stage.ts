/** Fait vivre la ville et la région : charge le décor, anime les personnages, suit les commandes et mesure la fluidité. */
import { PerspectiveCamera, Scene } from "three/webgpu";
import { pad } from "../scene/game";
import { type Assets, loadAssets } from "./assets";
import { castBeacon, castParcel } from "./beacon";
import { type Engine, startEngine } from "./engine";
import { Gauge, nextTier, TIERS, type Tier } from "./gauge";
import { castGear } from "./gear";
import { boxOf, floorAt, isClear, type Town } from "./ground";
import { type Eye, type Runner } from "./hero";
import { castActor } from "./actor";
import { radar, streetNow, tell } from "./link";
import { castBurst } from "./skills/burst";
import { castClouds } from "./late/clouds";
import { type Matter, matterOf } from "./matter";
import { createPlay } from "./play";
import { settle } from "./folks";
import { buildRegion, type Region } from "./region/region";
import type { Cast } from "./roster";
import { daylight } from "./sky";
import { createDirector } from "./tale/director";
import { PLACES } from "./tale/places";
import { castLamp } from "./tale/lamp";
import { buildTown } from "./town";
import { sfx } from "./voice";
import { openAngler } from "./wild/angler";
import { openMount } from "./wild/mount";
import { openFox } from "./wild/fox";
import { openHarvest } from "./wild/harvest";
import { openPack } from "./wild/pack";
import { openAtlas } from "./wild/wilds";

export interface StageOptions { tier?: Tier | undefined; webgl?: boolean }
export interface Stage { step(dt: number): void; render(): void; stop(): void; /** Pour les captures : place le héros et la caméra. */ put(runner: Partial<Runner>, eye?: Partial<Eye>): void }

const townOf = ({ layout }: Assets): Town => ({ boxes: layout.solids.filter((s) => s[2] !== 30).map(boxOf), bakery: { x: layout.bakery[0], z: layout.bakery[1], turn: (layout.bakery[2] * Math.PI) / 180 } });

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

/** Tout ce qui vit hors des murs : troupeaux, plantes, pêche. */
function wildlife(scene: Scene, town: Town, region: Region, { assets, matter }: { assets: Assets; matter: Matter }): Pick<Cast, "pack" | "harvest" | "angler" | "wilds" | "fox" | "mount"> {
  const busy = { of: (_key: string): boolean => false }, wilds = openAtlas(region.land, (key) => busy.of(key)), { bestiary, harvest: models } = assets;
  const pack = openPack(scene, { herds: wilds.herds, models: bestiary, matter, noise: sfx, den: (at, r) => ({ ...at, r, boxes: region.ground.near(at), floor: (p) => floorAt(town, p) }) }), harvest = openHarvest(scene, { patches: wilds.patches, models, matter });
  busy.of = (key) => pack.resting(key) || harvest.resting(key);
  return { pack, harvest, wilds, mount: openMount(scene, bestiary, matter), angler: openAngler(scene, models, matter), fox: openFox(scene, bestiary, matter, { floor: (p) => floorAt(town, p), free: (p) => isClear(town, p) }) };
}

export async function startStreet(canvas: HTMLCanvasElement, options: StageOptions = {}): Promise<Stage> {
  const tier = options.tier ?? "high", scene = new Scene(), camera = new PerspectiveCamera(52, 16 / 9, 0.12, 1300);
  const assets = await loadAssets((part) => tell({ part })), matter = matterOf(assets.texture), region = buildRegion(assets, matter), town = { ...townOf(assets), wide: region.ground }, light = daylight(scene, TIERS[tier].shadow);
  const streets = buildTown(assets, matter, light.sun), stock = { props: assets.props, beasts: assets.beasts, matter };
  const hero = castActor(assets.people.hero, assets.moves.hero, matter, { size: 0.76, head: 1.4, cloth: 0x4a5ea8, hair: 0x3a2618 }), beacon = castBeacon(), lamp = castLamp(), clouds = castClouds(floorAt(town, PLACES.trone)), burst = castBurst(), folks = settle(streets, town, assets, matter);
  scene.add(streets, region.root, hero.root, beacon.root, lamp.root, clouds.root, burst.root);
  const cast: Cast = {
    town, region, folks, hero, beacon, lamp, clouds, burst, camera, light,
    parcel: castParcel(scene, assets.props, matter), gear: castGear(scene, hero, stock), ...wildlife(scene, town, region, { assets, matter }),
    director: createDirector({ town, folks, hero, camera, scene, models: assets.bestiary, matter, flames: region.flames, sails: region.sails, bridge: region.bridge, city: region.city, fresco: region.fresco }),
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
