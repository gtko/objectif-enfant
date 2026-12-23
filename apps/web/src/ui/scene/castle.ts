/** Le château de conte : tours bombées, grands toits bleus, pont, village, bannières et le phare de cristal qui brille avec les points de l'enfant. */
import { AdditiveBlending, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, OctahedronGeometry, PlaneGeometry, Sprite, SpriteMaterial } from "three";
import { halo, type Kit, type Vec } from "./kit";
import { BRIDGE_Z, CASTLE_AT, heightAt, riverX } from "./terrain";
import { arch, gable, Yard } from "./yard";

const STONE = 0xf0dcb8, STONE_DARK = 0xc9a988, TRIM = 0xfff0d0, ROOF = 0x2f7fe8, ROOF_DARK = 0x2a5fd0, WOOD = 0xb06a35, GOLD = 0xffc53a, IRON = 0x5a5670, LIT = 0xffd36b, IVY = 0x5cb53a;
const BEACON_Y = 17.6;

/** Maisons du village : position, orientation, couleur du toit. */
export const HOMES: readonly (readonly [number, number, number, number])[] = [
  [-13.5, -14, 0.5, 0xff6a3d], [-17.5, -10.5, 1.1, 0xffa52e], [8.6, -11.5, -0.4, 0xff5a5f], [12.5, -14.5, 0.2, 0xffa52e], [-10.5, -19, 0.2, 0xff5a5f], [9.5, -6.4, -0.8, 0xff6a3d],
];
/** Hauteur du tablier du pont, au-dessus de la rivière, à `x` mètres de son milieu. */
export const deckAt = (x: number): number => 2 - (x / 5.6) ** 2 * 0.95;
export const DECK_HALF = 6.2;

/** Tour ronde évasée : créneaux ou grand chapeau pointu ; la base est à y = 0. */
function tower(y: Yard, [x, z]: readonly [number, number], [radius, height, roof]: Vec): void {
  const at: Vec = [x, 0, z], r = radius;
  y.stone.spin([[r * 1.3, -1.4], [r * 1.24, 0], [r * 1.02, height * 0.35], [r * 0.96, height * 0.7], [r * 1.04, height - 0.9], [r * 1.34, height - 0.2]], STONE, { at }, 26);
  y.plain.spin([[r * 1.3, height - 0.3], [r * 1.46, height - 0.2], [r * 1.46, height + 0.12], [r * 1.3, height + 0.2], [0, height + 0.2]], TRIM, { at }, 26);
  if (roof > 0) {
    y.tile.spin([[r * 1.2, height + 0.05], [r * 1.72, height - 0.02], [r * 1.7, height + 0.12], [r * 1.08, height + roof * 0.24], [r * 0.6, height + roof * 0.55], [r * 0.24, height + roof * 0.84], [0.04, height + roof]], ROOF, { at }, 26);
    y.plain.ball(r * 0.17, GOLD, { at: [x, height + roof + 0.05, z] }).tube([0.04, 0.05, 1.6], GOLD, { at: [x, height + roof + 0.8, z] }, 7);
  } else {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      y.stone.box([0.62, 0.8, 0.42], TRIM, { at: [x + Math.cos(a) * r * 1.24, height + 0.5, z + Math.sin(a) * r * 1.24], turn: [0, Math.PI / 2 - a, 0] });
    }
  }
  for (const h of [height * 0.38, height * 0.68]) opening(y, [x, h, z + r * 0.97], 0.42);
}

/** Fenêtre éclairée dans son encadrement clair. */
function opening(y: Yard, [x, h, z]: Vec, w: number): void {
  y.plain.add(arch(w * 1.55, w * 2.5, 0.16), TRIM, { at: [x, h - w * 0.2, z] });
  y.light.add(arch(w, w * 2.05, 0.1), LIT, { at: [x, h, z + 0.12] });
}

function wall(y: Yard, [ax, az]: readonly [number, number], [bx, bz]: readonly [number, number]): void {
  const len = Math.hypot(bx - ax, bz - az), turn = -Math.atan2(bz - az, bx - ax), n = Math.max(2, Math.floor(len / 1.05));
  y.stone.box([len, 4.4, 0.95], STONE_DARK, { at: [(ax + bx) / 2, 0.7, (az + bz) / 2], turn: [0, turn, 0] });
  y.plain.box([len, 0.3, 1.2], TRIM, { at: [(ax + bx) / 2, 2.85, (az + bz) / 2], turn: [0, turn, 0] });
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    y.stone.box([0.6, 0.7, 1.05], TRIM, { at: [ax + (bx - ax) * t, 3.28, az + (bz - az) * t], turn: [0, turn, 0] });
  }
}

function keep(y: Yard): void {
  y.stone.box([5, 8, 4.2], STONE, { at: [0, 3.2, -0.8] });
  y.plain.box([5.5, 0.5, 4.7], TRIM, { at: [0, 7, -0.8] });
  y.stone.add(gable(4.9, 3, 4.1), STONE, { at: [0, 7.1, -0.8] });
  y.tile.add(gable(6.3, 3.5, 3.7), ROOF_DARK, { at: [0, 7.25, -0.8] });
  y.plain.ball(0.26, GOLD, { at: [0, 10.9, 1] }).ball(0.26, GOLD, { at: [0, 10.9, -2.6] });
  for (const x of [-1.5, 0, 1.5]) opening(y, [x, 4.5, 1.32], 0.62);
  y.light.ball(0.5, LIT, { at: [0, 8.4, 1.24], size: [1, 1, 0.25] });
  y.plain.ball(0.68, TRIM, { at: [0, 8.4, 1.15], size: [1, 1, 0.25] });
  // Porte fortifiée
  y.stone.add(arch(4, 5.2, 1.6), STONE, { at: [0, -0.6, 4.9] });
  y.plain.add(arch(3, 4, 0.3), TRIM, { at: [0, -0.4, 5.72] });
  y.wood.add(arch(2.4, 3.5, 0.3), WOOD, { at: [0, -0.4, 5.86] });
  for (const h of [0.6, 1.7]) y.plain.box([2.3, 0.18, 0.1], IRON, { at: [0, h, 6.06] });
  y.plain.ball(0.1, GOLD, { at: [0.3, 1.1, 6.12] });
  y.plain.ball(0.52, GOLD, { at: [0, 4.2, 5.75], size: [1, 1.15, 0.35] }).ball(0.36, ROOF, { at: [0, 4.2, 5.9], size: [1, 1.15, 0.35] });
  for (const x of [-1.75, 1.75]) {
    y.wood.tube([0.07, 0.05, 0.6], WOOD, { at: [x, 1.7, 5.95], turn: [0.3, 0, 0] }, 7);
    y.light.ball(0.2, 0xffa53d, { at: [x, 2.15, 6.05], size: [0.8, 1.35, 0.8] });
  }
  ivy(y.plain);
}

/** Lierre qui grimpe au pied des murs. */
function ivy(kit: Kit): void {
  for (const [x, z, h] of [[-5.9, 5.2, 2.6], [5.9, 5.3, 1.8], [-3.1, 5.2, 1.5], [3.4, 5.1, 2.4], [-2.4, 1.4, 3.6]] as const) {
    for (let i = 0; i < 9; i++) {
      const t = i / 9, wide = 0.7 * (1 - t);
      kit.ball(0.32 - t * 0.12, i % 2 ? IVY : 0x7ccf45, { at: [x + Math.sin(i * 2.6) * wide, t * h - 0.2, z], size: [1.1, 0.95, 0.45] });
    }
  }
}

function village(y: Yard): void {
  for (const [x, z, turn, roof] of HOMES) {
    const base = heightAt(x, z) - CASTLE_AT.y, cos = Math.cos(turn), sin = Math.sin(turn), ox = x - CASTLE_AT.x, oz = z - CASTLE_AT.z;
    const put = (px: number, py: number, pz: number) => ({ at: [ox + px * cos + pz * sin, base + py, oz - px * sin + pz * cos] as const, turn: [0, turn, 0] as const });
    y.stone.box([3, 1, 2.5], STONE_DARK, put(0, 0.1, 0));
    y.plain.box([2.8, 2, 2.3], 0xfff1d6, put(0, 1.3, 0)).add(gable(2.8, 1.7, 2.2), 0xfff1d6, put(0, 2.2, 0));
    y.tile.add(gable(3.9, 2.1, 2.05), roof, put(0, 2.12, 0));
    for (const px of [-1.35, 1.35]) y.wood.box([0.22, 2.1, 0.22], WOOD, put(px, 1.3, 1.12));
    y.wood.box([2.9, 0.2, 0.2], WOOD, put(0, 2.2, 1.14)).add(arch(0.8, 1.35, 0.16), WOOD, put(-0.55, 0.3, 1.18));
    y.stone.box([0.5, 1.5, 0.5], STONE_DARK, put(0.95, 3.5, -0.5));
    y.light.add(arch(0.5, 0.75, 0.1), LIT, put(0.65, 1.15, 1.18));
    y.plain.box([0.8, 0.2, 0.3], WOOD, put(0.65, 1, 1.28)).ball(0.13, 0xff7ab8, put(0.45, 1.15, 1.32)).ball(0.13, 0xffd23f, put(0.7, 1.17, 1.32)).ball(0.13, 0xff7ab8, put(0.92, 1.15, 1.32));
  }
}

/** Pont de pierre en dos d'âne sur la rivière. */
function bridge(y: Yard): void {
  const mid = riverX(BRIDGE_Z) - CASTLE_AT.x, z = BRIDGE_Z - CASTLE_AT.z;
  for (let i = -6; i <= 6; i++) {
    const x = i * 0.98, tilt = -(2 * x * 0.95) / 5.6 ** 2, top = deckAt(x) - CASTLE_AT.y;
    y.stone.box([1.06, 0.5, 3], STONE, { at: [mid + x, top - 0.25, z], turn: [0, 0, tilt] });
    for (const side of [-1.45, 1.45]) y.stone.box([0.92, 0.75, 0.36], i % 6 ? STONE_DARK : TRIM, { at: [mid + x, top + (i % 6 ? 0.25 : 0.42), z + side], turn: [0, 0, tilt] });
  }
  for (const i of [-3, 3]) y.stone.spin([[1.2, -4], [0.95, -1.5], [1.2, 0]], STONE_DARK, { at: [mid + i, 0.9 - CASTLE_AT.y, z], size: [0.75, 1, 1.35] });
  for (const i of [-5.9, 5.9]) for (const side of [-1.45, 1.45]) y.light.ball(0.2, LIT, { at: [mid + i, deckAt(5.9) + 1.05 - CASTLE_AT.y, z + side] });
}

type Cloth = Mesh<PlaneGeometry, MeshLambertMaterial>;
function banner([x, y, z]: Vec, color: number): Cloth {
  const geo = new PlaneGeometry(2.2, 1.1, 12, 2), pos = geo.getAttribute("position");
  // Fanion en queue d'aronde.
  for (let i = 0; i < pos.count; i++) if (pos.getX(i) > 1 && Math.abs(pos.getY(i)) < 0.1) pos.setX(i, 0.65);
  geo.translate(1.1, 0, 0);
  const mesh = new Mesh(geo, new MeshLambertMaterial({ color, side: DoubleSide }));
  mesh.position.set(x, y, z);
  return mesh;
}
function wave(cloth: Cloth, t: number): void {
  const pos = cloth.geometry.getAttribute("position");
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    pos.setZ(i, Math.sin(x * 2.6 - t * 5) * 0.15 * x);
  }
  pos.needsUpdate = true;
  cloth.geometry.computeVertexNormals();
}

export interface Castle { group: Group; update: (t: number, power: number, lights: number) => void }

const TOWERS: readonly (readonly [readonly [number, number], Vec])[] = [
  [[-5.4, 4.2], [1.3, 5.2, 4]], [[5.4, 4.2], [1.3, 5.2, 4]], [[-5.6, -4.6], [1.45, 7, 4.6]], [[5.6, -4.6], [1.5, 8.6, 5]], [[-2.4, -3.4], [1.55, 14.4, 0]], [[3, -2.8], [1.1, 10.6, 4.4]],
];
const FLAGS: readonly (readonly [Vec, number])[] = [
  [[-5.4, 10.4, 4.2], 0xff4d4d], [[5.4, 10.4, 4.2], 0xff4d4d], [[5.6, 14.8, -4.6], 0xffc53a], [[3, 16.2, -2.8], 0xff4d4d], [[-5.6, 12.8, -4.6], 0xffc53a],
];

function beacon(): { crystal: Mesh; aura: Sprite } {
  const crystal = new Mesh(new OctahedronGeometry(0.95, 0), new MeshBasicMaterial({ color: 0x9ff3ff, fog: false }));
  crystal.scale.y = 1.7;
  crystal.position.set(-2.4, BEACON_Y, -3.4);
  const aura = new Sprite(new SpriteMaterial({ map: halo(), color: 0x59d8ff, transparent: true, blending: AdditiveBlending, depthWrite: false, fog: false }));
  aura.position.copy(crystal.position);
  return { crystal, aura };
}

export function castle(): Castle {
  const yard = new Yard();
  keep(yard);
  for (const [at, size] of TOWERS) tower(yard, at, size);
  wall(yard, [-5.4, 4.2], [-1.6, 4.9]);
  wall(yard, [1.6, 4.9], [5.4, 4.2]);
  wall(yard, [-5.6, -4.6], [-5.4, 4.2]);
  wall(yard, [5.6, -4.6], [5.4, 4.2]);
  wall(yard, [-5.6, -4.6], [5.6, -4.6]);
  village(yard);
  bridge(yard);

  const { crystal, aura } = beacon();
  const { group, glow } = yard.build();
  const banners = FLAGS.map(([at, color]) => banner(at, color));
  group.add(crystal, aura, ...banners);
  group.position.set(CASTLE_AT.x, CASTLE_AT.y, CASTLE_AT.z);

  const update = (t: number, power: number, lights: number): void => {
    banners.forEach((b, i) => wave(b, t + i * 1.7));
    glow.material.color.setScalar(0.62 + lights * (0.5 + Math.sin(t * 7) * 0.03 + Math.sin(t * 11.3) * 0.02));
    crystal.rotation.y = t * 0.6;
    crystal.position.y = BEACON_Y + Math.sin(t * 1.2) * 0.18;
    aura.position.y = crystal.position.y;
    aura.scale.setScalar(5 + power * 9 + Math.sin(t * 2.2) * 0.15);
    aura.material.opacity = 0.45 + power * 0.55;
  };
  update(0, 0.5, 1);
  return { group, update };
}
