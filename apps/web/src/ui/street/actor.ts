/** Un personnage : corps habillé, proportions, et mouvements enchaînés en douceur. */
import { type AnimationAction, AnimationClip, AnimationMixer, Group, LoopOnce, type Material, Mesh, MeshBasicNodeMaterial, PlaneGeometry } from "three/webgpu";
import { float, smoothstep, uv } from "three/tsl";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import type { Matter } from "./matter";

export interface Shape { size: number; head: number; cloth?: number | undefined; hair?: number | undefined }
export interface Actor {
  root: Group;
  play(name: string, speed?: number): void;
  /** Joue un geste une seule fois, par-dessus le reste. */
  once(name: string, speed?: number): void;
  /** Change la couleur de la tenue. */
  dye(cloth: number): void;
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
function track(mixer: AnimationMixer, moves: readonly AnimationClip[], half: "legs" | "chest"): Half {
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
    blend: (name, speed, long) => { const next = actionOf(name); if (next) start(next, speed, long); },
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

export function castActor(model: Group, moves: readonly AnimationClip[], matter: Matter, shape: Shape): Actor {
  const root = new Group(), body = clone(model) as Group, mixer = new AnimationMixer(body), cloths: { mesh: Mesh; name: string }[] = [];
  body.traverse((o) => {
    if (o.name === "Head") o.scale.setScalar(shape.head);
    if (!("isMesh" in o)) return;
    const mesh = o as Mesh, name = (mesh.material as Material).name, dye = dyeOf(name, shape);
    if (/Ranger|Peasant/.test(name)) cloths.push({ mesh, name });
    mesh.material = matter(name, dye === undefined ? {} : { dye });
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
  });
  body.scale.multiplyScalar(shape.size);
  const spot = contact();
  spot.scale.setScalar(shape.size);
  root.add(body, spot);
  // Les jambes et le buste jouent chacun leur mouvement : on peut cueillir ou frapper en marchant.
  const legs = track(mixer, moves, "legs"), chest = track(mixer, moves, "chest");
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
    dye: (cloth) => { for (const { mesh, name } of cloths) mesh.material = matter(name, { dye: cloth }); },
    update: (dt) => { busy -= dt; mixer.update(dt); },
    place: (x, y, z, heading) => { root.position.set(x, y, z); root.rotation.y = heading; spot.position.y = 0.02; },
  };
}
