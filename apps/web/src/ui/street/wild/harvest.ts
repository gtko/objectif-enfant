/** Les ressources autour du héros : elles apparaissent quand on approche, tremblent sous les coups, puis repoussent. */
import type { Group, Scene } from "three/webgpu";
import type { Spot } from "../ground";
import type { Matter } from "../matter";
import { type Cast, castResource } from "../recolte/cast";
import { grow, type Growth, RIPE, strike } from "../recolte/gather";
import { awayFrom } from "../tale/places";
import type { Patch } from "./patches";

/** Une ressource à portée de main, telle que l'écran la montre. */
export interface Reach { key: string; id: string; growth: Growth }
export interface Harvest {
  /** Avance d'un pas et rend ce que le héros peut récolter. */
  step(hero: Spot, dt: number): Reach | null;
  /** Cette plante repousse. */
  resting(key: string): boolean;
  /** Un coup sur la ressource à portée ; `got` : pièces récoltées. */
  cut(neat: boolean): { id: string; got: number } | null;
}
const SHOWN = 46, HAND = 1.7, PLOT = 32;
const plotOf = (p: Spot): string => `${Math.floor(p.x / PLOT)},${Math.floor(p.z / PLOT)}`;

export function openHarvest(scene: Scene, { patches, models, matter }: { patches: readonly Patch[]; models: Group; matter: Matter }): Harvest {
  const plots = new Map<string, Patch[]>(), shown = new Map<string, { patch: Patch; cast: Cast<Growth> }>(), growths = new Map<string, Growth>();
  for (const p of patches) { const key = plotOf(p.at); plots.set(key, [...(plots.get(key) ?? []), p]); }
  let last: Spot | null = null, reach: Reach | null = null;
  const around = (at: Spot): Patch[] => [-2, -1, 0, 1, 2].flatMap((i) => [-2, -1, 0, 1, 2].flatMap((j) => plots.get(plotOf({ x: at.x + i * PLOT, z: at.z + j * PLOT })) ?? [])).filter((p) => awayFrom(p.at, at) < SHOWN);
  const refresh = (at: Spot): void => {
    if (last && awayFrom(last, at) < 4) return;
    last = at;
    const near = around(at), keys = new Set(near.map((p) => p.key));
    for (const [key, { cast }] of shown) if (!keys.has(key)) { cast.root.removeFromParent(); shown.delete(key); }
    for (const patch of near) if (!shown.has(patch.key)) {
      const cast = castResource(patch.id, models, matter);
      cast.root.position.set(patch.at.x, patch.y, patch.at.z);
      cast.root.rotation.y = patch.turn;
      scene.add(cast.root);
      shown.set(patch.key, { patch, cast });
    }
  };
  const growthOf = (key: string): Growth => growths.get(key) ?? RIPE;
  return {
    resting: (key) => growthOf(key).rest > 0,
    step: (hero, dt) => {
      refresh(hero);
      for (const [key, growth] of growths) if (growth.rest > 0) growths.set(key, grow(growth, dt));
      let best: Patch | null = null;
      for (const { patch, cast } of shown.values()) {
        const growth = growthOf(patch.key);
        cast.show(growth, dt);
        if (growth.rest <= 0 && awayFrom(patch.at, hero) < (best ? awayFrom(best.at, hero) : HAND)) best = patch;
      }
      // Le même objet tant que rien ne change : l'écran n'est pas redessiné pour rien.
      const growth = best && growthOf(best.key);
      if (!best || !growth) reach = null; else if (reach?.key !== best.key || reach.growth !== growth) reach = { key: best.key, id: best.id, growth };
      return reach;
    },
    cut: (neat) => {
      if (!reach) return null;
      const { key, id } = reach, { growth, got } = strike(growthOf(key), id, neat);
      growths.set(key, growth);
      return { id, got };
    },
  };
}
