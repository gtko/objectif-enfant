/** Le lecteur de cinématiques : caméra, habitants convoqués, voix, dragon, chef et étincelle. */
import { AdditiveBlending, Color, Group, type Material, Mesh, MeshBasicMaterial, type PerspectiveCamera, type Scene as World, SphereGeometry, Sprite, SpriteNodeMaterial } from "three/webgpu";
import { float, uv, vec3 } from "three/tsl";
import { type BeastActor, castBestiary } from "../bestiaire/cast";
import { type Beast, spawnBoss } from "../bestiaire/rules";
import { bossOf } from "../bestiaire/species";
import type { Actor } from "../actor";
import { gather, type Neighbour } from "../folks";
import { floorAt, type Spot, type Town } from "../ground";
import type { Matter } from "../matter";
import type { Flames } from "../region/flames";
import { hush, lengthOf, say, type Teller } from "../voice";
import { PLACES } from "./places";
import { type Effect, type SceneId, SCENES, sceneVoice, type Shot, type View } from "./scenes";

export interface Crew { town: Town; folks: readonly Neighbour[]; hero: Actor; camera: PerspectiveCamera; scene: World; models: Group; matter: Matter; flames: Flames }
export interface Director {
  start(id: SceneId): void;
  /** Avance ; rend le sous-titre et l'endroit filmé, ou `null` quand c'est fini. */
  step(dt: number): { text: string; look: Spot; /** Part de gris voulue. */ grey: boolean | null } | null;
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
/** L'étincelle : un petit cœur très clair dans un halo doré. */
function sparkle(): Mesh {
  const core = new Mesh(new SphereGeometry(0.035, 12, 8), new MeshBasicMaterial({ color: new Color(6, 4.6, 1.6) })), halo = new SpriteNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending });
  halo.colorNode = vec3(3, 1.7, 0.35);
  halo.opacityNode = float(1).sub(uv().sub(0.5).length().mul(2)).clamp(0, 1).pow(2.4);
  // Rien sous ce seuil : sinon le calcul des ombres de contact dessine le carré du halo.
  halo.alphaTest = 0.05;
  const glow = new Sprite(halo);
  glow.scale.setScalar(0.62);
  return core.add(glow);
}
const still = (at: Spot, id: Beast["id"], boss?: string): Beast => ({ id, ...(boss ? { boss } : {}), at, home: at, y: 0, heading: 0, hp: 1, mode: "roam", t: 0, sore: 9, seed: 3, shot: null });

interface Extras { root: Group; act(fx: Effect | undefined, k: number, dt: number): void }
/** Le chef, le dragon, le roi et l'étincelle, seulement le temps d'une scène. */
function castExtras(id: SceneId, crew: Crew, middle: Spot): Extras {
  const { models, matter, town } = crew, { beast } = SCENES[id], root = new Group(), ground = (p: Spot): number => floorAt(town, p);
  const spark = sparkle(), shadow = id === "nuit" ? silhouette(models, matter) : null, king = id === "aube" ? castBestiary("feufollet", models, matter, "roi-oublie") : null;
  const boss = beast && bossOf(beast[0]), chief = boss ? castBestiary(boss.kind, models, matter, boss.id) : null;
  let state = boss && beast ? { ...spawnBoss({ x: middle.x + beast[1], z: middle.z + beast[2], r: 20, boxes: [], floor: ground }, boss), heading: 0.35 } : null, clock = 0, fled = false;
  spark.visible = false;
  root.add(spark, ...[shadow, king, chief].flatMap((a) => (a ? [a.root] : [])));
  const show = (actor: BeastActor, b: Beast, dt: number): void => { actor.show(b, dt); actor.root.position.y += ground(b.at); };
  return {
    root,
    act: (fx, k, dt) => {
      clock += dt;
      if (fx === "fuite") fled = true;
      if (chief && state) {
        const runs = fx === "fuite" && k > 0.15;
        state = { ...state, t: state.t + dt, mode: runs ? "flee" : fx === "coup" ? "aim" : "roam", heading: runs ? 2.6 : state.heading, at: runs ? { x: state.at.x + Math.sin(2.6) * 6 * dt, z: state.at.z + Math.cos(2.6) * 6 * dt } : state.at };
        show(chief, state, dt);
      }
      if (shadow) {
        show(shadow, { ...still(middle, "dragonnet"), heading: -Math.PI / 2, mode: "chase", t: clock }, dt);
        shadow.root.scale.setScalar(5);
        shadow.root.position.set(middle.x + 30 - k * 60, 13 + Math.sin(k * 5) * 2, middle.z - 19);
        // Couché dans le vent, ailes ouvertes.
        shadow.root.rotation.set(Math.sin(clock * 3) * 0.12, -Math.PI / 2, 0.95 + Math.sin(clock * 2) * 0.08, "ZYX");
        shadow.root.visible = fx === "ombre";
      }
      if (king) { show(king, still({ x: -32, z: -258 }, "feufollet", "roi-oublie"), dt); king.root.visible = fx === "roi"; }
      spark.visible = fx === "lueur" || fled;
      spark.position.set(middle.x + (fled ? 0 : 1.95), ground(middle) + (fled ? 0.8 : 1.28) + Math.sin(clock * 3) * 0.06, middle.z + (fled ? 0 : 1.95));
      spark.scale.setScalar(1 + Math.sin(clock * 11) * 0.18);
    },
  };
}
/** La Flamme pendant la scène ; `null` : comme dans le jeu. */
function burn(flames: Flames, fx: Effect | undefined): void {
  if (fx === "off") flames.light([]);
  if (fx === "on") flames.light(["valdore"]);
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
    burn(crew.flames, shot.fx);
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
      return { text: shot.text ?? "", look: film(r, shot), grey: r.grey };
    },
  };
}
