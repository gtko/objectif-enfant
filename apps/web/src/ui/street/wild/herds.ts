/** Où vivent les bêtes de l'île : des troupeaux toujours aux mêmes endroits, selon le biome et la force de la ville voisine. Aucun rendu ici. */
import { IDS, type SpeciesId, speciesOf } from "../bestiaire/species";
import type { Spot } from "../ground";
import { ISLETS, TOWNS } from "../region/atlas";
import { biomeAt, type Land, steepAt, townAt } from "../region/land";
import { hash } from "../region/noise";
import { awayFrom, inClearing } from "../tale/places";

export interface Herd { key: string; id: SpeciesId; count: number; at: Spot; /** Rayon de l'arène. */ r: number; seed: number }
/** Côté d'une case, en mètres : un troupeau au plus par case. */
const PLOT = 56, HALF = 11;
/** Les premiers troupeaux, choisis à la main autour de Valdoré : un débutant les trouve tout de suite. */
const FIRST: readonly (readonly [id: SpeciesId, x: number, z: number, count: number])[] = [
  ["slime", -34, 116, 4], ["taupe", 50, 52, 3], ["guepe", -62, 52, 3], ["epouvantail", 58, 124, 3], ["boar", 34, 152, 2], ["lapin", 14, 104, 3], ["faisan", -16, 150, 3], ["slime", -96, 60, 3], ["taupe", -60, 112, 3],
  // Autour de Pontbrume : ce que demandent Ondine et Barnabé, du bon côté de l'eau.
  ["crapaud", 252, 402, 3], ["crapaud", 352, 398, 3],
];
/** Force conseillée en un lieu : celle de la ville la plus proche. */
export const dangerAt = (p: Spot): number => [...TOWNS].sort((a, b) => awayFrom(a.at, p) - awayFrom(b.at, p))[0]?.level ?? 1;
/** Un îlot de l'histoire : on n'y va qu'à son heure, rien n'y vit ni n'y pousse. */
export const onIslet = (p: Spot): boolean => ISLETS.some((l) => awayFrom(l, p) < l.r + 6);
/** Un endroit sec, assez plat, loin des villes et des routes. */
export function isWild(land: Land, p: Spot, room = 6): boolean {
  return townAt(p, room + 6) < 0 && land.road(p) > room && land.height(p) - land.water(p) > 0.25 && steepAt(land, p) < 0.55 && !inClearing(p) && !onIslet(p);
}
/** Le premier bon endroit en s'écartant peu à peu. */
export function settleNear(land: Land, p: Spot, room = 6): Spot | null {
  for (let i = 0; i < 26; i++) {
    const far = Math.sqrt(i) * 4.4, turn = i * 2.4, at = { x: p.x + Math.sin(turn) * far, z: p.z + Math.cos(turn) * far };
    if (isWild(land, at, room)) return at;
  }
  return null;
}
const fits = (p: Spot): SpeciesId[] => { const biome = biomeAt(p), level = dangerAt(p); return IDS.filter((id) => speciesOf(id).biomes.includes(biome) && Math.abs(speciesOf(id).level - level) <= 2); };
const herd = (key: string, id: SpeciesId, at: Spot, count: number): Herd => ({ key, id, at, count, r: HALF, seed: Math.floor(hash(at.x, at.z, 5) * 900) + 1 });

function grazing(land: Land): Herd[] {
  const out: Herd[] = [];
  for (let i = -10; i <= 11; i++) for (let j = -11; j <= 11; j++) {
    const at = settleNear(land, { x: (i + 0.2 + hash(i, j, 51) * 0.6) * PLOT, z: (j + 0.2 + hash(i, j, 52) * 0.6) * PLOT });
    if (!at || hash(i, j, 53) < 0.22 || Math.hypot(at.x, at.z) < 170) continue;
    const list = fits(at), id = list[Math.floor(hash(i, j, 54) * list.length)];
    if (id) out.push(herd(`${i},${j}`, id, at, speciesOf(id).size > 0.6 ? 2 : 2 + Math.floor(hash(i, j, 55) * 2)));
  }
  return out;
}
/** Une espèce que le hasard a oubliée prend la place d'un troupeau de son biome. */
function complete(list: Herd[]): Herd[] {
  const many = (id: SpeciesId): number => list.filter((h) => h.id === id).length;
  for (const id of IDS.filter((one) => many(one) === 0)) {
    const { biomes, level } = speciesOf(id), spots = list.filter((h) => biomes.includes(biomeAt(h.at)) && many(h.id) > 1).sort((a, b) => Math.abs(dangerAt(a.at) - level) - Math.abs(dangerAt(b.at) - level)), taken = spots[0];
    if (taken) list = list.map((h) => (h === taken ? { ...h, id } : h));
  }
  return list;
}
let known: Herd[] | null = null;
export function herdsOf(land: Land): readonly Herd[] {
  known ??= complete([...FIRST.flatMap(([id, x, z, count], i) => { const at = settleNear(land, { x, z }, 3); return at ? [herd(`f${i}`, id, at, count)] : []; }), ...grazing(land)]);
  return known;
}
