/** Relief de la vallée : rivière, éperon du château et sa rampe, chemins, collines et montagnes. */
import { BufferAttribute, type BufferGeometry, Color, Mesh, type MeshLambertMaterial, PlaneGeometry } from "three";
import { brushTexture, look } from "./look";

export const CASTLE_AT = { x: 3, z: -27, y: 7.4 } as const;
export const MARKET_AT = { x: -15, z: 1 } as const;
export const STONES_AT = { x: 17, z: -3 } as const;
export const CAMP_AT = { x: 9, z: 9 } as const;
export const WATER_Y = -0.9;
export const BRIDGE_Z = -7;

type Spot = readonly [number, number];
/** Chemins de terre : de l'étal au château par le pont, puis vers les pierres et le camp. */
export const PATHS: readonly (readonly Spot[])[] = [
  [[-14.5, 4.5], [-13.4, -2], [-13.9, -7], [-2.4, -7], [2.6, -9.5], [3, -21]],
  [[2.6, -9.5], [7, -4], [12.8, -2.4]],
  [[7, -4], [6, 2], [9, 6.6]],
];

export const smooth = (a: number, b: number, v: number): number => {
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

/** Distance au segment [a, b]. */
export function toSegment(x: number, z: number, [ax, az]: Spot, [bx, bz]: Spot): number {
  const dx = bx - ax, dz = bz - az;
  const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
}
/** Distance au chemin le plus proche. */
export function toPath(x: number, z: number): number {
  let best = 99;
  for (const path of PATHS) for (let i = 1; i < path.length; i++) best = Math.min(best, toSegment(x, z, path[i - 1] as Spot, path[i] as Spot));
  return best;
}

/** Axe de la rivière : elle serpente du premier plan vers le pied du château. */
export const riverX = (z: number): number => -5 + Math.sin(z * 0.09) * 5.5;

const flat = (y: number, level: number, { x, z }: { x: number; z: number }, at: { x: number; z: number }): number => mix(level, y, smooth(4.5, 9, Math.hypot(x - at.x, z - at.z)));

export function heightAt(x: number, z: number): number {
  const bank = Math.abs(x - riverX(z)), here = { x, z };
  const rolling = noise(x * 0.09, z * 0.09) * 1.7 + noise(x * 0.27 + 9, z * 0.27) * 0.35;
  const hills = smooth(14, 46, Math.abs(x)) * (8 + noise(x * 0.06, z * 0.06 + 4) * 6);
  let y = 1.1 + rolling * smooth(2, 9, bank) + hills;
  y = mix(-2.6, y, smooth(1.4, 5.2, bank));
  const crag = Math.hypot(x - CASTLE_AT.x, (z - CASTLE_AT.z) * 1.05);
  y = mix(CASTLE_AT.y, y, smooth(6.9, 10.8, crag + noise(x * 0.4, z * 0.4) * 0.8));
  y = flat(flat(flat(y, 1.2, here, MARKET_AT), 2.4, here, STONES_AT), 1.5, here, CAMP_AT);
  // Rampe : le chemin monte doucement du vallon jusqu'à la porte.
  const climb = mix(1.4, CASTLE_AT.y, smooth(-9, -20.5, z));
  if (z > -24 && z < -8) y = mix(climb, y, smooth(1.5, 4.2, Math.abs(x - CASTLE_AT.x)));
  const peaks = smooth(-50, -82, z);
  const ridge = 1 - Math.abs(noise(x * 0.05 + 2, z * 0.045));
  return y + peaks * (2 + ridge * ridge * 27 + noise(x * 0.17, z * 0.17) * 4);
}

const C = (hex: number): Color => new Color(hex);
const GRASS = [C(0x6fbf34), C(0x4aa63a), C(0xa5d13c)] as const, DIRT = C(0xd9a765), ROCK = C(0x8d8797), CLIFF = C(0xb08a6a), SAND = C(0xf0d48c), SNOW = C(0xf6fbff), BLUE_ROCK = C(0x7f8fb8);

/** Vert de l'herbe, nuancé d'un endroit à l'autre. */
export function grassColor(x: number, z: number): Color {
  const n = noise(x * 0.16, z * 0.16);
  return GRASS[0].clone().lerp(n > 0 ? GRASS[2] : GRASS[1], Math.abs(n) * 0.85);
}

/** Couleur du sol : herbe, chemins, plages, falaises, neige. */
export function groundColor(x: number, y: number, z: number, slope: number): Color {
  const c = grassColor(x, z);
  c.lerp(DIRT, 1 - smooth(0.75, 1.5, toPath(x, z) + noise(x * 0.9, z * 0.9) * 0.3));
  c.lerp(SAND, 1 - smooth(-0.55, 0.05, y));
  const far = smooth(-46, -60, z);
  c.lerp(ROCK.clone().lerp(CLIFF, smooth(-1, 1, noise(x * 0.5, y * 0.8))).lerp(BLUE_ROCK, far), smooth(0.75, 1.15, slope + noise(x * 0.4, z * 0.4) * 0.12));
  return c.lerp(BLUE_ROCK, far * smooth(5, 11, y)).lerp(SNOW, far * smooth(13, 19, y + noise(x * 0.3, z * 0.3) * 3));
}

export function ground(): Mesh<BufferGeometry, MeshLambertMaterial> {
  const geo = new PlaneGeometry(170, 150, 168, 148);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, 0, -36);
  const pos = geo.getAttribute("position"), uv = geo.getAttribute("uv");
  for (let i = 0; i < pos.count; i++) {
    pos.setY(i, heightAt(pos.getX(i), pos.getZ(i)));
    uv.setXY(i, pos.getX(i) / 9, pos.getZ(i) / 9);
  }
  geo.computeVertexNormals();
  const n = geo.getAttribute("normal"), colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const ny = Math.max(0.05, n.getY(i));
    groundColor(pos.getX(i), pos.getY(i), pos.getZ(i), Math.sqrt(1 - Math.min(1, ny * ny)) / ny).toArray(colors, i * 3);
  }
  geo.setAttribute("color", new BufferAttribute(colors, 3));
  const mesh = new Mesh(geo, look({ map: brushTexture(), edge: 0.12 }));
  mesh.receiveShadow = true;
  mesh.castShadow = true;
  return mesh;
}
