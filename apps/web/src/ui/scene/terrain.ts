/** Relief de la vallée : rivière, éperon du château, collines, montagnes et forêt. */
import { BufferAttribute, type BufferGeometry, Color, Group, Matrix4, Mesh, MeshLambertMaterial, PlaneGeometry, InstancedMesh, Quaternion, Vector3 } from "three";
import { dice, Kit } from "./kit";

export const CASTLE_AT = { x: 3, z: -27, y: 7.4 } as const;
export const MARKET_AT = { x: -15, z: 1 } as const;
export const STONES_AT = { x: 17, z: -3 } as const;
export const WATER_Y = -0.9;

const smooth = (a: number, b: number, v: number): number => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

function lattice(x: number, z: number): number {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
/** Bruit de valeur lissé, entre -1 et 1. */
export function noise(x: number, z: number): number {
  const xi = Math.floor(x), zi = Math.floor(z);
  const u = smooth(0, 1, x - xi), v = smooth(0, 1, z - zi);
  const top = mix(lattice(xi, zi), lattice(xi + 1, zi), u);
  const low = mix(lattice(xi, zi + 1), lattice(xi + 1, zi + 1), u);
  return mix(top, low, v) * 2 - 1;
}

/** Axe de la rivière : elle serpente du premier plan vers le pied du château. */
export const riverX = (z: number): number => -5 + Math.sin(z * 0.09) * 5.5;

export function heightAt(x: number, z: number): number {
  const bank = Math.abs(x - riverX(z));
  const rolling = noise(x * 0.09, z * 0.09) * 2.1 + noise(x * 0.27 + 9, z * 0.27) * 0.6;
  const hills = smooth(12, 46, Math.abs(x)) * (8 + noise(x * 0.06, z * 0.06 + 4) * 6);
  let y = 1.1 + rolling * smooth(2, 9, bank) + hills;
  y = mix(-2.6, y, smooth(1.4, 5.2, bank));
  const crag = Math.hypot(x - CASTLE_AT.x, (z - CASTLE_AT.z) * 1.05);
  y = mix(CASTLE_AT.y + noise(x * 0.5, z * 0.5) * 0.15, y, smooth(6.6, 11.5, crag + noise(x * 0.4, z * 0.4) * 1.1));
  y = mix(1.2, y, smooth(4.5, 9, Math.hypot(x - MARKET_AT.x, z - MARKET_AT.z)));
  y = mix(2.4, y, smooth(5, 10, Math.hypot(x - STONES_AT.x, z - STONES_AT.z)));
  const peaks = smooth(-52, -82, z);
  return y + peaks * (3 + Math.abs(noise(x * 0.055, z * 0.05)) * 27 + noise(x * 0.2, z * 0.2) * 4);
}

function groundColor(y: number, slope: number, z: number, jitter: number): Color {
  const c = new Color();
  if (y > 19 + jitter * 4) c.setHex(0xe9eef2);
  else if (z < -56 && y > 10) c.setHex(0x64708a);
  else if (slope > 1.15) c.setHex(0x77736a);
  else if (y < -0.3) c.setHex(0xb59b6a);
  else c.setHex(jitter > 0 ? 0x5f8a3e : 0x4d7a3a);
  return c.offsetHSL(0, 0, jitter * 0.025);
}

export function ground(): Mesh<BufferGeometry, MeshLambertMaterial> {
  const plane = new PlaneGeometry(170, 150, 84, 74);
  plane.rotateX(-Math.PI / 2);
  plane.translate(0, 0, -36);
  const pos = plane.getAttribute("position");
  for (let i = 0; i < pos.count; i++) pos.setY(i, heightAt(pos.getX(i), pos.getZ(i)));
  const geo = plane.toNonIndexed();
  geo.deleteAttribute("uv");
  geo.computeVertexNormals();
  const p = geo.getAttribute("position"), n = geo.getAttribute("normal");
  const colors = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i += 3) {
    const y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3;
    const ny = Math.max(0.05, n.getY(i));
    const color = groundColor(y, Math.sqrt(1 - Math.min(1, ny * ny)) / ny, p.getZ(i), lattice(p.getX(i), p.getZ(i)) * 2 - 1);
    for (let k = 0; k < 3; k++) color.toArray(colors, (i + k) * 3);
  }
  geo.setAttribute("color", new BufferAttribute(colors, 3));
  const mesh = new Mesh(geo, new MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  mesh.receiveShadow = true;
  mesh.castShadow = true;
  return mesh;
}

/** Couloirs laissés libres entre les caméras et leur sujet (voir VIEWS dans world.ts) : du premier au second point. */
const SIGHTS: readonly (readonly [number, number, number, number])[] = [[-9, 26, -5, 0], [-2, 25, 0, -6], [-8.5, 16, -14, 1], [9, 13, 17, -3]];

function inSight(x: number, z: number): boolean {
  return SIGHTS.some(([ax, az, bx, bz]) => {
    const dx = bx - ax, dz = bz - az;
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(x - ax - dx * t, z - az - dz * t) < 4.5;
  });
}

/** Terrain constructible : hors de la rivière, du château, du marché, du cromlech et des pentes. */
export function canPlant(x: number, z: number): boolean {
  if (Math.abs(x - riverX(z)) < 5.5) return false;
  if (Math.hypot(x - CASTLE_AT.x, z - CASTLE_AT.z) < 13) return false;
  if (Math.hypot(x - MARKET_AT.x, z - MARKET_AT.z) < 7) return false;
  if (Math.hypot(x - STONES_AT.x, z - STONES_AT.z) < 8.5) return false;
  if (inSight(x, z)) return false;
  return Math.abs(heightAt(x + 0.6, z) - heightAt(x - 0.6, z)) < 1.6;
}

const pine = (): BufferGeometry => new Kit()
  .tube([0.12, 0.2, 1, 5], 0x5b4029, { at: [0, 0.4, 0] })
  .cone([1.05, 1.7, 6], 0x2c5a3c, { at: [0, 1.5, 0] })
  .cone([0.82, 1.5, 6], 0x346a42, { at: [0, 2.4, 0], turn: [0, 0.5, 0] })
  .cone([0.55, 1.3, 6], 0x3f7a49, { at: [0, 3.3, 0] })
  .geometry();
const oak = (): BufferGeometry => new Kit()
  .tube([0.16, 0.26, 1.4, 5], 0x5b4029, { at: [0, 0.6, 0] })
  .rock(1.15, 0x6f8f35, { at: [0, 2, 0] })
  .rock(0.8, 0x86a53d, { at: [0.75, 1.7, 0.3], turn: [1, 0, 0] })
  .rock(0.7, 0x5d7f33, { at: [-0.7, 1.8, -0.2], turn: [0, 1, 0] })
  .geometry();
const boulder = (): BufferGeometry => new Kit().rock(0.6, 0x8a867b, { size: [1.2, 0.8, 1] }).rock(0.35, 0x767268, { at: [0.6, -0.1, 0.3] }).geometry();

function scatter(shape: BufferGeometry, count: number, seed: number): InstancedMesh {
  const mesh = new InstancedMesh(shape, new MeshLambertMaterial({ vertexColors: true, flatShading: true }), count);
  const roll = dice(seed);
  const m = new Matrix4(), q = new Quaternion(), up = new Vector3(0, 1, 0);
  let placed = 0;
  for (let tries = 0; placed < count && tries < count * 30; tries++) {
    const x = (roll() - 0.5) * 100, z = 24 - roll() * 74;
    if (!canPlant(x, z)) continue;
    const s = 0.75 + roll() * 0.75;
    m.compose(new Vector3(x, heightAt(x, z) - 0.1, z), q.setFromAxisAngle(up, roll() * 6.3), new Vector3(s, s * (0.9 + roll() * 0.35), s));
    mesh.setMatrixAt(placed++, m);
  }
  mesh.count = placed;
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  return mesh;
}

export function forest(): Group {
  return new Group().add(scatter(pine(), 360, 7), scatter(oak(), 100, 21), scatter(boulder(), 60, 33));
}

export interface Water { mesh: Mesh<PlaneGeometry, MeshLambertMaterial>; ripple: (t: number) => void }

export function water(color: number): Water {
  const geo = new PlaneGeometry(34, 76, 17, 38);
  geo.rotateX(-Math.PI / 2);
  geo.translate(-5, WATER_Y, -20);
  const mesh = new Mesh(geo, new MeshLambertMaterial({ color, flatShading: true, transparent: true, opacity: 0.9 }));
  const pos = geo.getAttribute("position");
  const ripple = (t: number): void => {
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      pos.setY(i, WATER_Y + Math.sin(x * 1.3 + t * 1.1) * 0.09 + Math.cos(z * 0.9 + t * 1.6) * 0.11);
    }
    pos.needsUpdate = true;
  };
  ripple(0);
  return { mesh, ripple };
}
