/** La tour des nuages : un anneau pastel autour de la terrasse du roi, et une spirale de nuages qui monte dans le ciel. Elle apparaît quand l'histoire est finie. */
import { Color, InstancedMesh, MeshStandardMaterial, Object3D, SphereGeometry } from "three/webgpu";
import { chance } from "../bestiaire/rules";
import { PLACES } from "../tale/places";

/** Nuages de l'anneau, nuages de la spirale, boules par nuage. */
const RING = 11, SPIRAL = 26, LUMPS = 7;
export const PUFFS = (RING + SPIRAL) * LUMPS;
const PASTELS = [0xffc4dc, 0xd8c4ff, 0xb8dcff, 0xffe2a8, 0xffffff].map((c) => new Color(c));
interface Puff { far: number; turn: number; y: number; size: number }
/** Place d'un nuage : l'anneau d'abord, puis la spirale qui se resserre en montant. */
function cloudAt(i: number, r: number): Puff {
  if (i < RING) return { far: r + 10 + chance(i, 2) * 3, turn: (i / RING) * Math.PI * 2, y: 0.4 + chance(i, 5) * 2.6, size: 2.7 };
  const up = (i - RING) / (SPIRAL - 1);
  return { far: r + 9 - up * 17, turn: up * Math.PI * 6, y: 6 + up * 52, size: 3.3 - up * 1.5 };
}
export interface Clouds { root: InstancedMesh; show(on: boolean, dt: number): void }
export function castClouds(height: number): Clouds {
  const root = new InstancedMesh(new SphereGeometry(1, 12, 8), new MeshStandardMaterial({ roughness: 1, emissive: 0x8890b8, emissiveIntensity: 0.3 }), PUFFS), peg = new Object3D(), { x, z, r } = PLACES.trone;
  for (let i = 0; i < PUFFS; i++) {
    // Une grosse boule au milieu, les autres autour.
    const cloud = Math.floor(i / LUMPS), lump = i % LUMPS, { far, turn, y, size } = cloudAt(cloud, r), wide = lump ? size * (0.4 + chance(i, 4) * 0.35) : size, side = lump ? (chance(i, 1) - 0.5) * size * 3.4 : 0;
    peg.position.set(Math.sin(turn) * far + Math.cos(turn) * side, y + (lump ? (chance(i, 6) - 0.6) * size * 0.6 : 0), Math.cos(turn) * far - Math.sin(turn) * side);
    peg.scale.set(wide * 1.2, wide * 0.8, wide * 1.2);
    peg.updateMatrix();
    root.setMatrixAt(i, peg.matrix);
    root.setColorAt(i, PASTELS[cloud % PASTELS.length] ?? new Color());
  }
  root.position.set(x, height, z);
  root.visible = false;
  return { root, show: (on, dt) => { root.visible = on; root.rotation.y += dt * 0.03; } };
}
