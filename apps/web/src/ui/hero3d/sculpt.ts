/** Sculpture en code : des volumes ronds qui se fondent les uns dans les autres, transformés en une surface lisse. */
import { BufferGeometry, Float32BufferAttribute } from "three";

export type Vec = readonly [number, number, number];
/** Distance signée à une surface : négative dedans, positive dehors. */
export type Field = (x: number, y: number, z: number) => number;
/** Un volume, et la boule qui le contient (pour ne calculer que ce qui est proche). */
export interface Lump { readonly field: Field; readonly at: Vec; readonly reach: number; readonly dig?: boolean }

/** Longueur d'un vecteur ; Math.hypot est plusieurs fois plus lent, et ce calcul se fait des millions de fois. */
const span = (x: number, y: number, z: number): number => Math.sqrt(x * x + y * y + z * z);
const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));

/** Amène un point dans le repère d'un volume tourné (ordre X, Y, Z, comme three). */
function unturn([a, b, c]: Vec): Field[] {
  const [ca, sa, cb, sb, cc, sc] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b), Math.cos(c), Math.sin(c)];
  const rows: Vec[] = [
    [cb * cc, ca * sc + sa * sb * cc, sa * sc - ca * sb * cc],
    [-cb * sc, ca * cc - sa * sb * sc, sa * cc + ca * sb * sc],
    [sb, -sa * cb, ca * cb],
  ];
  return rows.map(([i, j, k]) => (x, y, z) => i * x + j * y + k * z);
}

function placed(at: Vec, turn: Vec | undefined, local: Field): Field {
  const [ox, oy, oz] = at;
  if (!turn) return (x, y, z) => local(x - ox, y - oy, z - oz);
  const [fx, fy, fz] = unturn(turn) as [Field, Field, Field];
  return (x, y, z) => {
    const dx = x - ox, dy = y - oy, dz = z - oz;
    return local(fx(dx, dy, dz), fy(dx, dy, dz), fz(dx, dy, dz));
  };
}

/** Œuf : trois rayons. */
export function egg(at: Vec, [rx, ry, rz]: Vec, turn?: Vec): Lump {
  const field = placed(at, turn, (x, y, z) => {
    const near = span(x / rx, y / ry, z / rz);
    const slope = span(x / (rx * rx), y / (ry * ry), z / (rz * rz));
    return slope < 1e-6 ? -Math.min(rx, ry, rz) : (near * (near - 1)) / slope;
  });
  return { field, at, reach: Math.max(rx, ry, rz) };
}

/** Membre : une boule de rayon `ra` en `a`, une de rayon `rb` en `b`, et la peau tendue entre les deux. */
export function limb(a: Vec, b: Vec, ra: number, rb: number = ra): Lump {
  const [bx, by, bz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const long = bx * bx + by * by + bz * bz;
  const field: Field = (x, y, z) => {
    const px = x - a[0], py = y - a[1], pz = z - a[2];
    const t = clamp01((px * bx + py * by + pz * bz) / long);
    return span(px - bx * t, py - by * t, pz - bz * t) - (ra + (rb - ra) * t);
  };
  return { field, at: [a[0] + bx / 2, a[1] + by / 2, a[2] + bz / 2], reach: Math.sqrt(long) / 2 + Math.max(ra, rb) };
}

/** Bloc aux arêtes rondes : demi-côtés, arrondi. */
export function slab(at: Vec, [hx, hy, hz]: Vec, round: number, turn?: Vec): Lump {
  const field = placed(at, turn, (x, y, z) => {
    const qx = Math.abs(x) - hx + round, qy = Math.abs(y) - hy + round, qz = Math.abs(z) - hz + round;
    return span(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - round;
  });
  return { field, at, reach: span(hx, hy, hz) };
}

/** Creuse au lieu d'ajouter. */
export const dig = (lump: Lump): Lump => ({ ...lump, dig: true });

/** Fond tous les volumes en un seul ; `k` est la largeur du raccord. */
export function blend(lumps: readonly Lump[], k: number): Field {
  return (x, y, z) => {
    let d = 1e3;
    for (let i = 0; i < lumps.length; i++) {
      const { field, at, reach, dig: hollow } = lumps[i] as Lump;
      const away = span(x - at[0], y - at[1], z - at[2]) - reach;
      if (away > (hollow ? k - d : d + k)) continue;
      const e = hollow ? -field(x, y, z) : field(x, y, z);
      const h = Math.max(k - Math.abs(d - e), 0) / k;
      d = hollow ? Math.max(d, e) + (h * h * k) / 4 : Math.min(d, e) - (h * h * k) / 4;
    }
    return d;
  };
}

const EPS = 0.002;
export function slope(field: Field, x: number, y: number, z: number): Vec {
  const [i, j, k] = [field(x + EPS, y, z) - field(x - EPS, y, z), field(x, y + EPS, z) - field(x, y - EPS, z), field(x, y, z + EPS) - field(x, y, z - EPS)];
  const n = span(i, j, k) || 1;
  return [i / n, j / n, k / n];
}

interface Grid { readonly min: Vec; readonly n: Vec; readonly cell: number; readonly values: Float32Array; /** Blocs proches de la surface : les seuls à mailler. */ readonly near: Vec[] }

function sample(field: Field, lumps: readonly Lump[], cell: number): Grid {
  const solid = lumps.filter((l) => !l.dig);
  const edge = (side: 1 | -1, axis: 0 | 1 | 2) => side * Math.max(...solid.map((l) => side * l.at[axis] + l.reach)) + side * cell * 2.5;
  const min: Vec = [edge(-1, 0), edge(-1, 1), edge(-1, 2)];
  const count = (axis: 0 | 1 | 2) => Math.ceil((edge(1, axis) - min[axis]) / cell) + 1;
  const n: Vec = [count(0), count(1), count(2)];
  const grid: Grid = { min, n, cell, values: new Float32Array(n[0] * n[1] * n[2]), near: [] };
  eachCell([0, 0, 0], n, BLOCK, (i, j, k) => fillBlock(grid, field, [i, j, k]));
  return grid;
}

const BLOCK = 4;
/** Remplit un bloc de cases ; loin de la surface, une seule mesure suffit pour tout le bloc. */
function fillBlock({ min, n, cell, values, near }: Grid, field: Field, [i0, j0, k0]: Vec): void {
  const mid = ((BLOCK - 1) / 2) * cell;
  const heart = field(min[0] + i0 * cell + mid, min[1] + j0 * cell + mid, min[2] + k0 * cell + mid);
  const far = Math.abs(heart) > cell * BLOCK * 1.5;
  if (!far) near.push([i0, j0, k0]);
  eachCell([i0, j0, k0], [Math.min(n[0], i0 + BLOCK), Math.min(n[1], j0 + BLOCK), Math.min(n[2], k0 + BLOCK)], 1, (i, j, k) => {
    values[i + j * n[0] + k * n[0] * n[1]] = far ? heart : field(min[0] + i * cell, min[1] + j * cell, min[2] + k * cell);
  });
}

/** Visite les cases (x, y, z) de `from` à `to` exclu, x d'abord. */
function eachCell(from: Vec, to: Vec, step: number, visit: (x: number, y: number, z: number) => void): void {
  for (let z = from[2]; z < to[2]; z += step) for (let y = from[1]; y < to[1]; y += step) for (let x = from[0]; x < to[0]; x += step) visit(x, y, z);
}

/** Visite les cases proches de la surface, sans toucher les `rim` premières ni la dernière de chaque axe. */
function eachNear({ near, n }: Grid, rim: number, visit: (x: number, y: number, z: number) => void): void {
  for (const [i, j, k] of near) {
    eachCell([Math.max(rim, i), Math.max(rim, j), Math.max(rim, k)], [Math.min(n[0] - 1, i + BLOCK), Math.min(n[1] - 1, j + BLOCK), Math.min(n[2] - 1, k + BLOCK)], 1, visit);
  }
}

/** Les douze arêtes d'une case : coin de départ, axe. */
const EDGES = [0, 1, 2].flatMap((axis) => [0, 1, 2, 3, 4, 5, 6, 7].filter((c) => !(c & (1 << axis))).map((c) => [c, axis] as const));

/** Point moyen des arêtes traversées par la surface dans une case, ou null si elle n'y passe pas. */
function crossing({ values, n, cell }: Grid, base: number): Vec | null {
  const first = values[base] as number;
  if (Math.abs(first) > cell * 3) return null;
  let inside = 0;
  for (let c = 0; c < 8; c++) {
    const v = values[base + (c & 1) + ((c >> 1) & 1) * n[0] + ((c >> 2) & 1) * n[0] * n[1]] as number;
    CORNERS[c] = v;
    if (v < 0) inside++;
  }
  // Tout dehors ou tout dedans : rien à faire.
  if (inside === 0 || inside === 8) return null;
  let x = 0, y = 0, z = 0, hits = 0;
  for (const [c, axis] of EDGES) {
    const p = CORNERS[c] as number, q = CORNERS[c | (1 << axis)] as number;
    if (p < 0 === q < 0) continue;
    const t = p / (p - q);
    x += (c & 1) + (axis === 0 ? t : 0);
    y += ((c >> 1) & 1) + (axis === 1 ? t : 0);
    z += ((c >> 2) & 1) + (axis === 2 ? t : 0);
    hits++;
  }
  return [x / hits, y / hits, z / hits];
}
/** Valeurs aux huit coins de la case en cours, réutilisées pour ne rien allouer. */
const CORNERS = new Float64Array(8);

/** Relie les points des quatre cases autour de chaque arête traversée. */
function stitch(grid: Grid, ids: Int32Array): number[] {
  const { values, n } = grid;
  const faces: number[] = [];
  const strides = [1, n[0], n[0] * n[1]];
  eachNear(grid, 1, (i, j, k) => {
    const base = i + j * n[0] + k * n[0] * n[1];
    const inside = (values[base] as number) < 0;
    for (let axis = 0; axis < 3; axis++) {
      if (inside === (values[base + (strides[axis] as number)] as number) < 0) continue;
      const [u, v] = [strides[(axis + 1) % 3] as number, strides[(axis + 2) % 3] as number];
      const [a, b, c, d] = [ids[base], ids[base - u], ids[base - u - v], ids[base - v]] as [number, number, number, number];
      if (inside) faces.push(a, b, c, a, c, d);
      else faces.push(a, c, b, a, d, c);
    }
  });
  return faces;
}

/** Transforme des volumes en surface lisse, ombrée dans les creux. `cell` est la finesse du maillage. */
export function carve(lumps: readonly Lump[], k: number, cell: number): BufferGeometry {
  const field = blend(lumps, k);
  const grid = sample(field, lumps, cell);
  const ids = new Int32Array(grid.values.length).fill(-1);
  const [points, normals, tones]: [number[], number[], number[]] = [[], [], []];
  const { min, n } = grid;
  eachNear(grid, 0, (x, y, z) => {
    const base = x + y * n[0] + z * n[0] * n[1];
    const inner = crossing(grid, base);
    if (!inner) return;
    ids[base] = points.length / 3;
    let p: Vec = [min[0] + (x + inner[0]) * cell, min[1] + (y + inner[1]) * cell, min[2] + (z + inner[2]) * cell];
    const pull = Math.max(-cell / 2, Math.min(cell / 2, field(...p)));
    const up = slope(field, ...p);
    p = [p[0] - up[0] * pull, p[1] - up[1] * pull, p[2] - up[2] * pull];
    const open = clamp01(field(p[0] + up[0] * 0.06, p[1] + up[1] * 0.06, p[2] + up[2] * 0.06) / 0.06);
    points.push(...p);
    normals.push(...up);
    tones.push(0.6 + 0.4 * open);
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(points, 3));
  geometry.setAttribute("normal", new Float32BufferAttribute(normals, 3));
  geometry.setAttribute("color", new Float32BufferAttribute(tones.flatMap((t) => [t, t, t]), 3));
  geometry.setIndex(stitch(grid, ids));
  return geometry;
}
