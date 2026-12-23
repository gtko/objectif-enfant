/** Les petits effets autour des bêtes : étoiles quand elle est étourdie, poussière sous ses pas, nuage quand elle s'en va. */
import { ExtrudeGeometry, Group, InstancedMesh, MeshBasicMaterial, Object3D, Shape, SphereGeometry } from "three/webgpu";
import { clamp, ease } from "./motion";
import { chance } from "./rules";

/** Étoiles au-dessus d'une tête, et bouffées de poussière qui durent en même temps. */
const STARS = 4, PUFFS = 14;
const starShape = (): ExtrudeGeometry => {
  const shape = new Shape();
  for (let i = 0; i < 10; i++) { const turn = (i * Math.PI) / 5, far = i % 2 ? 0.045 : 0.1; shape[i ? "lineTo" : "moveTo"](Math.sin(turn) * far, Math.cos(turn) * far); }
  return new ExtrudeGeometry(shape, { depth: 0.03, bevelEnabled: false }).translate(0, 0, -0.015);
};
/** Une seule forme et une seule matière pour toutes les bêtes. */
let kit: { star: ExtrudeGeometry; gold: MeshBasicMaterial; dust: SphereGeometry; haze: MeshBasicMaterial } | null = null;
const kitOf = (): NonNullable<typeof kit> => (kit ??= { star: starShape(), gold: new MeshBasicMaterial({ color: 0xffd23a }), dust: new SphereGeometry(1, 9, 7), haze: new MeshBasicMaterial({ color: 0xf2e6cf, transparent: true, opacity: 0.55, depthWrite: false }) });

export interface Puff { x: number; y: number; z: number; /** Vers où elle part. */ dx: number; dy: number; dz: number; size: number; age: number; life: number }
/** `count` bouffées en couronne autour d'un point du monde. */
export const ring = (at: { x: number; y: number; z: number }, count: number, { size, push, seed }: { size: number; push: number; seed: number }): Puff[] => Array.from({ length: count }, (_, i) => {
  const turn = ((i + chance(seed, i)) / count) * Math.PI * 2, fast = push * (0.6 + chance(seed, i + 20) * 0.6);
  return { ...at, dx: Math.sin(turn) * fast, dy: 0.25 + chance(seed, i + 40) * push * 0.5, dz: Math.cos(turn) * fast, size: size * (0.7 + chance(seed, i + 60) * 0.6), age: 0, life: 0.45 + chance(seed, i + 80) * 0.3 };
});
const swell = (k: number): number => Math.min(1, k * 5) * (1 - k) ** 0.7;

export interface Effects {
  root: Group;
  /** Étoiles : de 0 (aucune) à 1, à cette hauteur. */
  daze(strength: number, height: number, clock: number): void;
  add(puffs: readonly Puff[]): void;
  /** Fait vivre la poussière, qui reste à sa place dans le monde. `frame` est le repère de la bête. */
  step(dt: number, frame: { x: number; y: number; z: number; heading: number; size: number }): void;
}
export function castEffects(): Effects {
  const root = new Group(), peg = new Object3D();
  let stars: InstancedMesh | null = null, cloud: InstancedMesh | null = null, live: Puff[] = [];
  const open = (shape: "star" | "dust"): InstancedMesh => {
    const parts = kitOf(), made = shape === "star" ? new InstancedMesh(parts.star, parts.gold, STARS) : new InstancedMesh(parts.dust, parts.haze, PUFFS);
    made.frustumCulled = false;
    root.add(made);
    return made;
  };
  const set = (mesh: InstancedMesh, i: number, size: number): void => { peg.scale.setScalar(size); peg.updateMatrix(); mesh.setMatrixAt(i, peg.matrix); };
  return {
    root,
    daze: (strength, height, clock) => {
      if (stars) stars.visible = strength > 0;
      if (strength <= 0) return;
      stars ??= open("star");
      for (let i = 0; i < STARS; i++) { const turn = clock * 3.4 + (i / STARS) * Math.PI * 2; peg.position.set(Math.sin(turn) * 0.3, height + Math.sin(turn * 2 + 1) * 0.035, Math.cos(turn) * 0.3); peg.rotation.set(0, clock * 5 + i, 0); set(stars, i, ease(strength) * 0.95); }
      stars.instanceMatrix.needsUpdate = true;
    },
    add: (puffs) => { live = [...live, ...puffs].slice(-PUFFS); },
    step: (dt, { x, y, z, heading, size }) => {
      live = live.map((p) => ({ ...p, age: p.age + dt, x: p.x + p.dx * dt, y: p.y + p.dy * dt, z: p.z + p.dz * dt, dx: p.dx * (1 - clamp(dt * 3)), dy: p.dy * (1 - clamp(dt * 2)), dz: p.dz * (1 - clamp(dt * 3)) })).filter((p) => p.age < p.life);
      if (cloud) cloud.visible = live.length > 0;
      if (!live.length) return;
      cloud ??= open("dust");
      cloud.count = live.length;
      const c = Math.cos(heading), s = Math.sin(heading);
      peg.rotation.set(0, 0, 0);
      for (const [i, p] of live.entries()) { const dx = p.x - x, dz = p.z - z; peg.position.set((dx * c - dz * s) / size, (p.y - y) / size, (dx * s + dz * c) / size); set(cloud, i, (p.size * swell(p.age / p.life)) / size); }
      cloud.instanceMatrix.needsUpdate = true;
    },
  };
}
