/** Le château : donjon, tours, remparts, pont, bannières et le phare de cristal qui brille avec les points de l'enfant. */
import { AdditiveBlending, type BufferGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, OctahedronGeometry, PlaneGeometry, Sprite, SpriteMaterial } from "three";
import { halo, Kit, type Vec } from "./kit";
import { CASTLE_AT, heightAt, riverX } from "./terrain";

const STONE = 0xb8ad98, STONE_DARK = 0x958b79, TRIM = 0xd3c8ae, ROOF = 0x2f4f7d, ROOF_DARK = 0x27426b, WOOD = 0x5e422b, IRON = 0x3a3a40, LIT = 0xffc766;
const BEACON_Y = 17.2;

/** Tour ronde crénelée ou coiffée d'un toit pointu ; la base est à y = 0. */
function tower(kit: Kit, glow: Kit, [x, z]: readonly [number, number], [radius, height, roof]: Vec): void {
  kit.tube([radius, radius * 1.16, height, 9], STONE, { at: [x, height / 2 - 0.4, z] })
    .tube([radius * 1.24, radius * 1.02, 0.5, 9], TRIM, { at: [x, height - 0.3, z] })
    .tube([radius * 1.24, radius * 1.24, 0.34, 9], STONE_DARK, { at: [x, height + 0.1, z] });
  if (roof > 0) {
    kit.cone([radius * 1.42, roof, 9], ROOF, { at: [x, height + 0.25 + roof / 2, z] })
      .tube([0.03, 0.03, 0.9, 4], IRON, { at: [x, height + roof + 0.5, z] });
  } else {
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      kit.box([0.36, 0.5, 0.36], TRIM, { at: [x + Math.cos(a) * radius * 1.08, height + 0.45, z + Math.sin(a) * radius * 1.08], turn: [0, -a, 0] });
    }
  }
  for (const y of [height * 0.42, height * 0.74]) glow.box([0.24, 0.52, 0.12], LIT, { at: [x - 0.1, y, z + radius * 1.05] });
}

function wall(kit: Kit, [ax, az]: readonly [number, number], [bx, bz]: readonly [number, number]): void {
  const len = Math.hypot(bx - ax, bz - az), turn = -Math.atan2(bz - az, bx - ax);
  kit.box([len, 2.9, 0.7], STONE_DARK, { at: [(ax + bx) / 2, 1.1, (az + bz) / 2], turn: [0, turn, 0] });
  const n = Math.floor(len / 0.8);
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    kit.box([0.42, 0.46, 0.8], TRIM, { at: [ax + (bx - ax) * t, 2.72, az + (bz - az) * t], turn: [0, turn, 0] });
  }
}

function keep(kit: Kit, glow: Kit): void {
  kit.box([4.6, 6.6, 3.8], STONE, { at: [0, 3, -0.8] })
    .box([5, 0.45, 4.2], TRIM, { at: [0, 6.3, -0.8] })
    .add(gable(5.1, 2.6, 4.3), ROOF_DARK, { at: [0, 6.5, -0.8] })
    .box([1.7, 2.6, 0.5], WOOD, { at: [0, 1, 5.35] })
    .box([2.8, 3.8, 1.1], STONE, { at: [0, 1.5, 4.9] })
    .box([3.1, 0.4, 1.4], TRIM, { at: [0, 3.5, 4.9] });
  for (const x of [-1.4, 0, 1.4]) {
    glow.box([0.46, 1.05, 0.12], LIT, { at: [x, 4.6, 1.14] });
    kit.box([0.66, 1.25, 0.08], STONE_DARK, { at: [x, 4.6, 1.12] });
  }
  for (const x of [-1.1, 1.1]) glow.box([0.2, 0.32, 0.2], 0xffa53d, { at: [x, 2.3, 5.6] });
}

/** Toit à deux pentes : prisme triangulaire couché. */
function gable(width: number, height: number, depth: number): BufferGeometry {
  const k = new Kit().tube([1, 1, depth, 3], ROOF, { turn: [-Math.PI / 2, 0, 0] }).geometry();
  k.computeBoundingBox();
  const b = k.boundingBox;
  if (b) {
    k.translate(-(b.min.x + b.max.x) / 2, -b.min.y, 0);
    k.scale(width / (b.max.x - b.min.x), height / (b.max.y - b.min.y), 1);
  }
  return k;
}

function village(kit: Kit, glow: Kit): void {
  const homes: readonly (readonly [number, number, number])[] = [[-13.5, -14, 0.5], [-16.5, -11, 1.1], [7.5, -10, -0.4], [10.5, -13.5, 0.2], [-12, -18.5, 0.2], [6.5, -6, -0.8]];
  homes.forEach(([x, z, turn], i) => {
    const y = heightAt(x, z) - CASTLE_AT.y;
    const at: Vec = [x - CASTLE_AT.x, y, z - CASTLE_AT.z];
    kit.box([2, 1.5, 1.6], i % 2 ? 0xd9c7a2 : 0xcbb48b, { at: [at[0], y + 0.6, at[2]], turn: [0, turn, 0] })
      .add(gable(2.5, 1.3, 2.1), i % 2 ? 0x8c4a32 : 0x7a5a36, { at: [at[0], y + 1.3, at[2]], turn: [0, turn, 0] })
      .box([0.32, 1, 0.32], STONE_DARK, { at: [at[0] + 0.5, y + 2.3, at[2]], turn: [0, turn, 0] });
    glow.box([0.42, 0.5, 1.68], LIT, { at: [at[0], y + 0.75, at[2]], turn: [0, turn, 0] });
  });
}

/** Pont de pierre en dos d'âne sur la rivière. */
function bridge(kit: Kit): void {
  const z = -7, mid = riverX(z);
  for (let i = -5; i <= 5; i++) {
    const rise = 1.9 - (i * i) / 25;
    const x = mid + i * 1.1 - CASTLE_AT.x;
    kit.box([1.16, 0.5, 2.4], STONE, { at: [x, rise - CASTLE_AT.y, z - CASTLE_AT.z], turn: [0, 0, -i * 0.07] });
    for (const side of [-1.1, 1.1]) kit.box([0.9, 0.55, 0.25], TRIM, { at: [x, rise + 0.45 - CASTLE_AT.y, z - CASTLE_AT.z + side], turn: [0, 0, -i * 0.07] });
  }
  for (const i of [-2, 2]) kit.box([0.8, 3.4, 2.2], STONE_DARK, { at: [mid + i * 1.2 - CASTLE_AT.x, -0.2 - CASTLE_AT.y, z - CASTLE_AT.z] });
}

type Cloth = Mesh<PlaneGeometry, MeshLambertMaterial>;
function banner([x, y, z]: Vec, color: number): Cloth {
  const geo = new PlaneGeometry(1.7, 0.85, 7, 1);
  geo.translate(0.85, 0, 0);
  const mesh = new Mesh(geo, new MeshLambertMaterial({ color, side: DoubleSide }));
  mesh.position.set(x, y, z);
  return mesh;
}
function wave(cloth: Cloth, t: number): void {
  const pos = cloth.geometry.getAttribute("position");
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    pos.setZ(i, Math.sin(x * 3.2 - t * 5) * 0.16 * x);
  }
  pos.needsUpdate = true;
}

export interface Castle { group: Group; update: (t: number, power: number, lights: number) => void }

const TOWERS: readonly (readonly [readonly [number, number], Vec])[] = [
  [[-5.2, 4.2], [1.15, 4.8, 2.6]], [[5.2, 4.2], [1.15, 4.8, 2.6]], [[-5.4, -4.6], [1.25, 6.4, 3]], [[5.4, -4.6], [1.35, 7.4, 3.2]], [[-1.9, -3.1], [1.35, 14.4, 0]],
  [[2.7, -2.6], [0.95, 9.4, 2.8]],
];

export function castle(): Castle {
  const kit = new Kit(), glow = new Kit();
  keep(kit, glow);
  for (const [at, size] of TOWERS) tower(kit, glow, at, size);
  wall(kit, [-5.2, 4.2], [-1.3, 4.9]);
  wall(kit, [1.3, 4.9], [5.2, 4.2]);
  wall(kit, [-5.4, -4.6], [-5.2, 4.2]);
  wall(kit, [5.4, -4.6], [5.2, 4.2]);
  wall(kit, [-5.4, -4.6], [5.4, -4.6]);
  village(kit, glow);
  bridge(kit);

  const crystal = new Mesh(new OctahedronGeometry(0.85, 0), new MeshBasicMaterial({ color: 0x9ff3ff, fog: false }));
  crystal.scale.y = 1.7;
  crystal.position.set(-1.9, BEACON_Y - 0.6, -3.1);
  const aura = new Sprite(new SpriteMaterial({ map: halo(), color: 0x59d8ff, transparent: true, blending: AdditiveBlending, depthWrite: false, fog: false }));
  aura.position.copy(crystal.position);
  const windows = glow.glow();
  const banners = [banner([-5.2, 8, 4.2], 0xb3312b), banner([5.2, 8, 4.2], 0xb3312b), banner([5.4, 11.2, -4.6], 0xd9a033), banner([2.7, 12.8, -2.6], 0xb3312b)];
  const group = new Group().add(kit.mesh(), windows, crystal, aura, ...banners);
  group.position.set(CASTLE_AT.x, CASTLE_AT.y, CASTLE_AT.z);

  const update = (t: number, power: number, lights: number): void => {
    banners.forEach((b, i) => wave(b, t + i * 1.7));
    windows.material.color.setScalar(0.35 + lights * (0.62 + Math.sin(t * 7) * 0.03 + Math.sin(t * 11.3) * 0.02));
    crystal.rotation.y = t * 0.6;
    crystal.position.y = BEACON_Y - 0.6 + Math.sin(t * 1.2) * 0.18;
    aura.position.y = crystal.position.y;
    aura.scale.setScalar(5 + power * 9 + Math.sin(t * 2.2) * 0.15);
    aura.material.opacity = 0.45 + power * 0.55;
  };
  update(0, 0.5, 1);
  return { group, update };
}
