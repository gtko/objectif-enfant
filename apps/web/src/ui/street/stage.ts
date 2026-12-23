/** Fait vivre la ville et la région : charge le décor, anime les personnages, suit les commandes et mesure la fluidité. */
import { PerspectiveCamera, Scene } from "three/webgpu";
import { pad } from "../scene/game";
import { type Assets, loadAssets } from "./assets";
import { openBar, type Phase } from "./bar";
import { castBeacon, castParcel } from "./beacon";
import { type Engine, startEngine } from "./engine";
import { Gauge, nextTier, TIERS, type Tier } from "./gauge";
import { castGear } from "./gear";
import { boxOf, floorAt, isClear, type Town } from "./ground";
import { type Eye, type Runner } from "./hero";
import { castKid } from "./kid/body";
import { FIRST_LOOK } from "./kid/look";
import { radar, streetNow, tell } from "./link";
import { castBurst } from "./skills/burst";
import { castTrail } from "./coach/trail";
import { openLife } from "./life/life";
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
import { openReveal } from "./reveal";
import { openAngler } from "./wild/angler";
import { openMount } from "./wild/mount";
import { openFox } from "./wild/fox";
import { openHarvest } from "./wild/harvest";
import { openPack } from "./wild/pack";
import { QUIET } from "./wild/quiet";
import { openAtlas } from "./wild/wilds";

export interface StageOptions { tier?: Tier | undefined; webgl?: boolean }
export interface Stage { step(dt: number): void; render(): void; stop(): void; /** Pour les captures : place le héros et la caméra. */ put(runner: Partial<Runner>, eye?: Partial<Eye>): void }

const townOf = ({ layout }: Assets): Town => ({ boxes: layout.solids.filter((s) => s[2] !== 30).map(boxOf), bakery: { x: layout.bakery[0], z: layout.bakery[1], turn: (layout.bakery[2] * Math.PI) / 180 } });

interface Drive { engine: Engine; camera: PerspectiveCamera; step(dt: number): void; /** Décor qui se montre peu à peu ; rend ce qu'il reste. */ reveal(): number; /** Ce qu'il reste à préparer avant que tout se voie. */ onLeft(count: number): void; /** Qualité imposée dans l'adresse. */ fixed: Tier | undefined }
/** Boucle d'images : taille de l'écran, pas de temps, mesure de fluidité. `calm` attend que tout ce qui a été ajouté se voie. */
function drive(canvas: HTMLCanvasElement, { engine, camera, step, reveal, onLeft, fixed }: Drive): { halt(): void; calm(): Promise<void> } {
  const gauge = new Gauge(40);
  let last = 0, frame = 0, size = "", quiet = 0, waiting: (() => void)[] = [];
  const fit = (): void => {
    const { clientWidth: w, clientHeight: h } = canvas, next = `${w}x${h}`;
    if (next === size || !w || !h) return;
    size = next;
    engine.resize(w, h);
    camera.aspect = w / h;
    camera.fov = w > h ? 52 : 66;
    camera.updateProjectionMatrix();
  };
  /** Pendant une arrivée, l'image saccade un peu : on ne juge pas la tablette là-dessus. */
  const settling = (): boolean => {
    const left = reveal() + engine.pending;
    onLeft(left);
    quiet = left > 0 ? 0 : quiet + 1;
    if (quiet < 3) { gauge.reset(); return true; }
    const done = waiting;
    waiting = [];
    for (const go of done) go();
    return false;
  };
  const measure = (gap: number): void => {
    const reading = gauge.push(gap);
    if (!reading) return;
    const tier = streetNow().tier, next = fixed ?? nextTier(tier, reading);
    tell({ ...reading, tier: next });
    if (next === tier) return;
    engine.setTier(next);
    gauge.reset(40);
  };
  const tick = (now: number): void => {
    frame = requestAnimationFrame(tick);
    fit();
    const gap = now - last;
    last = now;
    if (gap > 1000) gauge.reset();
    step(Math.min(0.05, gap / 1000));
    engine.render();
    if (!settling() && gap <= 1000) measure(gap);
  };
  frame = requestAnimationFrame(tick);
  return { halt: () => cancelAnimationFrame(frame), calm: () => new Promise((go) => { quiet = 0; waiting.push(go); }) };
}

/** Tout ce qui vit hors des murs : troupeaux, plantes, pêche. */
function wildlife(scene: Scene, town: Town, region: Region, { assets, matter }: { assets: Assets; matter: Matter }): Pick<Cast, "pack" | "harvest" | "angler" | "wilds" | "fox" | "mount" | "life"> {
  const busy = { of: (_key: string): boolean => false }, wilds = openAtlas(region.land, (key) => busy.of(key)), { bestiary, harvest: models } = assets;
  const pack = openPack(scene, { herds: wilds.herds, models: bestiary, matter, noise: sfx, den: (at, r) => ({ ...at, r, boxes: region.ground.near(at), floor: (p) => floorAt(town, p) }) }), harvest = openHarvest(scene, { patches: wilds.patches, models, matter });
  busy.of = (key) => pack.resting(key) || harvest.resting(key);
  return { pack, harvest, wilds, life: openLife(scene, { town, land: region.land, assets, matter }), mount: openMount(scene, bestiary, matter), angler: openAngler(scene, models, matter), fox: openFox(scene, bestiary, matter, { floor: (p) => floorAt(town, p), free: (p) => isClear(town, p) }) };
}

/** Images de décor montrées d'un coup : beaucoup derrière l'écran d'attente, peu quand on joue. */
const RUSH = 24, CALM = 4;
/** La ville et ses habitants : tout ce qu'il faut pour commencer à jouer. */
function openTown(assets: Assets, { scene, camera, tier }: { scene: Scene; camera: PerspectiveCamera; tier: Tier }): { cast: Cast; embody(): void; region: Region; matter: Matter; town: Town } {
  const matter = matterOf(assets.texture), region = buildRegion(assets, matter), town = { ...townOf(assets), wide: region.ground }, light = daylight(scene, TIERS[tier].shadow);
  const streets = buildTown(assets, matter, light.sun), stock = { props: assets.props, beasts: assets.beasts, matter };
  const hero = castKid({ ...assets, matter }, streetNow().save.look ?? FIRST_LOOK), beacon = castBeacon(), trail = castTrail(), lamp = castLamp(), clouds = castClouds(floorAt(town, PLACES.trone)), burst = castBurst(), folks = settle(streets, town, assets, matter);
  scene.add(streets, region.root, hero.root, beacon.root, trail.root, lamp.root, clouds.root, burst.root);
  const cast: Cast = {
    whole: false, town, region, folks, hero, beacon, trail, lamp, clouds, burst, camera, light, ...QUIET, wilds: openAtlas(region.land, () => false),
    parcel: castParcel(scene, assets.props, matter), gear: castGear(scene, hero, stock),
    director: createDirector({ town, folks, camera, scene, models: assets.bestiary, matter, flames: region.flames, sails: region.sails, bridge: region.bridge, city: region.city, fresco: region.fresco }),
  };
  radar.houses = assets.layout.houses;
  let body = (streetNow().save.look ?? FIRST_LOOK).body;
  /** L'enfant a choisi une fille ou un garçon : le héros change de corps, sans recharger. */
  const embody = (): void => {
    const look = streetNow().save.look ?? FIRST_LOOK;
    if (look.body === body) return;
    ({ body } = look);
    cast.gear.leave();
    cast.hero.root.removeFromParent();
    cast.hero = castKid({ ...assets, matter }, look);
    cast.gear = castGear(scene, cast.hero, stock);
    scene.add(cast.hero.root);
  };
  return { embody, cast, region, matter, town };
}

/** Le reste du royaume : sur une mauvaise connexion, on réessaie tant que le jeu est ouvert. */
async function fetchRest(assets: Assets, gone: () => boolean): Promise<void> {
  for (let wait = 2000; !gone(); wait = Math.min(30_000, wait * 2)) {
    try { await assets.rest(); return; } catch { tell({ shout: "Le reste du royaume arrive bientôt" }); }
    await new Promise((go) => { setTimeout(go, wait); });
  }
}

export async function startStreet(canvas: HTMLCanvasElement, options: StageOptions = {}): Promise<Stage> {
  const tier = options.tier ?? "high", scene = new Scene(), camera = new PerspectiveCamera(52, 16 / 9, 0.12, 1300);
  const bar = openBar((part) => tell({ part }));
  let gone = false, held = false, phase: Phase = "files";
  const assets = await loadAssets((part) => bar.at(phase, part));
  phase = "paint";
  const { cast, embody, region, matter, town } = openTown(assets, { scene, camera, tier }), play = createPlay(cast);
  play.step(0.001);
  await assets.settled();
  const engine = await startEngine(canvas, scene, camera, { tier, webgl: options.webgl ?? false }), rush = openReveal(RUSH), trickle = openReveal(CALM);
  rush.add(scene);
  const { halt, calm } = drive(canvas, { engine, camera, step: (dt) => { embody(); play.step(dt); }, reveal: () => rush.step() + (held ? 0 : trickle.step()), onLeft: bar.left, fixed: options.tier });
  await calm();
  tell({ status: "ready", api: engine.api, tier });
  Object.assign(pad, { hit: false, jump: false });
  const settleRealm = async (): Promise<void> => {
    await fetchRest(assets, () => gone);
    if (gone) return;
    const life = wildlife(scene, town, region, { assets, matter }), fresh = region.settle();
    // Caché tout de suite, montré quand ses images sont là : jamais tout d'un coup.
    held = true;
    for (const root of fresh) trickle.add(root);
    await assets.settled().finally(() => { held = false; });
    Object.assign(cast, life, { whole: true });
  };
  void settleRealm();
  return { step: play.step, render: engine.render, put: play.put, stop: () => { gone = true; halt(); engine.dispose(); } };
}
