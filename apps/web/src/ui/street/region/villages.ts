/** Plan des villes : maisons en deux cercles autour de la place, portes sur les routes, et lieux remarquables de l'île. Aucun rendu ici. */
import type { Box, Spot } from "../ground";
import { TOWN_R, TOWNS, type TownSite } from "./atlas";
import type { Land } from "./land";
import { PLACES } from "../tale/places";

export interface Piece { model: string; x: number; z: number; turn: number; scale: number; /** Hauteur au-dessus du sol. */ lift?: number; roof?: number | undefined; wall?: number | undefined }
/** Demi-largeur et demi-profondeur de ce qui arrête le héros. */
const BULK: Readonly<Record<string, readonly [number, number]>> = {
  "house-a": [3.1, 3.1], "house-b": [3.1, 4.1], "house-c": [4.1, 4.1], "house-d": [4.1, 3.1], tower: [2.1, 2.1], mill: [2.9, 2.9], treehouse: [2.7, 2.7], mushhouse: [2.3, 2.3], stilt: [4.1, 5.6], dome: [3.1, 3.1], tent: [2.6, 2.6], igloo: [3, 3.3],
  shrine: [1.5, 1.5], well: [1.05, 1.05], lamp: [0.15, 0.15], sign: [0.15, 0.15], campfire: [0.7, 0.7], hay: [1.1, 1.1], column: [0.6, 0.6], ruin: [4.6, 0.7], "stall-fruit": [1.6, 0.6], "stall-potion": [1.5, 0.6], barrels: [1.2, 0.7], wagon: [1, 2.4], bench: [1.25, 0.25], forge: [1.7, 0.7], crystal: [0.9, 0.6], bones: [2.4, 0.9],
};
export function solidOf(p: Piece): Box[] {
  const [hw, hd] = BULK[p.model] ?? [0, 0];
  return hw ? [{ x: p.x, z: p.z, hw: hw * p.scale, hd: hd * p.scale, turn: p.turn }] : [];
}
/** Angles des portes d'une ville : là où les routes entrent. */
export function gatesOf(land: Land, town: TownSite): number[] {
  const { x, z } = town.at, out: number[] = [];
  for (const path of land.paths) path.slice(1).forEach((p, i) => {
    const a = path[i] ?? p, before = Math.hypot(a.x - x, a.z - z) < TOWN_R, after = Math.hypot(p.x - x, p.z - z) < TOWN_R;
    if (before !== after) out.push(Math.atan2(p.x - x, p.z - z));
  });
  return out;
}
const apart = (a: number, b: number): number => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
const around = (town: TownSite, turn: number, far: number): Spot => ({ x: town.at.x + Math.sin(turn) * far, z: town.at.z + Math.cos(turn) * far });

export function planOf(land: Land, town: TownSite): Piece[] {
  const { roof, wall, props, houses } = town, gates = gatesOf(land, town), out: Piece[] = [], first = (gates[0] ?? 0);
  if (!houses.length) return out;
  const free = (turn: number, room: number): boolean => gates.every((g) => apart(g, turn) > room);
  const ring = (count: number, far: number, room: number): void => {
    for (let i = 0; i < count; i++) {
      const turn = first + ((i + 0.5) / count) * Math.PI * 2;
      if (free(turn, room)) out.push({ model: houses[(i + (far > 20 ? 1 : 0)) % houses.length] ?? "house-a", ...around(town, turn, far), turn: turn + Math.PI, scale: 1, roof, wall });
    }
  };
  ring(8, 18.5, 0.32);
  ring(10, 32.5, 0.24);
  out.push({ model: town.level % 2 ? "well" : "shrine", ...town.at, turn: 0, scale: town.level % 2 ? 1.3 : 1 });
  props.forEach((model, i) => { const turn = first + (i / props.length) * Math.PI * 2 + 0.62; out.push({ model, ...around(town, turn, 10.8), turn: turn + Math.PI, scale: 1 }); });
  for (let i = 0; i < 6; i++) { const turn = first + (i / 6) * Math.PI * 2 + 0.36; out.push({ model: "lamp", ...around(town, turn, 12.4), turn: turn + Math.PI / 2, scale: 1.1 }); }
  for (const g of gates) {
    out.push({ model: "gate", ...around(town, g, TOWN_R - 1), turn: g, scale: 1.1 });
    for (const side of [-1, 1]) for (let n = 0; n < 5; n++) { const turn = g + side * (0.115 + n * 0.052); out.push({ model: "fence", ...around(town, turn, TOWN_R - 1), turn, scale: 1.05 }); }
  }
  return out;
}
/** Où se tiennent les habitants d'une ville : trois places, tournées vers l'entrée. */
export const standsOf = (land: Land, town: TownSite): Spot[] => { const first = gatesOf(land, town)[0] ?? 0; return [0.5, -0.55, 2.4].map((turn) => around(town, first + turn, 6.6)); };

/** Moulins, ruines, épaves : ce qui donne envie de quitter la route. */
export const SIGHTS: readonly Piece[] = [
  { model: "shrine", x: PLACES.flamme.x, z: PLACES.flamme.z, turn: 0, scale: 1 },
  { model: "mill", x: -196, z: 62, turn: 0.5, scale: 1.3 }, { model: "mill-sails", x: -196 + Math.sin(0.5) * 4.1, z: 62 + Math.cos(0.5) * 4.1, turn: 0.5, scale: 1.3, lift: 10.3 },
  { model: "house-d", x: -214, z: 74, turn: 1.2, scale: 1 }, { model: "hay", x: -186, z: 74, turn: 0, scale: 1 }, { model: "hay", x: -183, z: 77, turn: 1, scale: 0.8 }, { model: "wagon", x: -190, z: 80, turn: 2, scale: 1 },
  { model: "sign", x: 4.5, z: 66, turn: 0.4, scale: 1.2 }, { model: "bench", x: -5, z: 68, turn: 2.6, scale: 1 }, { model: "sign", x: 165, z: 205, turn: 0.4, scale: 1.2 }, { model: "sign", x: 455, z: 247, turn: 2, scale: 1.2 },
  { model: "ruin", x: 376, z: -96, turn: 0.7, scale: 1.4 }, { model: "column", x: 368, z: -88, turn: 0, scale: 1.4 }, { model: "bones", x: 385, z: 10, turn: 1, scale: 2.2 }, { model: "ruin", x: 520, z: -90, turn: 2, scale: 1.2 },
  { model: "tower", x: 112, z: -205, turn: 0, scale: 1 }, { model: "tower", x: -74, z: -210, turn: 1, scale: 1 }, { model: "crystal", x: 100, z: -285, turn: 0, scale: 2.4 }, { model: "campfire", x: -100, z: 105, turn: 0, scale: 1 },
  { model: "well", x: 376, z: 89, turn: 0.4, scale: 1.2 }, { model: "well", x: 346, z: 63, turn: 1.2, scale: 1.2 }, { model: "column", x: 510, z: -88, turn: 0.4, scale: 0.9 }, { model: "column", x: 524, z: -80, turn: 1, scale: 1.1 },
  { model: "campfire", x: 391, z: 24, turn: 0, scale: 1 }, { model: "wagon", x: 381, z: 25, turn: 0.8, scale: 1 }, { model: "wagon", x: 396, z: 19, turn: 2.4, scale: 1 }, { model: "barrels", x: 383, z: 18.5, turn: 1.2, scale: 1 },
  { model: "treehouse", x: -60, z: 340, turn: 1.4, scale: 1.4 }, { model: "mushhouse", x: 345, z: 268, turn: 3, scale: 0.9 }, { model: "stilt", x: 384, z: 352, turn: 1, scale: 0.9 },
  { model: "pier", x: -369, z: 124, turn: -Math.PI / 2, scale: 1, lift: 0.1 }, { model: "pier", x: -366, z: 146, turn: -1.35, scale: 1, lift: 0.1 },
  { model: "boat", x: -386, z: 130, turn: 0.4, scale: 1.2 }, { model: "boat", x: -392, z: 144, turn: 2, scale: 1.4 }, { model: "boat", x: -404, z: 112, turn: 1.1, scale: 1.4 },
];
/** La ville du roi Aurèle, autour de la porte : des colonnes en rond, puis des coupoles et des pans de mur. */
const circle = (model: string, turns: readonly number[], far: number, scale: number): Piece[] => turns.map((turn) => ({ model, x: PLACES.porte.x + Math.sin(turn) * far, z: PLACES.porte.z + Math.cos(turn) * far, turn: turn + Math.PI, scale, wall: 0xf0d49a, roof: 0x3aa0b8 }));
export const CITY: readonly Piece[] = [...circle("column", [0.4, 0.9, 1.5, 2.1, 2.7, 3.3, 3.9, 4.5, 5.1, 5.8], 19, 1.6), ...circle("dome", [1.2, 2.4, 3.6, 4.8], 27, 1.3), ...circle("ruin", [1.8, 4.2], 27, 1.3), ...circle("tower", [3], 32, 1.3)];
/** Pontons où l'on marche au-dessus de l'eau. */
export const DECKS: readonly Box[] = SIGHTS.filter((s) => s.model === "pier").map((s) => ({ x: s.x + Math.sin(s.turn) * 6, z: s.z + Math.cos(s.turn) * 6, hw: 1.15, hd: 6, turn: s.turn }));
/** Le vieux pont de Pontbrume, de la rive à l'îlot. */
export const BRIDGE = { x: 300, z: 481, turn: 0, scale: 1.25, hw: 2, hd: 8.75, /** Hauteur de ses deux bouts. */ foot: -1.62 } as const;
/** Dessus du pont, en arc, à cette distance de son milieu ; le premier mètre de chaque bout monte sans marche. */
export const archOf = (along: number): number => BRIDGE.foot + (1.5 * Math.sin(Math.PI * Math.min(1, Math.max(0, (along / BRIDGE.hd + 1) / 2))) + 0.2 * Math.min(1, Math.max(0, BRIDGE.hd - Math.abs(along)))) * BRIDGE.scale;
/** Dessus du ponton, par rapport au sol où il commence. */
export const DECK = 0.72;
export const everyPiece = (land: Land): Piece[][] => [SIGHTS.slice(), ...TOWNS.slice(1).map((t) => planOf(land, t))];
