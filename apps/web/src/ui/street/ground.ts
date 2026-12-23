/** Où l'on peut marcher dans la rue : obstacles en boîtes tournées, place ronde, intérieur de la boulangerie. Aucun rendu ici. */
export interface Box { x: number; z: number; hw: number; hd: number; turn: number }
export interface Spot { x: number; z: number }
export interface Town { boxes: readonly Box[]; bakery: { x: number; z: number; turn: number }; /** Clairière : un simple rond, sans maison. */ round?: { x: number; z: number; r: number } }

const RAD = Math.PI / 180;
/** Rayon du héros, vu du dessus. */
export const BODY = 0.3;
export const PLAZA = { x: 0, z: -24, r: 10.6 } as const;

export const boxOf = ([x = 0, z = 0, hw = 0, hd = 0, degrees = 0]: readonly number[]): Box => ({ x, z, hw, hd, turn: degrees * RAD });

/** Coordonnées dans le repère d'une boîte (même sens de rotation que three.js). */
export function toLocal(frame: { x: number; z: number; turn: number }, p: Spot): Spot {
  const c = Math.cos(frame.turn), s = Math.sin(frame.turn), dx = p.x - frame.x, dz = p.z - frame.z;
  return { x: dx * c - dz * s, z: dx * s + dz * c };
}
export function toWorld(frame: { x: number; z: number; turn: number }, p: Spot): Spot {
  const c = Math.cos(frame.turn), s = Math.sin(frame.turn);
  return { x: frame.x + p.x * c + p.z * s, z: frame.z - p.x * s + p.z * c };
}

export function indoors(town: Town, p: Spot): boolean {
  if (town.round) return false;
  const l = toLocal(town.bakery, p);
  return Math.abs(l.x) < 3.62 && l.z > -3.62 && l.z < 3.75;
}
/** Le passage de la porte, un peu plus large que la porte pour ne pas coincer le pouce des petits. */
function doorway(town: Town, p: Spot): boolean {
  const l = toLocal(town.bakery, p);
  return Math.abs(l.x - 1) < 0.36 && l.z > 3.3 && l.z < 4.9;
}
export function walkable(town: Town, p: Spot): boolean {
  if (town.round) return Math.hypot(p.x - town.round.x, p.z - town.round.z) < town.round.r;
  if (Math.abs(p.x) < 5.35 && p.z > -15 && p.z < 23.2) return true;
  return Math.hypot(p.x - PLAZA.x, p.z - PLAZA.z) < PLAZA.r || indoors(town, p) || doorway(town, p);
}

/** Repousse hors des boîtes, par le côté le plus proche. */
export function pushOut(boxes: readonly Box[], p: Spot, body = BODY): Spot {
  let out = p;
  for (const b of boxes) {
    const l = toLocal(b, out), px = b.hw + body - Math.abs(l.x), pz = b.hd + body - Math.abs(l.z);
    if (px <= 0 || pz <= 0) continue;
    out = toWorld(b, px < pz ? { x: l.x + px * (Math.sign(l.x) || 1), z: l.z } : { x: l.x, z: l.z + pz * (Math.sign(l.z) || 1) });
  }
  return out;
}

/** Un pas : tout droit, sinon en glissant le long de l'obstacle. */
export function stepTo(town: Town, from: Spot, dx: number, dz: number): Spot {
  for (const [mx, mz] of [[dx, dz], [dx, 0], [0, dz]] as const) {
    const to = pushOut(town.boxes, { x: from.x + mx, z: from.z + mz });
    if (walkable(town, to)) return to;
  }
  return from;
}

/** Hauteur du sol : pavé, trottoir, plancher. */
export function floorAt(town: Town, p: Spot): number {
  if (town.round) return 0;
  if (indoors(town, p)) return 0.04;
  const kerb = Math.abs(p.x) > 5.03 && p.z > -14 && p.z < 23;
  return kerb ? 0.12 : 0;
}

/** Où la caméra a le droit d'être : dans la même pièce que le héros, ou dans la rue. */
function airy(town: Town, inside: boolean, p: Spot): boolean {
  if (town.round) return Math.hypot(p.x - town.round.x, p.z - town.round.z) < town.round.r + 3;
  if (inside) { const l = toLocal(town.bakery, p); return Math.abs(l.x) < 3.7 && l.z > -3.7 && l.z < 3.7; }
  return (Math.abs(p.x) < 5.1 && p.z > -15 && p.z < 23.6) || Math.hypot(p.x - PLAZA.x, p.z - PLAZA.z) < 10.9;
}
/** Recul possible de la caméra derrière le héros sans traverser un mur. */
export function reachOf(town: Town, from: Spot, yaw: number, wanted: number): number {
  const inside = indoors(town, from), step = 0.2;
  let reach = 0.9;
  while (reach + step <= wanted && airy(town, inside, { x: from.x + Math.sin(yaw) * (reach + step), z: from.z + Math.cos(yaw) * (reach + step) })) reach += step;
  return reach;
}
