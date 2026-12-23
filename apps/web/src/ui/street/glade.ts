/** La clairière de chasse : herbe, rochers, fougères et champignons, entourée de sapins. */
import { Group, InstancedMesh, LatheGeometry, type Material, Matrix4, Mesh, Object3D, Vector2 } from "three/webgpu";
import { type Assets, meshesOf } from "./assets";
import { GATE, GLADE, ROCKS } from "./hunt";
import type { Matter } from "./matter";

/** Hasard toujours pareil : la clairière ne change pas d'une visite à l'autre. */
export function dice(seed: number): () => number {
  let s = seed;
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
}
/** Le sol remonte en colline tout autour : on ne voit jamais le bout du monde. */
export const rise = (far: number): number => { const t = Math.min(1, Math.max(0, (far - 18) / 34)); return t * t * (3 - 2 * t) * 11; };
interface Sow { model: string; count: number; from: number; to: number; size: readonly [number, number]; shade?: boolean }
const SOWN: readonly Sow[] = [
  { model: "P_Pine_4", count: 15, from: 19, to: 24, size: [0.9, 1.4], shade: true }, { model: "P_Pine_5", count: 24, from: 20, to: 30, size: [1, 1.7], shade: true }, { model: "P_Pine_4", count: 44, from: 28, to: 46, size: [1.1, 1.9] },
  { model: "P_CommonTree_3", count: 8, from: 18.5, to: 23, size: [0.8, 1.1], shade: true }, { model: "P_CommonTree_1", count: 9, from: 24, to: 34, size: [1, 1.4] },
  { model: "P_Bush_Common_Flowers", count: 34, from: 16.4, to: 19, size: [0.8, 1.4], shade: true }, { model: "g-Fern_1", count: 34, from: 13.2, to: 18.5, size: [0.13, 0.24] },
  { model: "g-Grass_Common_Tall", count: 220, from: 3, to: 19, size: [0.2, 0.38] }, { model: "P_Grass_Common_Short", count: 260, from: 1.5, to: 18, size: [0.3, 0.55] },
  { model: "P_Flower_3_Group", count: 22, from: 5, to: 16, size: [0.35, 0.55] }, { model: "P_Flower_4_Group", count: 22, from: 5, to: 16, size: [0.35, 0.55] },
  { model: "g-Mushroom_Common", count: 16, from: 11, to: 16.5, size: [0.6, 1.3] }, { model: "g-Rock_Medium_3", count: 12, from: 16, to: 20, size: [0.5, 1.1], shade: true },
];
/** Le passage vers la ville reste libre. */
const clear = (x: number, z: number): boolean => z > 9 && Math.abs(x) < 2.6;

function placesOf(sow: Sow, roll: () => number): Matrix4[] {
  const peg = new Object3D(), out: Matrix4[] = [];
  for (let i = 0; i < sow.count; i++) {
    const turn = ((i + roll() * 0.8) / sow.count) * Math.PI * 2 * (sow.count > 40 ? 7 : 1), far = sow.from + (sow.to - sow.from) * Math.sqrt(roll()), x = Math.sin(turn) * far, z = Math.cos(turn) * far;
    if (clear(x, z)) continue;
    peg.position.set(GLADE.x + x, rise(far), z);
    peg.rotation.y = roll() * 6.3;
    peg.scale.setScalar(sow.size[0] + (sow.size[1] - sow.size[0]) * roll());
    peg.updateMatrix();
    out.push(peg.matrix.clone());
  }
  return out;
}
const partsOf = (assets: Assets, name: string): Mesh[] => { const found = assets.plants.getObjectByName(name) ?? assets.props.getObjectByName(name); return found ? meshesOf(found as Group) : []; };

function sowAll(assets: Assets, matter: Matter): Mesh[] {
  const roll = dice(77);
  return SOWN.flatMap((sow) => {
    const places = placesOf(sow, roll);
    return partsOf(assets, sow.model).map((part) => {
      const many = new InstancedMesh(part.geometry, matter((part.material as Material).name), places.length);
      places.forEach((m, i) => many.setMatrixAt(i, m.clone().multiply(part.matrixWorld)));
      many.castShadow = sow.shade ?? false;
      many.receiveShadow = true;
      many.computeBoundingSphere();
      return many;
    });
  });
}
function boulders(assets: Assets, matter: Matter): Mesh[] {
  return ROCKS.flatMap((rock, i) => partsOf(assets, `g-Rock_Medium_${(i % 3) + 1}`).map((part) => {
    const stone = new Mesh(part.geometry, matter("Rocks")), peg = new Object3D();
    peg.position.set(rock.x, 0, rock.z);
    peg.rotation.y = rock.turn;
    peg.scale.setScalar(rock.hw * 0.8);
    peg.updateMatrix();
    stone.applyMatrix4(peg.matrix.multiply(part.matrixWorld));
    stone.castShadow = stone.receiveShadow = true;
    return stone;
  }));
}
/** Deux grandes pierres dressées marquent la sortie. */
function gateway(assets: Assets, matter: Matter): Mesh[] {
  return [-1, 1].flatMap((side) => partsOf(assets, "g-Rock_Medium_2").map((part) => {
    const stone = new Mesh(part.geometry, matter("Rocks"));
    stone.position.set(GATE.x + side * 2.3, 0.3, GATE.z + 1.6);
    stone.rotation.set(0, side * 0.6, Math.PI / 2);
    stone.scale.copy(part.scale).multiplyScalar(0.85);
    stone.castShadow = stone.receiveShadow = true;
    return stone;
  }));
}
export function buildGlade(assets: Assets, matter: Matter): Group {
  const root = new Group(), rings = Array.from({ length: 24 }, (_, i) => new Vector2(0.01 + (23 - i) * 2.6, rise((23 - i) * 2.6))), meadow = new Mesh(new LatheGeometry(rings, 56), matter("MI_Meadow"));
  meadow.position.set(GLADE.x, 0, GLADE.z);
  meadow.receiveShadow = true;
  root.add(meadow, ...sowAll(assets, matter), ...boulders(assets, matter), ...gateway(assets, matter));
  root.visible = false;
  return root;
}
