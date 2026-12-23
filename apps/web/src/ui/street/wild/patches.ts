/** Où poussent les ressources : champs autour de Valdoré, puis de petits groupes partout, selon le biome. Aucun rendu ici. */
import type { Spot } from "../ground";
import { RESOURCES, type Resource } from "../recolte/catalogue";
import { biomeAt, type Land, steepAt, townAt } from "../region/land";
import { hash } from "../region/noise";
import { awayFrom, inClearing } from "../tale/places";
import { dangerAt, onIslet } from "./herds";

export interface Patch { key: string; id: string; at: Spot; y: number; turn: number }
const PLOT = 26;
/** Celles-ci poussent les pieds dans l'eau. */
const WET: ReadonlySet<string> = new Set(["roseau", "nenuphar"]);
/** Champs et coins connus : ce que demandent les premières quêtes, à deux pas de la porte. */
const FIELDS: readonly (readonly [id: string, x: number, z: number, r: number, count: number])[] = [
  ["ble", 27, 50, 11, 34], ["ble", 62, 66, 7, 14], ["marguerite", -28, 88, 12, 16], ["marguerite", 30, 104, 9, 8], ["lin", -36, 50, 7, 16], ["miel", 40, 122, 10, 5], ["miel", -76, 100, 10, 4],
  ["bois", 128, 176, 13, 9], ["bois", 150, 182, 12, 8], ["myrtille", 118, 192, 12, 10], ["champignon", 140, 168, 12, 9], ["myrtille", 196, 190, 12, 8], ["champignon", 190, 178, 12, 8],
  // Le bois mort de Pontbrume, pour les planches de Barnabé.
  ["bois", 214, 404, 13, 8],
];
function dry(land: Land, id: string, p: Spot): number | null {
  const y = land.height(p), depth = land.water(p) - y;
  if (land.road(p) < 1.6 || townAt(p, 3) >= 0 || inClearing(p) || onIslet(p) || steepAt(land, p) > 0.9) return null;
  if (!WET.has(id)) return depth > -0.2 ? null : y;
  return depth < 0.05 || depth > 0.7 ? null : id === "nenuphar" ? land.water(p) : y;
}
/** Un groupe de plantes tirées au sort dans un rond. */
function group(land: Land, key: string, id: string, { x, z, r, count }: Spot & { r: number; count: number }): Patch[] {
  const out: Patch[] = [];
  for (let n = 0; n < count * 3 && out.length < count; n++) {
    const far = Math.sqrt(hash(n, Math.round(x), 61 + Math.round(z))) * r, turn = hash(n, Math.round(z), 62 + Math.round(x)) * Math.PI * 2, at = { x: x + Math.sin(turn) * far, z: z + Math.cos(turn) * far }, y = dry(land, id, at);
    if (y !== null && out.every((p) => awayFrom(p.at, at) > (id === "ble" || id === "lin" ? 0.9 : 1.7))) out.push({ key: `${key}-${n}`, id, at, y, turn: turn * 7 });
  }
  return out;
}
/** Les plus rares poussent moins souvent, et jamais loin de leur force. */
function pick(list: readonly Resource[], level: number, roll: number): Resource | undefined {
  const near = list.filter((r) => r.level <= level + 2), weigh = (r: Resource): number => 1 / (2 + Math.abs(r.level - level));
  let left = roll * near.reduce((sum, r) => sum + weigh(r), 0);
  return near.find((r) => (left -= weigh(r)) <= 0) ?? near[0];
}
let known: Patch[] | null = null;
export function patchesOf(land: Land): readonly Patch[] {
  if (known) return known;
  const out = FIELDS.flatMap(([id, x, z, r, count], i) => group(land, `c${i}`, id, { x, z, r, count }));
  for (let i = -20; i <= 24; i++) for (let j = -21; j <= 22; j++) {
    const at = { x: (i + hash(i, j, 71)) * PLOT, z: (j + hash(i, j, 72)) * PLOT };
    if (hash(i, j, 73) < 0.3 || land.height(at) < -3.5 || FIELDS.some(([, x, z, r]) => awayFrom({ x, z }, at) < r + 5)) continue;
    const biome = biomeAt(at), wet = land.water(at) > land.height(at) - 0.3, found = pick(RESOURCES.filter((r) => r.biomes.includes(biome) && WET.has(r.id) === wet), dangerAt(at), hash(i, j, 74));
    if (found) out.push(...group(land, `${i},${j}`, found.id, { ...at, r: 5, count: found.level > 6 ? 2 : 3 }));
  }
  known = out;
  return out;
}
