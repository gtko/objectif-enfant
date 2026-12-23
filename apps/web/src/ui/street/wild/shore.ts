/** Où l'on peut pêcher : face à l'eau, assez profonde pour un poisson. Aucun rendu ici. */
import type { Spot } from "../ground";
import { LAKES } from "../region/atlas";
import { AFAR } from "../recolte/cast";
import { awayFrom } from "../tale/places";

export interface Water { height(p: Spot): number; /** Surface de l'eau, même sous terre. */ water(p: Spot): number }
const DEEP = 0.45;
/** Direction de l'eau la plus proche du regard, ou `null` s'il n'y a pas d'eau à portée de ligne. */
export function castWay(ground: Water, at: Spot, heading: number): number | null {
  if (ground.water(at) - ground.height(at) > 0.6) return null;
  for (const off of [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.7, -1.7, 2.3, -2.3, 3.1]) {
    const turn = heading + off, deep = (far: number): boolean => { const p = { x: at.x + Math.sin(turn) * far, z: at.z + Math.cos(turn) * far }; return ground.water(p) - ground.height(p) > DEEP; };
    if (deep(AFAR) && deep(AFAR + 1)) return turn;
  }
  return null;
}
/** Les eaux où l'on pêche : les lacs, et la baie devant Pontbrume. */
const WATERS = [...LAKES, { x: 330, z: 520, r: 53 }];
/** La rive du lac le plus proche, du côté du héros. */
export function nearestShore(from: Spot): Spot {
  const [lake = { x: 0, z: 0, r: 0 }] = [...WATERS].sort((a, b) => awayFrom(a, from) - a.r - awayFrom(b, from) + b.r), far = Math.max(0.1, awayFrom(lake, from)), k = (lake.r + 1) / far;
  return k >= 1 ? from : { x: lake.x + (from.x - lake.x) * k, z: lake.z + (from.z - lake.z) * k };
}
