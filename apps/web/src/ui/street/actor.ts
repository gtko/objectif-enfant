/** Un personnage : corps habillé, proportions, et mouvements enchaînés en douceur. */
import { type AnimationAction, AnimationClip, AnimationMixer, Group, LoopOnce, type Material, Mesh, MeshBasicNodeMaterial, PlaneGeometry } from "three/webgpu";
import { float, smoothstep, uv } from "three/tsl";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import type { Spot } from "./ground";
import type { Matter } from "./matter";
import { castPoise, gazeOf, glance, tiltOf } from "./poise";

export interface Shape { size: number; head: number; cloth?: number | undefined; hair?: number | undefined }
export interface Actor {
  root: Group;
  play(name: string, speed?: number): void;
  /** Joue un geste une seule fois, par-dessus le reste. */
  once(name: string, speed?: number): void;
  /** Suit des yeux ce point ; `null` : regarde où il veut. */
  gaze(to: Spot | null): void;
  update(dt: number): void;
  place(x: number, y: number, z: number, heading: number): void;
}

/** Ombre de contact : la lumière calculée d'avance ne connaît pas les personnages. */
function contact(): Mesh {
  const shade = new MeshBasicNodeMaterial({ color: 0x120c1c, transparent: true, depthWrite: false });
  shade.opacityNode = float(1).sub(smoothstep(0.1, 0.5, uv().sub(0.5).length())).mul(0.5);
  const spot = new Mesh(new PlaneGeometry(0.95, 0.95).rotateX(-Math.PI / 2), shade);
  spot.position.y = 0.02;
  spot.renderOrder = 1;
  return spot;
}
const dyeOf = (name: string, { cloth, hair }: Shape): number | undefined => (/Ranger|Peasant/.test(name) ? cloth : /Hair/.test(name) ? hair : undefined);

/** Os du bas du corps. */
const LOW = /^(root|pelvis|thigh|calf|foot|ball|toe)/i, RESTING = /Idle|Talking|Interact|Kneeling|Dance|Sitting/;
interface Half { blend(name: string, speed: number, long: number): void; /** Joue un geste une fois ; rend sa durée, 0 s'il n'existe pas. */ once(name: string, speed: number): number }
/** Une moitié du corps, avec son mouvement en cours. */
function track(mixer: AnimationMixer, moves: readonly AnimationClip[], half: "legs" | "chest", luck: number): Half {
  const ready = new Map<string, AnimationAction>();
  let current: AnimationAction | null = null;
  const actionOf = (name: string): AnimationAction | null => {
    const clip = moves.find((c) => c.name === name), known = ready.get(name);
    if (known || !clip) return known ?? null;
    const made = mixer.clipAction(halfOf(clip, half));
    ready.set(name, made);
    return made;
  };
  const start = (next: AnimationAction, speed: number, long: number): void => {
    next.timeScale = speed;
    if (next === current) return;
    next.reset().play();
    if (current) next.crossFadeFrom(current, long, false);
    current = next;
  };
  return {
    blend: (name, speed, long) => {
      const next = actionOf(name), fresh = next !== current;
      if (!next) return;
      start(next, speed, long);
      // Chacun respire à son rythme : sinon toute la ville bouge comme un seul homme.
      if (fresh && RESTING.test(name)) next.time = luck * next.getClip().duration;
    },
    once: (name, speed) => {
      const next = actionOf(name);
      if (!next) return 0;
      if (next === current) current = null;
      next.setLoop(LoopOnce, 1).clampWhenFinished = true;
      start(next, speed, 0.07);
      return next.getClip().duration / speed;
    },
  };
}
const halves = new WeakMap<AnimationClip, Record<"legs" | "chest", AnimationClip>>();
/** Un mouvement coupé à la taille ; chaque moitié ne sert qu'une fois à tous les personnages. */
export function halfOf(clip: AnimationClip, half: "legs" | "chest"): AnimationClip {
  const known = halves.get(clip) ?? { legs: new AnimationClip(`${clip.name}|legs`, clip.duration, clip.tracks.filter((t) => LOW.test(t.name))), chest: new AnimationClip(`${clip.name}|chest`, clip.duration, clip.tracks.filter((t) => !LOW.test(t.name))) };
  halves.set(clip, known);
  return known[half];
}

/** La tête et le corps en vie : regard, virages, élan. */
function carry(root: Group, sway: Group, body: Group, luck: number): { gaze(to: Spot | null): void; before(): void; after(standing: boolean, dt: number): void } {
  const poise = castPoise(body), was = { x: 0, z: 0, heading: 0, speed: 0 };
  let to: Spot | null = null, clock = 0;
  return {
    gaze: (spot) => { to = spot; },
    before: poise.release,
    after: (standing, dt) => {
      const { x, z } = root.position, heading = root.rotation.y, spin = heading - was.heading, soft = 1 - Math.exp(-dt * 7);
      const speed = dt > 0 ? Math.min(12, Math.hypot(x - was.x, z - was.z) / dt) : 0, { roll, pitch } = dt > 0 ? tiltOf({ speed, turn: Math.atan2(Math.sin(spin), Math.cos(spin)) / dt, push: (speed - was.speed) / dt }) : { roll: 0, pitch: 0 };
      clock += dt;
      sway.rotation.z += (roll - sway.rotation.z) * soft;
      sway.rotation.x += (pitch - sway.rotation.x) * soft;
      Object.assign(was, { x, z, heading, speed });
      poise.apply(gazeOf({ x, z }, heading, to) || (standing ? glance(clock, luck) : 0), dt);
    },
  };
}
let cast = 0;

export function castActor(model: Group, moves: readonly AnimationClip[], matter: Matter, shape: Shape): Actor {
  const luck = (++cast * 0.618) % 1, root = new Group(), sway = new Group(), body = clone(model) as Group, mixer = new AnimationMixer(body);
  body.traverse((o) => {
    if (o.name === "Head") o.scale.setScalar(shape.head);
    if (!("isMesh" in o)) return;
    const mesh = o as Mesh, name = (mesh.material as Material).name, dye = dyeOf(name, shape);
    mesh.material = matter(name, dye === undefined ? {} : { dye });
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
  });
  body.scale.multiplyScalar(shape.size);
  const spot = contact();
  spot.scale.setScalar(shape.size);
  sway.add(body);
  root.add(sway, spot);
  // Les jambes et le buste jouent chacun leur mouvement : on peut cueillir ou frapper en marchant.
  const legs = track(mixer, moves, "legs", luck), chest = track(mixer, moves, "chest", luck), alive = carry(root, sway, body, luck);
  let busy = 0, standing = true;
  return {
    root,
    play: (name, speed = 1) => {
      standing = RESTING.test(name);
      if (busy <= 0) chest.blend(name, speed, 0.18);
      if (busy <= 0 || !standing) legs.blend(name, speed, 0.18);
    },
    once: (name, speed = 1) => {
      const long = chest.once(name, speed);
      if (!long) return;
      if (standing) legs.once(name, speed);
      busy = long * 0.8;
    },
    gaze: alive.gaze,
    update: (dt) => { busy -= dt; alive.before(); mixer.update(dt); alive.after(standing, dt); },
    place: (x, y, z, heading) => { root.position.set(x, y, z); root.rotation.y = heading; spot.position.y = 0.02; },
  };
}
