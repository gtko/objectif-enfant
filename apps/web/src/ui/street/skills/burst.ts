/** Les techniques à l'écran : une poignée de petites boules de lumière, rangées autrement pour chacune. */
import { Color, InstancedMesh, MeshBasicMaterial, Object3D, SphereGeometry } from "three/webgpu";
import { chance } from "../bestiaire/rules";
import type { SkillId } from "./skills";

export const SPARKS = 90;
/** Plus vif que le décor : la lumière déborde un peu. */
const SHINE = 1.15;
interface Spark { x: number; y: number; z: number; size: number }
/** Place d'une étincelle, devant le héros en `z`, quand la technique en est à `p` (de 0 à 1). */
type Shape = (i: number, p: number) => Spark;
const swell = (p: number): number => Math.sin(Math.min(1, p) * Math.PI);
const SHAPES: Readonly<Record<SkillId, { color: number; lasts: number; at: Shape }>> = {
  tourbillon: { color: 0xffd76a, lasts: 0.6, at: (i, p) => { const turn = (i / SPARKS) * Math.PI * 4 + p * 9, far = 0.8 + (i / SPARKS) * 2.6 * Math.min(1, p * 2); return { x: Math.sin(turn) * far, y: 0.7 + chance(i, 1) * 0.5, z: Math.cos(turn) * far, size: (0.03 + chance(i, 3) * 0.045) * swell(p) }; } },
  bouclier: { color: 0x6ac8ff, lasts: 4, at: (i, p) => { const up = 1 - (2 * (i + 0.5)) / SPARKS, turn = i * 2.4 + p * 8, flat = Math.sqrt(1 - up * up); return { x: Math.sin(turn) * flat * 1.15, y: 1 + up * 1.15, z: Math.cos(turn) * flat * 1.15, size: 0.065 * Math.min(1, swell(p) * 3) }; } },
  elan: { color: 0xffffff, lasts: 0.55, at: (i, p) => ({ x: (chance(i, 1) - 0.5) * 0.9, y: 0.3 + chance(i, 2) * 1.3, z: -(i / SPARKS) * 4.5 * p, size: 0.08 * (1 - p) }) },
  soin: { color: 0x8dff9a, lasts: 1.4, at: (i, p) => { const turn = i * 0.8 + p * 5; return { x: Math.sin(turn) * 0.75, y: ((i / SPARKS + p) % 1) * 2.3, z: Math.cos(turn) * 0.75, size: 0.06 * swell(p) }; } },
  souffle: { color: 0xff7a1c, lasts: 0.9, at: (i, p) => { const way = (i / SPARKS + p * 1.6) % 1, wide = way * 2.6; return { x: (chance(i, 1) - 0.5) * wide, y: 1.2 + (chance(i, 2) - 0.5) * wide * 0.5, z: 0.5 + way * 6.5, size: (0.07 + way * 0.24) * swell(p) }; } },
};
export interface Burst { root: InstancedMesh; start(id: SkillId): void; follow(at: { x: number; y: number; z: number }, heading: number, dt: number): void }
export function castBurst(): Burst {
  const paint = new MeshBasicMaterial({ transparent: true, opacity: 0.92 }), root = new InstancedMesh(new SphereGeometry(1, 10, 8), paint, SPARKS), peg = new Object3D();
  let now: SkillId | null = null, t = 0;
  root.visible = false;
  root.frustumCulled = false;
  return {
    root,
    start: (id) => { now = id; t = 0; paint.color = new Color(SHAPES[id].color).multiplyScalar(SHINE); },
    follow: (at, heading, dt) => {
      if (!now) return;
      const { lasts, at: shape } = SHAPES[now], p = (t += dt) / lasts;
      root.visible = p < 1;
      if (p >= 1) { now = null; return; }
      root.position.set(at.x, at.y, at.z);
      root.rotation.y = heading;
      for (let i = 0; i < SPARKS; i++) {
        const { x, y, z, size } = shape(i, p);
        peg.position.set(x, y, z);
        peg.scale.setScalar(size);
        peg.updateMatrix();
        root.setMatrixAt(i, peg.matrix);
      }
      root.instanceMatrix.needsUpdate = true;
    },
  };
}
