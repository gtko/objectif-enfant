/** Ce qui pousse où : arbres, rochers, fleurs et herbes, tirés au sort case par case. Aucun rendu ici. */
import type { Box, Spot } from "../ground";
import { type Biome, BIOMES, SEA } from "./atlas";
import { type Land, realms, steepAt, townAt } from "./land";
import { dice, hash } from "./noise";
import { inClearing } from "../tale/places";

/** Côté d'une case, en mètres. */
export const PLOT = 16;
/** `tree` se voit de loin, `bush` à mi-distance, `grass` seulement autour du héros. */
export type Size = "tree" | "bush" | "grass";
export interface Crop { model: string; size: Size; /** Nombre moyen par case. */ many: number; from: number; to: number; /** Rayon qui arrête le héros, à l'échelle 1. */ solid?: number; /** Pousse dans l'eau peu profonde. */ wet?: boolean }
/** Nombre moyen par case, puis plus petite et plus grande échelle. */
const crop = (model: string, size: Size, [many, from, to]: readonly [number, number, number], more: Partial<Crop> = {}): Crop => ({ model, size, many, from, to, ...more });
const TRUNK = { solid: 0.4 }, STONE = { solid: 1.1 };

export const CROPS: Readonly<Record<Biome, readonly Crop[]>> = {
  prairie: [
    crop("P_CommonTree_1", "tree", [0.16, 0.8, 1.2], TRUNK), crop("P_CommonTree_3", "tree", [0.1, 0.7, 1], TRUNK), crop("P_Bush_Common_Flowers", "bush", [0.7, 0.7, 1.3]), crop("rock-a", "bush", [0.1, 0.4, 0.9], STONE),
    crop("P_Grass_Common_Short", "grass", [120, 0.45, 0.85]), crop("g-Grass_Common_Tall", "grass", [26, 0.24, 0.42]), crop("P_Flower_3_Group", "grass", [5, 0.35, 0.6]), crop("P_Flower_4_Group", "grass", [5, 0.35, 0.6]),
  ],
  foret: [
    crop("P_CommonTree_3", "tree", [0.8, 0.8, 1.25], TRUNK), crop("P_CommonTree_5", "tree", [0.9, 0.9, 1.5], TRUNK), crop("P_Pine_5", "tree", [0.9, 0.8, 1.4], TRUNK), crop("P_Pine_4", "tree", [0.4, 0.8, 1.2], TRUNK),
    crop("P_Bush_Common_Flowers", "bush", [0.6, 0.7, 1.2]), crop("rock-b", "bush", [0.35, 0.4, 1.1], STONE), crop("g-Fern_1", "grass", [12, 0.14, 0.26]), crop("g-Mushroom_Common", "grass", [3, 0.6, 1.6]), crop("P_Grass_Common_Short", "grass", [80, 0.45, 0.8]),
  ],
  marais: [
    crop("tree-twisted", "tree", [0.3, 0.45, 0.75], TRUNK), crop("tree-dead", "tree", [0.28, 0.4, 0.7], TRUNK), crop("reeds", "bush", [3.2, 0.8, 1.3], { wet: true }), crop("lily", "bush", [1.4, 0.7, 1.4], { wet: true }),
    crop("g-Mushroom_Common", "grass", [4, 0.8, 2.2]), crop("g-Fern_1", "grass", [6, 0.12, 0.22]), crop("g-Grass_Common_Tall", "grass", [40, 0.22, 0.4]),
  ],
  desert: [
    crop("palm", "tree", [0.12, 0.9, 1.4], TRUNK), crop("cactus", "bush", [0.5, 0.6, 1.3], { solid: 0.5 }), crop("rock-c", "bush", [0.3, 0.5, 1.4], STONE), crop("bones", "bush", [0.02, 0.8, 1.6], { solid: 0.8 }), crop("P_Clover_2", "grass", [1.2, 0.4, 0.7]),
  ],
  montagne: [
    crop("P_Pine_5", "tree", [0.75, 0.8, 1.5], TRUNK), crop("P_Pine_4", "tree", [0.4, 0.8, 1.2], TRUNK), crop("rock-a", "bush", [0.5, 0.6, 1.8], STONE), crop("rock-b", "bush", [0.4, 0.5, 1.5], STONE), crop("crystal", "bush", [0.07, 0.6, 1.3], { solid: 0.6 }), crop("P_Grass_Common_Short", "grass", [36, 0.35, 0.65]),
  ],
};
export interface Plant { model: string; size: Size; x: number; y: number; z: number; turn: number; scale: number; solid: number }

/** Au-dessus de cette hauteur, il n'y a plus que de la neige et des pierres. */
const TREELINE = 34;
function fits(land: Land, c: Crop, p: Spot): number | null {
  if (land.road(p) < (c.size === "grass" ? 0.6 : 3) || townAt(p, c.size === "grass" ? -2 : 1) >= 0 || (c.size !== "grass" && inClearing(p))) return null;
  const y = land.height(p), depth = land.water(p) - y;
  if (c.wet ? depth < 0.05 || depth > 0.9 : depth > -0.25) return null;
  if (c.size !== "bush" && y > TREELINE) return null;
  return steepAt(land, p) > (c.solid ? 0.8 : 1.1) ? null : c.model === "lily" ? land.water(p) : y;
}
/** Tout ce qui pousse dans une case, pour une taille donnée ; toujours pareil. */
export function plotOf(land: Land, i: number, j: number, size: Size): Plant[] {
  const mid = { x: (i + 0.5) * PLOT, z: (j + 0.5) * PLOT }, out: Plant[] = [];
  if (land.height(mid) < SEA - 2.5) return out;
  const parts = realms(mid);
  BIOMES.forEach((biome, b) => CROPS[biome].forEach((c, k) => {
    const share = parts[b] ?? 0;
    if (c.size !== size || share < 0.12) return;
    const roll = dice(hash(i, j, b * 40 + k) * 2e9), count = Math.floor(c.many * share + roll());
    for (let n = 0; n < count; n++) {
      const p = { x: (i + roll()) * PLOT, z: (j + roll()) * PLOT }, turn = roll() * 6.3, scale = c.from + (c.to - c.from) * roll(), y = fits(land, c, p);
      if (y !== null) out.push({ model: c.model, size, ...p, y, turn, scale, solid: (c.solid ?? 0) * scale });
    }
  }));
  return out;
}

/** Garde en mémoire les cases déjà tirées ; oublie tout quand il y en a trop. */
export class Garden {
  private plots = new Map<string, Plant[]>();
  constructor(private land: Land) {}
  plot(i: number, j: number, size: Size): readonly Plant[] {
    const key = `${size}${i},${j}`, known = this.plots.get(key);
    if (known) return known;
    if (this.plots.size > 2600) this.plots.clear();
    const made = plotOf(this.land, i, j, size);
    this.plots.set(key, made);
    return made;
  }
  /** Tout ce qui se trouve à moins de `far` mètres. */
  around(at: Spot, far: number, size: Size): Plant[] {
    const out: Plant[] = [], reach = Math.ceil(far / PLOT), ci = Math.floor(at.x / PLOT), cj = Math.floor(at.z / PLOT);
    for (let i = -reach; i <= reach; i++) for (let j = -reach; j <= reach; j++) for (const p of this.plot(ci + i, cj + j, size)) if (Math.hypot(p.x - at.x, p.z - at.z) < far) out.push(p);
    return out;
  }
  /** Troncs et rochers près du héros. */
  solids(at: Spot): Box[] {
    return [...this.around(at, 9, "tree"), ...this.around(at, 9, "bush")].filter((p) => p.solid > 0).map((p) => ({ x: p.x, z: p.z, hw: p.solid, hd: p.solid, turn: p.turn }));
  }
}
