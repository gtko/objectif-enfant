/** Le chemin lumineux : des flèches dorées posées au sol, qui avancent du héros vers son but. */
import { InstancedBufferAttribute, InstancedMesh, MeshBasicNodeMaterial, Object3D, PlaneGeometry } from "three/webgpu";
import { attribute, color, smoothstep, uv } from "three/tsl";
import type { Spot } from "../ground";

export interface Trail { root: InstancedMesh; /** `to` : point à viser ; `null` : le chemin s'efface. */ show(from: Spot, to: Spot | null, floor: (p: Spot) => number, dt: number): void }
export const MARKS = 9;
/** Écart entre deux flèches, première distance, et vitesse. */
const GAP = 1.5, START = 1.3, FLOW = 1.6;
/** Place des flèches : distance au héros et force, de 0 à 1 ; elles naissent près de lui et s'éteignent au loin. */
export function marksAt(clock: number, far: number): { along: number; force: number }[] {
  const shift = (clock * FLOW) % GAP, end = Math.min(far, START + MARKS * GAP);
  return Array.from({ length: MARKS }, (_, i) => { const along = START + i * GAP + shift; return { along, force: along > end ? 0 : Math.min(1, (along - START) / 0.8, (end - along) / 1.6) }; });
}
export function castTrail(): Trail {
  const shape = new PlaneGeometry(0.8, 0.8).rotateX(-Math.PI / 2), force = new InstancedBufferAttribute(new Float32Array(MARKS), 1), m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
  shape.setAttribute("force", force);
  // Un chevron arrondi, pointe vers l'avant.
  const side = uv().x.sub(0.5).abs(), bar = uv().y.sub(0.3).add(side.mul(0.9)).sub(0.28).abs();
  m.colorNode = color(0xffd04a).mul(1.25);
  m.opacityNode = smoothstep(0.15, 0.11, bar).mul(smoothstep(0.46, 0.4, side)).mul(attribute<"float">("force", "float")).mul(0.9);
  const root = new InstancedMesh(shape, m, MARKS), peg = new Object3D();
  root.frustumCulled = false;
  root.renderOrder = 2;
  root.visible = false;
  let clock = 0, here = 0, goal: Spot | null = null;
  return {
    root,
    show: (from, to, floor, dt) => {
      clock += dt;
      if (to) goal = to;
      here = Math.max(0, Math.min(1, here + (to ? dt : -dt) * 2.5));
      root.visible = here > 0;
      if (!goal || !here) return;
      const dx = goal.x - from.x, dz = goal.z - from.z, far = Math.hypot(dx, dz), turn = Math.atan2(-dx, -dz);
      marksAt(clock, far).forEach(({ along, force: strong }, i) => {
        const at = { x: from.x + (dx / (far || 1)) * along, z: from.z + (dz / (far || 1)) * along };
        peg.position.set(at.x, floor(at) + 0.06, at.z);
        peg.rotation.y = turn;
        peg.updateMatrix();
        root.setMatrixAt(i, peg.matrix);
        force.setX(i, Math.max(0, strong) * here);
      });
      root.instanceMatrix.needsUpdate = force.needsUpdate = true;
    },
  };
}
