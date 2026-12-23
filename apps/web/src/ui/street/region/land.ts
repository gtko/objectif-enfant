/** Le relief de l'île : hauteur du sol, biomes, routes, lacs. Calculé une fois au démarrage, sans aucun rendu. */
import type { Spot } from "../ground";
import { BAYS, type Biome, BIOMES, ISLE, ISLETS, type Lake, LAKES, REALMS, ROADS, SEA, TERRACE, TOWN_R, TOWNS, WALLS } from "./atlas";
import { lerp, noise, step01 } from "./noise";

/** Une mesure tous les 4 mètres, sur un carré de 1 200 mètres. */
export const CELL = 4, SIDE = 300, WEST = -540, NORTH = -570;
const WIDE = SIDE + 1;

/** Part de chaque biome en un point, dans l'ordre de BIOMES ; la somme vaut 1. */
export function realms(p: Spot): number[] {
  const x = p.x + noise(p.x / 46, p.z / 46, 1) * 20, z = p.z + noise(p.x / 46, p.z / 46, 2) * 20, near = BIOMES.map(() => 1e9);
  for (const [biome, ax, az] of REALMS) { const k = BIOMES.indexOf(biome), d = (ax - x) ** 2 + (az - z) ** 2; if (d < (near[k] ?? 0)) near[k] = d; }
  const force = near.map((d) => 1 / (d + 60) ** 3.2), sum = force.reduce((a, b) => a + b, 0);
  return force.map((f) => f / sum);
}
export const biomeAt = (p: Spot): Biome => { const parts = realms(p); return BIOMES[parts.indexOf(Math.max(...parts))] ?? "prairie"; };

const crest = (x: number, z: number, salt: number): number => 1 - Math.abs(noise(x, z, salt));
/** Forme du sol propre à chaque biome. */
const RISE: Readonly<Record<Biome, (x: number, z: number) => number>> = {
  prairie: (x, z) => 2 + noise(x / 70, z / 70, 3) * 4 + noise(x / 24, z / 24, 4) * 0.7,
  foret: (x, z) => 5 + noise(x / 62, z / 62, 5) * 6.5 + noise(x / 20, z / 20, 6) * 1.1,
  marais: (x, z) => SEA + 0.45 + noise(x / 26, z / 26, 7) * 1.1 + noise(x / 10, z / 10, 8) * 0.4,
  desert: (x, z) => 2.5 + crest(x / 52, z / 38, 9) ** 2 * 7 + noise(x / 90, z / 90, 10) * 2,
  montagne: (x, z) => 13 + crest(x / 105, z / 105, 11) ** 3 * 40 + noise(x / 40, z / 40, 12) * 6 + noise(x / 15, z / 15, 13) * 1.4,
};
/** Distance à la côte, positive à l'intérieur. */
function inland(p: Spot): number {
  const turn = Math.atan2(p.z - ISLE.z, p.x - ISLE.x), coast = ISLE.r + 26 * Math.sin(turn * 3 + 1) + 18 * Math.sin(turn * 7) - Math.hypot(p.x - ISLE.x, p.z - ISLE.z);
  return BAYS.reduce((far, b) => Math.min(far, Math.hypot(p.x - b.x, p.z - b.z) - b.r), coast) + noise(p.x / 30, p.z / 30, 14) * 9;
}
/** Le sol sauvage, avant les villes et les routes. */
function wild(p: Spot): number {
  const parts = realms(p), high = BIOMES.reduce((sum, b, i) => sum + ((parts[i] ?? 0) > 0.004 ? (parts[i] ?? 0) * RISE[b](p.x, p.z) : 0), 0);
  return lerp(SEA - 7, high, step01(-26, 34, inland(p)));
}
/** Distance au bord plat d'une ville ; négative à l'intérieur. */
function toTown(p: Spot, i: number): number {
  const at = TOWNS[i]?.at ?? { x: 0, z: 0 };
  if (i > 0) return Math.hypot(p.x - at.x, p.z - at.z) - TOWN_R;
  const mid = (WALLS.south + WALLS.north) / 2, dx = Math.abs(p.x) - WALLS.x - 5, dz = Math.abs(p.z - mid) - (WALLS.south - WALLS.north) / 2 - 5;
  return Math.max(dx, dz) < 0 ? Math.max(dx, dz) : Math.hypot(Math.max(0, dx), Math.max(0, dz));
}
const LEVELS: readonly number[] = TOWNS.map((t, i) => (i === 0 ? -0.07 : (t.ground ?? Math.max(SEA + 1.1, wild(t.at)))));
const settled = (p: Spot, high: number): number => TOWNS.reduce((h, _, i) => { const far = toTown(p, i); return far > 30 ? h : lerp(LEVELS[i] ?? 0, h, step01(0, 30, far)); }, high);
/** Creuse un lac : bord à fleur d'eau, fond arrondi. */
const dug = (p: Spot, high: number): number => LAKES.reduce((h, l) => {
  const far = Math.hypot(p.x - l.x, p.z - l.z) + noise(p.x / 12, p.z / 12, 15) * 2.5, bed = l.level + (far < l.r ? -2.4 * (1 - (far / l.r) ** 2) : 0.5 * step01(l.r, l.r + 5, far));
  return far > l.r + 28 ? h : lerp(bed, h, step01(l.r + 4, l.r + 28, far));
}, high);

/** Remonte la terre d'un îlot : plat au milieu, en pente douce jusqu'à l'eau. */
const raised = (p: Spot, high: number): number => ISLETS.reduce((h, l) => Math.max(h, lerp(l.level + noise(p.x / 9, p.z / 9, 16) * 0.12, SEA - 7, step01(l.r, l.r + 13, Math.hypot(p.x - l.x, p.z - l.z)))), high);

/** Taille la terrasse du roi au sommet, et adoucit la montagne autour. */
function terraced(p: Spot, high: number): number {
  const { r, level, slope } = TERRACE, far = Math.hypot(p.x - TERRACE.x, p.z - TERRACE.z);
  return far > 90 ? high : lerp(level, Math.max(high, level - (far - r) * slope), step01(r, r + 16, far));
}

export interface Paved { x: number; z: number; y: number }
/** Une route : courbe douce entre les points, un repère tous les 2 mètres, pente adoucie. */
function pave(points: readonly Spot[]): Paved[] {
  const out: Paved[] = [];
  points.slice(0, -1).forEach((b, i) => {
    const a = points[i - 1] ?? b, c = points[i + 1] ?? b, d = points[i + 2] ?? c, count = Math.ceil(Math.hypot(c.x - b.x, c.z - b.z) / 2);
    const bend = (k: "x" | "z", t: number): number => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3);
    for (let n = 0; n < count; n++) { const at = { x: bend("x", n / count), z: bend("z", n / count) }; out.push({ ...at, y: Math.max(SEA + 0.8, settled(at, wild(at))) }); }
  });
  const inTown = (p: Spot): boolean => TOWNS.some((_, i) => toTown(p, i) < 0);
  const fixed = out.map(inTown);
  for (let turn = 0; turn < 160; turn++) for (let i = 1; i < out.length - 1; i++) { const p = out[i] as Paved; if (!fixed[i]) p.y = (p.y + (out[i - 1] as Paved).y + (out[i + 1] as Paved).y) / 3; }
  return out;
}

export interface Land {
  /** Hauteur du sol, la même que celle du décor affiché. */
  height(p: Spot): number;
  /** Surface de l'eau à cet endroit, même sous terre. */
  water(p: Spot): number;
  /** Distance au bord de la route la plus proche ; 99 si elle est loin. */
  road(p: Spot): number;
  /** Hauteurs brutes, ligne par ligne. */
  readonly grid: Float32Array; readonly paths: readonly (readonly Paved[])[];
}
const lakeOf = (p: Spot): Lake | undefined => LAKES.find((l) => Math.hypot(p.x - l.x, p.z - l.z) < l.r + 12);

/** Range les repères de route par cases de 16 mètres, pour trouver vite le plus proche. */
function signposts(paths: readonly (readonly Paved[])[]): (p: Spot) => { far: number; y: number } {
  const cases = new Map<number, Paved[]>(), key = (x: number, z: number): number => Math.floor(x / 16) * 4096 + Math.floor(z / 16);
  for (const p of paths.flat()) { const k = key(p.x, p.z); cases.set(k, [...(cases.get(k) ?? []), p]); }
  return (p) => {
    let far = 99, y = 0;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const q of cases.get(key(p.x + i * 16, p.z + j * 16)) ?? []) {
      const d = Math.hypot(q.x - p.x, q.z - p.z);
      if (d < far) { far = d; y = q.y; }
    }
    return { far, y };
  };
}

let known: Land | null = null;
export function raiseLand(): Land {
  if (known) return known;
  const paths = ROADS.map(pave), post = signposts(paths), grid = new Float32Array(WIDE * WIDE);
  for (let j = 0; j < WIDE; j++) for (let i = 0; i < WIDE; i++) {
    const p = { x: WEST + i * CELL, z: NORTH + j * CELL }, { far, y } = post(p), free = terraced(p, raised(p, dug(p, settled(p, wild(p)))));
    grid[j * WIDE + i] = far < 16 ? lerp(y, free, step01(3.5, 16, far)) : free;
  }
  const at = (i: number, j: number): number => grid[Math.min(SIDE, Math.max(0, j)) * WIDE + Math.min(SIDE, Math.max(0, i))] ?? SEA;
  known = {
    grid, paths,
    height: (p) => {
      const u = (p.x - WEST) / CELL, v = (p.z - NORTH) / CELL, i = Math.floor(u), j = Math.floor(v), s = u - i, t = v - j, b = at(i + 1, j), c = at(i, j + 1);
      // Deux triangles par case, coupés comme à l'écran : les pieds touchent toujours le sol.
      return s + t < 1 ? at(i, j) + (b - at(i, j)) * s + (c - at(i, j)) * t : at(i + 1, j + 1) + (c - at(i + 1, j + 1)) * (1 - s) + (b - at(i + 1, j + 1)) * (1 - t);
    },
    water: (p) => lakeOf(p)?.level ?? SEA,
    road: (p) => Math.max(0, post(p).far - 2),
  };
  return known;
}
/** La ville où l'on se trouve, bords compris. */
export const townAt = (p: Spot, margin = 0): number => TOWNS.findIndex((_, i) => toTown(p, i) < margin);
export const steepAt = (land: Land, p: Spot): number => Math.hypot(land.height({ x: p.x + 1.5, z: p.z }) - land.height({ x: p.x - 1.5, z: p.z }), land.height({ x: p.x, z: p.z + 1.5 }) - land.height({ x: p.x, z: p.z - 1.5 })) / 3;
