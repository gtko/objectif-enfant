/** Le terrain de jeu : sol praticable, obstacles, portes des lieux, cristaux, coffres et repaires des monstres. */
import type { MonsterKind } from "@objectif-enfant/core";
import { DECK_HALF, deckAt, HOMES } from "./castle";
import type { Door } from "./game";
import { dice } from "./kit";
import { BRIDGE_Z, CAMP_AT, CASTLE_AT, heightAt, MARKET_AT, riverX, STONES_AT, toPath, WATER_Y } from "./terrain";
import type { Ground, Solid } from "./walk";

export const START = { x: 5.4, z: 1.2 } as const;
export const DOORS: readonly { door: Door; x: number; z: number; r: number }[] = [
  { door: "home", x: CASTLE_AT.x, z: -19.4, r: 2.4 }, { door: "shop", x: MARKET_AT.x + 1.3, z: MARKET_AT.z + 3, r: 2.6 },
  { door: "history", x: STONES_AT.x - 0.5, z: STONES_AT.z + 1, r: 3.4 }, { door: "hero", x: CAMP_AT.x + 0.4, z: CAMP_AT.z + 0.9, r: 3 },
];
export const CHESTS: readonly { x: number; z: number }[] = [{ x: -22, z: 9 }, { x: 25, z: 6 }, { x: 15, z: -17.5 }, { x: -18, z: -17 }];
export const LAIRS: readonly { x: number; z: number; kind: MonsterKind }[] = [
  { x: 0.5, z: -3, kind: "slime" }, { x: 12, z: 2.5, kind: "mushroom" }, { x: -14.5, z: 11, kind: "slime" },
  { x: 20, z: 3, kind: "bat" }, { x: -19, z: -5, kind: "mushroom" }, { x: 13, z: -9.5, kind: "ghost" }, { x: 5, z: 14, kind: "bat" },
];
export const GEM_COUNT = 30;

/** Hauteurs déjà calculées aux nœuds du maillage : le jeu en relit des dizaines par image. */
const nodes = new Map<number, number>();
function node(i: number, j: number): number {
  const key = i * 1000 + j;
  let y = nodes.get(key);
  if (y === undefined) nodes.set(key, (y = heightAt(-85 + (i * 170) / 168, -111 + (j * 150) / 148)));
  return y;
}

/** Hauteur du sol tel qu'il est dessiné (mailles d'un mètre, voir `ground()`), pour que les pieds touchent l'herbe. */
export function meshHeight(x: number, z: number): number {
  const sx = 170 / 168, sz = 150 / 148, u = (x + 85) / sx, v = (z + 111) / sz, i = Math.floor(u), j = Math.floor(v), fx = u - i, fz = v - j;
  const at = (a: number, b: number): number => node(i + a, j + b);
  const left = at(0, 1), right = at(1, 0);
  if (fx + fz <= 1) { const o = at(0, 0); return o + (right - o) * fx + (left - o) * fz; }
  const o = at(1, 1);
  return o + (left - o) * (1 - fx) + (right - o) * (1 - fz);
}

export function floorAt(x: number, z: number): number {
  const off = x - riverX(BRIDGE_Z), land = meshHeight(x, z);
  return Math.abs(off) < DECK_HALF && Math.abs(z - BRIDGE_Z) < 1.25 ? Math.max(land, deckAt(off)) : land;
}

type Local = readonly (readonly [number, number, number])[];
/** Obstacles donnés dans le repère d'un lieu tourné de `turn`. */
const placed = (at: { x: number; z: number }, turn: number, list: Local): Solid[] => {
  const c = Math.cos(turn), s = Math.sin(turn);
  return list.map(([x, z, r]) => ({ x: at.x + x * c + z * s, z: at.z - x * s + z * c, r }));
};
const RING: Local = Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * Math.PI * 2 + 0.2; return [Math.cos(a) * 4.4, Math.sin(a) * 4.4, 0.6] as const; });

export const BUILDINGS: readonly Solid[] = [
  ...placed(CASTLE_AT, 0, [[0, -0.5, 5], [0, 3.6, 2.3], [-3.2, 4, 1.4], [3.2, 4, 1.4], [-5.4, 4.2, 1.6], [5.4, 4.2, 1.6], [-5.6, -4.6, 1.8], [5.6, -4.6, 1.8], [-5.2, 0, 1.4], [5.2, 0, 1.4]]),
  ...HOMES.map(([x, z]) => ({ x, z, r: 1.95 })),
  ...placed(MARKET_AT, 0.5, [[-1.5, 1, 0.9], [0, 1, 0.9], [1.5, 1, 0.9], [0, -0.4, 1.7], [4, -0.7, 1.3], [5.4, -0.7, 1.3], [-3.6, 0.7, 0.8], [-3.2, 1.6, 0.5], [2.8, 2.6, 0.65]]),
  ...placed(STONES_AT, 0, [...RING, [0, 0, 1.5]]),
  ...placed(CAMP_AT, -0.5, [[2, -0.9, 1.7], [2, -2.2, 1.5], [-1.2, 1.2, 0.95], [-3.2, -1.6, 0.45]]),
];

export function buildGround(plants: readonly Solid[]): Ground {
  const bounds = { minX: -31, maxX: 31, minZ: -34, maxZ: 21 };
  const chests = CHESTS.map(({ x, z }) => ({ x, z, r: 0.45 }));
  const reach = plants.filter((p) => p.x > bounds.minX - 2 && p.x < bounds.maxX + 2 && p.z > bounds.minZ - 2 && p.z < bounds.maxZ + 2);
  const clear = reach.filter((p) => [...CHESTS, START, ...LAIRS].every((c) => Math.hypot(p.x - c.x, p.z - c.z) > p.r + 1.4));
  return { floor: floorAt, solids: [...BUILDINGS, ...chests, ...clear], deep: WATER_Y - 0.2, bounds };
}

/** Endroits réellement atteignables à pied depuis le départ, sur une grille d'un mètre. */
export function reachable(ground: Ground): Set<string> {
  const seen = new Set<string>(), queue: (readonly [number, number])[] = [[Math.round(START.x), Math.round(START.z)]];
  const free = (x: number, z: number): boolean => ground.floor(x, z) >= ground.deep + 0.4 && ground.solids.every((s) => Math.hypot(s.x - x, s.z - z) > s.r + 0.4);
  while (queue.length > 0) {
    const [x, z] = queue.pop() as readonly [number, number], key = `${x}:${z}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const y = ground.floor(x, z);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nx = x + dx, nz = z + dz;
      if (nx <= ground.bounds.minX || nx >= ground.bounds.maxX || nz <= ground.bounds.minZ || nz >= ground.bounds.maxZ || seen.has(`${nx}:${nz}`)) continue;
      if (free(nx, nz) && Math.abs(ground.floor(nx, nz) - y) < 0.85) queue.push([nx, nz]);
    }
  }
  return seen;
}

export interface GemSpot { x: number; y: number; z: number }
/** Cristaux répartis dans la vallée : le long des chemins d'abord, puis dans les coins ; un sur quatre s'attrape en sautant. */
export function gemSpots(ground: Ground): GemSpot[] {
  const roll = dice(41), spots: GemSpot[] = [], open = [...reachable(ground)].sort().map((key) => key.split(":").map(Number) as [number, number]);
  for (let tries = 0; spots.length < GEM_COUNT && tries < 9000; tries++) {
    const [x, z] = open[Math.floor(roll() * open.length)] as [number, number];
    const wild = tries > 1500, apart = wild ? 4 : 2.4;
    if (Math.abs(x) > 27 || (!wild && toPath(x, z) > 1.1) || DOORS.some((d) => Math.hypot(d.x - x, d.z - z) < d.r)) continue;
    if (spots.some((s) => Math.hypot(s.x - x, s.z - z) < apart)) continue;
    spots.push({ x, y: ground.floor(x, z) + (spots.length % 4 === 3 ? 2 : 0.75), z });
  }
  return spots;
}
