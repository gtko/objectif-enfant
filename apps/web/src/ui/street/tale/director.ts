/** Le lecteur de cinématiques : caméra, habitants convoqués, voix, dragon, chef et étincelle. */
import { Group, type Material, type Mesh, MeshBasicMaterial, type PerspectiveCamera, type Scene as World } from "three/webgpu";
import { type BeastActor, castBestiary } from "../bestiaire/cast";
import { type Beast, spawnBoss, spawnHerd } from "../bestiaire/rules";
import { bossOf, type SpeciesId } from "../bestiaire/species";
import type { Actor } from "../actor";
import { gather, type Neighbour } from "../folks";
import { floorAt, type Spot, type Town } from "../ground";
import type { Matter } from "../matter";
import type { Flames } from "../region/flames";
import { hush, lengthOf, say, type Teller } from "../voice";
import { castLanterns, sparkle } from "./lamp";
import { PLACES } from "./places";
import { type Effect, type SceneId, SCENES, sceneVoice, type Shot, type View } from "./scenes";

export interface Crew { town: Town; folks: readonly Neighbour[]; hero: Actor; camera: PerspectiveCamera; scene: World; models: Group; matter: Matter; flames: Flames; sails(turn: boolean): void; bridge(up: boolean): void; city(up: boolean): void; fresco(lit: boolean): void }
export interface Director {
  start(id: SceneId): void;
  /** Avance ; rend le sous-titre et l'endroit filmé, ou `null` quand c'est fini. */
  step(dt: number): { text: string; /** Son enregistrement. */ voice: string; look: Spot; /** Part de gris voulue. */ grey: boolean | null; /** Il fait nuit. */ night: boolean } | null;
  /** Coupe la scène. */
  stop(): void;
  /** Où se retrouve le héros à la fin. */
  spotOf(id: SceneId): Spot;
}

const ease = (k: number): number => k * k * (3 - 2 * k);
/** Durée d'un plan : au moins le temps de la phrase. */
export const secsOf = (id: SceneId, n: number): number => { const shot = SCENES[id].shots[n]; return shot ? Math.max(shot.secs, shot.text ? lengthOf(sceneVoice(id, n)) + 0.6 : 0) : 0; };
export const viewAt = ({ from, to }: Shot, k: number): View => from.map((v, i) => v + ((to[i] ?? v) - v) * ease(Math.min(1, k))) as unknown as View;

/** Une silhouette sombre : on devine le dragon, on ne le voit pas encore. */
function silhouette(models: Group, matter: Matter): BeastActor {
  const actor = castBestiary("dragonnet", models, matter), dark: Material = new MeshBasicMaterial({ color: 0x241c30, fog: false });
  actor.root.traverse((o) => { if ("isMesh" in o) { (o as Mesh).material = dark; o.castShadow = false; } });
  return actor;
}
const still = (at: Spot, id: Beast["id"], boss?: string): Beast => ({ id, ...(boss ? { boss } : {}), at, home: at, y: 0, heading: 0, hp: 1, mode: "roam", t: 0, sore: 9, seed: 3, shot: null });

interface Extras { root: Group; act(fx: Effect | undefined, k: number, dt: number): void }
const uses = (id: SceneId, fx: Effect): boolean => SCENES[id].shots.some((s) => s.fx === fx);
/** Direction prise par une bête qui s'en va, et son allure. */
const AWAY = 2.6, FAST = 6;
/** Le chef de la scène : il gronde, bondit de sa cachette ou s'enfuit. */
function castChief(id: SceneId, { models, matter, town }: Crew, middle: Spot): { actor: BeastActor; act(fx: Effect | undefined, k: number, dt: number): Beast } | null {
  const { beast } = SCENES[id];
  if (!beast) return null;
  const boss = bossOf(beast[0]), kind = boss?.kind ?? (beast[0] as SpeciesId), actor = castBestiary(kind, models, matter, boss?.id), arena = { x: middle.x + beast[1], z: middle.z + beast[2], r: 20, boxes: [], floor: (p: Spot) => floorAt(town, p) };
  let state: Beast = { ...(boss ? spawnBoss(arena, boss) : spawnHerd(arena, kind, 1)[0] as Beast), at: { x: arena.x, z: arena.z }, heading: 0.35 }, out = !uses(id, "sort");
  const moodOf = (runs: boolean, fx: Effect | undefined): Beast["mode"] => (runs ? "flee" : fx === "coup" ? "aim" : "roam");
  return {
    actor,
    act: (fx, k, dt) => {
      const runs = (fx === "fuite" || fx === "file") && k > 0.15, hops = fx === "sort" || (fx === "file" && runs), t = state.t + dt;
      out ||= fx === "sort";
      state = { ...state, t, mode: moodOf(runs, fx), y: hops ? Math.abs(Math.sin(t * 4.5)) * 1.1 : 0, heading: runs ? AWAY : state.heading, at: runs ? { x: state.at.x + Math.sin(AWAY) * FAST * dt, z: state.at.z + Math.cos(AWAY) * FAST * dt } : state.at };
      // Caché : assez petit pour ne pas se voir.
      return out ? state : { ...state, mode: "gone", t: 9 };
    },
  };
}
/** Le chef, le dragon, le roi et l'étincelle, seulement le temps d'une scène. */
function castExtras(id: SceneId, crew: Crew, middle: Spot): Extras {
  const { models, matter, town } = crew, root = new Group(), ground = (p: Spot): number => floorAt(town, p), hand = SCENES[id].spark ?? [1.95, 1.28, 1.95];
  const spark = sparkle(), shadow = uses(id, "ombre") ? silhouette(models, matter) : uses(id, "vol") ? castBestiary("dragonnet", models, matter, "braise") : null, king = uses(id, "roi") ? castBestiary("feufollet", models, matter, "roi-oublie") : null, chief = castChief(id, crew, middle), lanterns = uses(id, "envol") ? castLanterns() : null;
  let clock = 0, fled = false, flown = 0;
  spark.visible = false;
  root.add(spark, ...[shadow, king, chief?.actor].flatMap((a) => (a ? [a.root] : [])));
  if (lanterns) { lanterns.root.position.set(middle.x, ground(middle), middle.z); root.add(lanterns.root); }
  const show = (actor: BeastActor, b: Beast, dt: number): void => { actor.show(b, dt); actor.root.position.y += ground(b.at); };
  return {
    root,
    act: (fx, k, dt) => {
      clock += dt;
      if (fx === "fuite") fled = true;
      if (chief) show(chief.actor, chief.act(fx, k, dt), dt);
      if (shadow) {
        show(shadow, { ...still(middle, "dragonnet"), y: 13, heading: -Math.PI / 2, mode: "chase", t: clock }, dt);
        shadow.root.scale.setScalar(5);
        shadow.root.position.set(middle.x + 30 - k * 60, 13 + Math.sin(k * 5) * 2, middle.z - 19);
        // Couché dans le vent, ailes ouvertes.
        shadow.root.rotation.set(Math.sin(clock * 3) * 0.12, -Math.PI / 2, 0.95 + Math.sin(clock * 2) * 0.08, "ZYX");
        shadow.root.visible = fx === "ombre" || fx === "vol";
      }
      if (king) { show(king, still({ x: -32, z: -258 }, "feufollet", "roi-oublie"), dt); king.root.visible = fx === "roi"; }
      if (lanterns) { flown += fx === "envol" ? dt : 0; lanterns.root.visible = fx === "envol"; lanterns.rise(flown); }
      const [x, y, z] = fled ? [0, 0.8, 0] : hand;
      spark.visible = fx === "lueur" || fled;
      spark.position.set(middle.x + x, ground(middle) + y + Math.sin(clock * 3) * 0.06, middle.z + z);
      spark.scale.setScalar(1 + Math.sin(clock * 11) * 0.18);
    },
  };
}
/** La Flamme, le moulin, le pont et la ville enfouie pendant la scène. */
function burn({ flames, sails, bridge, city, fresco }: Crew, id: SceneId, fx: Effect | undefined): void {
  if (fx === "off") flames.light([]);
  if (fx === "on") flames.light(["valdore", SCENES[id].flame ?? "valdore"]);
  if (fx === "pont") bridge(true);
  if (fx === "ville") city(true);
  if (fx === "lune") fresco(true);
  if (fx === "ailes" || fx === "coince") sails(fx === "ailes");
}

interface Reel { id: SceneId; n: number; t: number; middle: Spot; places: Map<string, Spot>; extras: Extras; grey: boolean | null }
export function createDirector(crew: Crew): Director {
  let reel: Reel | null = null;
  const middleOf = (id: SceneId): Spot => { const { near } = SCENES[id]; return near ? { x: PLACES[near].x, z: PLACES[near].z } : { x: 0, z: 0 }; };
  const spotOf = (id: SceneId): Spot => { const m = middleOf(id), [x, z] = SCENES[id].hero ?? [0, 0]; return { x: m.x + x, z: m.z + z }; };
  const cue = (r: Reel): void => {
    const shot = SCENES[r.id].shots[r.n];
    r.t = 0;
    if (!shot) return;
    burn(crew, r.id, shot.fx);
    if (shot.fx === "off") r.grey = true;
    if (shot.fx === "on") r.grey = false;
    if (shot.text && shot.who) say(sceneVoice(r.id, r.n), shot.who);
  };
  const stop = (r: Reel): null => { r.extras.root.removeFromParent(); hush(); reel = null; return null; };
  /** Repère du plan : le lieu de la scène, le sol compris. */
  const film = (r: Reel, shot: Shot): Spot => {
    const [ox, oz] = shot.at ?? [r.middle.x, r.middle.z], base = shot.at || SCENES[r.id].near ? floorAt(crew.town, { x: ox, z: oz }) : 0, [x, y, z, lx, ly, lz] = viewAt(shot, r.t / secsOf(r.id, r.n));
    crew.camera.position.set(ox + x, base + y, oz + z);
    crew.camera.lookAt(ox + lx, base + ly, oz + lz);
    return { x: ox + lx, z: oz + lz };
  };
  return {
    spotOf,
    stop: () => { if (reel) stop(reel); },
    start: (id) => {
      const middle = middleOf(id), crowd = Object.entries(SCENES[id].crowd ?? {}).map(([who, [x, z]]) => [who, { x: middle.x + x, z: middle.z + z }] as const);
      reel = { id, n: 0, t: 0, middle, places: new Map(crowd), extras: castExtras(id, crew, middle), grey: null };
      crew.scene.add(reel.extras.root);
      cue(reel);
    },
    step: (dt) => {
      const r = reel;
      if (!r) return null;
      r.t += dt;
      if (r.t >= secsOf(r.id, r.n)) { r.n++; cue(r); }
      const shot = SCENES[r.id].shots[r.n];
      if (!shot) return stop(r);
      const who: Teller | null = shot.who ?? null;
      gather(crew.town, crew.folks, r.places, { middle: r.middle, who, dt });
      r.extras.act(shot.fx, r.t / secsOf(r.id, r.n), dt);
      return { text: shot.text ?? "", voice: sceneVoice(r.id, r.n), look: film(r, shot), grey: r.grey, night: shot.night ?? SCENES[r.id].night ?? false };
    },
  };
}
