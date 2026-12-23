/** Un personnage : corps habillé, proportions, et mouvements enchaînés en douceur. */
import { type AnimationAction, type AnimationClip, AnimationMixer, Group, LoopOnce, type Material, Mesh, MeshBasicNodeMaterial, PlaneGeometry } from "three/webgpu";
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

export function castActor(model: Group, moves: readonly AnimationClip[], matter: Matter, shape: Shape): Actor {
  const root = new Group(), body = clone(model) as Group, mixer = new AnimationMixer(body), ready = new Map<string, AnimationAction>(), cloths: { mesh: Mesh; name: string }[] = [];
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
  let current: AnimationAction | null = null, busy = 0;
  const actionOf = (name: string): AnimationAction | null => {
    const clip = moves.find((c) => c.name === name), known = ready.get(name);
    if (known || !clip) return known ?? null;
    const made = mixer.clipAction(clip);
    ready.set(name, made);
    return made;
  };
  const blend = (next: AnimationAction, speed: number, long: number): void => {
    next.timeScale = speed;
    if (next === current) return;
    next.reset().play();
    if (current) next.crossFadeFrom(current, long, false);
    current = next;
  };
  return {
    root,
    play: (name, speed = 1) => {
      const next = busy > 0 ? null : actionOf(name);
      if (next) blend(next, speed, 0.18);
    },
    once: (name, speed = 1) => {
      const next = actionOf(name);
      if (!next) return;
      if (next === current) current = null;
      next.setLoop(LoopOnce, 1).clampWhenFinished = true;
      blend(next, speed, 0.07);
      busy = (next.getClip().duration / speed) * 0.8;
    },
    dye: (cloth) => { for (const { mesh, name } of cloths) mesh.material = matter(name, { dye: cloth }); },
    update: (dt) => { busy -= dt; mixer.update(dt); },
    place: (x, y, z, heading) => { root.position.set(x, y, z); root.rotation.y = heading; spot.position.y = 0.02; },
  };
}
