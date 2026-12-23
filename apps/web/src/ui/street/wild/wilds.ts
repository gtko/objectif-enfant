/** Répond à « où est le plus proche ? » pour les plantes mûres, les troupeaux et les rives. Aucun rendu ici. */
import type { SpeciesId } from "../bestiaire/species";
import type { Spot } from "../ground";
import { type TownId, townOf } from "../region/atlas";
import type { Land } from "../region/land";
import { standsOf } from "../region/villages";
import { awayFrom } from "../tale/places";
import { type Herd, herdsOf } from "./herds";
import { type Patch, patchesOf } from "./patches";
import { nearestShore } from "./shore";

export interface Atlas {
  readonly herds: readonly Herd[]; readonly patches: readonly Patch[];
  plant(id: string, from: Spot): Spot | null; herd(id: SpeciesId, from: Spot): Spot | null; shore(from: Spot): Spot;
  /** Où l'on arrive dans une ville. */
  landing(town: TownId): Spot;
  /** La ville découverte la plus proche. */
  haven(seen: readonly string[], from: Spot): TownId;
}
const nearest = <T extends { at: Spot }>(list: readonly T[], from: Spot): T | null => list.reduce<T | null>((best, one) => (!best || awayFrom(one.at, from) < awayFrom(best.at, from) ? one : best), null);
/** `busy` : cette plante repousse, ce troupeau n'est pas revenu. */
export function openAtlas(land: Land, busy: (key: string) => boolean): Atlas {
  const herds = herdsOf(land), patches = patchesOf(land);
  const seek = <T extends { id: string; key: string; at: Spot }>(list: readonly T[], id: string, from: Spot): Spot | null => { const mine = list.filter((one) => one.id === id); return (nearest(mine.filter((one) => !busy(one.key)), from) ?? nearest(mine, from))?.at ?? null; };
  return {
    herds, patches,
    plant: (id, from) => seek(patches, id, from), herd: (id, from) => seek(herds, id, from), shore: nearestShore,
    landing: (town) => (town === "valdore" ? { x: 0, z: 25 } : (standsOf(land, townOf(town))[0] ?? townOf(town).at)),
    haven: (seen, from) => nearest(seen.map((id) => townOf(id as TownId)).filter(Boolean), from)?.id ?? "valdore",
  };
}
