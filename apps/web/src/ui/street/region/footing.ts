/** Où l'on marche dans la campagne : relief, eau, pontons, maisons et troncs. Aucun rendu ici. */
import { type Box, type Ground, type Spot, toLocal } from "../ground";
import { WALLS } from "./atlas";
import type { Land } from "./land";
import type { Garden } from "./sow";
import { archOf, BRIDGE, CITY, DECK, DECKS, everyPiece, solidOf } from "./villages";

/** On a pied jusqu'à la taille ; plus loin, l'eau arrête le héros. */
export const WADE = 0.85;
/** Mur d'enceinte de Valdoré, ouvert sous la porte. */
const { x: side, north, south } = WALLS, mid = (north + south) / 2, half = (south - north) / 2;
export const RAMPART: readonly Box[] = [
  { x: -side, z: mid, hw: 0.45, hd: half, turn: 0 }, { x: side, z: mid, hw: 0.45, hd: half, turn: 0 }, { x: 0, z: north, hw: side, hd: 0.45, turn: 0 },
  { x: -(side + 3.1) / 2, z: south, hw: (side - 3.1) / 2, hd: 0.45, turn: 0 }, { x: (side + 3.1) / 2, z: south, hw: (side - 3.1) / 2, hd: 0.45, turn: 0 },
];
export const inWalls = (p: Spot): boolean => Math.abs(p.x) < side && p.z > north && p.z < south + 0.6;
const onDeck = (p: Spot): Box | undefined => DECKS.find((d) => { const l = toLocal(d, p); return Math.abs(l.x) < d.hw && Math.abs(l.z) < d.hd; });

/** L'arche du vieux pont : une fois remonté, on y marche ; avant, il est sous l'eau. La ville enfouie n'arrête personne tant qu'elle dort. */
export interface Crossing { up: boolean; city?: boolean }
const WALLS_OF_CITY: readonly Box[] = CITY.flatMap(solidOf);
const alongBridge = (p: Spot): number | null => { const l = toLocal(BRIDGE, p); return Math.abs(l.x) < BRIDGE.hw && Math.abs(l.z) < BRIDGE.hd ? l.z : null; };

export function footing(land: Land, garden: Garden, crossing: Crossing = { up: false }): Ground {
  const cases = new Map<string, Box[]>(), key = (x: number, z: number): string => `${Math.floor(x / 24)},${Math.floor(z / 24)}`;
  const file = (b: Box): void => {
    const r = Math.hypot(b.hw, b.hd) + 2, seen = new Set<string>();
    for (let x = b.x - r; x <= b.x + r + 24; x += 24) for (let z = b.z - r; z <= b.z + r + 24; z += 24) seen.add(key(Math.min(x, b.x + r), Math.min(z, b.z + r)));
    for (const k of seen) cases.set(k, [...(cases.get(k) ?? []), b]);
  };
  [...RAMPART, ...everyPiece(land).flat().flatMap(solidOf)].forEach(file);
  let last: { at: Spot; list: Box[] } | null = null;
  return {
    inside: inWalls,
    height: (p) => {
      const along = crossing.up ? alongBridge(p) : null;
      if (along !== null) return Math.max(archOf(along), land.height(p));
      const deck = onDeck(p), start = deck && { x: deck.x - Math.sin(deck.turn) * deck.hd, z: deck.z - Math.cos(deck.turn) * deck.hd };
      return start ? land.height(start) + DECK : land.height(p);
    },
    water: (p) => land.water(p),
    open: (p) => onDeck(p) !== undefined || (crossing.up && alongBridge(p) !== null) || land.water(p) - land.height(p) < WADE,
    near: (p) => {
      // Les troncs ne changent pas à chaque pas : on refait la liste tous les 3 mètres.
      if (!last || Math.hypot(p.x - last.at.x, p.z - last.at.z) > 3) last = { at: p, list: [...(cases.get(key(p.x, p.z)) ?? []), ...garden.solids(p)] };
      return crossing.city ? [...last.list, ...WALLS_OF_CITY.filter((b) => Math.hypot(b.x - p.x, b.z - p.z) < 12)] : last.list;
    },
  };
}
